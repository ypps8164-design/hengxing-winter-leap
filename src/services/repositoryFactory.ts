import type { IBookingRepository } from './bookingRepository';
import { isFirebaseConfigured } from './firebaseClient';
import { FirestoreBookingRepository } from './firestoreBookingRepository';
import { LocalStorageBookingRepository } from './localStorageBookingRepository';

let repositoryInstance: IBookingRepository | null = null;

/**
 * 依環境變數回傳資料層實例：
 * - `VITE_DATA_PROVIDER=firestore`：強制使用 Firebase Firestore（缺少 VITE_FIREBASE_* 時會拋出明確提示）
 * - `VITE_DATA_PROVIDER=local`：強制使用本機 localStorage MVP
 * - 未設定 `VITE_DATA_PROVIDER`：若已完整填入 VITE_FIREBASE_* 則自動啟用 Firestore，否則使用 localStorage
 */
export function getBookingRepository(): IBookingRepository {
  if (!repositoryInstance) {
    const provider =
      typeof import.meta !== 'undefined' ? import.meta.env?.VITE_DATA_PROVIDER?.trim() : undefined;

    const useFirestore =
      provider === 'firestore' || (!provider && isFirebaseConfigured());

    repositoryInstance = useFirestore
      ? new FirestoreBookingRepository()
      : new LocalStorageBookingRepository();
  }
  return repositoryInstance;
}
