import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  runTransaction,
  type Firestore,
} from 'firebase/firestore';
import { BUSINESS_RULES } from '../config/campConfig';
import type {
  BookingRecord,
  BookingStoreState,
  CreateBookingInput,
  SlotKey,
  UpdateBookingInput,
} from '../types/booking';
import {
  evaluateBookingRules,
  flattenSelectedSlots,
  getGiftEligibility,
  isAnniversaryGiftPeriod,
  isBookingDeadlinePassed,
  normalizeSelectedSlots,
  parseSlotKey,
} from '../utils/bookingRules';
import {
  BookingNotFoundError,
  buildStoreState,
  SlotCapacityExceededError,
  type IBookingRepository,
} from './bookingRepository';
import { getFirestoreDb } from './firebaseClient';

export const FIRESTORE_COLLECTIONS = {
  SLOTS: 'winter2027_slots',
  BOOKINGS: 'winter2027_bookings',
} as const;

export interface FirestoreSlotDoc {
  slotKey: SlotKey;
  date: string;
  slotId: string;
  bookedCount: number;
  bookingIds: string[];
  updatedAt: string;
}

function generateBookingId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  const tsPart = String(Date.now()).slice(-4);
  return `HX27-${tsPart}${suffix}`;
}

function getEffectiveSlotState(data: Partial<FirestoreSlotDoc> | undefined): {
  bookingIds: string[];
  bookedCount: number;
} {
  const ids = Array.isArray(data?.bookingIds)
    ? Array.from(new Set(data.bookingIds.filter((x): x is string => typeof x === 'string')))
    : [];
  const rawCount = typeof data?.bookedCount === 'number' ? data.bookedCount : 0;
  return {
    bookingIds: ids,
    bookedCount: Math.max(rawCount, ids.length),
  };
}

/**
 * 正式環境 Firebase Firestore 資料層實作（使用 runTransaction 嚴格防止每時段 5 人超賣）
 *
 * 雙 Collection 交易結構：
 * - `winter2027_slots/{slotKey}`：以時段為主鍵鎖定交易，確保高併發下 bookedCount 永不超過 5
 * - `winter2027_bookings/{bookingId}`：儲存完整學員選課與方案紀錄
 */
export class FirestoreBookingRepository implements IBookingRepository {
  public readonly providerName = 'firestore' as const;

  private readonly customDb?: Firestore;
  private latestBookings: BookingRecord[] = [];
  private latestSlotCounts: Record<SlotKey, number> = {};
  private cachedState: BookingStoreState = buildStoreState([]);

  constructor(db?: Firestore) {
    this.customDb = db;
  }

  private getDb(): Firestore {
    return this.customDb ?? getFirestoreDb();
  }

  private rebuildMergedState(): BookingStoreState {
    const base = buildStoreState(this.latestBookings);
    const mergedOccupancy: Record<SlotKey, number> = { ...base.slotOccupancy };
    for (const [key, count] of Object.entries(this.latestSlotCounts)) {
      mergedOccupancy[key as SlotKey] = Math.max(mergedOccupancy[key as SlotKey] ?? 0, count);
    }
    this.cachedState = {
      bookings: base.bookings,
      slotOccupancy: mergedOccupancy,
      slotBookings: base.slotBookings,
    };
    return this.cachedState;
  }

  public getStateSnapshot(): BookingStoreState {
    return this.cachedState;
  }

  public subscribeState(listener: (state: BookingStoreState) => void): () => void {
    const db = this.getDb();
    listener(this.cachedState);

    const unsubBookings = onSnapshot(
      collection(db, FIRESTORE_COLLECTIONS.BOOKINGS),
      (snapshot) => {
        this.latestBookings = snapshot.docs.map((d) => d.data() as BookingRecord);
        listener(this.rebuildMergedState());
      },
      (error) => {
        console.error('[FirestoreBookingRepository] bookings onSnapshot error:', error);
      },
    );

    const unsubSlots = onSnapshot(
      collection(db, FIRESTORE_COLLECTIONS.SLOTS),
      (snapshot) => {
        const nextCounts: Record<SlotKey, number> = {};
        snapshot.docs.forEach((d) => {
          const data = d.data() as Partial<FirestoreSlotDoc>;
          const { bookedCount } = getEffectiveSlotState(data);
          nextCounts[d.id as SlotKey] = bookedCount;
        });
        this.latestSlotCounts = nextCounts;
        listener(this.rebuildMergedState());
      },
      (error) => {
        console.error('[FirestoreBookingRepository] slots onSnapshot error:', error);
      },
    );

    return () => {
      unsubBookings();
      unsubSlots();
    };
  }

