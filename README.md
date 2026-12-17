# 恆星・冬日躍升計畫（2027 寒假自主訓練）線上選課預約系統

專為手機與 **LINE 內建瀏覽器** 優化的線上選課預約系統，包含家長端單頁選課流程（`/`）與教練端簡易管理後台（`/admin`）。

## 快速啟動（本機開發）

```bash
npm install
npm run dev
```

- **家長端前台**：`/`（支援自動草稿保留，跳轉會員 App 查詢時數返回後不遺失已選時段與資料）
- **教練端後台**：`/admin`（本機預設 PIN：`2027`，正式環境透過 `VITE_ADMIN_PIN` 設定，且自動隱藏示範資料按鈕）

## 正式環境設定（Firebase Firestore + Vercel）

### 1. Firebase Console 環境變數
於 `.env.local` 或 Vercel Project Settings → Environment Variables 設定：

```env
VITE_DATA_PROVIDER=firestore
VITE_ADMIN_PIN=請改為您的4位數密碼
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

### 2. 套用 Firestore Security Rules（雙重防超賣）
將專案根目錄的 [`firestore.rules`](./firestore.rules) 內容貼上至 Firebase Console → Firestore Database → Rules 並發布，即可與前端 `runTransaction` 構成雙重 5 人上限防護。

## 測試與建置

```bash
npm test
npm run build
```

## 商業規則調整

所有活動日期、時段上限（5 人）、規則門檻（單日達 4H、連續 5 天達 4H）與嚴格台灣時間（`UTC+8`）截止設定皆集中於 [`src/config/campConfig.ts`](./src/config/campConfig.ts)。
