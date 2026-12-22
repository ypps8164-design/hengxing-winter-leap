import {
  CAMP_INFO,
  GOAL_GROUPS,
  NEW_MEMBER_PLANS,
  SHIRT_SIZES,
} from '../config/campConfig';
import type {
  BookingRuleEvaluation,
  GoalGroup,
  MemberType,
  NewMemberPlanId,
  ShirtSize,
} from '../types/booking';
import { formatDateWithWeekday, getGiftEligibility } from '../utils/bookingRules';
import { CheckIcon, ExternalLinkIcon, SparkleIcon } from './Icons';

export interface BookingFormValues {
  studentName: string;
  parentName: string;
  phone: string;
  goalGroups: GoalGroup[];
  memberType: MemberType;
  newMemberPlan: NewMemberPlanId | null;
  needLunch: boolean;
  lunchDates: string[];
  dietaryNotes: string;
  anniversaryGiftClaimed: boolean;
  shirtSize: ShirtSize | '';
  dobokNote: string;
}

interface BookingFormProps {
  values: BookingFormValues;
  evaluation: BookingRuleEvaluation;
  isAnniversaryActive: boolean;
  errorMessage: string | null;
  isSubmitting: boolean;
  onChange: <K extends keyof BookingFormValues>(field: K, value: BookingFormValues[K]) => void;
  onSubmit: () => void;
}

