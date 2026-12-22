import { describe, expect, it } from 'vitest';
import type { BookingFormValues } from '../components/BookingForm';
import {
  clearBookingDraft,
  hasDraftContent,
  loadBookingDraft,
  pruneFullSlotsFromSelection,
  saveBookingDraft,
} from './bookingDraftStorage';

const EMPTY_FORM: BookingFormValues = {
  studentName: '',
  parentName: '',
  phone: '',
  goalGroups: [],
  memberType: 'existing',
  newMemberPlan: null,
  needLunch: false,
  lunchDates: [],
  dietaryNotes: '',
  anniversaryGiftClaimed: true,
  shirtSize: '',
  dobokNote: '',
};

describe('bookingDraftStorage', () => {
  it('prunes newly full (5/5) slots while preserving remaining draft selections', () => {
    const result = pruneFullSlotsFromSelection(
      {
        '2027-01-21': ['10:00-11:00', '11:00-12:00'],
        '2027-01-22': ['14:00-15:00'],
      },
      {
        '2027-01-21_10:00-11:00': 5, // became full while away
        '2027-01-21_11:00-12:00': 4, // still 1 spot left
        '2027-01-22_14:00-15:00': 2,
      },
    );

    expect(result.removedKeys).toEqual(['2027-01-21_10:00-11:00']);
    expect(result.cleanedSlots).toEqual({
      '2027-01-21': ['11:00-12:00'],
      '2027-01-22': ['14:00-15:00'],
    });
  });

  it('detects whether draft has user content and persists/restores/clears cleanly', () => {
    expect(hasDraftContent({}, EMPTY_FORM)).toBe(false);
    expect(hasDraftContent({ '2027-01-21': ['10:00-11:00'] }, EMPTY_FORM)).toBe(true);

    const backingStore = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => backingStore.get(k) ?? null,
      setItem: (k: string, v: string) => {
        backingStore.set(k, v);
      },
      removeItem: (k: string) => {
        backingStore.delete(k);
      },
    };
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: mockStorage },
      configurable: true,
    });

    const key = 'test_draft_key';
    saveBookingDraft(
      {
        selectedSlots: { '2027-01-22': ['13:00-14:00', '12:00-13:00', '11:00-12:00'] },
        activeDate: '2027-01-22',
        formValues: { ...EMPTY_FORM, studentName: '王小星' },
        updatedAt: '2026-12-28T00:00:00.000Z',
      },
      key,
    );

    const restored = loadBookingDraft(EMPTY_FORM, key);
    expect(restored).not.toBeNull();
    expect(restored?.activeDate).toBe('2027-01-22');
    expect(restored?.selectedSlots['2027-01-22']).toEqual(['11:00-12:00', '13:00-14:00']);
    expect(restored?.formValues.studentName).toBe('王小星');

    clearBookingDraft(key);
    expect(loadBookingDraft(EMPTY_FORM, key)).toBeNull();
  });
});
