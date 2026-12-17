import { CAMP_INFO } from '../config/campConfig';

interface HeaderProps {
  mode: 'parent' | 'admin';
  onNavigate: (path: string) => void;
}

export function Header({ mode, onNavigate }: HeaderProps) {
  return (
    <header className="top-nav">
      <div className={`top-nav-inner ${mode === 'admin' ? 'top-nav-inner--wide' : ''}`}>
        <a
          href="/"
          className="brand-lockup"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
        >
          <img
            src="/logo.png"
            alt="恆星運動教育平台 Logo"
            className="brand-logo-nav"
            width={34}
            height={36}
          />
          <div className="brand-lockup-text">
            <span className="brand-lockup-title">{CAMP_INFO.title}</span>
            <span className="brand-lockup-sub">
              {mode === 'admin' ? '教練管理後台' : CAMP_INFO.organizer}
            </span>
          </div>
        </a>

        {mode === 'parent' ? (
          <a
            href={CAMP_INFO.lineUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="nav-pill-btn"
          >
            官方 LINE@
          </a>
        ) : (
          <button
            type="button"
            className="nav-pill-btn"
            onClick={() => onNavigate('/')}
          >
            返回選課前台
          </button>
        )}
      </div>
    </header>
  );
}