  public async getAllBookings(): Promise<BookingRecord[]> {
    const db = this.getDb();
    const snap = await getDocs(collection(db, FIRESTORE_COLLECTIONS.BOOKINGS));
    this.latestBookings = snap.docs.map((d) => d.data() as BookingRecord);
    return this.rebuildMergedState().bookings;
  }

  public async getSlotOccupancy(): Promise<Record<SlotKey, number>> {
    const db = this.getDb();
    const snap = await getDocs(collection(db, FIRESTORE_COLLECTIONS.SLOTS));
    const nextCounts: Record<SlotKey, number> = {};
    snap.docs.forEach((d) => {
      const data = d.data() as Partial<FirestoreSlotDoc>;
      nextCounts[d.id as SlotKey] = getEffectiveSlotState(data).bookedCount;
    });
    this.latestSlotCounts = nextCounts;
    return this.rebuildMergedState().slotOccupancy;
  }

  public async createBookingAtomic(input: CreateBookingInput): Promise<BookingRecord> {
    const now = input.submittedAt ?? new Date();
    if (isBookingDeadlinePassed(now)) {
      throw new Error('排課已於台灣時間 2027/01/20 23:59 截止，請洽官方 LINE@ 專人協助。');
    }

    const normalizedSlots = normalizeSelectedSlots(input.selectedSlots);
    const slotKeys = flattenSelectedSlots(normalizedSlots);
    if (slotKeys.length === 0) {
      throw new Error('請至少選擇一個上課時段');
    }

    const evaluation = evaluateBookingRules(normalizedSlots);
    const nowIso = now.toISOString();
    const bookingId = generateBookingId();

    const validLunchDates = input.needLunch
      ? input.lunchDates.filter((d) => evaluation.lunchEligibleDates.includes(d))
      : [];

    const giftActive = isAnniversaryGiftPeriod(now);
    const giftEligibility = getGiftEligibility(
      input.memberType,
      input.newMemberPlan,
      evaluation.isProjectPromoEligible,
    );
    const canClaimGift = giftActive && giftEligibility.eligible && input.anniversaryGiftClaimed;

    const record: BookingRecord = {
      id: bookingId,
      createdAt: nowIso,
      updatedAt: nowIso,
      studentName: input.studentName.trim(),
      parentName: input.parentName.trim(),
      phone: input.phone.trim(),
      goalGroups: [...input.goalGroups],
      memberType: input.memberType,
      newMemberPlan: input.memberType === 'new' ? input.newMemberPlan : null,
      selectedSlots: normalizedSlots,
      slotKeys,
      totalHours: evaluation.totalHours,
      selectedDaysCount: evaluation.selectedDaysCount,
      extendedHoursDates: evaluation.extendedHoursDates,
      lunchEligibleDates: evaluation.lunchEligibleDates,
      needLunch: validLunchDates.length > 0,
      lunchDates: validLunchDates,
      dietaryNotes: validLunchDates.length > 0 ? input.dietaryNotes.trim() : '',
      isProjectPromoEligible: evaluation.isProjectPromoEligible,
      projectPromoStreak: evaluation.projectPromoStreak,
      anniversaryGiftClaimed: canClaimGift,
      anniversaryGiftSummary: canClaimGift ? giftEligibility.giftTitle : '',
      shirtSize: canClaimGift ? input.shirtSize : '',
      dobokNote: canClaimGift && giftEligibility.includesDobok ? (input.dobokNote ?? '').trim() : '',
      adminStatus: 'pending',
      adminNote: '',
    };

    const db = this.getDb();

    await runTransaction(db, async (tx) => {
      // 1. Firestore Transaction 規範：所有讀取必須在任何寫入之前完成
      const slotRefs = slotKeys.map((key) => doc(db, FIRESTORE_COLLECTIONS.SLOTS, key));
      const slotSnaps = await Promise.all(slotRefs.map((ref) => tx.get(ref)));

      // 2. 嚴格檢查每一個時段人數是否 < 5
      const conflicting: SlotKey[] = [];
      const currentStates = slotSnaps.map((snap) =>
        getEffectiveSlotState(snap.exists() ? (snap.data() as Partial<FirestoreSlotDoc>) : undefined),
      );

      currentStates.forEach((slotState, idx) => {
        if (slotState.bookedCount >= BUSINESS_RULES.MAX_CAPACITY_PER_SLOT) {
          conflicting.push(slotKeys[idx]);
        }
      });

      if (conflicting.length > 0) {
        throw new SlotCapacityExceededError(conflicting);
      }

      // 3. 全部通過後原子寫入：同時遞增所有時段人數並建立預約單
      slotRefs.forEach((slotRef, idx) => {
        const key = slotKeys[idx];
        const { date, slotId } = parseSlotKey(key);
        const nextIds = [...currentStates[idx].bookingIds, bookingId];
        const nextDoc: FirestoreSlotDoc = {
          slotKey: key,
          date,
          slotId,
          bookedCount: nextIds.length,
          bookingIds: nextIds,
          updatedAt: nowIso,
        };
        tx.set(slotRef, nextDoc);
      });

      const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, bookingId);
      tx.set(bookingRef, record);
    });

