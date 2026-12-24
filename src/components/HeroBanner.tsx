import { useState } from 'react';
import { BUSINESS_RULES, CAMP_INFO } from '../config/campConfig';
import {
  CalendarIcon,
  ChevronDownIcon,
  ClockIcon,
  ExternalLinkIcon,
  MapPinIcon,
  SparkleIcon,
} from './Icons';

interface HeroBannerProps {
  isAnniversaryActive: boolean;
}

export function HeroBanner({ isAnniversaryActive }: HeroBannerProps) {
  const [showPricing, setShowPricing] = useState(false);

  return (
    <section className="hero-card" aria-label="活動主視覺與基本資訊">
      {/* 延續 Logo 星球軌道與四角星芒的輕量 SVG 裝飾 */}
      <svg
        className="hero-orbit-bg"
        viewBox="0 0 240 220"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="168" cy="74" r="64" stroke="#141414" strokeOpacity="0.06" strokeWidth="2.5" />
        <ellipse
          cx="166"
          cy="78"
          rx="98"
          ry="28"
          transform="rotate(-18 166 78)"
          stroke="#F05A1A"
          strokeOpacity="0.16"
          strokeWidth="2.5"
        />
        <path
          d="M96 24L99 34L109 37L99 40L96 50L93 40L83 37L93 34L96 24Z"
          fill="#F05A1A"
          fillOpacity="0.28"
        />
        <path
          d="M214 128L216.2 135.8L224 138L216.2 140.2L214 148L211.8 140.2L204 138L211.8 135.8L214 128Z"
          fill="#141414"
          fillOpacity="0.1"
        />
      </svg>

      <div className="hero-content">
        <div className="hero-top-row">
          <div className="hero-logo-box">
            <img
              src="/logo.png"
              alt="恆星運動教育平台"
              className="hero-logo-img"
              width={56}
              height={58}
            />
          </div>
          <div className="hero-title-group">
            <div className="hero-eyebrow">
              <SparkleIcon size={12} />
              <span>{CAMP_INFO.organizer}・{CAMP_INFO.subtitle}</span>
            </div>
            <h1 className="hero-h1">{CAMP_INFO.title}</h1>
            <p className="hero-subtitle">每時段嚴格上限 {BUSINESS_RULES.MAX_CAPACITY_PER_SLOT} 人・小班精準指導</p>
          </div>
        </div>

        <div className="info-strip">
          <div className="info-row">
            <CalendarIcon size={15} />
            <span>
              <strong>開放日期：</strong>
              {CAMP_INFO.dateRangeDisplay}（共 12 天，每日 10:00–19:00；<strong>12:00–13:00 用餐休息不扣時數</strong>）
            </span>
          </div>
          <div className="info-row">
            <MapPinIcon size={15} />
            <span>
              <strong>訓練地點：</strong>
              {CAMP_INFO.address}
            </span>
          </div>
          <div className="info-row">
            <ClockIcon size={15} />
            <span>
              <strong>排課截止：</strong>
              {CAMP_INFO.deadlineDisplay}（逾時自動鎖定）
            </span>
          </div>
        </div>

        <div className="hero-actions">
          <button
            type="button"
            id="toggle-pricing-btn"
            className={`shortcut-btn ${showPricing ? 'shortcut-btn--active' : ''}`}
            aria-expanded={showPricing}
            onClick={() => setShowPricing((prev) => !prev)}
          >
            <span className="shortcut-btn-row">
              <span>📋 計費與優惠說明</span>
              <ChevronDownIcon
                size={15}
                style={{
                  transform: showPricing ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.18s ease',
                }}
              />
            </span>
            <span className="shortcut-btn-sub">{showPricing ? '點擊收合說明' : '方案・贈品・訂餐'}</span>
          </button>

          <a
            id="hero-member-app-link"
            href={CAMP_INFO.memberAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shortcut-btn"
          >
            <span className="shortcut-btn-row">
              <span>🔍 查詢剩餘時數</span>
              <ExternalLinkIcon size={13} />
            </span>
            <span className="shortcut-btn-sub">以 Email 登入</span>
          </a>
        </div>

        {showPricing && (
          <div className="pricing-accordion" role="region" aria-label="計費與優惠詳細說明">
            <h3>✦ 計費方式與專案優惠說明</h3>
            <ul className="pricing-list">
              <li>
                <strong>舊會員折抵：</strong>直接以現有剩餘時數折抵（含專案優惠資格）；若本次排課超過現存時數，須先完成儲值。
              </li>
              <li>
                <strong>新生／需儲值方案：</strong>10H 方案 <strong>$7,000</strong>、30H 方案 <strong>$19,000</strong>。
              </li>
              <li>
                <strong>午間用餐時間（12:00–13:00）：</strong>為用餐休息時間，<strong>並非上課時間、不扣時數</strong>；單日同時選取上午與下午時段（跨午休）可於下方表單勾選由工作室代訂午餐（僅另收餐費）並填寫飲食禁忌。
              </li>
              <li>
                <strong>單日多元課表：</strong>任一單日選滿 <strong>{BUSINESS_RULES.DAILY_EXTENDED_HOURS_MIN} 小時（含）</strong>以上，當日由教練另行安排多元運動課表（另行通知）。
              </li>
              <li>
                <strong>深度專案優惠：</strong>連續 <strong>{BUSINESS_RULES.PROJECT_PROMO_MIN_CONSECUTIVE_DAYS} 天（含）</strong>以上，且每天皆達 <strong>{BUSINESS_RULES.DAILY_EXTENDED_HOURS_MIN} 小時（含）</strong>，享深度專案優惠另行報價。
              </li>
            </ul>

            {isAnniversaryActive && (
              <div className="pricing-highlight">
                🎁 <strong>週年慶第二階段加碼（{CAMP_INFO.giftDeadlineDisplay} 前完成）：</strong>
                10H 送限定短 T；30H 送標準道服＋限定短 T；符合深度專案優惠資格者亦可併用贈品！
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
