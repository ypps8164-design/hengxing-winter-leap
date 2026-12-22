import type { GoalGroup, NewMemberPlanConfig, ShirtSize } from '../types/booking';

export interface CampDateItem {
  date: string; // YYYY-MM-DD
  shortLabel: string; // e.g. 1/21
  weekday: string; // e.g. 四
  isWeekend: boolean;
}

export interface TimeSlotItem {
  id: string; // e.g. 10:00-11:00
  startHour: number;
  endHour: number;
  label: string; // e.g. 10:00–11:00
  shortLabel: string; // e.g. 10:00
  period: 'morning' | 'afternoon';
}

export const LUNCH_BREAK_SLOT = {
  id: '12:00-13:00',
  startHour: 12,
  endHour: 13,
  label: '12:00–13:00',
  shortLabel: '12:00',
  title: '午間用餐休息時間',
  subtitle: '非上課時間・不扣時數（如需代訂午餐僅另收餐費）',
} as const;

export const CAMP_INFO = {
  title: '恆星・冬日躍升計畫',
  subtitle: '2027 寒假自主訓練',
  organizer: '恆星運動工作室',
  address: '新北市林口區佳林路 235 號 5 樓',
  lineUrl: 'https://lin.ee/seSyCH9',
  memberAppUrl: 'https://hengxing-hub.glideos.app',
  dateRangeDisplay: '2027/01/21（四）— 02/01（一）',
  deadlineDisplay: '2027/01/20 23:59',
  giftDeadlineDisplay: '2027/01/10',
} as const;

/**
 * 2027/01/21（四）至 2027/02/01（一），共 12 天
 */
export const CAMP_DATES: readonly CampDateItem[] = [
  { date: '2027-01-21', shortLabel: '1/21', weekday: '四', isWeekend: false },
  { date: '2027-01-22', shortLabel: '1/22', weekday: '五', isWeekend: false },
  { date: '2027-01-23', shortLabel: '1/23', weekday: '六', isWeekend: true },
  { date: '2027-01-24', shortLabel: '1/24', weekday: '日', isWeekend: true },
  { date: '2027-01-25', shortLabel: '1/25', weekday: '一', isWeekend: false },
  { date: '2027-01-26', shortLabel: '1/26', weekday: '二', isWeekend: false },
  { date: '2027-01-27', shortLabel: '1/27', weekday: '三', isWeekend: false },
  { date: '2027-01-28', shortLabel: '1/28', weekday: '四', isWeekend: false },
  { date: '2027-01-29', shortLabel: '1/29', weekday: '五', isWeekend: false },
  { date: '2027-01-30', shortLabel: '1/30', weekday: '六', isWeekend: true },
  { date: '2027-01-31', shortLabel: '1/31', weekday: '日', isWeekend: true },
  { date: '2027-02-01', shortLabel: '2/1', weekday: '一', isWeekend: false },
];

/**
 * 每日 10:00–19:00 扣除 12:00–13:00 午間用餐休息，共 8 個正式上課計費時段
 */
export const TIME_SLOTS: readonly TimeSlotItem[] = [
  { id: '10:00-11:00', startHour: 10, endHour: 11, label: '10:00–11:00', shortLabel: '10:00', period: 'morning' },
  { id: '11:00-12:00', startHour: 11, endHour: 12, label: '11:00–12:00', shortLabel: '11:00', period: 'morning' },
  { id: '13:00-14:00', startHour: 13, endHour: 14, label: '13:00–14:00', shortLabel: '13:00', period: 'afternoon' },
  { id: '14:00-15:00', startHour: 14, endHour: 15, label: '14:00–15:00', shortLabel: '14:00', period: 'afternoon' },
  { id: '15:00-16:00', startHour: 15, endHour: 16, label: '15:00–16:00', shortLabel: '15:00', period: 'afternoon' },
  { id: '16:00-17:00', startHour: 16, endHour: 17, label: '16:00–17:00', shortLabel: '16:00', period: 'afternoon' },
  { id: '17:00-18:00', startHour: 17, endHour: 18, label: '17:00–18:00', shortLabel: '17:00', period: 'afternoon' },
  { id: '18:00-19:00', startHour: 18, endHour: 19, label: '18:00–19:00', shortLabel: '18:00', period: 'afternoon' },
];

