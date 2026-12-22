import {
  BUSINESS_RULES,
  CAMP_DATES,
  LUNCH_BREAK_SLOT,
  TIME_SLOTS,
  type TimeSlotItem,
} from '../config/campConfig';
import type { BookingRuleEvaluation, SelectedSlotsByDate, SlotKey } from '../types/booking';
import {
  formatCompactTimeRanges,
  formatDateWithWeekday,
  makeSlotKey,
} from '../utils/bookingRules';
import { CheckIcon, SparkleIcon } from './Icons';

interface SlotPickerProps {
  activeDate: string;
  onChangeActiveDate: (date: string) => void;
  selectedSlots: SelectedSlotsByDate;
  slotOccupancy: Record<SlotKey, number>;
  evaluation: BookingRuleEvaluation;
  onToggleSlot: (date: string, slotId: string) => void;
  onClearDate: (date: string) => void;
}

const MORNING_SLOTS = TIME_SLOTS.filter((s) => s.period === 'morning');
const AFTERNOON_SLOTS = TIME_SLOTS.filter((s) => s.period === 'afternoon');

export function SlotPicker({
  activeDate,
  onChangeActiveDate,
  selectedSlots,
  slotOccupancy,
  evaluation,
  onToggleSlot,
  onClearDate,
}: SlotPickerProps) {
  const activeDateMeta = CAMP_DATES.find((d) => d.date === activeDate) ?? CAMP_DATES[0];
  const activeDaySelected = selectedSlots[activeDate] ?? [];
  const activeDayHours = activeDaySelected.length;
  const activeDayIsExtended = activeDayHours >= BUSINESS_RULES.DAILY_EXTENDED_HOURS_MIN;
  const activeDaySpansLunch = evaluation.lunchEligibleDates.includes(activeDate);

  const datesWithSelections = CAMP_DATES.filter(
    (d) => (selectedSlots[d.date]?.length ?? 0) > 0,
  );

  const renderSlotButton = (slot: TimeSlotItem) => {
    const key = makeSlotKey(activeDate, slot.id);
    const occupied = slotOccupancy[key] ?? 0;
    const remaining = Math.max(0, BUSINESS_RULES.MAX_CAPACITY_PER_SLOT - occupied);
    const isFull = remaining === 0;
    const isSelected = activeDaySelected.includes(slot.id);
    const isLow = !isFull && remaining <= BUSINESS_RULES.LOW_SEAT_WARNING_THRESHOLD;

    return (
      <button
        key={slot.id}
        type="button"
        id={`slot-btn-${activeDate}-${slot.startHour}`}
        disabled={isFull && !isSelected}
        aria-pressed={isSelected}
        className={`slot-btn ${isSelected ? 'slot-btn--selected' : ''} ${
          isFull && !isSelected ? 'slot-btn--full' : ''
        }`}
        onClick={() => onToggleSlot(activeDate, slot.id)}
      >
        <div className="slot-time-wrap">
          <span className="slot-time">{slot.label}</span>
        </div>

        <div className="slot-right">
          <span
            className={`seat-pill ${
              isFull ? 'seat-pill--full' : isLow ? 'seat-pill--low' : ''
            }`}
          >
            {isFull ? '已額滿' : isLow ? `僅剩 ${remaining} 位` : `剩餘 ${remaining} 位`}
          </span>
          <span className="slot-check" aria-hidden="true">
            <CheckIcon size={13} />
          </span>
        </div>
      </button>
    );
  };

  return (
    <section className="card" id="slot-picker-section" aria-label="圖像化選課區">
      <div className="section-header">
        <div>
          <div className="section-kicker">
            <SparkleIcon size={12} />
            <span>STEP 1・選擇上課時段</span>
          </div>
          <h2 className="section-title">點擊日期與時段排課</h2>
          <p className="section-desc">
            左右滑動切換日期，每時段上限 {BUSINESS_RULES.MAX_CAPACITY_PER_SLOT} 人。中午 {LUNCH_BREAK_SLOT.label} 為用餐時間，非上課時間不扣時數。
          </p>
        </div>
      </div>

      {/* 橫向可滑動日期 Tab（1/21 ～ 2/1） */}
      <div className="date-tabs-scroll" role="tablist" aria-label="選擇訓練日期">
        {CAMP_DATES.map((item) => {
          const count = selectedSlots[item.date]?.length ?? 0;
          const isActive = item.date === activeDate;
          return (
            <button
              key={item.date}
              type="button"
              role="tab"
              aria-selected={isActive}
              id={`date-tab-${item.date}`}
              className={`date-tab ${isActive ? 'date-tab--active' : ''} ${
                count > 0 ? 'date-tab--has-selection' : ''
              }`}
              onClick={() => onChangeActiveDate(item.date)}
            >
              <span className="date-tab-date">{item.shortLabel}</span>
              <span className="date-tab-weekday">週{item.weekday}</span>
              {count > 0 && <span className="date-tab-badge">{count}H</span>}
            </button>
          );
        })}
      </div>

      {/* 當日狀態列 */}
      <div className="day-toolbar">
        <div className="day-toolbar-left">
          <span>
            {activeDateMeta.shortLabel}（週{activeDateMeta.weekday}）
          </span>
          <span className="tag tag--neutral">已選 {activeDayHours} 小時</span>
          {activeDayIsExtended && <span className="tag tag--orange">多元課表日</span>}
          {activeDaySpansLunch && <span className="tag tag--gold">跨午休可訂餐</span>}
        </div>
        {activeDayHours > 0 && (
          <button
            type="button"
            className="clear-day-btn"
            onClick={() => onClearDate(activeDate)}
          >
            清除當日
          </button>
        )}
      </div>

      {/* 當日上課時段（上午 2 格 ＋ 12:00–13:00 午間用餐休息不扣時數 ＋ 下午 6 格） */}
      <div className="slot-grid" role="tabpanel" aria-labelledby={`date-tab-${activeDate}`}>
        {MORNING_SLOTS.map(renderSlotButton)}

        <div
          id="lunch-break-notice"
          className={`lunch-break-banner ${
            activeDaySpansLunch ? 'lunch-break-banner--spanning' : ''
          }`}
          role="note"
          aria-label="中午 12:00 至 13:00 為用餐時間，非上課時間不扣時數"
        >
          <div className="lunch-break-top">
            <span className="lunch-break-time">🍱 {LUNCH_BREAK_SLOT.label}</span>
            <span className="lunch-break-pill">用餐時間・不扣時數</span>
          </div>
          <div className="lunch-break-desc">
            {activeDaySpansLunch
              ? '✓ 您已同時選取上午與下午時段：中午為用餐休息時間不扣時數，可於下方表單勾選代訂午餐（僅另收餐費）。'
              : '此時段為午間用餐休息時間，並非上課時間、不扣時數；跨午休如需代訂午餐僅另收餐費。'}
          </div>
        </div>

        {AFTERNOON_SLOTS.map(renderSlotButton)}
      </div>

      {/* 規則 A 即時提示 */}
      {activeDayIsExtended && (
        <div className="rule-banner rule-banner--extended" role="status">
          <span>✦</span>
          <span>
            {activeDateMeta.shortLabel} 已選達 {BUSINESS_RULES.DAILY_EXTENDED_HOURS_MIN} 小時以上：
            <strong>當日另安排多元運動課表（另行通知）</strong>
          </span>
        </div>
      )}

      {/* 規則 C 達標提示 */}
      {evaluation.isProjectPromoEligible && (
        <div className="rule-banner rule-banner--gold" role="status">
          <span>🎉</span>
          <span>
            <strong>符合深度專案優惠資格（另行報價），1/10 前完成仍可併用週年慶贈品！</strong>
            {evaluation.projectPromoStreak && (
              <>
                （已達標：{formatDateWithWeekday(evaluation.projectPromoStreak.startDate)}～
                {formatDateWithWeekday(evaluation.projectPromoStreak.endDate)} 連續{' '}
                {evaluation.projectPromoStreak.days} 天皆達 {BUSINESS_RULES.DAILY_EXTENDED_HOURS_MIN}H）
              </>
            )}
          </span>
        </div>
      )}

      {/* 已選日期總覽小結 */}
      {datesWithSelections.length > 0 && (
        <div className="selected-overview-list" aria-label="目前已選時段總覽">
          {datesWithSelections.map((d) => {
            const slots = selectedSlots[d.date] ?? [];
            const isExt = evaluation.extendedHoursDates.includes(d.date);
            const hasLunch = evaluation.lunchEligibleDates.includes(d.date);
            return (
              <div key={d.date} className="selected-overview-row">
                <span>
                  <strong>
                    {d.shortLabel}（{d.weekday}）
                  </strong>{' '}
                  {formatCompactTimeRanges(slots)}
                </span>
                <span style={{ display: 'inline-flex', gap: 4, flexShrink: 0 }}>
                  {isExt && <span className="tag tag--orange">多元課表</span>}
                  {hasLunch && <span className="tag tag--gold">跨午休</span>}
                  <span className="tag tag--neutral">{slots.length}H</span>
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
