import type { BookingFormValues } from '../components/BookingForm';
import { BUSINESS_RULES, CAMP_DATES } from '../config/campConfig';
import type { SelectedSlotsByDate, SlotKey } from '../types/booking';
import { isValidCampDate, makeSlotKey, normalizeSelectedSlots } from './bookingRules';

export const BOOKING_DRAFT_STORAGE_KEY = 'hengxing_winter_leap_2027_parent_draft_v1';

export interface BookingDraft {
  selectedSlots: SelectedSlotsByDate;
  activeDate: string;
  formValues: BookingFormValues;
  updatedAt: string;
}

export function hasDraftContent(
  selectedSlots: SelectedSlotsByDate,
  formValues: BookingFormValues,
): boolean {
  const hasSlots = Object.values(selectedSlots).some((slots) => slots.length > 0);
  if (hasSlots) return true;
  return Boolean(
    formValues.studentName.trim() ||
      formValues.parentName.trim() ||
      formValues.phone.trim() ||
      formValues.goalGroups.length > 0 ||
      formValues.dietaryNotes.trim() ||
      formValues.shirtSize ||
      formValues.dobokNote.trim(),
  );
}

export function loadBookingDraft(
  fallbackFormValues: BookingFormValues,
  storageKey: string = BOOKING_DRAFT_STORAGE_KEY,
): BookingDraft | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BookingDraft>;
    if (!parsed || typeof parsed !== 'object') return null;

    const normalizedSlots = normalizeSelectedSlots(parsed.selectedSlots ?? {});
    const activeDate =
      typeof parsed.activeDate === 'string' && isValidCampDate(parsed.activeDate)
        ? parsed.activeDate
        : CAMP_DATES[0].date;

    const mergedForm: BookingFormValues = {
      ...fallbackFormValues,
      ...(parsed.formValues ?? {}),
      goalGroups: Array.isArray(parsed.formValues?.goalGroups)
        ? Array.from(
            new Set(
              parsed.formValues.goalGroups.map((g) =>
                (g as string) === '3/14 草莓盃備戰' ? '3/12-14 草莓盃備戰' : g,
              ),
            ),
          )
        : fallbackFormValues.goalGroups,
      lunchDates: Array.isArray(parsed.formValues?.lunchDates)
        ? parsed.formValues.lunchDates
        : fallbackFormValues.lunchDates,
    };

    if (!hasDraftContent(normalizedSlots, mergedForm)) {
      return null;
    }

    return {
      selectedSlots: normalizedSlots,
      activeDate,
      formValues: mergedForm,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveBookingDraft(
  draft: BookingDraft,
  storageKey: string = BOOKING_DRAFT_STORAGE_KEY,
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (!hasDraftContent(draft.selectedSlots, draft.formValues)) {
      window.localStorage.removeItem(storageKey);
      return;
    }
    window.localStorage.setItem(storageKey, JSON.stringify(draft));
  } catch {
    // Ignore storage quota or restricted private-mode errors in mobile WebViews
  }
}

export function clearBookingDraft(storageKey: string = BOOKING_DRAFT_STORAGE_KEY): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // Ignore
  }
}

/**
 * 若家長跳轉外部連結查詢時數期間，草稿中某些時段已被他人搶滿（5/5），
 * 自動剔除已額滿時段並回傳清單供畫面友善提示，其餘草稿完整保留。
 */
export function pruneFullSlotsFromSelection(
  selectedSlots: SelectedSlotsByDate,
  slotOccupancy: Record<SlotKey, number>,
): { cleanedSlots: SelectedSlotsByDate; removedKeys: SlotKey[] } {
  const cleanedSlots: SelectedSlotsByDate = {};
  const removedKeys: SlotKey[] = [];

  for (const [date, slots] of Object.entries(selectedSlots)) {
    const kept: string[] = [];
    for (const slotId of slots) {
      const key = makeSlotKey(date, slotId);
      const count = slotOccupancy[key] ?? 0;
      if (count >= BUSINESS_RULES.MAX_CAPACITY_PER_SLOT) {
        removedKeys.push(key);
      } else {
        kept.push(slotId);
      }
    }
    if (kept.length > 0) {
      cleanedSlots[date] = kept;
    }
  }

  return { cleanedSlots, removedKeys };
}
