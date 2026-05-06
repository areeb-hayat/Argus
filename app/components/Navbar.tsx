// argus/app/components/Navbar.tsx
'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { colors, theme, toggleTheme } = useTheme();
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const roleColors: Record<string, string> = {
    MANAGER: 'from-[#9C27B0]/20 to-[#7B1FA2]/10 border-[#9C27B0]/30 text-[#CE93D8]',
    DEVELOPER: 'from-[#2196F3]/20 to-[#1565C0]/10 border-[#2196F3]/30 text-[#64B5F6]',
    FUNCTIONAL: 'from-[#4CAF50]/20 to-[#2E7D32]/10 border-[#4CAF50]/30 text-[#81C784]',
  };

  return (
    <nav className={`fixed top-0 left-0 right-0 z-40 border-b ${colors.border} backdrop-blur-xl`}
      style={{ background: theme === 'dark' ? 'rgba(26, 26, 46, 0.85)' : 'rgba(249, 247, 244, 0.85)' }}>
      <div className="max-w-screen-2xl mx-auto px-6 h-14 flex items-center justify-between">
        {/* Wordmark */}
        <button onClick={() => router.push(user?.role === 'MANAGER' ? '/manager' : '/dashboard')}
          className="flex items-center gap-3 group">
          {/* <div className="w-7 h-7 rounded-lg overflow-hidden"
            style={{ boxShadow: '0 0 16px rgba(33,150,243,0.3)' }}>
            <img src="/icon.png" alt="ARGUS" className="w-full h-full object-cover" />
          </div> */}
          <span className={`font-display text-base font-800 tracking-wider ${colors.textPrimary}`}
            style={{ fontFamily: 'Syne, sans-serif', fontWeight: 800, letterSpacing: '0.08em' }}>
            ARGUS
          </span>
        </button>

        {/* Nav links */}
        {user && (
          <div className="flex items-center gap-1">
            {user.role !== 'MANAGER' && (
              <NavLink label="My Tickets" href="/dashboard" icon={
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
              } colors={colors} theme={theme} />
            )}
            {user.role === 'MANAGER' && (
              <NavLink label="Dashboard" href="/manager" icon={
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
                  <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
                </svg>
              } colors={colors} theme={theme} />
            )}
          </div>
        )}

        {/* Right side */}
        {user && (
          <div className="flex items-center gap-3">
            {/* Role badge */}
            <span className={`hidden sm:inline-flex px-2.5 py-1 text-xs font-600 rounded-lg border bg-gradient-to-r ${roleColors[user.role] ?? ''}`}
              style={{ fontFamily: 'Syne, sans-serif', fontWeight: 600 }}>
              {user.role}
            </span>

            {/* User */}
            <span className={`text-sm ${colors.textSecondary} hidden md:block`}>{user.display_name}</span>

            {/* Theme toggle */}
            <button onClick={toggleTheme}
              className={`w-8 h-8 rounded-lg flex items-center justify-center border ${colors.borderSubtle} ${colors.textMuted} hover:${colors.textAccent} transition-colors`}>
              {theme === 'dark' ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" />
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                  <line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" />
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>

            {/* Logout */}
            <button onClick={handleLogout}
              className={`group flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border ${colors.borderSubtle} ${colors.textMuted} hover:border-[#EF5350]/40 hover:text-[#EF5350] transition-all duration-200`}>
              <svg className="group-hover:translate-x-0.5 transition-transform" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Sign Out
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}

function NavLink({ label, href, icon, colors, theme }: {
  label: string; href: string; icon: React.ReactNode;
  colors: ReturnType<typeof useTheme>['colors']; theme: string;
}) {
  const router = useRouter();
  const isActive = typeof window !== 'undefined' && window.location.pathname === href;
  return (
    <button onClick={() => router.push(href)}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-all duration-200 ${
        isActive
          ? 'bg-[#2196F3]/15 text-[#64B5F6] border border-[#2196F3]/20'
          : `${colors.textMuted} hover:${colors.textSecondary} hover:bg-white/5`
      }`}>
      {icon}
      <span style={{ fontFamily: 'DM Sans, sans-serif' }}>{label}</span>
    </button>
  );
}