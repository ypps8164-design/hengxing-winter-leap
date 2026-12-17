import { useState } from 'react';
import { BUSINESS_RULES, CAMP_DATES } from '../../config/campConfig';
import type { BookingRecord } from '../../types/booking';
import { formatCompactTimeRanges, formatDateWithWeekday } from '../../utils/bookingRules';

interface DailyOpsTabProps {
  bookings: BookingRecord[];
}

export function DailyOpsTab({ bookings }: DailyOpsTabProps) {
  const [selectedDate, setSelectedDate] = useState<string>('ALL');

  const datesToRender =
    selectedDate === 'ALL'
      ? CAMP_DATES.filter((d) =>
          bookings.some(
            (b) =>
              (b.needLunch && b.lunchDates.includes(d.date)) ||
              b.extendedHoursDates.includes(d.date),
          ),
        )
      : CAMP_DATES.filter((d) => d.date === selectedDate);

  return (
    <section className="card">
      <div className="section-header" style={{ marginBottom: 10 }}>
        <div>
          <h2 className="section-title" style={{ fontSize: 16.5 }}>
            每日執行清單（代訂午餐 ＆ 單日達 {BUSINESS_RULES.DAILY_EXTENDED_HOURS_MIN}H 多元課表）
          </h2>
          <p className="section-desc">自動依日期彙整每日需代訂便當數量、飲食禁忌與超時學員名單。</p>
        </div>
      </div>

      <div className="date-tabs-scroll" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className={`date-tab ${selectedDate === 'ALL' ? 'date-tab--active' : ''}`}
          style={{ minHeight: 44, minWidth: 74 }}
          onClick={() => setSelectedDate('ALL')}
        >
          <span className="date-tab-date" style={{ fontSize: 13 }}>
            全部日期
          </span>
        </button>
        {CAMP_DATES.map((d) => {
          const lunchCount = bookings.filter(
            (b) => b.needLunch && b.lunchDates.includes(d.date),
          ).length;
          const extCount = bookings.filter((b) => b.extendedHoursDates.includes(d.date)).length;
          const active = selectedDate === d.date;
          return (
            <button
              key={d.date}
              type="button"
              className={`date-tab ${active ? 'date-tab--active' : ''} ${
                lunchCount + extCount > 0 ? 'date-tab--has-selection' : ''
              }`}
              style={{ minHeight: 54 }}
              onClick={() => setSelectedDate(d.date)}
            >
              <span className="date-tab-date">{d.shortLabel}</span>
              <span className="date-tab-weekday">
                🍱{lunchCount}・✦{extCount}
              </span>
            </button>
          );
        })}
      </div>

      {datesToRender.length === 0 ? (
        <p className="section-desc" style={{ textAlign: 'center', padding: '18px 0' }}>
          目前尚無需代訂午餐或單日達 {BUSINESS_RULES.DAILY_EXTENDED_HOURS_MIN}H 的學員紀錄。
        </p>
      ) : (
        <div className="form-stack" style={{ gap: 14 }}>
          {datesToRender.map((d) => {
            const lunchList = bookings.filter(
              (b) => b.needLunch && b.lunchDates.includes(d.date),
            );
            const extendedList = bookings.filter((b) =>
              b.extendedHoursDates.includes(d.date),
            );

            return (
              <div
                key={d.date}
                style={{
                  padding: 14,
                  borderRadius: 14,
                  border: '1px solid var(--border-light)',
                  background: 'var(--bg-page)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 10,
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <strong style={{ fontSize: 15.5 }}>{formatDateWithWeekday(d.date)}</strong>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <span className="tag tag--success">🍱 代訂午餐：{lunchList.length} 份</span>
                    <span className="tag tag--orange">
                      ✦ 達 {BUSINESS_RULES.DAILY_EXTENDED_HOURS_MIN}H 多元課表：{extendedList.length} 人
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      background: '#FFFFFF',
                      borderRadius: 12,
                      border: '1px solid var(--border-light)',
                      padding: 12,
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 8 }}>
                      🍱 代訂午餐名單（{lunchList.length} 份）
                    </div>
                    {lunchList.length === 0 ? (
                      <div className="field-hint">當日無人登記代訂午餐</div>
                    ) : (
                      <ul className="pricing-list" style={{ paddingLeft: 16 }}>
                        {lunchList.map((b) => (
                          <li key={b.id}>
                            <strong>{b.studentName}</strong>
                            <span style={{ color: 'var(--ink-muted)' }}>
                              {' '}
                              — {b.dietaryNotes || '無特殊飲食禁忌'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div
                    style={{
                      background: '#FFFFFF',
                      borderRadius: 12,
                      border: '1px solid var(--border-light)',
                      padding: 12,
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 8 }}>
                      ✦ 單日達 {BUSINESS_RULES.DAILY_EXTENDED_HOURS_MIN}H 需另排課表（{extendedList.length} 人）
                    </div>
                    {extendedList.length === 0 ? (
                      <div className="field-hint">當日無超時學員</div>
                    ) : (
                      <ul className="pricing-list" style={{ paddingLeft: 16 }}>
                        {extendedList.map((b) => {
                          const slots = b.selectedSlots[d.date] ?? [];
                          return (
                            <li key={b.id}>
                              <strong>{b.studentName}</strong>（{slots.length}H：
                              {formatCompactTimeRanges(slots)}）
                              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                                目標：{b.goalGroups.join('、')}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
