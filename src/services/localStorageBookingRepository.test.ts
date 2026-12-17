import { describe, expect, it } from 'vitest';
import { SlotCapacityExceededError } from './bookingRepository';
import { LocalStorageBookingRepository } from './localStorageBookingRepository';

describe('LocalStorageBookingRepository', () => {
  it('enforces strict 5-person capacity cap per slot and releases on delete/update', async () => {
    const repo = new LocalStorageBookingRepository('test_winter_2027_cap');
    const slotSelection = { '2027-01-21': ['10:00-11:00'] };

    const createdIds: string[] = [];
    for (let i = 1; i <= 5; i += 1) {
      const rec = await repo.createBookingAtomic({
        studentName: `學員${i}`,
        parentName: `家長${i}`,
        phone: `0900-000-00${i}`,
        goalGroups: ['寒假深度陪伴'],
        memberType: 'existing',
        newMemberPlan: null,
        selectedSlots: slotSelection,
        needLunch: false,
        lunchDates: [],
        dietaryNotes: '',
        anniversaryGiftClaimed: false,
        shirtSize: '',
      });
      createdIds.push(rec.id);
    }

    // 6th booking on the same slot must fail with SlotCapacityExceededError
    await expect(
      repo.createBookingAtomic({
        studentName: '學員6',
        parentName: '家長6',
        phone: '0900-000-006',
        goalGroups: ['寒假深度陪伴'],
        memberType: 'existing',
        newMemberPlan: null,
        selectedSlots: slotSelection,
        needLunch: false,
        lunchDates: [],
        dietaryNotes: '',
        anniversaryGiftClaimed: false,
        shirtSize: '',
      }),
    ).rejects.toThrow(SlotCapacityExceededError);

    // Deleting 1 booking immediately releases capacity
    await repo.deleteBookingAtomic(createdIds[0]);
    const occupancyAfterDelete = await repo.getSlotOccupancy();
    expect(occupancyAfterDelete['2027-01-21_10:00-11:00']).toBe(4);

    // Now the 6th student can book
    const sixth = await repo.createBookingAtomic({
      studentName: '學員6',
      parentName: '家長6',
      phone: '0900-000-006',
      goalGroups: ['3/12-14 草莓盃備戰'],
      memberType: 'new',
      newMemberPlan: 'plan_10h',
      selectedSlots: slotSelection,
      needLunch: false,
      lunchDates: [],
      dietaryNotes: '',
      anniversaryGiftClaimed: true,
      shirtSize: 'L',
      submittedAt: new Date('2027-01-05T12:00:00+08:00'),
    });
    expect(sixth.anniversaryGiftClaimed).toBe(true);
    expect(sixth.shirtSize).toBe('L');

    // Updating a booking to remove 10:00-11:00 and move to 11:00-12:00 updates occupancy atomically
    await repo.updateBookingAtomic(sixth.id, {
      selectedSlots: { '2027-01-21': ['11:00-12:00'] },
    });
    const occAfterUpdate = await repo.getSlotOccupancy();
    expect(occAfterUpdate['2027-01-21_10:00-11:00']).toBe(4);
    expect(occAfterUpdate['2027-01-21_11:00-12:00']).toBe(1);
  });
});
