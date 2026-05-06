// argus/app/dashboard/page.tsx
'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getTickets, checkAndUpdateSLABreaches } from '../lib/apex-api';
import { Ticket, computeHealth } from '../types';
import Navbar from '../components/Navbar';
import { StatusBadge, PriorityBadge } from '../components/StatusBadge';
import HealthBadge from '../components/HealthBadge';
import TicketDetailModal from '../components/TicketDetailModal';

// ── Types ─────────────────────────────────────────────────────────────────────
type TicketScope  = 'active' | 'all';
type SortField    = 'ticket_no' | 'description' | 'priority' | 'status' | 'created_by' | 'sla_deadline' | 'created_on' | 'health';
type SortDir      = 'asc' | 'desc';

const PRIORITY_ORDER: Record<string, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
const HEALTH_ORDER:   Record<string, number> = { critical: 0, warning: 1, good: 2 };
const STATUS_ORDER:   Record<string, number> = {
  BLOCKED: 0, PENDING: 1, IN_PROGRESS: 2, RESOLVED: 3, CLOSED: 4,
};

// ── Donut Chart ───────────────────────────────────────────────────────────────
function DonutChart({
  segments, total, theme, highlightLabel,
}: {
  segments: { value: number; color: string; label: string }[];
  total: number;
  theme: string;
  highlightLabel?: string | null;
}) {
  const size = 110;
  const r    = 40;
  const cx   = size / 2;
  const cy   = size / 2;
  const circ = 2 * Math.PI * r;
  const gap  = 2;

  const active = segments.filter(s => s.value > 0);
  let rotateDeg = -90;
  const arcs = active.map(seg => {
    const pct        = seg.value / (total || 1);
    const dash       = Math.max(0, pct * circ - gap);
    const startAngle = rotateDeg;
    rotateDeg += pct * 360;
    return { ...seg, dash, circ, startAngle };
  });

  const centerColor = theme === 'dark' ? '#E2E8F0' : '#0F172A';

  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        {active.length === 0 && (
          <circle cx={cx} cy={cy} r={r} fill="none"
            stroke={theme === 'dark' ? 'rgba(100,181,246,0.12)' : 'rgba(33,150,243,0.12)'}
            strokeWidth="12" />
        )}
        {arcs.map((arc, i) => {
          const dimmed = highlightLabel != null && arc.label !== highlightLabel;
          return (
            <circle key={i}
              cx={cx} cy={cy} r={r}
              fill="none"
              stroke={arc.color}
              strokeWidth="12"
              strokeDasharray={`${arc.dash} ${arc.circ}`}
              strokeLinecap="butt"
              transform={`rotate(${arc.startAngle} ${cx} ${cy})`}
              style={{
                transition: 'stroke-dasharray 0.6s ease, opacity 0.3s ease',
                opacity: dimmed ? 0.2 : 1,
              }}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="text-xl font-800" style={{ color: centerColor, fontFamily: 'Syne, sans-serif' }}>{total}</span>
        <span className="text-[9px] uppercase tracking-wider mt-0.5" style={{ color: '#64B5F6' }}>tickets</span>
      </div>
    </div>
  );
}

// ── Sort Icon ─────────────────────────────────────────────────────────────────
function SortIcon({ field, sortField, sortDir }: { field: SortField; sortField: SortField; sortDir: SortDir }) {
  if (field !== sortField) return (
    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ opacity: 0.3 }}>
      <path d="M12 5v14M5 12l7-7 7 7" />
    </svg>
  );
  return sortDir === 'asc' ? (
    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#2196F3" strokeWidth="2.5">
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  ) : (
    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#2196F3" strokeWidth="2.5">
      <path d="M12 5v14M5 12l7 7 7-7" />
    </svg>
  );
}

// ── Stat Tile ─────────────────────────────────────────────────────────────────
function StatTile({
  label, value, color, isActive, onClick, loading,
}: {
  label: string; value: number; color: string;
  isActive: boolean; onClick: () => void; loading: boolean;
}) {
  return (
    <div
      onClick={() => value > 0 && onClick()}
      className="relative overflow-hidden rounded-xl border p-4 transition-all duration-200"
      style={{
        background:  'var(--card-bg)',
        borderColor: isActive ? color : `${color}30`,
        boxShadow:   isActive ? `0 0 0 1px ${color}50, 0 4px 16px ${color}20` : 'none',
        cursor:      value > 0 ? 'pointer' : 'default',
        transform:   isActive ? 'translateY(-1px)' : 'none',
      }}
    >
      <div className="absolute top-0 left-0 right-0 h-[2px] transition-opacity"
        style={{ background: color, opacity: isActive ? 1 : 0.7 }} />
      <div className="text-2xl font-800" style={{ color, fontFamily: 'Syne, sans-serif' }}>
        {loading ? '—' : value}
      </div>
      <div className="text-xs mt-1 font-500 flex items-center gap-1.5" style={{ color: 'var(--muted-text)' }}>
        {label}
        {value > 0 && (
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none"
            stroke={isActive ? color : 'var(--muted-text)'} strokeWidth="2.5"
            style={{ opacity: isActive ? 1 : 0.5 }}>
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
        )}
      </div>
      {isActive && (
        <div className="absolute bottom-2 right-2 w-1.5 h-1.5 rounded-full" style={{ background: color }} />
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { colors, theme } = useTheme();
  const router = useRouter();

  const [tickets, setTickets]               = useState<Ticket[]>([]);
  const [loading, setLoading]               = useState(true);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  // Filters
  const [ticketScope, setTicketScope]           = useState<TicketScope>('active');
  const [searchInput, setSearchInput]           = useState('');
  const [searchQuery, setSearchQuery]           = useState('');
  const [activeStatFilter, setActiveStatFilter] = useState<string | null>(null);

  // Sorting
  const [sortField, setSortField] = useState<SortField>('created_on');
  const [sortDir,   setSortDir]   = useState<SortDir>('desc');

  useEffect(() => {
    if (!authLoading && !user) router.replace('/login');
  }, [user, authLoading, router]);

  // Fetch ALL tickets for the assignee (filtering done client-side for stat counts)
  const fetchTickets = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      try { await checkAndUpdateSLABreaches(); } catch {
        console.warn('SLA breach check failed — proceeding with stale breach flags');
      }
      const data = await getTickets({ assignee: user.username });
      setTickets(data?.items ?? []);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { fetchTickets(); }, [fetchTickets]);

  // ── Theme tokens ─────────────────────────────────────────────────────────
  const isDark      = theme === 'dark';
  const cardBg      = isDark ? 'rgba(30, 41, 59, 0.5)'  : 'rgba(255,255,255,0.97)';
  const primaryText = isDark ? '#E2E8F0' : '#0F172A';
  const mutedText   = isDark ? '#94A3B8' : '#475569';
  const borderColor = isDark ? 'rgba(71,85,105,0.4)'    : 'rgba(203,213,225,0.7)';
  const theadBg     = isDark ? 'rgba(15,23,42,0.4)'     : 'rgba(241,245,249,0.9)';
  const theadText   = isDark ? '#94A3B8' : '#334155';

  const rowStatusBg: Record<string, string> = isDark ? {
    PENDING:     'rgba(255,152,0,0.04)',
    IN_PROGRESS: 'rgba(33,150,243,0.04)',
    BLOCKED:     'rgba(244,67,54,0.06)',
    RESOLVED:    'rgba(76,175,80,0.04)',
    CLOSED:      'rgba(158,158,158,0.04)',
  } : {
    PENDING:     'rgba(255,152,0,0.03)',
    IN_PROGRESS: 'rgba(33,150,243,0.03)',
    BLOCKED:     'rgba(244,67,54,0.04)',
    RESOLVED:    'rgba(76,175,80,0.03)',
    CLOSED:      'rgba(158,158,158,0.03)',
  };

  // ── Scope filtering ───────────────────────────────────────────────────────
  const scopedTickets = useMemo(
    () => ticketScope === 'active'
      ? tickets.filter(t => !['RESOLVED', 'CLOSED'].includes(t.status))
      : tickets,
    [tickets, ticketScope],
  );

  // ── Stat definitions ──────────────────────────────────────────────────────
  const statDefinitions = useMemo(() => [
    {
      label:   'Pending',
      value:   scopedTickets.filter(t => t.status === 'PENDING').length,
      color:   '#FF9800',
      filter:  (t: Ticket) => t.status === 'PENDING',
    },
    {
      label:   'In Progress',
      value:   scopedTickets.filter(t => t.status === 'IN_PROGRESS').length,
      color:   '#2196F3',
      filter:  (t: Ticket) => t.status === 'IN_PROGRESS',
    },
    {
      label:   'Blocked',
      value:   scopedTickets.filter(t => t.status === 'BLOCKED').length,
      color:   '#F44336',
      filter:  (t: Ticket) => t.status === 'BLOCKED',
    },
    {
      label:   'Resolved',
      value:   tickets.filter(t => t.status === 'RESOLVED').length,
      color:   '#4CAF50',
      filter:  (t: Ticket) => t.status === 'RESOLVED',
    },
    {
      label:   'Overdue',
      value:   scopedTickets.filter(t => t.sla_breached === 'Y' && !['RESOLVED','CLOSED'].includes(t.status)).length,
      color:   '#FF5722',
      filter:  (t: Ticket) => t.sla_breached === 'Y' && !['RESOLVED','CLOSED'].includes(t.status),
    },
  ], [scopedTickets, tickets]);

  const activeStatDef = activeStatFilter
    ? statDefinitions.find(s => s.label === activeStatFilter) ?? null
    : null;

  // ── Donut data ────────────────────────────────────────────────────────────
  const donutSegments = useMemo(() => [
    { label: 'Pending',     value: scopedTickets.filter(t => t.status === 'PENDING').length,     color: '#FF9800' },
    { label: 'In Progress', value: scopedTickets.filter(t => t.status === 'IN_PROGRESS').length, color: '#2196F3' },
    { label: 'Blocked',     value: scopedTickets.filter(t => t.status === 'BLOCKED').length,     color: '#F44336' },
    { label: 'Resolved',    value: scopedTickets.filter(t => t.status === 'RESOLVED').length,    color: '#4CAF50' },
    { label: 'Closed',      value: scopedTickets.filter(t => t.status === 'CLOSED').length,      color: isDark ? '#9E9E9E' : '#78909C' },
  ], [scopedTickets, isDark]);

  const donutTotal   = scopedTickets.length;
  const delayedCount = scopedTickets.filter(
    t => t.sla_breached === 'Y' && !['RESOLVED','CLOSED'].includes(t.status)
  ).length;

  const STAT_TO_DONUT: Record<string, string> = {
    'Pending':     'Pending',
    'In Progress': 'In Progress',
    'Blocked':     'Blocked',
    'Resolved':    'Resolved',
  };
  const donutHighlight = activeStatFilter ? (STAT_TO_DONUT[activeStatFilter] ?? null) : null;

  // ── Filtering pipeline ────────────────────────────────────────────────────
  const filteredTickets = useMemo(() => {
    let list = scopedTickets;

    // Stat filter
    if (activeStatDef) {
      list = list.filter(activeStatDef.filter);
    }

    // Search — match across multiple fields
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(t =>
        t.ticket_no?.toLowerCase().includes(q) ||
        t.title?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        t.created_by?.toLowerCase().includes(q) ||
        t.current_assignee?.toLowerCase().includes(q) ||
        t.issue_type_name?.toLowerCase().includes(q) ||
        t.application_name?.toLowerCase().includes(q)
      );
    }

    return list;
  }, [scopedTickets, activeStatDef, searchQuery]);

  // ── Sorting ───────────────────────────────────────────────────────────────
  const sortedTickets = useMemo(() => {
    const list = [...filteredTickets];
    list.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'ticket_no':
          cmp = (a.ticket_no ?? '').localeCompare(b.ticket_no ?? '');
          break;
        case 'description':
          cmp = (a.description ?? '').localeCompare(b.description ?? '');
          break;
        case 'priority':
          cmp = (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
          break;
        case 'status':
          cmp = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
          break;
        case 'created_by':
          cmp = (a.created_by ?? '').localeCompare(b.created_by ?? '');
          break;
        case 'sla_deadline':
          cmp = (a.sla_deadline ?? '').localeCompare(b.sla_deadline ?? '');
          break;
        case 'created_on':
          cmp = new Date(a.created_on ?? 0).getTime() - new Date(b.created_on ?? 0).getTime();
          break;
        case 'health':
          cmp = (HEALTH_ORDER[computeHealth(a)] ?? 9) - (HEALTH_ORDER[computeHealth(b)] ?? 9);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [filteredTickets, sortField, sortDir]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchInput);
  };

  const clearSearch = () => {
    setSearchInput('');
    setSearchQuery('');
  };

  const handleStatFilter = (label: string | null) => {
    setActiveStatFilter(prev => prev === label ? null : label);
  };

  const scopeBtn = (v: TicketScope) => ({
    background:  ticketScope === v ? (isDark ? 'rgba(33,150,243,0.18)' : 'rgba(33,150,243,0.10)') : 'transparent',
    borderColor: ticketScope === v ? 'rgba(33,150,243,0.45)' : borderColor,
    color:       ticketScope === v ? '#2196F3' : mutedText,
  });

  const formatDate = (iso?: string) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch { return iso; }
  };

  if (authLoading || !user) {
    return (
      <div className={`min-h-screen bg-gradient-to-br ${colors.background} flex items-center justify-center`}>
        <div className="w-8 h-8 rounded-full border-2 border-[#2196F3] border-t-transparent animate-spin" />
      </div>
    );
  }

  // ── Sortable column header ────────────────────────────────────────────────
  const Th = ({ field, label, className = '' }: { field: SortField; label: string; className?: string }) => (
    <th
      className={`text-left px-4 py-3 text-xs font-600 uppercase tracking-wider cursor-pointer select-none group ${className}`}
      style={{ fontFamily: 'Syne, sans-serif', whiteSpace: 'nowrap', color: theadText }}
      onClick={() => handleSort(field)}
    >
      <div className="flex items-center gap-1.5">
        {label}
        <span className="transition-opacity group-hover:opacity-100" style={{ opacity: sortField === field ? 1 : 0.4 }}>
          <SortIcon field={field} sortField={sortField} sortDir={sortDir} />
        </span>
      </div>
    </th>
  );

  return (
    <div className={`min-h-screen bg-gradient-to-br ${colors.background}`}
      style={{ '--card-bg': cardBg, '--muted-text': mutedText } as React.CSSProperties}>
      <Navbar />

      <div className="pt-20 px-4 sm:px-6 max-w-screen-2xl mx-auto pb-12">

        {/* ── Page header + donut ─────────────────────────────────────────── */}
        <div className="flex items-center gap-6 mb-6 fade-up fade-up-1">
          {!loading && (
            <div className="relative overflow-hidden rounded-2xl border shrink-0 p-4 flex items-center gap-4"
              style={{ background: cardBg, borderColor }}>
              <div className="flex flex-col items-center gap-1.5">
                <DonutChart
                  segments={donutSegments}
                  total={donutTotal}
                  theme={theme}
                  highlightLabel={donutHighlight}
                />
                {delayedCount > 0 && (
                  <span className="text-[10px] font-600 tabular-nums px-2 py-0.5 rounded-full"
                    style={{ background: 'rgba(255,87,34,0.12)', color: '#FF5722' }}>
                    {delayedCount} overdue
                  </span>
                )}
              </div>
              <div className="space-y-1.5 pr-1">
                {donutSegments.filter(s => s.value > 0).map(s => {
                  const dimmed = donutHighlight != null && s.label !== donutHighlight;
                  return (
                    <div key={s.label} className="flex items-center gap-2 min-w-[120px] transition-opacity"
                      style={{ opacity: dimmed ? 0.3 : 1 }}>
                      <div className="w-2 h-2 rounded-full shrink-0" style={{ background: s.color }} />
                      <span className="text-xs flex-1" style={{ color: mutedText }}>{s.label}</span>
                      <span className="text-xs font-600 tabular-nums"
                        style={{ color: s.label === 'Closed' ? mutedText : s.color }}>
                        {s.value}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <h1 className="font-800 text-2xl"
              style={{ fontFamily: 'Syne, sans-serif', fontWeight: 800, color: primaryText }}>
              My Dashboard
            </h1>
            <p className="text-sm mt-1" style={{ color: mutedText }}>
              {user.display_name} · <span className="capitalize">{user.role.toLowerCase()}</span>
              {tickets.length > 0 && ` · ${tickets.length} ticket${tickets.length !== 1 ? 's' : ''}`}
            </p>
          </div>
        </div>

        {/* ── Stat tiles strip ─────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-5 fade-up fade-up-2">
          {statDefinitions.map(s => (
            <StatTile
              key={s.label}
              label={s.label}
              value={s.value}
              color={s.color}
              isActive={activeStatFilter === s.label}
              onClick={() => handleStatFilter(s.label)}
              loading={loading}
            />
          ))}
        </div>

        {/* Active stat filter banner */}
        {activeStatFilter && (
          <div className="flex items-center gap-2 mb-4 px-3 py-2 rounded-xl border text-xs fade-up fade-up-2"
            style={{ borderColor, background: 'rgba(33,150,243,0.06)', color: mutedText }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#2196F3" strokeWidth="2.5">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <span>
              Filtering by{' '}
              <strong className="text-[#2196F3]">{activeStatFilter}</strong>
            </span>
            <button className="ml-auto font-600 hover:text-[#2196F3] transition-colors"
              onClick={() => setActiveStatFilter(null)}>
              Clear ✕
            </button>
          </div>
        )}

        {/* ── Filters bar ──────────────────────────────────────────────────── */}
        <div className="flex flex-col gap-3 mb-5 fade-up fade-up-3">
          {/* Search + scope toggle + refresh + result count */}
          <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center">
            {/* Search */}
            <form onSubmit={handleSearch} className="flex gap-2 flex-1">
              <div className="relative flex-1">
                <div className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: mutedText }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
                  </svg>
                </div>
                <input
                  value={searchInput}
                  onChange={e => {
                    setSearchInput(e.target.value);
                    if (e.target.value === '') setSearchQuery('');
                  }}
                  placeholder="Search by ticket no., title, description, assignee..."
                  className={`w-full pl-9 pr-4 py-2.5 rounded-xl border ${colors.inputBorder} ${colors.inputBg} ${colors.inputText} ${colors.inputPlaceholder} text-sm`}
                />
              </div>
              <button type="submit"
                className="px-4 py-2.5 rounded-xl text-sm text-white font-500 shrink-0"
                style={{ background: 'linear-gradient(135deg, #2196F3, #64B5F6)' }}>
                Search
              </button>
              {(searchQuery || searchInput) && (
                <button type="button" onClick={clearSearch}
                  className="px-3 py-2.5 rounded-xl border text-sm shrink-0"
                  style={{ borderColor, color: mutedText }}>✕</button>
              )}
            </form>

            {/* Scope toggle */}
            <div className="flex items-center rounded-xl border overflow-hidden shrink-0" style={{ borderColor }}>
              {(['active', 'all'] as TicketScope[]).map(v => (
                <button key={v} onClick={() => setTicketScope(v)}
                  className="px-3 py-2 text-xs font-600 transition-all border-r last:border-r-0"
                  style={{
                    backgroundColor: scopeBtn(v).background,
                    borderColor:     borderColor,
                    color:           scopeBtn(v).color,
                    fontFamily:      'Syne, sans-serif',
                  }}>
                  {v === 'active' ? 'Active Only' : 'All Tickets'}
                </button>
              ))}
            </div>

            {/* Refresh */}
            <button onClick={fetchTickets}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm transition-colors shrink-0"
              style={{ borderColor, color: mutedText }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="23 4 23 10 17 10"/>
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
              </svg>
              Refresh
            </button>

            {/* Result count */}
            <span className="text-xs tabular-nums shrink-0" style={{ color: mutedText }}>
              {sortedTickets.length} result{sortedTickets.length !== 1 ? 's' : ''}
            </span>
          </div>
        </div>

        {/* ── Ticket table ─────────────────────────────────────────────────── */}
        <div className="relative overflow-hidden rounded-2xl border fade-up fade-up-4"
          style={{ background: cardBg, borderColor }}>

          <div className="absolute top-0 left-0 right-0 h-[2px]"
            style={{ background: 'linear-gradient(90deg, transparent, #2196F3 30%, #64B5F6 70%, transparent)' }} />

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="flex flex-col items-center gap-3">
                <div className="w-10 h-10 rounded-full border-2 border-[#2196F3] border-t-transparent animate-spin" />
                <p className="text-sm" style={{ color: mutedText }}>Loading tickets...</p>
              </div>
            </div>
          ) : sortedTickets.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
                style={{ background: 'rgba(33,150,243,0.1)' }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#64B5F6" strokeWidth="1.5">
                  <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                </svg>
              </div>
              <p className="text-sm" style={{ color: mutedText }}>No tickets match your filters.</p>
              {(activeStatFilter || searchQuery) && (
                <button
                  onClick={() => {
                    setActiveStatFilter(null);
                    clearSearch();
                  }}
                  className="text-xs text-[#2196F3] hover:underline">
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b" style={{ borderColor, background: theadBg }}>
                    <Th field="ticket_no"   label="Ticket No."  />
                    <Th field="description"        label="Description"       />
                    <Th field="status"       label="Status"      />
                    <Th field="priority"     label="Priority"    />
                    <Th field="created_by"   label="Created By"  />
                    <Th field="created_on"   label="Created"     />
                    <Th field="sla_deadline" label="Deadline"    />
                    <Th field="health"       label="Health"      />
                  </tr>
                </thead>
                <tbody>
                  {sortedTickets.map(t => {
                    const health    = computeHealth(t);
                    const isDelayed = t.sla_breached === 'Y' && !['RESOLVED','CLOSED'].includes(t.status);
                    return (
                      <tr key={t.ticket_id}
                        className="cursor-pointer transition-all duration-150 hover:bg-[#2196F3]/5"
                        style={{
                          borderBottom: `1px solid ${borderColor}`,
                          background: rowStatusBg[t.status] ?? 'transparent',
                        }}
                        onClick={() => setSelectedTicket(t)}>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="font-700 text-xs text-[#2196F3]"
                            style={{ fontFamily: 'Syne, sans-serif' }}>{t.ticket_no}</span>
                        </td>
                        <td className="px-4 py-3 max-w-[200px]">
                          <span className="line-clamp-1 text-sm font-500" style={{ color: primaryText }}>{t.description}</span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap"><StatusBadge status={t.status} /></td>
                        <td className="px-4 py-3 whitespace-nowrap"><PriorityBadge priority={t.priority} /></td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="text-xs font-500" style={{ color: isDark ? '#CBD5E1' : '#334155' }}>
                            {t.created_by}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="text-xs" style={{ color: mutedText }}>
                            {formatDate(t.created_on)}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="text-xs flex items-center gap-1 font-500"
                            style={{ color: isDelayed ? '#EF5350' : mutedText }}>
                            {t.sla_deadline ?? '—'}
                            {isDelayed && (
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                              </svg>
                            )}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap"><HealthBadge status={health} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {selectedTicket && (
        <TicketDetailModal
          ticket={selectedTicket}
          onClose={() => setSelectedTicket(null)}
          onRefresh={fetchTickets}
        />
      )}
    </div>
  );
}