/**
 * 可調整之商業規則常數
 */
export const BUSINESS_RULES = {
  /** 每時段嚴格人數上限 */
  MAX_CAPACITY_PER_SLOT: 5,
  /** 剩餘名額小於等於此數時顯示橘色警示（1–2 位） */
  LOW_SEAT_WARNING_THRESHOLD: 2,
  /** 規則 A：單日選課達此小時數（含）以上，顯示多元運動課表提示 */
  DAILY_EXTENDED_HOURS_MIN: 4,
  /** 規則 B：午間用餐休息時段（非上課時間不扣時數；單日同時含上午與下午時段即觸發跨午休代訂午餐） */
  LUNCH_BREAK_START_HOUR: 12,
  LUNCH_BREAK_END_HOUR: 13,
  /** 規則 C：連續達此天數（含）以上且每日達 DAILY_EXTENDED_HOURS_MIN，觸發深度專案優惠 */
  PROJECT_PROMO_MIN_CONSECUTIVE_DAYS: 5,
  /** 排課截止時間（嚴格鎖定台灣時間 2027/01/20 23:59:59.999 UTC+8） */
  BOOKING_DEADLINE_ISO: '2027-01-20T23:59:59.999+08:00',
  BOOKING_DEADLINE_UTC_MS: Date.UTC(2027, 0, 20, 15, 59, 59, 999),
  /** 週年慶第二階段贈品截止時間（嚴格鎖定台灣時間 2027/01/10 23:59:59.999 UTC+8） */
  ANNIVERSARY_GIFT_DEADLINE_ISO: '2027-01-10T23:59:59.999+08:00',
  ANNIVERSARY_GIFT_DEADLINE_UTC_MS: Date.UTC(2027, 0, 10, 15, 59, 59, 999),
} as const;

export const GOAL_GROUPS: readonly GoalGroup[] = [
  '3/12-14 草莓盃備戰',
  '3 月黑帶晉段',
  '寒假深度陪伴',
];

export const SHIRT_SIZES: readonly ShirtSize[] = ['XS', 'S', 'M', 'L', 'XL', '2XL'];

export const NEW_MEMBER_PLANS: readonly NewMemberPlanConfig[] = [
  {
    id: 'plan_10h',
    title: '10H 寒假儲值方案',
    priceText: '$7,000',
    subtitle: '平均 $700 / 小時',
    giftTitle: '週年慶限定短 T',
    includesDobok: false,
  },
  {
    id: 'plan_30h',
    title: '30H 寒假儲值方案',
    priceText: '$19,000',
    subtitle: '平均約 $633 / 小時・最超值',
    giftTitle: '標準道服 ＋ 週年慶限定短 T',
    includesDobok: true,
  },
  {
    id: 'project_quote',
    title: '達專案資格待報價',
    priceText: '專人另行報價',
    subtitle: '連續 5 天以上且每日達 4H 適用',
    giftTitle: '深度專案週年慶贈品（短 T）',
    includesDobok: false,
  },
];

function resolveAdminPin(): string {
  const raw = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_ADMIN_PIN?.trim() : undefined;
  if (raw && /^\d{4}$/.test(raw)) {
    return raw;
  }
  return '2027';
}

const isProductionBuild =
  typeof import.meta !== 'undefined' && Boolean(import.meta.env?.PROD);

const forceDemoTools =
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_ENABLE_DEMO_TOOLS === 'true';

export const ADMIN_CONFIG = {
  /** 教練端 4 位數簡易 PIN 碼（透過環境變數 VITE_ADMIN_PIN 設定，未設定時預設 2027） */
  PIN: resolveAdminPin(),
  IS_PRODUCTION: isProductionBuild,
  /** 正式環境自動隱藏「載入示範資料／清空資料」工具按鈕 */
  SHOW_DEMO_TOOLS: !isProductionBuild || forceDemoTools,
  SESSION_STORAGE_KEY: 'hengxing_winter_2027_admin_unlocked',
} as const;
