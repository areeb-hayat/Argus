// argus/app/login/page.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ITStaff } from '../types';

export default function LoginPage() {
  const { login } = useAuth();
  const { colors, theme } = useTheme();
  const router = useRouter();

  const [username, setUsername]   = useState('');
  const [error, setError]         = useState('');
  const [loading, setLoading]     = useState(false);
  const [debugInfo, setDebugInfo] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) { setError('Please enter your username.'); return; }

    setLoading(true);
    setError('');
    setDebugInfo(null);

    const trimmedUsername = username.trim().toLowerCase();

    try {
      const proxyUrl = `/api/apex/it_staff/?username=${encodeURIComponent(trimmedUsername)}`;
      const res = await fetch(proxyUrl, { headers: { 'Content-Type': 'application/json' } });
      const rawText = await res.text();

      if (!res.ok) {
        setDebugInfo(`HTTP ${res.status}:\n${rawText}`);
        setError(`Proxy returned error ${res.status}. See debug panel.`);
        setLoading(false);
        return;
      }

      let data: unknown;
      try { data = JSON.parse(rawText); }
      catch {
        setDebugInfo(`Non-JSON:\n${rawText}`);
        setError('Unexpected response from APEX.');
        setLoading(false);
        return;
      }

      setDebugInfo(JSON.stringify(data, null, 2));

      let rows: unknown[] = [];
      if (Array.isArray(data)) {
        rows = data;
      } else if (data && typeof data === 'object') {
        const d = data as Record<string, unknown>;
        if (Array.isArray(d.items))     rows = d.items as unknown[];
        else if (Array.isArray(d.rows)) rows = d.rows  as unknown[];
        else                            rows = [data];
      }

      if (rows.length === 0) {
        setError('Username not found. Please check your username or contact your administrator.');
        setLoading(false);
        return;
      }

      const staffRow = rows.find((row) => {
        if (!row || typeof row !== 'object') return false;
        const r = row as Record<string, unknown>;
        const ia = r.is_active;
        return ia === 'Y' || ia === 'y' || ia === 1 || ia === true || ia === 'YES';
      }) as Record<string, unknown> | undefined;

      if (!staffRow) {
        setError('Account is inactive. Please contact your administrator.');
        setLoading(false);
        return;
      }

      const normalised: ITStaff = {
        staff_id:     Number(staffRow.staff_id ?? 0),
        username:     String(staffRow.username ?? trimmedUsername),
        display_name: String(staffRow.display_name ?? staffRow.username ?? trimmedUsername),
        role:         (String(staffRow.role ?? 'FUNCTIONAL').toUpperCase()) as ITStaff['role'],
        is_active:    'Y',
        created_on:   String(staffRow.created_on ?? ''),
      };

      setDebugInfo(null);
      login(normalised);
      router.push('/dashboard');

    } catch (err) {
      setDebugInfo(err instanceof Error ? err.message : String(err));
      setError('Request failed. Check the debug panel and browser console (F12).');
      setLoading(false);
    }
  };

  return (
    <div className={`min-h-screen bg-gradient-to-br ${colors.background} flex items-center justify-center p-4`}>
      {/* Background orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/3 w-[500px] h-[500px] rounded-full blur-[120px] opacity-10"
          style={{ background: 'radial-gradient(circle, #2196F3 0%, transparent 70%)' }} />
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] rounded-full blur-[100px] opacity-8"
          style={{ background: 'radial-gradient(circle, #64B5F6 0%, transparent 70%)' }} />
      </div>

      <div className="relative w-full max-w-md flex flex-col gap-3">

        {/* Icon card */}
        <div className="w-full rounded-2xl overflow-hidden"
          style={{ boxShadow: '0 0 40px rgba(33, 150, 243, 0.25)' }}>
          <img src="/icon.png" alt="ARGUS" className="w-full h-full object-cover block" />
        </div>

        {/* Sign in card */}
        <div className={`relative overflow-hidden rounded-2xl border ${colors.border}`}
          style={{ background: theme === 'dark' ? 'rgba(30, 41, 59, 0.6)' : 'rgba(255,255,255,0.7)', backdropFilter: 'blur(20px)' }}>
          <div className="absolute top-0 left-0 right-0 h-[2px]"
            style={{ background: 'linear-gradient(90deg, transparent, #2196F3, #64B5F6, transparent)' }} />

          <div className="p-8">
            <h2 className={`text-xl font-bold mb-1 ${colors.textPrimary}`}
              style={{ fontFamily: 'Syne, sans-serif' }}>
              Sign In
            </h2>
            <p className={`text-sm mb-6 ${colors.textMuted}`}>
              Enter your Oracle Apex username to continue
            </p>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className={`block text-xs font-semibold uppercase tracking-wider mb-2 ${colors.textSecondary}`}>
                  Username
                </label>
                <div className="relative">
                  <div className={`absolute left-3 top-1/2 -translate-y-1/2 ${colors.textMuted} pointer-events-none`}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    value={username}
                    onChange={e => { setUsername(e.target.value); setError(''); setDebugInfo(null); }}
                    placeholder="e.g. name.erp"
                    autoFocus
                    autoComplete="username"
                    className={`w-full pl-10 pr-4 py-3 rounded-xl border ${colors.inputBorder} ${colors.inputBg} ${colors.inputText} text-sm transition-all duration-200`}
                    style={{ outline: 'none' }}
                    onFocus={e => e.currentTarget.style.boxShadow = '0 0 0 3px rgba(33, 150, 243, 0.2)'}
                    onBlur={e  => e.currentTarget.style.boxShadow = 'none'}
                  />
                </div>

                {error && (
                  <p className="mt-2 text-xs text-[#EF5350] flex items-start gap-1.5">
                    <svg className="shrink-0 mt-0.5" width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
                    </svg>
                    {error}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="group relative w-full py-3 rounded-xl text-sm text-white overflow-hidden transition-all duration-300"
                style={{
                  background: 'linear-gradient(135deg, #2196F3, #64B5F6)',
                  fontFamily: 'Syne, sans-serif',
                  fontWeight: 600,
                  opacity: loading ? 0.75 : 1,
                  cursor: loading ? 'not-allowed' : 'pointer',
                }}>
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {loading ? (
                    <>
                      <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                      </svg>
                      Authenticating...
                    </>
                  ) : (
                    <>
                      Access ARGUS
                      <svg className="group-hover:translate-x-1 transition-transform duration-300" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M5 12h14M12 5l7 7-7 7" />
                      </svg>
                    </>
                  )}
                </span>
              </button>
            </form>
          </div>

          <div className={`px-8 py-4 border-t ${colors.borderSubtle}`}
            style={{ background: theme === 'dark' ? 'rgba(15, 23, 42, 0.4)' : 'rgba(249, 247, 244, 0.6)' }}>
            <p className={`text-xs ${colors.textMuted} text-center`}>
              Access is restricted to registered IT staff only.
            </p>
          </div>
        </div>

        {/* Debug panel */}
        {debugInfo && (
          <div className="mt-1 p-4 rounded-xl border border-[#FF9800]/40 bg-[#FF9800]/5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-[#FFB74D]">🔍 APEX Response (debug)</p>
              <button onClick={() => setDebugInfo(null)} className="text-xs text-[#94A3B8] hover:text-[#E2E8F0]">dismiss</button>
            </div>
            <pre className="text-xs text-[#94A3B8] overflow-x-auto whitespace-pre-wrap break-all max-h-52 overflow-y-auto">
              {debugInfo}
            </pre>
            <p className="text-xs text-[#FFB74D] mt-2">Also check browser console (F12) for full logs.</p>
          </div>
        )}

      </div>
    </div>
  );
}