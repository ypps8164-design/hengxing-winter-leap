import {
  BUSINESS_RULES,
  CAMP_DATES,
  CAMP_INFO,
  NEW_MEMBER_PLANS,
  TIME_SLOTS,
} from '../config/campConfig';
import type {
  BookingRecord,
  BookingRuleEvaluation,
  GiftEligibility,
  MemberType,
  NewMemberPlanId,
  ProjectPromoStreak,
  SelectedSlotsByDate,
  SlotKey,
} from '../types/booking';

const VALID_DATE_ORDER = CAMP_DATES.map((d) => d.date);
const VALID_DATE_SET = new Set<string>(VALID_DATE_ORDER);
const DATE_META_MAP = new Map(CAMP_DATES.map((d) => [d.date, d]));

const VALID_SLOT_ORDER = TIME_SLOTS.map((s) => s.id);
const VALID_SLOT_SET = new Set<string>(VALID_SLOT_ORDER);
const SLOT_INDEX_MAP = new Map(TIME_SLOTS.map((s, idx) => [s.id, idx]));

export function makeSlotKey(date: string, slotId: string): SlotKey {
  return `${date}_${slotId}`;
}

export function parseSlotKey(key: SlotKey): { date: string; slotId: string } {
  const sepIndex = key.indexOf('_');
  return {
    date: key.slice(0, sepIndex),
    slotId: key.slice(sepIndex + 1),
  };
}

export function formatDateWithWeekday(isoDate: string): string {
  const meta = DATE_META_MAP.get(isoDate);
  if (!meta) return isoDate;
  return `${meta.shortLabel}（${meta.weekday}）`;
}

/**
 * 標準化選課表：過濾無效日期／時段、去重並依時間軸排序
 */
export function normalizeSelectedSlots(raw: SelectedSlotsByDate): SelectedSlotsByDate {
  const normalized: SelectedSlotsByDate = {};
  for (const date of VALID_DATE_ORDER) {
    const slots = raw[date];
    if (!slots || slots.length === 0) continue;
    const uniqueValid = Array.from(new Set(slots.filter((id) => VALID_SLOT_SET.has(id))));
    if (uniqueValid.length === 0) continue;
    uniqueValid.sort((a, b) => (SLOT_INDEX_MAP.get(a) ?? 0) - (SLOT_INDEX_MAP.get(b) ?? 0));
    normalized[date] = uniqueValid;
  }
  return normalized;
}

export function flattenSelectedSlots(selected: SelectedSlotsByDate): SlotKey[] {
  const normalized = normalizeSelectedSlots(selected);
  const keys: SlotKey[] = [];
  for (const date of VALID_DATE_ORDER) {
    const slots = normalized[date];
    if (!slots) continue;
    for (const slotId of slots) {
      keys.push(makeSlotKey(date, slotId));
    }
  }
  return keys;
}

const SLOT_META_MAP = new Map(TIME_SLOTS.map((s) => [s.id, s]));

function parseSlotHours(slotId: string): { startHour: number; endHour: number } | null {
  const known = SLOT_META_MAP.get(slotId);
  if (known) return { startHour: known.startHour, endHour: known.endHour };
  const match = /^(\d{2}):00-(\d{2}):00$/.exec(slotId);
  if (!match) return null;
  return { startHour: Number(match[1]), endHour: Number(match[2]) };
}

/**
 * 合併連續時段以便家長快速閱讀，例如 ['10:00-11:00', '11:00-12:00', '13:00-14:00'] -> '10:00–12:00、13:00–14:00'
 * （12:00–13:00 為午間用餐時間不扣時數，會自然分開顯示上午與下午時段）
 */
