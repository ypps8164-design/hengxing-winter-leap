import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Firestore } from 'firebase/firestore';
import { SlotCapacityExceededError } from './bookingRepository';

// In-memory transactional store simulating Firestore Transaction reads-before-writes semantics
const mockDbDocs = new Map<string, unknown>();

vi.mock('firebase/firestore', () => {
  return {
    collection: (_db: unknown, colName: string) => ({ colName }),
    doc: (_db: unknown, colName: string, docId: string) => ({
      path: `${colName}/${docId}`,
      id: docId,
      colName,
    }),
    getDocs: async (colRef: { colName: string }) => {
      const docs: Array<{ id: string; data: () => unknown }> = [];
      for (const [path, value] of mockDbDocs.entries()) {
        if (path.startsWith(`${colRef.colName}/`)) {
          docs.push({
            id: path.slice(colRef.colName.length + 1),
            data: () => structuredClone(value),
          });
        }
      }
      return { docs };
    },
    onSnapshot: () => () => {},
    runTransaction: async (
      _db: unknown,
      updateFn: (tx: {
        get: (ref: { path: string }) => Promise<{ exists: () => boolean; data: () => unknown }>;
        set: (ref: { path: string }, value: unknown) => void;
        delete: (ref: { path: string }) => void;
      }) => Promise<unknown>,
    ) => {
      let hasWritten = false;
      const pendingOps: Array<() => void> = [];

      const tx = {
        get: async (ref: { path: string }) => {
          if (hasWritten) {
            throw new Error('Firestore transactions require all reads to be executed before all writes.');
          }
          const exists = mockDbDocs.has(ref.path);
          const data = exists ? structuredClone(mockDbDocs.get(ref.path)) : undefined;
          return {
            exists: () => exists,
            data: () => data,
          };
        },
        set: (ref: { path: string }, value: unknown) => {
          hasWritten = true;
          const cloned = structuredClone(value);
          pendingOps.push(() => mockDbDocs.set(ref.path, cloned));
        },
        delete: (ref: { path: string }) => {
          hasWritten = true;
          pendingOps.push(() => mockDbDocs.delete(ref.path));
        },
      };

      const result = await updateFn(tx);
      // Commit atomically only if updateFn succeeded without throwing
      for (const op of pendingOps) {
        op();
      }
      return result;
    },
  };
});

import { FIRESTORE_COLLECTIONS, FirestoreBookingRepository } from './firestoreBookingRepository';

describe('FirestoreBookingRepository (runTransaction anti-oversell)', () => {
  beforeEach(() => {
    mockDbDocs.clear();
  });

  it('prevents overselling past 5 per slot, enforces reads-before-writes, and releases slots on update/delete', async () => {
    const repo = new FirestoreBookingRepository({} as Firestore);
    const createdIds: string[] = [];

    for (let i = 1; i <= 5; i += 1) {
      const rec = await repo.createBookingAtomic({
        studentName: `學員${i}`,
        parentName: `家長${i}`,
        phone: `0911-000-00${i}`,
        goalGroups: ['3/12-14 草莓盃備戰'],
        memberType: 'existing',
        newMemberPlan: null,
        selectedSlots: { '2027-01-21': ['10:00-11:00'] },
        needLunch: false,
        lunchDates: [],
        dietaryNotes: '',
        anniversaryGiftClaimed: false,
        shirtSize: '',
        submittedAt: new Date('2027-01-05T10:00:00+08:00'),
      });
      createdIds.push(rec.id);
    }

    // 6th student requesting both an open slot (11:00) and the full slot (10:00) must fail atomically!
    await expect(
      repo.createBookingAtomic({
        studentName: '學員6',
        parentName: '家長6',
        phone: '0911-000-006',
        goalGroups: ['寒假深度陪伴'],
        memberType: 'new',
        newMemberPlan: 'plan_10h',
        selectedSlots: { '2027-01-21': ['10:00-11:00', '11:00-12:00'] },
        needLunch: false,
        lunchDates: [],
        dietaryNotes: '',
        anniversaryGiftClaimed: true,
        shirtSize: 'M',
        submittedAt: new Date('2027-01-05T10:00:00+08:00'),
      }),
    ).rejects.toThrow(SlotCapacityExceededError);

    // Ensure 11:00-12:00 was NOT partially written when transaction rolled back
    expect(mockDbDocs.has(`${FIRESTORE_COLLECTIONS.SLOTS}/2027-01-21_11:00-12:00`)).toBe(false);

    // Update student 1 from 10:00-11:00 to 11:00-12:00 -> releases 10:00 (now 4/5) and claims 11:00 (now 1/5)
    await repo.updateBookingAtomic(createdIds[0], {
      selectedSlots: { '2027-01-21': ['11:00-12:00'] },
    });
    const occAfterUpdate = await repo.getSlotOccupancy();
    expect(occAfterUpdate['2027-01-21_10:00-11:00']).toBe(4);
    expect(occAfterUpdate['2027-01-21_11:00-12:00']).toBe(1);

    // Delete student 1 -> releases 11:00 (now 0/5)
    await repo.deleteBookingAtomic(createdIds[0]);
    const occAfterDelete = await repo.getSlotOccupancy();
    expect(occAfterDelete['2027-01-21_11:00-12:00']).toBe(0);
  });

  it('rejects booking submissions after strict Taiwan time 2027/01/20 23:59:59.999 UTC+8', async () => {
    const repo = new FirestoreBookingRepository({} as Firestore);
    await expect(
      repo.createBookingAtomic({
        studentName: '逾時學員',
        parentName: '家長',
        phone: '0912-345-678',
        goalGroups: ['寒假深度陪伴'],
        memberType: 'existing',
        newMemberPlan: null,
        selectedSlots: { '2027-01-21': ['10:00-11:00'] },
        needLunch: false,
        lunchDates: [],
        dietaryNotes: '',
        anniversaryGiftClaimed: false,
        shirtSize: '',
        submittedAt: new Date('2027-01-20T16:00:00.000Z'), // 2027-01-21 00:00:00 UTC+8
      }),
    ).rejects.toThrow('截止');
  });
});
