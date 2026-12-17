import type { BookingRecord } from '../../types/booking';
import { formatDateWithWeekday, getPlanDisplayLabel } from '../../utils/bookingRules';
import { CheckIcon, EditIcon } from '../Icons';

interface TodoQuotesTabProps {
  bookings: BookingRecord[];
  onToggleStatus: (booking: BookingRecord) => void;
  onEditBooking: (booking: BookingRecord) => void;
}

export function TodoQuotesTab({
  bookings,
  onToggleStatus,
  onEditBooking,
}: TodoQuotesTabProps) {
  const projectQuotes = bookings.filter(
    (b) => b.isProjectPromoEligible || b.newMemberPlan === 'project_quote',
  );
  const topUpAndGifts = bookings.filter(
    (b) =>
      !projectQuotes.some((p) => p.id === b.id) &&
      (b.memberType === 'new' || b.anniversaryGiftClaimed),
  );
  const existingChecks = bookings.filter(
    (b) =>
      !projectQuotes.some((p) => p.id === b.id) &&
      !topUpAndGifts.some((t) => t.id === b.id),
  );

  const renderRow = (b: BookingRecord) => {
    const isConfirmed = b.adminStatus === 'confirmed';
    return (
      <div
        key={b.id}
        style={{
          padding: 13,
          borderRadius: 12,
          border: '1px solid var(--border-light)',
          background: isConfirmed ? '#FAFAF9' : '#FFFFFF',
          opacity: isConfirmed ? 0.78 : 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <strong style={{ fontSize: 15 }}>{b.studentName}</strong>
            <span style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginLeft: 8 }}>
              {b.parentName}・{b.phone}・{b.id}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className={`tag ${isConfirmed ? 'tag--success' : 'tag--orange'}`}>
              {isConfirmed ? '已核對完成' : '待處理'}
            </span>
            <span className="tag tag--neutral">
              {b.totalHours}H / {b.selectedDaysCount}天
            </span>
          </div>
        </div>

        <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
          <strong>方案：</strong>
          {getPlanDisplayLabel(b.memberType, b.newMemberPlan, b.isProjectPromoEligible)}
          {b.projectPromoStreak && (
            <span className="tag tag--gold" style={{ marginLeft: 6 }}>
              連續 {b.projectPromoStreak.days} 天（
              {formatDateWithWeekday(b.projectPromoStreak.startDate)}～
              {formatDateWithWeekday(b.projectPromoStreak.endDate)}）
            </span>
          )}
        </div>

        {b.anniversaryGiftClaimed && (
          <div style={{ fontSize: 13, color: '#92400E', fontWeight: 600 }}>
            🎁 週年慶贈品：{b.anniversaryGiftSummary}｜短 T 尺寸：<strong>{b.shirtSize}</strong>
            {b.dobokNote ? `｜道服備註：${b.dobokNote}` : ''}
          </div>
        )}

        {b.adminNote && (
          <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>教練備註：{b.adminNote}</div>
        )}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-sm ${isConfirmed ? 'btn-outline' : 'btn-primary'}`}
            onClick={() => onToggleStatus(b)}
          >
            <CheckIcon size={14} />
            <span>{isConfirmed ? '標回待處理' : '標記已核對／已報價'}</span>
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => onEditBooking(b)}
          >
            <EditIcon size={14} />
            <span>編輯／備註</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="form-stack" style={{ gap: 14 }}>
      <section className="card" style={{ marginBottom: 0 }}>
        <div className="section-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 className="section-title" style={{ fontSize: 16 }}>
              🎉 需人工專案報價名單（{projectQuotes.length}）
            </h2>
            <p className="section-desc">
              符合「連續 5 天皆達 4H」深度專案優惠，或勾選「達專案資格待報價」之學員。
            </p>
          </div>
        </div>
        {projectQuotes.length === 0 ? (
          <p className="field-hint">目前尚無需專案報價之名單。</p>
        ) : (
          <div className="form-stack" style={{ gap: 10 }}>
            {projectQuotes.map(renderRow)}
          </div>
        )}
      </section>

      <section className="card" style={{ marginBottom: 0 }}>
        <div className="section-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 className="section-title" style={{ fontSize: 16 }}>
              💳 新生儲值 ＆ 週年慶贈品尺寸核對（{topUpAndGifts.length}）
            </h2>
            <p className="section-desc">需確認 10H / 30H 付款儲值及預留短 T／標準道服之名單。</p>
          </div>
        </div>
        {topUpAndGifts.length === 0 ? (
          <p className="field-hint">目前尚無待確認之儲值／贈品名單。</p>
        ) : (
          <div className="form-stack" style={{ gap: 10 }}>
            {topUpAndGifts.map(renderRow)}
          </div>
        )}
      </section>

      <section className="card" style={{ marginBottom: 0 }}>
        <div className="section-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 className="section-title" style={{ fontSize: 16 }}>
              🔍 舊會員現存時數核對（{existingChecks.length}）
            </h2>
            <p className="section-desc">確認學員於恆星會員系統內現存時數是否足以折抵本次排課。</p>
          </div>
        </div>
        {existingChecks.length === 0 ? (
          <p className="field-hint">目前無其他舊會員待核對名單。</p>
        ) : (
          <div className="form-stack" style={{ gap: 10 }}>
            {existingChecks.map(renderRow)}
          </div>
        )}
      </section>
    </div>
  );
}