export function formatCompactTimeRanges(slotIds: string[]): string {
  const parsed = slotIds
    .map((id) => parseSlotHours(id))
    .filter((item): item is { startHour: number; endHour: number } => item !== null)
    .sort((a, b) => a.startHour - b.startHour);

  if (parsed.length === 0) return '';

  const ranges: string[] = [];
  let rangeStart = parsed[0];
  let rangeEnd = parsed[0];

  for (let i = 1; i < parsed.length; i += 1) {
    const curr = parsed[i];
    if (curr.startHour === rangeEnd.endHour) {
      rangeEnd = curr;
    } else {
      ranges.push(
        `${String(rangeStart.startHour).padStart(2, '0')}:00–${String(rangeEnd.endHour).padStart(2, '0')}:00`,
      );
      rangeStart = curr;
      rangeEnd = curr;
    }
  }
  ranges.push(
    `${String(rangeStart.startHour).padStart(2, '0')}:00–${String(rangeEnd.endHour).padStart(2, '0')}:00`,
  );
  return ranges.join('、');
}

/**
 * 核心商業規則評估（純函式）
 * - 規則 A：單日 >= DAILY_EXTENDED_HOURS_MIN (4H，不含 12:00–13:00 午休) → 多元運動課表
 * - 規則 B：單日同時選擇上午（10:00–12:00）與下午（13:00–19:00）時段，跨越 12:00–13:00 午間用餐 → 可代訂午餐（另收餐費、不扣時數）
 * - 規則 C：連續 >= PROJECT_PROMO_MIN_CONSECUTIVE_DAYS (5 天) 且每日 >= 4H → 深度專案優惠
 */
export function evaluateBookingRules(rawSelected: SelectedSlotsByDate): BookingRuleEvaluation {
  const normalized = normalizeSelectedSlots(rawSelected);
  const hoursByDate: Record<string, number> = {};
  const extendedHoursDates: string[] = [];
  const lunchEligibleDates: string[] = [];

  let totalHours = 0;
  let selectedDaysCount = 0;

  for (const date of VALID_DATE_ORDER) {
    const slots = normalized[date] ?? [];
    const hours = slots.length;
    hoursByDate[date] = hours;
    if (hours > 0) {
      totalHours += hours;
      selectedDaysCount += 1;
    }
    if (hours >= BUSINESS_RULES.DAILY_EXTENDED_HOURS_MIN) {
      extendedHoursDates.push(date);
    }

    const hasMorning = slots.some((id) => {
      const meta = SLOT_META_MAP.get(id);
      return meta ? meta.startHour < BUSINESS_RULES.LUNCH_BREAK_START_HOUR : false;
    });
    const hasAfternoon = slots.some((id) => {
      const meta = SLOT_META_MAP.get(id);
      return meta ? meta.startHour >= BUSINESS_RULES.LUNCH_BREAK_END_HOUR : false;
    });
    if (hasMorning && hasAfternoon) {
      lunchEligibleDates.push(date);
    }
  }

  // 偵測「連續日曆日皆 >= DAILY_EXTENDED_HOURS_MIN」之最長區段
  let bestStreak: ProjectPromoStreak | null = null;
  let currentStartIdx = -1;
  let currentLen = 0;

  for (let i = 0; i < VALID_DATE_ORDER.length; i += 1) {
    const date = VALID_DATE_ORDER[i];
    const meetsDailyHours = (hoursByDate[date] ?? 0) >= BUSINESS_RULES.DAILY_EXTENDED_HOURS_MIN;
    if (meetsDailyHours) {
      if (currentLen === 0) currentStartIdx = i;
      currentLen += 1;
      if (!bestStreak || currentLen > bestStreak.days) {
        bestStreak = {
          startDate: VALID_DATE_ORDER[currentStartIdx],
          endDate: VALID_DATE_ORDER[i],
          days: currentLen,
        };
      }
    } else {
      currentLen = 0;
      currentStartIdx = -1;
    }
  }

  const isProjectPromoEligible =
    bestStreak !== null && bestStreak.days >= BUSINESS_RULES.PROJECT_PROMO_MIN_CONSECUTIVE_DAYS;

  return {
    totalHours,
    selectedDaysCount,
    hoursByDate,
    extendedHoursDates,
    lunchEligibleDates,
    isProjectPromoEligible,
    projectPromoStreak: isProjectPromoEligible ? bestStreak : null,
  };
}

/**
 * 排課截止判斷（嚴格鎖定台灣時間 2027/01/20 23:59:59.999 UTC+8，不受使用者裝置時區影響）
 */
