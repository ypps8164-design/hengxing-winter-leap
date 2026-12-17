import { useEffect, useState } from 'react';
import { AdminPage } from './pages/AdminPage';
import { BookingPage } from './pages/BookingPage';

function getCurrentPath(): string {
  if (typeof window === 'undefined') return '/';
  return window.location.pathname || '/';
}

export function App() {
  const [pathname, setPathname] = useState<string>(getCurrentPath);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(getCurrentPath());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (to: string) => {
    if (to === pathname) return;
    window.history.pushState({}, '', to);
    setPathname(to);
    window.scrollTo({ top: 0 });
  };

  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

  if (isAdminRoute) {
    return <AdminPage onNavigate={navigate} />;
  }

  return <BookingPage onNavigate={navigate} />;
}

export default App;