    return record;
  }

  public async updateBookingAtomic(id: string, patch: UpdateBookingInput): Promise<BookingRecord> {
    const db = this.getDb();
    const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, id);

    const updatedRecord = await runTransaction(db, async (tx) => {
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists()) {
        throw new BookingNotFoundError(id);
      }

      const current = bookingSnap.data() as BookingRecord;
      const nextSlots = patch.selectedSlots
        ? normalizeSelectedSlots(patch.selectedSlots)
        : current.selectedSlots;
      const nextSlotKeys = flattenSelectedSlots(nextSlots);

      if (nextSlotKeys.length === 0) {
        throw new Error('預約至少須保留一個上課時段');
      }

      const oldKeySet = new Set<SlotKey>(current.slotKeys);
      const newKeySet = new Set<SlotKey>(nextSlotKeys);
      const removedKeys = current.slotKeys.filter((k) => !newKeySet.has(k));
      const addedKeys = nextSlotKeys.filter((k) => !oldKeySet.has(k));
      const affectedKeys = Array.from(new Set<SlotKey>([...removedKeys, ...addedKeys]));

      // 1. 讀取所有受影響時段（移除與新增）
      const slotRefs = affectedKeys.map((k) => doc(db, FIRESTORE_COLLECTIONS.SLOTS, k));
      const slotSnaps = await Promise.all(slotRefs.map((ref) => tx.get(ref)));
      const slotStateMap = new Map<SlotKey, { bookingIds: string[]; bookedCount: number }>();

      affectedKeys.forEach((key, idx) => {
        const snap = slotSnaps[idx];
        slotStateMap.set(
          key,
          getEffectiveSlotState(snap.exists() ? (snap.data() as Partial<FirestoreSlotDoc>) : undefined),
        );
      });

      // 2. 檢查所有新增時段是否會超過 5 人上限
      const conflicting: SlotKey[] = [];
      for (const key of addedKeys) {
        const slotState = slotStateMap.get(key) ?? { bookingIds: [], bookedCount: 0 };
        const alreadyInSlot = slotState.bookingIds.includes(id);
        if (!alreadyInSlot && slotState.bookedCount >= BUSINESS_RULES.MAX_CAPACITY_PER_SLOT) {
          conflicting.push(key);
        }
      }
      if (conflicting.length > 0) {
        throw new SlotCapacityExceededError(conflicting);
      }

      const evaluation = evaluateBookingRules(nextSlots);
      const nowIso = new Date().toISOString();
      const nextMemberType = patch.memberType ?? current.memberType;
      const nextNewPlan =
        nextMemberType === 'new'
          ? patch.newMemberPlan !== undefined
            ? patch.newMemberPlan
            : current.newMemberPlan
          : null;

      const nextNeedLunch = patch.needLunch ?? current.needLunch;
      const candidateLunchDates = patch.lunchDates ?? current.lunchDates;
      const validLunchDates = nextNeedLunch
        ? candidateLunchDates.filter((d) => evaluation.lunchEligibleDates.includes(d))
        : [];

      const giftEligibility = getGiftEligibility(
        nextMemberType,
        nextNewPlan,
        evaluation.isProjectPromoEligible,
      );
      const nextGiftClaimed =
        (patch.anniversaryGiftClaimed ?? current.anniversaryGiftClaimed) && giftEligibility.eligible;

      const updated: BookingRecord = {
        ...current,
        updatedAt: nowIso,
        studentName: patch.studentName !== undefined ? patch.studentName.trim() : current.studentName,
        parentName: patch.parentName !== undefined ? patch.parentName.trim() : current.parentName,
        phone: patch.phone !== undefined ? patch.phone.trim() : current.phone,
        goalGroups: patch.goalGroups !== undefined ? [...patch.goalGroups] : current.goalGroups,
        memberType: nextMemberType,
        newMemberPlan: nextNewPlan,
        selectedSlots: nextSlots,
        slotKeys: nextSlotKeys,
        totalHours: evaluation.totalHours,
        selectedDaysCount: evaluation.selectedDaysCount,
        extendedHoursDates: evaluation.extendedHoursDates,
        lunchEligibleDates: evaluation.lunchEligibleDates,
        needLunch: validLunchDates.length > 0,
        lunchDates: validLunchDates,
        dietaryNotes:
          validLunchDates.length > 0
            ? (patch.dietaryNotes !== undefined ? patch.dietaryNotes.trim() : current.dietaryNotes)
            : '',
        isProjectPromoEligible: evaluation.isProjectPromoEligible,
        projectPromoStreak: evaluation.projectPromoStreak,
        anniversaryGiftClaimed: nextGiftClaimed,
        anniversaryGiftSummary: nextGiftClaimed ? giftEligibility.giftTitle : '',
        shirtSize: nextGiftClaimed
          ? patch.shirtSize !== undefined
            ? patch.shirtSize
            : current.shirtSize
          : '',
        dobokNote:
          nextGiftClaimed && giftEligibility.includesDobok
            ? (patch.dobokNote !== undefined ? patch.dobokNote.trim() : current.dobokNote)
            : '',
        adminStatus: patch.adminStatus ?? current.adminStatus,
        adminNote: patch.adminNote !== undefined ? patch.adminNote.trim() : current.adminNote,
      };

      // 3. 原子寫入：釋放舊時段、佔用新時段、更新預約單
      for (const key of removedKeys) {
        const slotState = slotStateMap.get(key) ?? { bookingIds: [], bookedCount: 0 };
        const nextIds = slotState.bookingIds.filter((bid) => bid !== id);
        const { date, slotId } = parseSlotKey(key);
        tx.set(doc(db, FIRESTORE_COLLECTIONS.SLOTS, key), {
          slotKey: key,
          date,
          slotId,
          bookedCount: nextIds.length,
          bookingIds: nextIds,
          updatedAt: nowIso,
        } satisfies FirestoreSlotDoc);
      }

      for (const key of addedKeys) {
        const slotState = slotStateMap.get(key) ?? { bookingIds: [], bookedCount: 0 };
        const nextIds = slotState.bookingIds.includes(id)
          ? slotState.bookingIds
          : [...slotState.bookingIds, id];
        const { date, slotId } = parseSlotKey(key);
        tx.set(doc(db, FIRESTORE_COLLECTIONS.SLOTS, key), {
          slotKey: key,
          date,
          slotId,
          bookedCount: nextIds.length,
          bookingIds: nextIds,
          updatedAt: nowIso,
        } satisfies FirestoreSlotDoc);
      }

      tx.set(bookingRef, updated);
      return updated;
    });

    return updatedRecord;
  }

  public async deleteBookingAtomic(id: string): Promise<void> {
    const db = this.getDb();
    const bookingRef = doc(db, FIRESTORE_COLLECTIONS.BOOKINGS, id);

    await runTransaction(db, async (tx) => {
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists()) {
        throw new BookingNotFoundError(id);
      }

      const booking = bookingSnap.data() as BookingRecord;
      const slotRefs = booking.slotKeys.map((k) => doc(db, FIRESTORE_COLLECTIONS.SLOTS, k));
      const slotSnaps = await Promise.all(slotRefs.map((ref) => tx.get(ref)));
      const nowIso = new Date().toISOString();

      slotRefs.forEach((slotRef, idx) => {
        const snap = slotSnaps[idx];
        if (!snap.exists()) return;
        const key = booking.slotKeys[idx];
        const slotState = getEffectiveSlotState(snap.data() as Partial<FirestoreSlotDoc>);
        const nextIds = slotState.bookingIds.filter((bid) => bid !== id);
        const { date, slotId } = parseSlotKey(key);
        tx.set(slotRef, {
          slotKey: key,
          date,
          slotId,
          bookedCount: nextIds.length,
          bookingIds: nextIds,
          updatedAt: nowIso,
        } satisfies FirestoreSlotDoc);
      });

      tx.delete(bookingRef);
    });
  }
}