export function isBookingDeadlinePassed(now: Date = new Date()): boolean {
  return now.getTime() > BUSINESS_RULES.BOOKING_DEADLINE_UTC_MS;
}

/**
 * 週年慶第二階段贈品期間判斷（嚴格鎖定台灣時間 <= 2027/01/10 23:59:59.999 UTC+8）
 */
export function isAnniversaryGiftPeriod(now: Date = new Date()): boolean {
  return now.getTime() <= BUSINESS_RULES.ANNIVERSARY_GIFT_DEADLINE_UTC_MS;
}

/**
 * 計算方案與專案優惠對應之週年慶贈品資格
 */
export function getGiftEligibility(
  memberType: MemberType,
  newMemberPlan: NewMemberPlanId | null,
  isProjectPromoEligible: boolean,
): GiftEligibility {
  if (memberType === 'new') {
    const plan = NEW_MEMBER_PLANS.find((p) => p.id === newMemberPlan);
    if (plan) {
      return {
        eligible: true,
        giftTitle: plan.giftTitle,
        includesDobok: plan.includesDobok,
        helperText:
          plan.id === 'plan_30h'
            ? '30H 方案享週年慶第二階段加碼：標準道服 ＋ 限定短 T！'
            : plan.id === 'plan_10h'
              ? '10H 方案享週年慶第二階段加碼：限定短 T 一件！'
              : '符合深度專案優惠，1/10 前完成報名同享週年慶贈品！',
      };
    }
    return {
      eligible: false,
      giftTitle: '',
      includesDobok: false,
      helperText: '請先選擇上方儲值或專案方案，即可顯示對應週年慶贈品。',
    };
  }

  // 舊會員：達專案優惠資格者同享週年慶贈品
  if (isProjectPromoEligible) {
    return {
      eligible: true,
      giftTitle: '深度專案週年慶贈品（限定短 T）',
      includesDobok: false,
      helperText: '恭喜達標深度專案優惠！1/10 前完成仍可併用週年慶限定短 T 贈品。',
    };
  }

  return {
    eligible: false,
    giftTitle: '',
    includesDobok: false,
    helperText: '舊會員使用原有時數折抵；若達「連續 5 天每日 4H」專案資格，或改選儲值方案即可領取週年慶贈品。',
  };
}

export function getPlanDisplayLabel(
  memberType: MemberType,
  newMemberPlan: NewMemberPlanId | null,
  isProjectPromoEligible: boolean,
): string {
  if (memberType === 'existing') {
    return isProjectPromoEligible
      ? '舊會員（時數折抵｜符合深度專案優惠）'
      : '舊會員（現有剩餘時數折抵）';
  }
  const found = NEW_MEMBER_PLANS.find((p) => p.id === newMemberPlan);
  if (!found) return '新生／需儲值（未選擇方案）';
  return `新生／需儲值｜${found.title}（${found.priceText}）`;
}

export function isValidCampDate(date: string): boolean {
  return VALID_DATE_SET.has(date);
}

/**
 * 產生 LINE@ 回報用純文字明細
 */
