import { BUSINESS_RULES } from '../config/campConfig';
import type { BookingRuleEvaluation } from '../types/booking';
import { formatDateWithWeekday } from '../utils/bookingRules';

interface StickyFooterProps {
  evaluation: BookingRuleEvaluation;
  onActionClick: () => void;
}

export function StickyFooter({ evaluation, onActionClick }: StickyFooterProps) {
  const hasExtended = evaluation.extendedHoursDates.length > 0;
  const hasPromo = evaluation.isProjectPromoEligible;

  return (
    <div className="sticky-footer" role="region" aria-label="即時選課統計列">
      <div className="sticky-footer-inner">
        {(hasPromo || hasExtended) && (
          <div className="sticky-alerts">
            {hasPromo && (
              <div className="sticky-alert sticky-alert--gold" id="sticky-rule-c-banner">
                🎉 符合深度專案優惠資格（另行報價），1/10 前完成仍可併用週年慶贈品！
              </div>
            )}
            {hasExtended && (
              <div className="sticky-alert sticky-alert--extended" id="sticky-rule-a-banner">
                ✦ {evaluation.extendedHoursDates.map(formatDateWithWeekday).join('、')} 達{' '}
                {BUSINESS_RULES.DAILY_EXTENDED_HOURS_MIN}H：當日另安排多元運動課表（另行通知）
              </div>
            )}
          </div>
        )}

        <div className="sticky-bar-row">
          <div className="sticky-stats">
            <div className="sticky-stat-item">
              <span className="sticky-stat-label">總選課時數</span>
              <span className="sticky-stat-val" id="sticky-total-hours">
                {evaluation.totalHours}
                <span>小時</span>
              </span>
            </div>
            <div className="sticky-stat-item">
              <span className="sticky-stat-label">已選天數</span>
              <span className="sticky-stat-val" id="sticky-total-days">
                {evaluation.selectedDaysCount}
                <span>天</span>
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{ minWidth: 152 }}
            onClick={onActionClick}
          >
            {evaluation.totalHours === 0 ? '先選上課時段' : '前往確認資料'}
          </button>
        </div>
      </div>
    </div>
  );
}
