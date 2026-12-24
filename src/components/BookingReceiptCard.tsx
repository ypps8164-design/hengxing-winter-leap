import { useState } from 'react';
import { CAMP_DATES, CAMP_INFO } from '../config/campConfig';
import type { BookingRecord } from '../types/booking';
import {
  formatCompactTimeRanges,
  formatDateWithWeekday,
  formatLineReportText,
  getPlanDisplayLabel,
} from '../utils/bookingRules';
import { copyTextReliable } from '../utils/clipboard';
import { CheckIcon, CopyIcon, ExternalLinkIcon, SparkleIcon } from './Icons';

interface BookingReceiptCardProps {
  booking: BookingRecord;
  onStartNewBooking: () => void;
}

export function BookingReceiptCard({
  booking,
  onStartNewBooking,
}: BookingReceiptCardProps) {
  const [copiedFeedback, setCopiedFeedback] = useState<string | null>(null);

  const handleCopyAndOpenLine = async () => {
    const text = formatLineReportText(booking);
    const copied = await copyTextReliable(text);
    setCopiedFeedback(
      copied
        ? '已複製選課明細！正在開啟官方 LINE@，請直接貼上傳送。'
        : '正在開啟官方 LINE@，若未自動複製請截圖此明細卡片傳送。',
    );
    window.setTimeout(() => {
      window.open(CAMP_INFO.lineUrl, '_blank', 'noopener,noreferrer');
    }, 280);
  };

  const handleCopyOnly = async () => {
    const text = formatLineReportText(booking);
    const copied = await copyTextReliable(text);
    setCopiedFeedback(copied ? '已複製純文字選課明細！' : '複製失敗，請直接截圖卡片留存。');
    window.setTimeout(() => setCopiedFeedback(null), 3200);
  };

  const bookedDates = CAMP_DATES.filter(
    (d) => (booking.selectedSlots[d.date]?.length ?? 0) > 0,
  );

  return (
    <section aria-label="選課預約完成明細卡片">
      <div
        className="rule-banner"
        style={{
          marginTop: 0,
          marginBottom: 14,
          background: 'var(--success-bg)',
          border: '1px solid var(--success-border)',
          color: 'var(--success-text)',
        }}
      >
        <CheckIcon size={18} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>
          <strong>已完成線上排課預約！</strong> 請截圖保存下方「選課明細卡片」，並點擊按鈕傳送至官方 LINE@ 由教練為您做最終確認。
        </span>
      </div>

      {/* 精緻截圖留存用：選課明細卡片 */}
      <article className="receipt-card" id="booking-receipt-card">
        <div className="receipt-accent-bar" />
        <div className="receipt-body">
          <div className="receipt-header">
            <div className="receipt-brand">
              <img
                src="/logo.png"
                alt="恆星運動教育平台"
                className="receipt-logo"
                width={48}
                height={50}
              />
              <div>
                <div className="hero-eyebrow" style={{ marginBottom: 1 }}>
                  <SparkleIcon size={11} />
                  <span>{CAMP_INFO.organizer}</span>
                </div>
                <h2 className="section-title" style={{ fontSize: 17 }}>
                  {CAMP_INFO.title}
                </h2>
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                  {CAMP_INFO.subtitle}｜選課明細卡
                </div>
              </div>
            </div>
            <span className="receipt-id-badge">{booking.id}</span>
          </div>

          <div className="receipt-kpi-row">
            <div className="receipt-kpi">
              <div className="receipt-kpi-label">總選課時數</div>
              <div className="receipt-kpi-value">{booking.totalHours} 小時</div>
            </div>
            <div className="receipt-kpi">
              <div className="receipt-kpi-label">總排課天數</div>
              <div className="receipt-kpi-value">{booking.selectedDaysCount} 天</div>
            </div>
          </div>

          {booking.isProjectPromoEligible && (
            <div
              className="rule-banner rule-banner--gold"
              style={{ marginTop: 0, marginBottom: 12 }}
            >
              <span>🎉</span>
              <span>
                <strong>符合深度專案優惠資格（另行報價）</strong>
              </span>
            </div>
          )}

          <dl className="receipt-dl">
            <div className="receipt-dl-row">
              <dt>學員姓名</dt>
              <dd>{booking.studentName}</dd>
            </div>
            <div className="receipt-dl-row">
              <dt>家長聯絡</dt>
              <dd>
                {booking.parentName}・{booking.phone}
              </dd>
            </div>
            <div className="receipt-dl-row">
              <dt>目標分組</dt>
              <dd>{booking.goalGroups.join('、')}</dd>
            </div>
            <div className="receipt-dl-row">
              <dt>方案身分</dt>
              <dd>
                {getPlanDisplayLabel(
                  booking.memberType,
                  booking.newMemberPlan,
                  booking.isProjectPromoEligible,
                )}
              </dd>
            </div>
            {booking.needLunch && booking.lunchDates.length > 0 && (
              <>
                <div className="receipt-dl-row">
                  <dt>代訂午餐日期</dt>
                  <dd>
                    <div>{booking.lunchDates.map(formatDateWithWeekday).join('、')}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', fontWeight: 500 }}>
                      12:00–13:00 用餐不扣時數，僅另收餐費
                    </div>
                  </dd>
                </div>
                <div className="receipt-dl-row">
                  <dt>飲食禁忌備註</dt>
                  <dd>{booking.dietaryNotes || '無'}</dd>
                </div>
              </>
            )}
            {booking.anniversaryGiftClaimed && booking.anniversaryGiftSummary && (
              <div className="receipt-dl-row">
                <dt>週年慶贈品</dt>
                <dd>
                  <div>{booking.anniversaryGiftSummary}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', whiteSpace: 'nowrap' }}>
                    短 T 尺寸：{booking.shirtSize}
                    {booking.dobokNote ? `｜道服：${booking.dobokNote}` : ''}
                  </div>
                </dd>
              </div>
            )}
          </dl>

          <div className="receipt-schedule">
            <h3 className="receipt-schedule-title">每日排課時段明細</h3>
            <div className="receipt-day-list">
              {bookedDates.map((d) => {
                const slots = booking.selectedSlots[d.date] ?? [];
                const isExt = booking.extendedHoursDates.includes(d.date);
                const hasLunch = booking.needLunch && booking.lunchDates.includes(d.date);
                return (
                  <div key={d.date} className="receipt-day-item">
                    <div className="receipt-day-top">
                      <strong>
                        {d.shortLabel}（{d.weekday}）
                      </strong>
                      <div style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {isExt && <span className="tag tag--orange">多元課表</span>}
                        {hasLunch && <span className="tag tag--neutral">訂餐</span>}
                        <span className="tag tag--neutral">{slots.length}H</span>
                      </div>
                    </div>
                    <div className="receipt-day-time">{formatCompactTimeRanges(slots)}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            style={{
              marginTop: 14,
              paddingTop: 10,
              borderTop: '1px solid var(--border-light)',
              fontSize: 11.5,
              color: 'var(--ink-muted)',
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            <span>地點：{CAMP_INFO.address}</span>
            <span>📸 建議截圖留存此明細卡</span>
          </div>
        </div>
      </article>

      {/* 主要操作按鈕 */}
      <div className="form-stack" style={{ gap: 10 }}>
        <button
          type="button"
          id="copy-and-open-line-btn"
          className="btn btn-primary btn-full"
          style={{ minHeight: 54, fontSize: 16 }}
          onClick={handleCopyAndOpenLine}
        >
          <CopyIcon size={18} />
          <span>一鍵複製明細並開啟 LINE@ 回報</span>
        </button>

        <button
          type="button"
          className="btn btn-outline btn-full btn-sm"
          onClick={handleCopyOnly}
        >
          僅複製純文字選課明細
        </button>

        <a
          id="receipt-member-app-link"
          href={CAMP_INFO.memberAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-outline btn-full btn-sm"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <span>🔍 前往恆星會員 App 確認剩餘時數（Email 登入）</span>
          <ExternalLinkIcon size={14} />
        </a>

        <button
          type="button"
          className="clear-day-btn"
          style={{ alignSelf: 'center', marginTop: 4 }}
          onClick={onStartNewBooking}
        >
          ＋ 為另一位學員報名選課
        </button>
      </div>

      {copiedFeedback && (
        <div className="toast" role="status">
          {copiedFeedback}
        </div>
      )}
    </section>
  );
}
