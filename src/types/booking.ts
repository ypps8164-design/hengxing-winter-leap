export type SlotKey = `${string}_${string}`; // `${YYYY-MM-DD}_${HH:00-HH:00}`

export type SelectedSlotsByDate = Record<string, string[]>;

export type MemberType = 'existing' | 'new';

export type NewMemberPlanId = 'plan_10h' | 'plan_30h' | 'project_quote';

export type GoalGroup = '3/12-14 草莓盃備戰' | '3 月黑帶晉段' | '寒假深度陪伴';

export type ShirtSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | '2XL';

export type AdminFollowUpStatus = 'pending' | 'confirmed';

export interface NewMemberPlanConfig {
  id: NewMemberPlanId;
  title: string;
  priceText: string;
  subtitle: string;
  giftTitle: string;
  includesDobok: boolean;
}

export interface ProjectPromoStreak {
  startDate: string;
  endDate: string;
  days: number;
}

export interface BookingRuleEvaluation {
  totalHours: number;
  selectedDaysCount: number;
  hoursByDate: Record<string, number>;
  /** 規則 A：單日達 DAILY_EXTENDED_HOURS_MIN（含 4H）以上之日期 */
  extendedHoursDates: string[];
  /** 規則 B：可代訂午餐之日期（含 12:00-13:00） */
  lunchEligibleDates: string[];
  /** 規則 C：是否符合深度專案優惠（連續 >= 5 天且每日 >= 4H） */
  isProjectPromoEligible: boolean;
  projectPromoStreak: ProjectPromoStreak | null;
}

export interface GiftEligibility {
  eligible: boolean;
  giftTitle: string;
  includesDobok: boolean;
  helperText: string;
}

export interface BookingRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  studentName: string;
  parentName: string;
  phone: string;
  goalGroups: GoalGroup[];
  memberType: MemberType;
  newMemberPlan: NewMemberPlanId | null;
  selectedSlots: SelectedSlotsByDate;
  slotKeys: SlotKey[];
  totalHours: number;
  selectedDaysCount: number;
  extendedHoursDates: string[];
  lunchEligibleDates: string[];
  needLunch: boolean;
  lunchDates: string[];
  dietaryNotes: string;
  isProjectPromoEligible: boolean;
  projectPromoStreak: ProjectPromoStreak | null;
  anniversaryGiftClaimed: boolean;
  anniversaryGiftSummary: string;
  shirtSize: ShirtSize | '';
  dobokNote: string;
  adminStatus: AdminFollowUpStatus;
  adminNote: string;
}

export interface CreateBookingInput {
  studentName: string;
  parentName: string;
  phone: string;
  goalGroups: GoalGroup[];
  memberType: MemberType;
  newMemberPlan: NewMemberPlanId | null;
  selectedSlots: SelectedSlotsByDate;
  needLunch: boolean;
  lunchDates: string[];
  dietaryNotes: string;
  anniversaryGiftClaimed: boolean;
  shirtSize: ShirtSize | '';
  dobokNote?: string;
  /** 用於測試或記錄送出時間，預設為 new Date() */
  submittedAt?: Date;
}

export interface UpdateBookingInput {
  studentName?: string;
  parentName?: string;
  phone?: string;
  goalGroups?: GoalGroup[];
  memberType?: MemberType;
  newMemberPlan?: NewMemberPlanId | null;
  selectedSlots?: SelectedSlotsByDate;
  needLunch?: boolean;
  lunchDates?: string[];
  dietaryNotes?: string;
  anniversaryGiftClaimed?: boolean;
  shirtSize?: ShirtSize | '';
  dobokNote?: string;
  adminStatus?: AdminFollowUpStatus;
  adminNote?: string;
}

export interface BookingStoreState {
  bookings: BookingRecord[];
  /** 每個 SlotKey 目前已預約人數（0..5） */
  slotOccupancy: Record<SlotKey, number>;
  /** 每個 SlotKey 對應之學員名單（方便教練後台矩陣即時點擊檢視） */
  slotBookings: Record<SlotKey, BookingRecord[]>;
}
