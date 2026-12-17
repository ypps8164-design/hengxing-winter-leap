import { useState } from 'react';
import { ADMIN_CONFIG } from '../../config/campConfig';
import { LockIcon } from '../Icons';

interface AdminPinGateProps {
  onUnlock: () => void;
}

export function AdminPinGate({ onUnlock }: AdminPinGateProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim() === ADMIN_CONFIG.PIN) {
      setError(null);
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(ADMIN_CONFIG.SESSION_STORAGE_KEY, '1');
      }
      onUnlock();
    } else {
      setError(
        ADMIN_CONFIG.IS_PRODUCTION
          ? 'PIN 碼不正確，請重新輸入。'
          : 'PIN 碼不正確，請重新輸入（本機預設 2027）。',
      );
      setPin('');
    }
  };

  return (
    <section className="card pin-card" aria-label="教練後台 PIN 碼驗證">
      <img
        src="/logo.png"
        alt="恆星運動教育平台"
        width={58}
        height={60}
        style={{ objectFit: 'contain', marginBottom: 10 }}
      />
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          fontSize: 13,
          fontWeight: 700,
          color: 'var(--brand-orange)',
          marginBottom: 4,
        }}
      >
        <LockIcon size={15} />
        <span>教練管理後台驗證</span>
      </div>
      <h1 className="section-title" style={{ fontSize: 20 }}>
        請輸入 4 位數管理 PIN 碼
      </h1>
      <p className="section-desc">僅限恆星運動工作室教練與行政人員使用</p>

      <form onSubmit={handleSubmit}>
        <input
          id="admin-pin-input"
          type="password"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={4}
          autoFocus
          className="pin-input"
          placeholder="••••"
          value={pin}
          onChange={(e) => {
            setError(null);
            setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
          }}
        />
        {error && (
          <div className="field-error" style={{ marginBottom: 10 }}>
            {error}
          </div>
        )}
        <button
          type="submit"
          id="admin-pin-submit"
          className="btn btn-primary btn-full"
          disabled={pin.length < 4}
        >
          解鎖進入管理後台
        </button>
      </form>
    </section>
  );
}