export function formatLineReportText(booking: BookingRecord): string {
  const lines: string[] = [
    `✦ ${CAMP_INFO.title}（${CAMP_INFO.subtitle}）選課明細 ✦`,
    `預約編號：${booking.id}`,
    `學員姓名：${booking.studentName}`,
    `家長稱呼：${booking.parentName}`,
    `聯絡電話：${booking.phone}`,
    `目標分組：${booking.goalGroups.length > 0 ? booking.goalGroups.join('、') : '未填寫'}`,
    `方案身分：${getPlanDisplayLabel(booking.memberType, booking.newMemberPlan, booking.isProjectPromoEligible)}`,
    `總計時數：${booking.totalHours} 小時（共 ${booking.selectedDaysCount} 天）`,
  ];

  if (booking.isProjectPromoEligible && booking.projectPromoStreak) {
    lines.push(
      `🎉 深度專案優惠資格：已達標（${formatDateWithWeekday(booking.projectPromoStreak.startDate)}～${formatDateWithWeekday(booking.projectPromoStreak.endDate)} 連續 ${booking.projectPromoStreak.days} 天皆達 ${BUSINESS_RULES.DAILY_EXTENDED_HOURS_MIN}H，另行報價）`,
    );
  }

  lines.push('', '【每日選課時段】');
  for (const date of VALID_DATE_ORDER) {
    const slots = booking.selectedSlots[date];
    if (!slots || slots.length === 0) continue;
    const tags: string[] = [];
    if (booking.extendedHoursDates.includes(date)) tags.push('多元課表');
    if (booking.needLunch && booking.lunchDates.includes(date)) tags.push('代訂午餐');
    const tagStr = tags.length > 0 ? ` [${tags.join(' / ')}]` : '';
    lines.push(`• ${formatDateWithWeekday(date)}：${formatCompactTimeRanges(slots)}（${slots.length}H）${tagStr}`);
  }

  if (booking.needLunch && booking.lunchDates.length > 0) {
    lines.push(
      '',
      `【跨午休代訂午餐（12:00–13:00 用餐時間不扣時數，另收餐費）】${booking.lunchDates.map(formatDateWithWeekday).join('、')}`,
      `飲食禁忌／備註：${booking.dietaryNotes.trim() || '無'}`,
    );
  }

  if (booking.anniversaryGiftClaimed && booking.anniversaryGiftSummary) {
    lines.push(
      '',
      `【週年慶第二階段贈品】${booking.anniversaryGiftSummary}`,
      `短 T 尺寸：${booking.shirtSize || '未填寫'}${booking.dobokNote ? `｜道服備註：${booking.dobokNote}` : ''}`,
    );
  }

  lines.push('', `地點：${CAMP_INFO.address}`, '以上選課明細請教練協助確認，謝謝！');
  return lines.join('\n');
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * 匯出 UTF-8 with BOM CSV（確保 Excel 開啟繁體中文完全不亂碼）
 */
export function exportBookingsToCsv(bookings: BookingRecord[]): string {
  const headers = [
    '預約編號',
    '送出時間',
    '核對狀態',
    '學員姓名',
    '家長稱呼',
    '聯絡電話',
    '目標分組',
    '身分與方案',
    '總時數',
    '已選天數',
    '深度專案優惠',
    '單日達4H多元課表日期',
    '需代訂午餐',
    '代訂午餐日期',
    '飲食禁忌備註',
    '週年慶贈品',
    '短T尺寸',
    '道服備註',
    '每日選課明細',
    '教練備註',
  ];

  const rows = bookings.map((b) => {
    const scheduleSummary = VALID_DATE_ORDER.filter((d) => (b.selectedSlots[d]?.length ?? 0) > 0)
      .map((d) => `${formatDateWithWeekday(d)} ${formatCompactTimeRanges(b.selectedSlots[d])} (${b.selectedSlots[d].length}H)`)
      .join(' | ');

    return [
      b.id,
      new Date(b.createdAt).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', hour12: false }),
      b.adminStatus === 'confirmed' ? '已核對' : '待處理',
      b.studentName,
      b.parentName,
      b.phone,
      b.goalGroups.join(' / '),
      getPlanDisplayLabel(b.memberType, b.newMemberPlan, b.isProjectPromoEligible),
      b.totalHours,
      b.selectedDaysCount,
      b.isProjectPromoEligible ? '符合（待報價）' : '否',
      b.extendedHoursDates.map(formatDateWithWeekday).join('、'),
      b.needLunch && b.lunchDates.length > 0 ? '是' : '否',
      b.needLunch ? b.lunchDates.map(formatDateWithWeekday).join('、') : '',
      b.dietaryNotes,
      b.anniversaryGiftClaimed ? b.anniversaryGiftSummary : '',
      b.anniversaryGiftClaimed ? b.shirtSize : '',
      b.anniversaryGiftClaimed ? b.dobokNote : '',
      scheduleSummary,
      b.adminNote,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // \uFEFF 為 UTF-8 BOM
  return `\uFEFF${headers.map(escapeCsvCell).join(',')}\r\n${rows.join('\r\n')}`;
}
