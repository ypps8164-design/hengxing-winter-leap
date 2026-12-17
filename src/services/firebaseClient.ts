import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';

export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export function getFirebaseEnvConfig(): FirebaseEnvConfig {
  const env = typeof import.meta !== 'undefined' ? import.meta.env : undefined;
  return {
    apiKey: env?.VITE_FIREBASE_API_KEY?.trim() ?? '',
    authDomain: env?.VITE_FIREBASE_AUTH_DOMAIN?.trim() ?? '',
    projectId: env?.VITE_FIREBASE_PROJECT_ID?.trim() ?? '',
    storageBucket: env?.VITE_FIREBASE_STORAGE_BUCKET?.trim() ?? '',
    messagingSenderId: env?.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() ?? '',
    appId: env?.VITE_FIREBASE_APP_ID?.trim() ?? '',
  };
}

export function getMissingFirebaseEnvKeys(): string[] {
  const cfg = getFirebaseEnvConfig();
  const missing: string[] = [];
  if (!cfg.apiKey) missing.push('VITE_FIREBASE_API_KEY');
  if (!cfg.authDomain) missing.push('VITE_FIREBASE_AUTH_DOMAIN');
  if (!cfg.projectId) missing.push('VITE_FIREBASE_PROJECT_ID');
  if (!cfg.storageBucket) missing.push('VITE_FIREBASE_STORAGE_BUCKET');
  if (!cfg.messagingSenderId) missing.push('VITE_FIREBASE_MESSAGING_SENDER_ID');
  if (!cfg.appId) missing.push('VITE_FIREBASE_APP_ID');
  return missing;
}

export function isFirebaseConfigured(): boolean {
  return getMissingFirebaseEnvKeys().length === 0;
}

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;

export function getFirestoreDb(): Firestore {
  if (dbInstance) return dbInstance;

  const missing = getMissingFirebaseEnvKeys();
  if (missing.length > 0) {
    throw new Error(
      `Firebase 設定尚未完成，缺少環境變數：${missing.join(', ')}。請先於 .env.local 或 Vercel Environment Variables 填入後重新建置。`,
    );
  }

  const config = getFirebaseEnvConfig();
  appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(config);
  dbInstance = getFirestore(appInstance);
  return dbInstance;
}
