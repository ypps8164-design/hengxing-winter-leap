import { BUSINESS_RULES } from '../config/campConfig';
import type {
  BookingRecord,
  BookingStoreState,
  CreateBookingInput,
  SlotKey,
  UpdateBookingInput,
} from '../types/booking';
import { formatDateWithWeekday, parseSlotKey } from '../utils/bookingRules';

/**
 * 當任一選取時段達人數上限（5 人）時拋出，供 UI 顯示具體客滿時段並防止超賣
 */
export class SlotCapacityExceededError extends Error {
  public readonly conflictingSlots: SlotKey[];

  constructor(conflictingSlots: SlotKey[]) {
    const readable = conflictingSlots
      .map((key) => {
        const { date, slotId } = parseSlotKey(key);
        return `${formatDateWithWeekday(date)} ${slotId}`;
      })
      .join('、');
    super(`以下時段已達 ${BUSINESS_RULES.MAX_CAPACITY_PER_SLOT} 人上限，無法預約：${readable}`);
    this.name = 'SlotCapacityExceededError';
    this.conflictingSlots = conflictingSlots;
  }
}

export class BookingNotFoundError extends Error {
  constructor(id: string) {
    super(`找不到預約資料（編號：${id}）`);
    this.name = 'BookingNotFoundError';
  }
}

/**
 * 預約資料存取層介面（Repository Pattern）
 *
 * MVP 階段使用 LocalStorageBookingRepository，
 * 第二階段只需替換為 FirestoreBookingRepository（底層採用 Firestore runTransaction），
 * 前台與教練後台元件完全無需修改。
 */
export interface IBookingRepository {
  readonly providerName: 'local' | 'firestore';

  /** 訂閱即時預約與各時段名額狀態（對應 Firestore onSnapshot） */
  subscribeState(listener: (state: BookingStoreState) => void): () => void;

  /** 讀取當前完整快照 */
  getStateSnapshot(): BookingStoreState;

  /** 查詢所有預約紀錄 */
  getAllBookings(): Promise<BookingRecord[]>;

  /** 查詢各時段目前人數（SlotKey -> 0..5） */
  getSlotOccupancy(): Promise<Record<SlotKey, number>>;

  /** 原子性新增預約（嚴格檢核每時段 <= 5 人，失敗則整筆拒絕並拋出 SlotCapacityExceededError） */
  createBookingAtomic(input: CreateBookingInput): Promise<BookingRecord>;

  /** 原子性修改預約（釋放移除時段並檢核新增時段容量） */
  updateBookingAtomic(id: string, patch: UpdateBookingInput): Promise<BookingRecord>;

  /** 原子性刪除預約（立即釋放名額） */
  deleteBookingAtomic(id: string): Promise<void>;

  /** 載入示範測試資料（僅 MVP 演示使用） */
  seedDemoBookings?(): Promise<void>;

  /** 清空所有測試資料（僅 MVP 演示使用） */
  clearAllBookings?(): Promise<void>;
}

/**
 * 依據所有預約紀錄計算標準化的即時名額與各時段名單映射
 */
export function buildStoreState(bookings: BookingRecord[]): BookingStoreState {
  const sorted = [...bookings].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  const slotOccupancy: Record<SlotKey, number> = {};
  const slotBookings: Record<SlotKey, BookingRecord[]> = {};

  for (const booking of sorted) {
    for (const key of booking.slotKeys) {
      slotOccupancy[key] = (slotOccupancy[key] ?? 0) + 1;
      if (!slotBookings[key]) {
        slotBookings[key] = [];
      }
      slotBookings[key].push(booking);
    }
  }

  return {
    bookings: sorted,
    slotOccupancy,
    slotBookings,
  };
}
