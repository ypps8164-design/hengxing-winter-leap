import type { CreateBookingInput } from '../types/booking';

/**
 * 內建於本機開發模式教練後台的「載入示範資料」測試腳本：
 * - 12:00–13:00 為午間用餐休息時間（非上課時間、不扣時數）
 * - 1/21 10:00-11:00 剛好 5/5（額滿禁用）
 * - 1/21 11:00-12:00 與 13:00-14:00 為 3/5、4/5（橘色剩餘名額警示）
 * - 涵蓋舊會員、10H 新生、30H 新生、深度專案連續 5 天達 4H 學員、跨午休代訂午餐與過敏備註
 */
export const DEMO_BOOKING_INPUTS: readonly CreateBookingInput[] = [
  {
    studentName: '林宥辰',
    parentName: '林媽媽',
    phone: '0912-345-678',
    goalGroups: ['3/12-14 草莓盃備戰', '寒假深度陪伴'],
    memberType: 'new',
    newMemberPlan: 'project_quote',
    selectedSlots: {
      '2027-01-21': ['10:00-11:00', '11:00-12:00', '13:00-14:00', '14:00-15:00'],
      '2027-01-22': ['10:00-11:00', '11:00-12:00', '13:00-14:00', '14:00-15:00'],
      '2027-01-23': ['10:00-11:00', '11:00-12:00', '13:00-14:00', '14:00-15:00'],
      '2027-01-24': ['10:00-11:00', '11:00-12:00', '13:00-14:00', '14:00-15:00'],
      '2027-01-25': ['10:00-11:00', '11:00-12:00', '13:00-14:00', '14:00-15:00'],
    },
    needLunch: true,
    lunchDates: ['2027-01-21', '2027-01-22', '2027-01-23', '2027-01-24', '2027-01-25'],
    dietaryNotes: '不吃牛肉、海鮮過敏',
    anniversaryGiftClaimed: true,
    shirtSize: 'S',
    dobokNote: '',
  },
  {
    studentName: '陳品妍',
    parentName: '陳爸爸',
    phone: '0928-112-334',
    goalGroups: ['3 月黑帶晉段'],
    memberType: 'existing',
    newMemberPlan: null,
    selectedSlots: {
      '2027-01-21': ['10:00-11:00', '11:00-12:00', '13:00-14:00', '14:00-15:00', '15:00-16:00'],
      '2027-01-22': ['14:00-15:00', '15:00-16:00'],
    },
    needLunch: true,
    lunchDates: ['2027-01-21'],
    dietaryNotes: '正常飲食，飯少一點',
    anniversaryGiftClaimed: false,
    shirtSize: '',
    dobokNote: '',
  },
  {
    studentName: '張宇樂',
    parentName: '張媽媽',
    phone: '0933-887-621',
    goalGroups: ['3/12-14 草莓盃備戰'],
    memberType: 'new',
    newMemberPlan: 'plan_30h',
    selectedSlots: {
      '2027-01-21': ['10:00-11:00', '11:00-12:00', '13:00-14:00'],
      '2027-01-26': ['10:00-11:00', '11:00-12:00', '13:00-14:00', '14:00-15:00'],
    },
    needLunch: true,
    lunchDates: ['2027-01-21', '2027-01-26'],
    dietaryNotes: '蛋奶素',
    anniversaryGiftClaimed: true,
    shirtSize: 'M',
    dobokNote: '身高 148cm',
  },
  {
    studentName: '黃子軒',
    parentName: '黃小姐',
    phone: '0955-402-918',
    goalGroups: ['寒假深度陪伴'],
    memberType: 'new',
    newMemberPlan: 'plan_10h',
    selectedSlots: {
      '2027-01-21': ['10:00-11:00', '11:00-12:00'],
      '2027-01-28': ['15:00-16:00', '16:00-17:00'],
    },
    needLunch: false,
    lunchDates: [],
    dietaryNotes: '',
    anniversaryGiftClaimed: true,
    shirtSize: 'XS',
    dobokNote: '',
  },
  {
    studentName: '吳采霓',
    parentName: '吳媽媽',
    phone: '0971-220-509',
    goalGroups: ['3 月黑帶晉段', '3/12-14 草莓盃備戰'],
    memberType: 'existing',
    newMemberPlan: null,
    selectedSlots: {
      '2027-01-21': ['10:00-11:00', '15:00-16:00', '16:00-17:00'],
      '2027-01-29': ['16:00-17:00', '17:00-18:00'],
    },
    needLunch: false,
    lunchDates: [],
    dietaryNotes: '',
    anniversaryGiftClaimed: false,
    shirtSize: '',
    dobokNote: '',
  },
];
