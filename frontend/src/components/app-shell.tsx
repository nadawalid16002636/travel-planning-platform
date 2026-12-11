'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { NotificationBell } from '@/components/p4/notification-bell';
import { api, ApiError, errorMessage } from '@/lib/api';
import type { User } from '@/lib/hotel-types';
import { CHANGE_PASSWORD_PATH, homeFor, ROLE } from '@/lib/roles';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  error: string | null;
  /** Store the signed-in user (or null after the session ends). */
  signIn: (user: User | null) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AppShell');
  return context;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ACC-07a / ACC-13: a user with a pending password change can only use the change-password page.
  useEffect(() => {
    if (user?.mustChangePassword && pathname !== CHANGE_PASSWORD_PATH) router.replace(CHANGE_PASSWORD_PATH);
  }, [user, pathname, router]);

  useEffect(() => {
    let active = true;
    api<User>('/auth/me')
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof ApiError && cause.status === 401) {
          setUser(null);
          return;
        }
        setError(errorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    try {
      await api('/auth/logout', { method: 'POST' });
      setUser(null);
    } catch (cause) {
      setError(errorMessage(cause));
      throw cause;
    }
  }, []);

  const contextValue = useMemo(
    () => ({
      user,
      loading,
      error,
      signIn: setUser,
      signOut,
    }),
    [user, loading, error, signOut],
  );

  return (
    <AuthContext.Provider value={contextValue}>
      <SiteHeader />
      {error && (
        <div className="shell-error" role="alert">
          Could not verify your session: {error}
        </div>
      )}
      {children}
      <footer className="site-footer">
        <Link className="brand footer-brand" href="/">
          <span className="brand-mark">T</span>
          <span>Tripwise</span>
        </Link>
        <p>Thoughtful stays, wherever you’re headed.</p>
        <span>© 2026 Tripwise Travel</span>
      </footer>
    </AuthContext.Provider>
  );
}

function SiteHeader() {
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleSignOut() {
    try {
      await signOut();
      router.push('/');
    } catch {
      setMenuOpen(false);
    }
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="brand" href="/" aria-label="Tripwise home">
          <span className="brand-mark">T</span>
          <span>Tripwise</span>
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          <Link href="/hotels">
            Find a stay
          </Link>
          <Link href="/flights">Find a flight</Link>
          <Link href="/itineraries/explore">Explore trips</Link>
          {user?.role === ROLE.USER && <Link href="/itineraries">My itineraries</Link>}
          <Link href="/blog">Blog</Link>
          {/* bookings are traveler-only pages (HTL-20, FLT-25) */}
          {user?.role === ROLE.USER && <Link href="/my-reservations">My reservations</Link>}
          {user?.role === ROLE.USER && <Link href="/flights/bookings">My flight bookings</Link>}
          {user && user.role !== ROLE.USER && <Link href={homeFor({ role: user.role })}>{dashboardLabel(user.role)}</Link>}
        </nav>
        <div className="header-actions">
          {loading ? (
            <span className="header-skeleton" aria-label="Checking session" />
          ) : user ? (
            <>
              <NotificationBell />
              <Link className="header-greeting" href="/account">
                Hello, {user.firstName}
              </Link>
              <button className="button button-outline button-small" onClick={handleSignOut}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link className="button button-outline button-small" href="/login">
                Sign in
              </Link>
              <Link className="button button-dark button-small" href="/register">
                Create account
              </Link>
            </>
          )}
        </div>
        <button
          className="mobile-menu-button"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
        </button>
      </div>
      {menuOpen && (
        <nav className="mobile-nav" aria-label="Mobile navigation">
          <Link href="/hotels" onClick={() => setMenuOpen(false)}>Find a stay</Link>
          <Link href="/flights" onClick={() => setMenuOpen(false)}>Find a flight</Link>
          <Link href="/itineraries/explore" onClick={() => setMenuOpen(false)}>Explore trips</Link>
          <Link href="/blog" onClick={() => setMenuOpen(false)}>Blog</Link>
          {user ? (
            <>
              {user.role === ROLE.USER && (
                <>
                  <Link href="/my-reservations" onClick={() => setMenuOpen(false)}>My reservations</Link>
                  <Link href="/itineraries" onClick={() => setMenuOpen(false)}>My itineraries</Link>
                  <Link href="/flights/bookings" onClick={() => setMenuOpen(false)}>My flight bookings</Link>
                </>
              )}
              {user.role !== ROLE.USER && (
                <Link href={homeFor({ role: user.role })} onClick={() => setMenuOpen(false)}>
                  {dashboardLabel(user.role)}
                </Link>
              )}
              <Link href="/notifications" onClick={() => setMenuOpen(false)}>Notifications</Link>
              <Link href="/account" onClick={() => setMenuOpen(false)}>My account</Link>
              <button onClick={handleSignOut}>Sign out</button>
            </>
          ) : (
            <>
              <Link href="/login" onClick={() => setMenuOpen(false)}>Sign in</Link>
              <Link href="/register" onClick={() => setMenuOpen(false)}>Create account</Link>
            </>
          )}
        </nav>
      )}
    </header>
  );
}

function dashboardLabel(role: string) {
  return role === ROLE.ADMIN ? 'Admin console' : 'My dashboard';
}
