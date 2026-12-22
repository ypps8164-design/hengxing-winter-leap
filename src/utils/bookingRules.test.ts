import { describe, expect, it } from 'vitest';
import type { BookingRecord } from '../types/booking';
import {
  evaluateBookingRules,
  exportBookingsToCsv,
  formatCompactTimeRanges,
  formatLineReportText,
  getGiftEligibility,
  isAnniversaryGiftPeriod,
  isBookingDeadlinePassed,
} from './bookingRules';

describe('bookingRules', () => {
  it('Rule A: triggers extended hours on >= 4H per day (inclusive), not on 3H', () => {
    const res = evaluateBookingRules({
      '2027-01-21': ['10:00-11:00', '11:00-12:00', '13:00-14:00'], // 3H
      '2027-01-22': ['10:00-11:00', '11:00-12:00', '13:00-14:00', '14:00-15:00'], // 4H
    });

    expect(res.totalHours).toBe(7);
    expect(res.selectedDaysCount).toBe(2);
    expect(res.extendedHoursDates).toEqual(['2027-01-22']);
  });

  it('Rule B: excludes 12:00-13:00 from billable hours and triggers lunch eligibility when spanning morning and afternoon', () => {
    const res = evaluateBookingRules({
      '2027-01-21': ['10:00-11:00', '11:00-12:00'], // morning only -> 2H, no lunch
      '2027-01-22': ['12:00-13:00'], // lunch break only -> stripped, 0H, no lunch
      '2027-01-23': ['11:00-12:00', '12:00-13:00', '13:00-14:00'], // morning + afternoon -> 2H (12-13 ignored!), lunch eligible!
      '2027-01-24': ['13:00-14:00', '14:00-15:00'], // afternoon only -> 2H, no lunch
    });

    expect(res.totalHours).toBe(6);
    expect(res.hoursByDate['2027-01-22']).toBe(0);
    expect(res.hoursByDate['2027-01-23']).toBe(2);
    expect(res.lunchEligibleDates).toEqual(['2027-01-23']);
  });

  it('Rule C: triggers project promo on >= 5 consecutive days with >= 4H each day (excluding lunch break)', () => {
    const fourSlots = ['10:00-11:00', '11:00-12:00', '13:00-14:00', '14:00-15:00'];

    // 4 consecutive days -> not eligible
    const fourDays = evaluateBookingRules({
      '2027-01-21': fourSlots,
      '2027-01-22': fourSlots,
      '2027-01-23': fourSlots,
      '2027-01-24': fourSlots,
    });
    expect(fourDays.isProjectPromoEligible).toBe(false);

    // 5 consecutive days -> eligible!
    const fiveDays = evaluateBookingRules({
      '2027-01-21': fourSlots,
      '2027-01-22': fourSlots,
      '2027-01-23': fourSlots,
      '2027-01-24': fourSlots,
      '2027-01-25': fourSlots,
    });
    expect(fiveDays.isProjectPromoEligible).toBe(true);
    expect(fiveDays.projectPromoStreak).toEqual({
      startDate: '2027-01-21',
      endDate: '2027-01-25',
      days: 5,
    });

    // 5 non-consecutive days (gap on 1/23) -> not eligible
    const gappedDays = evaluateBookingRules({
      '2027-01-21': fourSlots,
      '2027-01-22': fourSlots,
      '2027-01-24': fourSlots,
      '2027-01-25': fourSlots,
      '2027-01-26': fourSlots,
    });
    expect(gappedDays.isProjectPromoEligible).toBe(false);
  });

  it('strictly locks Taiwan time (UTC+8) deadlines for anniversary gift (1/10) and booking cutoff (1/20)', () => {
    // 2027-01-10 23:59:59.999 UTC+8 == 2027-01-10 15:59:59.999Z == 2027-01-10 07:59:59.999-08:00
    expect(isAnniversaryGiftPeriod(new Date('2027-01-10T23:59:59.999+08:00'))).toBe(true);
    expect(isAnniversaryGiftPeriod(new Date('2027-01-10T15:59:59.999Z'))).toBe(true);
    expect(isAnniversaryGiftPeriod(new Date('2027-01-10T07:59:59.999-08:00'))).toBe(true);

    // 1ms later -> 2027-01-11 00:00:00.000 UTC+8 -> expired even if US local date is still Jan 10!
    expect(isAnniversaryGiftPeriod(new Date('2027-01-11T00:00:00.000+08:00'))).toBe(false);
    expect(isAnniversaryGiftPeriod(new Date('2027-01-10T16:00:00.000Z'))).toBe(false);
    expect(isAnniversaryGiftPeriod(new Date('2027-01-10T08:00:00.000-08:00'))).toBe(false);

    // 2027-01-20 23:59:59.999 UTC+8 == 2027-01-20 15:59:59.999Z
    expect(isBookingDeadlinePassed(new Date('2027-01-20T23:59:59.999+08:00'))).toBe(false);
    expect(isBookingDeadlinePassed(new Date('2027-01-20T15:59:59.999Z'))).toBe(false);
    expect(isBookingDeadlinePassed(new Date('2027-01-21T00:00:00.000+08:00'))).toBe(true);
    expect(isBookingDeadlinePassed(new Date('2027-01-20T16:00:00.000Z'))).toBe(true);
  });

  it('determines gift eligibility correctly across member types and project promo', () => {
    expect(getGiftEligibility('new', 'plan_10h', false)).toMatchObject({
      eligible: true,
      includesDobok: false,
    });
    expect(getGiftEligibility('new', 'plan_30h', false)).toMatchObject({
      eligible: true,
      includesDobok: true,
    });
    expect(getGiftEligibility('existing', null, false).eligible).toBe(false);
    expect(getGiftEligibility('existing', null, true).eligible).toBe(true);
  });

  it('formats compact time ranges and UTF-8 BOM CSV cleanly', () => {
    expect(
      formatCompactTimeRanges(['10:00-11:00', '11:00-12:00', '13:00-14:00', '14:00-15:00']),
    ).toBe('10:00–12:00、13:00–15:00');

    const mockRecord: BookingRecord = {
      id: 'HX27-TEST',
      createdAt: '2026-12-28T02:00:00.000Z',
      updatedAt: '2026-12-28T02:00:00.000Z',
      studentName: '林小明',
      parentName: '林媽媽',
      phone: '0912-000-111',
      goalGroups: ['3/12-14 草莓盃備戰'],
      memberType: 'new',
      newMemberPlan: 'plan_30h',
      selectedSlots: {
        '2027-01-21': ['11:00-12:00', '13:00-14:00'],
      },
      slotKeys: ['2027-01-21_11:00-12:00', '2027-01-21_13:00-14:00'],
      totalHours: 2,
      selectedDaysCount: 1,
      extendedHoursDates: [],
      lunchEligibleDates: ['2027-01-21'],
      needLunch: true,
      lunchDates: ['2027-01-21'],
      dietaryNotes: '不吃牛, "微辣"',
      isProjectPromoEligible: false,
      projectPromoStreak: null,
      anniversaryGiftClaimed: true,
      anniversaryGiftSummary: '標準道服 ＋ 週年慶限定短 T',
      shirtSize: 'M',
      dobokNote: '145cm',
      adminStatus: 'pending',
      adminNote: '',
    };

    const lineText = formatLineReportText(mockRecord);
    expect(lineText).toContain('林小明');
    expect(lineText).toContain('11:00–12:00、13:00–14:00（2H）');
    expect(lineText).toContain('12:00–13:00 用餐時間不扣時數，另收餐費');
    expect(lineText).toContain('短 T 尺寸：M');

    const csv = exportBookingsToCsv([mockRecord]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"不吃牛, ""微辣"""');
  });
});