export function BookingForm({
  values,
  evaluation,
  isAnniversaryActive,
  errorMessage,
  isSubmitting,
  onChange,
  onSubmit,
}: BookingFormProps) {
  const giftEligibility = getGiftEligibility(
    values.memberType,
    values.newMemberPlan,
    evaluation.isProjectPromoEligible,
  );

  const toggleGoal = (goal: GoalGroup) => {
    const exists = values.goalGroups.includes(goal);
    const next = exists
      ? values.goalGroups.filter((g) => g !== goal)
      : [...values.goalGroups, goal];
    onChange('goalGroups', next);
  };

  const toggleLunchDate = (date: string) => {
    const exists = values.lunchDates.includes(date);
    const next = exists
      ? values.lunchDates.filter((d) => d !== date)
      : [...values.lunchDates, date];
    onChange('lunchDates', next);
  };

  return (
    <form
      id="booking-form-section"
      className="card"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      noValidate
    >
      <div className="section-header">
        <div>
          <div className="section-kicker">
            <SparkleIcon size={12} />
            <span>STEP 2・學員資料與方案</span>
          </div>
          <h2 className="section-title">填寫聯絡資訊與訓練方案</h2>
          <p className="section-desc">送出後將立即保留名額並產生選課明細卡片供截圖留存。</p>
        </div>
      </div>

      {errorMessage && (
        <div className="alert-error" role="alert">
          {errorMessage}
        </div>
      )}

      <div className="form-stack">
        {/* 基本資料 */}
        <div className="field-group">
          <label className="field-label" htmlFor="input-student-name">
            學員姓名 <span className="req-star">*</span>
          </label>
          <input
            id="input-student-name"
            type="text"
            className="text-input"
            placeholder="請輸入學員真實姓名"
            value={values.studentName}
            onChange={(e) => onChange('studentName', e.target.value)}
            autoComplete="name"
            required
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="input-parent-name">
            家長稱呼 <span className="req-star">*</span>
          </label>
          <input
            id="input-parent-name"
            type="text"
            className="text-input"
            placeholder="例如：林媽媽、陳爸爸"
            value={values.parentName}
            onChange={(e) => onChange('parentName', e.target.value)}
            required
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="input-phone">
            聯絡電話 <span className="req-star">*</span>
          </label>
          <input
            id="input-phone"
            type="tel"
            inputMode="tel"
            className="text-input"
            placeholder="例如：0912-345-678"
            value={values.phone}
            onChange={(e) => onChange('phone', e.target.value)}
            autoComplete="tel"
            required
          />
        </div>

        {/* 目標分組複選 */}
        <div className="field-group">
          <span className="field-label">
            目標分組（可複選）<span className="req-star">*</span>
          </span>
          <div className="chip-group" role="group" aria-label="目標分組複選">
            {GOAL_GROUPS.map((goal) => {
              const selected = values.goalGroups.includes(goal);
              return (
                <button
                  key={goal}
                  type="button"
                  aria-pressed={selected}
                  className={`chip-toggle ${selected ? 'chip-toggle--selected' : ''}`}
                  onClick={() => toggleGoal(goal)}
                >
                  {selected && <CheckIcon size={15} />}
                  <span>{goal}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 規則 B：跨午休自動展開代訂午餐 */}
        {evaluation.lunchEligibleDates.length > 0 && (
          <div className="conditional-panel" id="lunch-order-panel">
            <div>
              <span className="tag tag--gold" style={{ marginBottom: 6 }}>
                🍱 跨午休用餐偵測（12:00–13:00 不扣時數）
              </span>
              <label className="checkbox-row">
                <input
                  id="checkbox-need-lunch"
                  type="checkbox"
                  checked={values.needLunch}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    onChange('needLunch', checked);
                    if (checked && values.lunchDates.length === 0) {
                      onChange('lunchDates', [...evaluation.lunchEligibleDates]);
                    }
                  }}
                />
                <span>
                  <strong style={{ display: 'block', fontSize: 15 }}>
                    跨午休由工作室代訂午餐（僅另收餐費，不扣時數）
                  </strong>
                  <span className="field-hint">
                    已偵測到 {evaluation.lunchEligibleDates.length} 天同時選取上午與下午時段。中午 12:00–13:00 為用餐時間不扣時數，勾選即可由教練統一協助代訂餐點。
                  </span>
                </span>
              </label>
            </div>

            {values.needLunch && (
              <>
                <div className="field-group">
                  <span className="field-label" style={{ fontSize: 13 }}>
                    選擇需代訂午餐的日期
                  </span>
                  <div className="chip-group">
                    {evaluation.lunchEligibleDates.map((date) => {
                      const active = values.lunchDates.includes(date);
                      return (
                        <button
                          key={date}
                          type="button"
                          className={`chip-toggle ${active ? 'chip-toggle--selected' : ''}`}
                          onClick={() => toggleLunchDate(date)}
                        >
                          {active && <CheckIcon size={14} />}
                          <span>{formatDateWithWeekday(date)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="input-dietary-notes">
                    飲食禁忌／過敏備註
                  </label>
                  <input
                    id="input-dietary-notes"
                    type="text"
                    className="text-input"
                    placeholder="例如：不吃牛、海鮮過敏、蛋奶素（無則留空）"
                    value={values.dietaryNotes}
                    onChange={(e) => onChange('dietaryNotes', e.target.value)}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* 身分選擇 */}
        <div className="field-group">
          <span className="field-label">
            學員身分與計費方式 <span className="req-star">*</span>
          </span>
          <div className="choice-grid choice-grid--2col" role="radiogroup" aria-label="學員身分">
            <button
              type="button"
              id="radio-member-existing"
              role="radio"
              aria-checked={values.memberType === 'existing'}
              className={`choice-card ${values.memberType === 'existing' ? 'choice-card--selected' : ''}`}
              onClick={() => {
                onChange('memberType', 'existing');
                onChange('newMemberPlan', null);
              }}
            >
              <span className="choice-card-title">舊會員</span>
              <span className="choice-card-desc">以現有剩餘時數折抵（含專案優惠）</span>
            </button>

            <button
              type="button"
              id="radio-member-new"
              role="radio"
              aria-checked={values.memberType === 'new'}
              className={`choice-card ${values.memberType === 'new' ? 'choice-card--selected' : ''}`}
              onClick={() => {
                onChange('memberType', 'new');
                if (!values.newMemberPlan) {
                  onChange(
                    'newMemberPlan',
                    evaluation.isProjectPromoEligible ? 'project_quote' : 'plan_10h',
                  );
                }
              }}
            >
              <span className="choice-card-title">新生／需儲值</span>
              <span className="choice-card-desc">選擇 10H / 30H 或專案待報價</span>
            </button>
          </div>

          {/* 舊會員專屬提醒 + 查詢剩餘時數引導卡片 */}
          {values.memberType === 'existing' && (
            <div className="member-callout-card" id="existing-member-hours-card">
              <div className="member-callout-warn">
                ⚠️ 提醒：若本次排課超過現存時數，須先完成儲值。
              </div>
              <div>
                <h3 className="member-callout-title">🔍 查詢目前剩餘時數</h3>
                <p className="member-callout-text">
                  忘記還剩幾小時？點此開啟恆星會員 App，輸入您的 Email 即可即時查詢
                </p>
              </div>
              <a
                href={CAMP_INFO.memberAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-dark btn-sm"
                style={{ alignSelf: 'flex-start' }}
              >
                <span>開啟恆星會員 App 查詢時數</span>
                <ExternalLinkIcon size={14} />
              </a>
            </div>
          )}

          {/* 新生／需儲值方案 */}
          {values.memberType === 'new' && (
            <div className="choice-grid" style={{ marginTop: 10 }} role="radiogroup" aria-label="選擇儲值方案">
              {NEW_MEMBER_PLANS.map((plan) => {
                const selected = values.newMemberPlan === plan.id;
                const isRecommendedQuote =
                  plan.id === 'project_quote' && evaluation.isProjectPromoEligible;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    id={`plan-${plan.id}`}
                    role="radio"
                    aria-checked={selected}
                    className={`choice-card ${selected ? 'choice-card--selected' : ''}`}
                    onClick={() => onChange('newMemberPlan', plan.id)}
                  >
                    <div className="choice-card-top">
                      <span className="choice-card-title">
                        {plan.title}
                        {isRecommendedQuote && (
                          <span className="tag tag--gold" style={{ marginLeft: 6 }}>
                            已達標推薦
                          </span>
                        )}
                      </span>
                      <span className="choice-card-price">{plan.priceText}</span>
                    </div>
                    <span className="choice-card-desc">{plan.subtitle}</span>
                    {isAnniversaryActive && (
                      <span className="field-hint" style={{ color: '#92400E', fontWeight: 600 }}>
                        🎁 1/10 前完成：{plan.giftTitle}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 週年慶第二階段贈品區塊（<= 2027/01/10 自動顯示，超過自動隱藏） */}
        {isAnniversaryActive && (
          <div className="conditional-panel conditional-panel--gift" id="anniversary-gift-panel">
            <div>
              <span className="tag tag--gold" style={{ marginBottom: 6 }}>
                🎁 週年慶第二階段限定（{CAMP_INFO.giftDeadlineDisplay} 前）
              </span>
              <p className="member-callout-text" style={{ color: '#78350F', fontWeight: 600 }}>
                {giftEligibility.helperText}
              </p>
            </div>

            {giftEligibility.eligible && (
              <>
                <label className="checkbox-row">
                  <input
                    id="checkbox-anniversary-gift"
                    type="checkbox"
                    checked={values.anniversaryGiftClaimed}
                    onChange={(e) => onChange('anniversaryGiftClaimed', e.target.checked)}
                  />
                  <span>
                    <strong style={{ display: 'block', fontSize: 14.5 }}>
                      領取週年慶贈品：{giftEligibility.giftTitle}
                    </strong>
                    <span className="field-hint">
                      請選擇下方短 T 尺寸，以利工作室統一預留。
                    </span>
                  </span>
                </label>

                {values.anniversaryGiftClaimed && (
                  <>
                    <div className="field-group">
                      <span className="field-label" style={{ fontSize: 13.5 }}>
                        短 T 尺寸 <span className="req-star">*</span>
                      </span>
                      <div className="size-grid" role="radiogroup" aria-label="短 T 尺寸選擇">
                        {SHIRT_SIZES.map((size) => (
                          <button
                            key={size}
                            type="button"
                            role="radio"
                            aria-checked={values.shirtSize === size}
                            className={`size-btn ${values.shirtSize === size ? 'size-btn--selected' : ''}`}
                            onClick={() => onChange('shirtSize', size)}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                    </div>

                    {giftEligibility.includesDobok && (
                      <div className="field-group">
                        <label className="field-label" htmlFor="input-dobok-note">
                          標準道服身高／尺寸備註（選填）
                        </label>
                        <input
                          id="input-dobok-note"
                          type="text"
                          className="text-input"
                          placeholder="例如：身高 145cm，偏瘦"
                          value={values.dobokNote}
                          onChange={(e) => onChange('dobokNote', e.target.value)}
                        />
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        )}

        <button
          type="submit"
          id="submit-booking-btn"
          className="btn btn-primary btn-full"
          disabled={isSubmitting || evaluation.totalHours === 0}
        >
          {isSubmitting
            ? '正在確認名額並建立預約...'
            : evaluation.totalHours === 0
              ? '請先於上方選擇上課時段'
              : `送出選課預約（共 ${evaluation.totalHours} 小時）`}
        </button>
      </div>
    </form>
  );
}
