import { useMemo, useState } from 'react';
import {
  BUSINESS_RULES,
  CAMP_DATES,
  GOAL_GROUPS,
  NEW_MEMBER_PLANS,
  SHIRT_SIZES,
  TIME_SLOTS,
} from '../../config/campConfig';
import type {
  AdminFollowUpStatus,
  BookingRecord,
  GoalGroup,
  MemberType,
  NewMemberPlanId,
  SelectedSlotsByDate,
  ShirtSize,
  SlotKey,
  UpdateBookingInput,
} from '../../types/booking';
import {
  evaluateBookingRules,
  formatDateWithWeekday,
  makeSlotKey,
} from '../../utils/bookingRules';
import { CheckIcon, XIcon } from '../Icons';

interface EditBookingModalProps {
  booking: BookingRecord;
  allBookings: BookingRecord[];
  onSave: (id: string, patch: UpdateBookingInput) => Promise<void>;
  onClose: () => void;
}

export function EditBookingModal({
  booking,
  allBookings,
  onSave,
  onClose,
}: EditBookingModalProps) {
  const [studentName, setStudentName] = useState(booking.studentName);
  const [parentName, setParentName] = useState(booking.parentName);
  const [phone, setPhone] = useState(booking.phone);
  const [goalGroups, setGoalGroups] = useState<GoalGroup[]>(booking.goalGroups);
  const [memberType, setMemberType] = useState<MemberType>(booking.memberType);
  const [newMemberPlan, setNewMemberPlan] = useState<NewMemberPlanId | null>(booking.newMemberPlan);
  const [selectedSlots, setSelectedSlots] = useState<SelectedSlotsByDate>(booking.selectedSlots);
  const [activeDate, setActiveDate] = useState<string>(
    Object.keys(booking.selectedSlots)[0] || CAMP_DATES[0].date,
  );
  const [needLunch, setNeedLunch] = useState(booking.needLunch);
  const [lunchDates, setLunchDates] = useState<string[]>(booking.lunchDates);
  const [dietaryNotes, setDietaryNotes] = useState(booking.dietaryNotes);
  const [anniversaryGiftClaimed, setAnniversaryGiftClaimed] = useState(
    booking.anniversaryGiftClaimed,
  );
  const [shirtSize, setShirtSize] = useState<ShirtSize | ''>(booking.shirtSize);
  const [dobokNote, setDobokNote] = useState(booking.dobokNote);
  const [adminStatus, setAdminStatus] = useState<AdminFollowUpStatus>(booking.adminStatus);
  const [adminNote, setAdminNote] = useState(booking.adminNote);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // 計算排除此筆原預約後之其他學員佔位數
  const otherOccupancy = useMemo(() => {
    const map: Record<SlotKey, number> = {};
    for (const b of allBookings) {
      if (b.id === booking.id) continue;
      for (const k of b.slotKeys) {
        map[k] = (map[k] ?? 0) + 1;
      }
    }
    return map;
  }, [allBookings, booking.id]);

  const evaluation = useMemo(() => evaluateBookingRules(selectedSlots), [selectedSlots]);

  const toggleSlot = (date: string, slotId: string) => {
    setSelectedSlots((prev) => {
      const current = prev[date] ?? [];
      const exists = current.includes(slotId);
      const nextDay = exists ? current.filter((id) => id !== slotId) : [...current, slotId];
      if (nextDay.length === 0) {
        const clone = { ...prev };
        delete clone[date];
        return clone;
      }
      return { ...prev, [date]: nextDay };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!studentName.trim() || !parentName.trim() || !phone.trim()) {
      setError('學員姓名、家長稱呼與聯絡電話不可為空。');
      return;
    }
    if (evaluation.totalHours === 0) {
      setError('至少須保留一個上課時段；若欲取消整筆請使用刪除功能。');
      return;
    }

    const validLunchDates = needLunch
      ? (lunchDates.length > 0 ? lunchDates : evaluation.lunchEligibleDates).filter((d) =>
          evaluation.lunchEligibleDates.includes(d),
        )
      : [];

    setSaving(true);
    try {
      await onSave(booking.id, {
        studentName,
        parentName,
        phone,
        goalGroups,
        memberType,
        newMemberPlan: memberType === 'new' ? newMemberPlan : null,
        selectedSlots,
        needLunch: validLunchDates.length > 0,
        lunchDates: validLunchDates,
        dietaryNotes,
        anniversaryGiftClaimed,
        shirtSize,
        dobokNote,
        adminStatus,
        adminNote,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '儲存修改失敗');
    } finally {
      setSaving(false);
    }
  };

  const activeDaySlots = selectedSlots[activeDate] ?? [];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="修改預約資料" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="section-title" style={{ fontSize: 17 }}>
              修改預約｜{booking.studentName}
            </h3>
            <div className="field-hint">編號：{booking.id}（目前共 {evaluation.totalHours} 小時）</div>
          </div>
          <button type="button" className="icon-close-btn" aria-label="關閉" onClick={onClose}>
            <XIcon size={18} />
          </button>
        </div>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSave} className="form-stack" style={{ gap: 13 }}>
          <div className="choice-grid choice-grid--2col">
            <div className="field-group">
              <label className="field-label" htmlFor="edit-student">學員姓名</label>
              <input
                id="edit-student"
                className="text-input"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="edit-parent">家長稱呼</label>
              <input
                id="edit-parent"
                className="text-input"
                value={parentName}
                onChange={(e) => setParentName(e.target.value)}
              />
            </div>
          </div>

          <div className="choice-grid choice-grid--2col">
            <div className="field-group">
              <label className="field-label" htmlFor="edit-phone">聯絡電話</label>
              <input
                id="edit-phone"
                className="text-input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="edit-status">核對狀態</label>
              <select
                id="edit-status"
                className="text-input"
                value={adminStatus}
                onChange={(e) => setAdminStatus(e.target.value as AdminFollowUpStatus)}
              >
                <option value="pending">待處理</option>
                <option value="confirmed">已核對／已報價</option>
              </select>
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">目標分組</span>
            <div className="chip-group">
              {GOAL_GROUPS.map((g) => {
                const selected = goalGroups.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    className={`chip-toggle ${selected ? 'chip-toggle--selected' : ''}`}
                    style={{ minHeight: 38, padding: '5px 10px', fontSize: 12.5 }}
                    onClick={() =>
                      setGoalGroups((prev) =>
                        prev.includes(g) ? prev.filter((item) => item !== g) : [...prev, g],
                      )
                    }
                  >
                    {selected && <CheckIcon size={13} />}
                    <span>{g}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="choice-grid choice-grid--2col">
            <div className="field-group">
              <label className="field-label" htmlFor="edit-member-type">身分</label>
              <select
                id="edit-member-type"
                className="text-input"
                value={memberType}
                onChange={(e) => {
                  const val = e.target.value as MemberType;
                  setMemberType(val);
                  if (val === 'existing') setNewMemberPlan(null);
                  else if (!newMemberPlan) setNewMemberPlan('plan_10h');
                }}
              >
                <option value="existing">舊會員</option>
                <option value="new">新生／需儲值</option>
              </select>
            </div>
            {memberType === 'new' && (
              <div className="field-group">
                <label className="field-label" htmlFor="edit-plan">儲值方案</label>
                <select
                  id="edit-plan"
                  className="text-input"
                  value={newMemberPlan ?? 'plan_10h'}
                  onChange={(e) => setNewMemberPlan(e.target.value as NewMemberPlanId)}
                >
                  {NEW_MEMBER_PLANS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}（{p.priceText}）
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* 調整時段（含防超賣即時名額） */}
          <div className="conditional-panel">
            <span className="field-label" style={{ fontSize: 13.5 }}>
              調整排課時段（共 {evaluation.totalHours}H／{evaluation.selectedDaysCount} 天）
            </span>
            <div className="date-tabs-scroll" style={{ marginBottom: 4 }}>
              {CAMP_DATES.map((d) => {
                const count = selectedSlots[d.date]?.length ?? 0;
                return (
                  <button
                    key={d.date}
                    type="button"
                    className={`date-tab ${activeDate === d.date ? 'date-tab--active' : ''} ${
                      count > 0 ? 'date-tab--has-selection' : ''
                    }`}
                    style={{ minWidth: 56, minHeight: 54, padding: '5px 6px' }}
                    onClick={() => setActiveDate(d.date)}
                  >
                    <span className="date-tab-date" style={{ fontSize: 12.5 }}>{d.shortLabel}</span>
                    {count > 0 && <span className="date-tab-badge">{count}H</span>}
                  </button>
                );
              })}
            </div>

            <div className="slot-grid">
              {TIME_SLOTS.filter((s) => s.period === 'morning').map((slot) => {
                const key = makeSlotKey(activeDate, slot.id);
                const otherCount = otherOccupancy[key] ?? 0;
                const isSelected = activeDaySlots.includes(slot.id);
                const isFullByOthers = otherCount >= BUSINESS_RULES.MAX_CAPACITY_PER_SLOT;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={isFullByOthers && !isSelected}
                    className={`slot-btn ${isSelected ? 'slot-btn--selected' : ''} ${
                      isFullByOthers && !isSelected ? 'slot-btn--full' : ''
                    }`}
                    style={{ minHeight: 44, padding: '7px 11px' }}
                    onClick={() => toggleSlot(activeDate, slot.id)}
                  >
                    <span className="slot-time" style={{ fontSize: 13.5 }}>{slot.label}</span>
                    <span className="seat-pill" style={{ fontSize: 11 }}>
                      {isFullByOthers && !isSelected
                        ? '已額滿'
                        : `佔位 ${otherCount + (isSelected ? 1 : 0)}/${BUSINESS_RULES.MAX_CAPACITY_PER_SLOT}`}
                    </span>
                  </button>
                );
              })}

              <div className="lunch-break-banner" style={{ padding: '7px 11px' }}>
                <div className="lunch-break-top">
                  <span className="lunch-break-time" style={{ fontSize: 13 }}>🍱 12:00–13:00</span>
                  <span className="lunch-break-pill">用餐時間・不扣時數</span>
                </div>
              </div>

              {TIME_SLOTS.filter((s) => s.period === 'afternoon').map((slot) => {
                const key = makeSlotKey(activeDate, slot.id);
                const otherCount = otherOccupancy[key] ?? 0;
                const isSelected = activeDaySlots.includes(slot.id);
                const isFullByOthers = otherCount >= BUSINESS_RULES.MAX_CAPACITY_PER_SLOT;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={isFullByOthers && !isSelected}
                    className={`slot-btn ${isSelected ? 'slot-btn--selected' : ''} ${
                      isFullByOthers && !isSelected ? 'slot-btn--full' : ''
                    }`}
                    style={{ minHeight: 44, padding: '7px 11px' }}
                    onClick={() => toggleSlot(activeDate, slot.id)}
                  >
                    <span className="slot-time" style={{ fontSize: 13.5 }}>{slot.label}</span>
                    <span className="seat-pill" style={{ fontSize: 11 }}>
                      {isFullByOthers && !isSelected
                        ? '已額滿'
                        : `佔位 ${otherCount + (isSelected ? 1 : 0)}/${BUSINESS_RULES.MAX_CAPACITY_PER_SLOT}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 代訂午餐 */}
          {evaluation.lunchEligibleDates.length > 0 && (
            <div className="conditional-panel">
              <label className="checkbox-row" style={{ minHeight: 34 }}>
                <input
                  type="checkbox"
                  checked={needLunch}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setNeedLunch(checked);
                    if (checked && lunchDates.length === 0) {
                      setLunchDates([...evaluation.lunchEligibleDates]);
                    }
                  }}
                />
                <strong>跨午休代訂午餐</strong>
              </label>
              {needLunch && (
                <>
                  <div className="chip-group">
                    {evaluation.lunchEligibleDates.map((d) => {
                      const active = lunchDates.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          className={`chip-toggle ${active ? 'chip-toggle--selected' : ''}`}
                          style={{ minHeight: 36, padding: '4px 10px', fontSize: 12 }}
                          onClick={() =>
                            setLunchDates((prev) =>
                              prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
                            )
                          }
                        >
                          {formatDateWithWeekday(d)}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    className="text-input"
                    placeholder="飲食禁忌備註"
                    value={dietaryNotes}
                    onChange={(e) => setDietaryNotes(e.target.value)}
                  />
                </>
              )}
            </div>
          )}

          {/* 贈品與教練備註 */}
          <div className="choice-grid choice-grid--2col">
            <div className="field-group">
              <label className="field-label" htmlFor="edit-gift-size">贈品短 T 尺寸</label>
              <select
                id="edit-gift-size"
                className="text-input"
                value={anniversaryGiftClaimed ? shirtSize : ''}
                onChange={(e) => {
                  const val = e.target.value as ShirtSize | '';
                  setAnniversaryGiftClaimed(Boolean(val));
                  setShirtSize(val);
                }}
              >
                <option value="">無領取贈品</option>
                {SHIRT_SIZES.map((s) => (
                  <option key={s} value={s}>
                    短 T：{s}
                  </option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="edit-dobok">道服備註</label>
              <input
                id="edit-dobok"
                className="text-input"
                placeholder="30H 方案道服身高／尺寸"
                value={dobokNote}
                onChange={(e) => setDobokNote(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="edit-admin-note">教練內部備註</label>
            <textarea
              id="edit-admin-note"
              className="textarea-input"
              placeholder="記錄報價金額、匯款確認日或特殊需求..."
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? '儲存中...' : '儲存修改'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
