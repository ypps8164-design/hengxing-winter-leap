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
} from '../utils/bookingRules';
import {
  BookingNotFoundError,
  buildStoreState,
  SlotCapacityExceededError,
  type IBookingRepository,
} from './bookingRepository';
import { DEMO_BOOKING_INPUTS } from './demoSeedData';

const STORAGE_KEY = 'hengxing_winter_leap_2027_bookings_v1';
const BROADCAST_CHANNEL_NAME = 'hengxing_winter_leap_2027_sync';

function generateBookingId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  const tsPart = String(Date.now()).slice(-4);
  return `HX27-${tsPart}${suffix}`;
}

export class LocalStorageBookingRepository implements IBookingRepository {
  public readonly providerName = 'local' as const;

  private readonly storageKey: string;
  private readonly listeners = new Set<(state: BookingStoreState) => void>();
  private channel: BroadcastChannel | null = null;
  private memoryFallback: BookingRecord[] = [];

  constructor(storageKey: string = STORAGE_KEY) {
    this.storageKey = storageKey;
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', this.handleStorageEvent);
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          this.channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
          this.channel.onmessage = () => {
            this.notifyListeners();
          };
        } catch {
          this.channel = null;
        }
      }
    }
  }

  private handleStorageEvent = (event: StorageEvent): void => {
    if (event.key === this.storageKey) {
      this.notifyListeners();
    }
  };

  private readBookings(): BookingRecord[] {
    if (typeof window === 'undefined' || !window.localStorage) {
      return [...this.memoryFallback];
    }
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as BookingRecord[]) : [];
    } catch {
      return [];
    }
  }

  private writeBookings(bookings: BookingRecord[]): void {
    if (typeof window === 'undefined' || !window.localStorage) {
      this.memoryFallback = [...bookings];
    } else {
      window.localStorage.setItem(this.storageKey, JSON.stringify(bookings));
    }
    this.notifyListeners();
    try {
      this.channel?.postMessage({ type: 'updated', ts: Date.now() });
    } catch {
      // Ignore broadcast failures in restricted WebViews
    }
  }

  private notifyListeners(): void {
    const state = this.getStateSnapshot();
    for (const listener of this.listeners) {
      listener(state);
    }
  }

  public getStateSnapshot(): BookingStoreState {
    return buildStoreState(this.readBookings());
  }

  public subscribeState(listener: (state: BookingStoreState) => void): () => void {
    this.listeners.add(listener);
    listener(this.getStateSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async getAllBookings(): Promise<BookingRecord[]> {
    return this.getStateSnapshot().bookings;
  }

  public async getSlotOccupancy(): Promise<Record<SlotKey, number>> {
    return this.getStateSnapshot().slotOccupancy;
  }

  public async createBookingAtomic(input: CreateBookingInput): Promise<BookingRecord> {
    const now = input.submittedAt ?? new Date();
    if (isBookingDeadlinePassed(now)) {
      throw new Error('排課已於台灣時間 2027/01/20 23:59 截止，請洽官方 LINE@ 專人協助。');
    }

    const existing = this.readBookings();
    const state = buildStoreState(existing);

    const normalizedSlots = normalizeSelectedSlots(input.selectedSlots);
    const slotKeys = flattenSelectedSlots(normalizedSlots);
    if (slotKeys.length === 0) {
      throw new Error('請至少選擇一個上課時段');
    }

    // 嚴格防超賣檢核（對應 Firestore runTransaction 內之容量檢查）
    const conflicting: SlotKey[] = [];
    for (const key of slotKeys) {
      const currentCount = state.slotOccupancy[key] ?? 0;
      if (currentCount >= BUSINESS_RULES.MAX_CAPACITY_PER_SLOT) {
        conflicting.push(key);
      }
    }
    if (conflicting.length > 0) {
      throw new SlotCapacityExceededError(conflicting);
    }

    const evaluation = evaluateBookingRules(normalizedSlots);
    const nowIso = now.toISOString();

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
      id: generateBookingId(),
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

    this.writeBookings([record, ...existing]);
    return record;
  }

  public async updateBookingAtomic(id: string, patch: UpdateBookingInput): Promise<BookingRecord> {
    const existing = this.readBookings();
    const targetIndex = existing.findIndex((b) => b.id === id);
    if (targetIndex === -1) {
      throw new BookingNotFoundError(id);
    }

    const current = existing[targetIndex];
    const nextSlots = patch.selectedSlots
      ? normalizeSelectedSlots(patch.selectedSlots)
      : current.selectedSlots;
    const nextSlotKeys = flattenSelectedSlots(nextSlots);

    if (nextSlotKeys.length === 0) {
      throw new Error('預約至少須保留一個上課時段');
    }

    // 計算排除此筆原預約後之各時段容量，確認新增的時段不會超賣
    const others = existing.filter((b) => b.id !== id);
    const othersState = buildStoreState(others);
    const conflicting: SlotKey[] = [];
    for (const key of nextSlotKeys) {
      if ((othersState.slotOccupancy[key] ?? 0) >= BUSINESS_RULES.MAX_CAPACITY_PER_SLOT) {
        conflicting.push(key);
      }
    }
    if (conflicting.length > 0) {
      throw new SlotCapacityExceededError(conflicting);
    }

    const evaluation = evaluateBookingRules(nextSlots);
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
      updatedAt: new Date().toISOString(),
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

    const nextList = [...existing];
    nextList[targetIndex] = updated;
    this.writeBookings(nextList);
    return updated;
  }

  public async deleteBookingAtomic(id: string): Promise<void> {
    const existing = this.readBookings();
    const filtered = existing.filter((b) => b.id !== id);
    if (filtered.length === existing.length) {
      throw new BookingNotFoundError(id);
    }
    this.writeBookings(filtered);
  }

  public async seedDemoBookings(): Promise<void> {
    this.writeBookings([]);
    for (const demo of DEMO_BOOKING_INPUTS) {
      await this.createBookingAtomic({
        ...demo,
        submittedAt: new Date('2026-12-28T10:00:00+08:00'),
      });
    }
  }

  public async clearAllBookings(): Promise<void> {
    this.writeBookings([]);
  }
}
