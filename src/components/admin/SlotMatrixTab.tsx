import { useState } from 'react';
import {
  BUSINESS_RULES,
  CAMP_DATES,
  LUNCH_BREAK_SLOT,
  TIME_SLOTS,
  type TimeSlotItem,
} from '../../config/campConfig';
import type { BookingRecord, BookingStoreState, SlotKey } from '../../types/booking';
import { formatDateWithWeekday, makeSlotKey } from '../../utils/bookingRules';
import { EditIcon, TrashIcon, XIcon } from '../Icons';

interface SlotMatrixTabProps {
  state: BookingStoreState;
  onEditBooking: (booking: BookingRecord) => void;
  onDeleteBooking: (booking: BookingRecord) => void;
}

const MORNING_SLOTS = TIME_SLOTS.filter((s) => s.period === 'morning');
const AFTERNOON_SLOTS = TIME_SLOTS.filter((s) => s.period === 'afternoon');

export function SlotMatrixTab({
  state,
  onEditBooking,
  onDeleteBooking,
}: SlotMatrixTabProps) {
  const [selectedCell, setSelectedCell] = useState<{
    date: string;
    slotId: string;
    key: SlotKey;
  } | null>(null);

  const selectedSlotList = selectedCell ? state.slotBookings[selectedCell.key] ?? [] : [];

  const renderSlotRow = (slot: TimeSlotItem) => (
    <tr key={slot.id}>
      <td className="matrix-sticky-col">
        {slot.shortLabel}
        <div style={{ fontSize: 10.5, fontWeight: 500, color: 'var(--ink-muted)' }}>
          ~{slot.endHour}:00
        </div>
      </td>
      {CAMP_DATES.map((d) => {
        const key = makeSlotKey(d.date, slot.id);
        const count = state.slotOccupancy[key] ?? 0;
        const max = BUSINESS_RULES.MAX_CAPACITY_PER_SLOT;
        const cellClass =
          count >= max
            ? 'matrix-cell--full'
            : count >= max - BUSINESS_RULES.LOW_SEAT_WARNING_THRESHOLD
              ? 'matrix-cell--warn'
              : count > 0
                ? 'matrix-cell--ok'
                : 'matrix-cell--empty';

        return (
          <td key={key}>
            <button
              type="button"
              className={`matrix-cell-btn ${cellClass}`}
              onClick={() => setSelectedCell({ date: d.date, slotId: slot.id, key })}
              title={`${formatDateWithWeekday(d.date)} ${slot.label}：${count}/${max} 人`}
            >
              {count}/{max}
            </button>
          </td>
        );
      })}
    </tr>
  );

  return (
    <section className="card" style={{ padding: '16px 14px' }}>
      <div className="section-header" style={{ marginBottom: 10 }}>
        <div>
          <h2 className="section-title" style={{ fontSize: 16.5 }}>
            時段人數總覽矩陣（橫軸日期 × 縱軸時段）
          </h2>
          <p className="section-desc">
            點擊任一格子可即時查看該時段學員名單與目標分組。滿員 {BUSINESS_RULES.MAX_CAPACITY_PER_SLOT} 人以橘底標示；12:00–13:00 為午間用餐休息（顯示當日代訂便當數）。
          </p>
        </div>
      </div>

      <div className="matrix-wrap">
        <table className="matrix-table">
          <thead>
            <tr>
              <th className="matrix-sticky-col">時段 \ 日期</th>
              {CAMP_DATES.map((d) => (
                <th key={d.date}>
                  <div>{d.shortLabel}</div>
                  <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 500 }}>
                    週{d.weekday}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MORNING_SLOTS.map(renderSlotRow)}

            {/* 12:00–13:00 午間用餐休息（非上課時段・顯示當日代訂午餐數量） */}
            <tr style={{ background: 'var(--gold-bg)' }}>
              <td
                className="matrix-sticky-col"
                style={{ background: 'var(--gold-bg)', color: 'var(--gold-text)' }}
              >
                {LUNCH_BREAK_SLOT.shortLabel}
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--gold-text)' }}>
                  🍱 用餐不扣時
                </div>
              </td>
              {CAMP_DATES.map((d) => {
                const lunchCount = state.bookings.filter(
                  (b) => b.needLunch && b.lunchDates.includes(d.date),
                ).length;
                return (
                  <td
                    key={`lunch-${d.date}`}
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: lunchCount > 0 ? 'var(--gold-text)' : '#B4AEA6',
                    }}
                    title={`${formatDateWithWeekday(d.date)} 12:00–13:00 午間用餐（代訂午餐 ${lunchCount} 份）`}
                  >
                    {lunchCount > 0 ? `🍱 ${lunchCount}份` : '—'}
                  </td>
                );
              })}
            </tr>

            {AFTERNOON_SLOTS.map(renderSlotRow)}
          </tbody>
        </table>
      </div>

      {/* 點擊時段格子展開學員名單彈窗 */}
      {selectedCell && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="時段學員名單"
          onClick={() => setSelectedCell(null)}
        >
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="section-title" style={{ fontSize: 17 }}>
                  {formatDateWithWeekday(selectedCell.date)}｜{selectedCell.slotId}
                </h3>
                <div className="field-hint">
                  目前預約 {selectedSlotList.length} / {BUSINESS_RULES.MAX_CAPACITY_PER_SLOT} 人
                </div>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                aria-label="關閉視窗"
                onClick={() => setSelectedCell(null)}
              >
                <XIcon size={18} />
              </button>
            </div>

            {selectedSlotList.length === 0 ? (
              <p className="section-desc" style={{ padding: '16px 0', textAlign: 'center' }}>
                此時段目前尚無學員預約。
              </p>
            ) : (
              <div className="form-stack" style={{ gap: 10 }}>
                {selectedSlotList.map((booking) => (
                  <div
                    key={booking.id}
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      border: '1px solid var(--border-light)',
                      background: 'var(--bg-page)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: 15 }}>{booking.studentName}</strong>
                        <span style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginLeft: 8 }}>
                          {booking.parentName}・{booking.phone}
                        </span>
                      </div>
                      <span className="tag tag--neutral">{booking.totalHours}H</span>
                    </div>

                    <div className="chip-group" style={{ gap: 5 }}>
                      {booking.goalGroups.map((g) => (
                        <span key={g} className="tag tag--orange">
                          {g}
                        </span>
                      ))}
                      {booking.extendedHoursDates.includes(selectedCell.date) && (
                        <span className="tag tag--gold">當日達 4H 多元課表</span>
                      )}
                      {booking.needLunch && booking.lunchDates.includes(selectedCell.date) && (
                        <span className="tag tag--success">
                          🍱 代訂午餐{booking.dietaryNotes ? `（${booking.dietaryNotes}）` : ''}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          setSelectedCell(null);
                          onEditBooking(booking);
                        }}
                      >
                        <EditIcon size={14} />
                        <span>修改</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => onDeleteBooking(booking)}
                      >
                        <TrashIcon size={14} />
                        <span>刪除</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
