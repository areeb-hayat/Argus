// argus/app/manager/page.tsx
'use client';

import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getManagerStats, getTickets, getAllStaff, checkAndUpdateSLABreaches } from '../lib/apex-api';
import { getAllTasks, createTask, CreateTaskPayload } from '../lib/project-api';
import { Ticket, ManagerStats, ITStaff } from '../types';
import { ProjectTask } from '../lib/project-api';
import Navbar from '../components/Navbar';
import TicketDetailModal from '../components/TicketDetailModal';

// Sub-components
import StatsStrip, { StatDefinition } from '../components/manager/ManagerStatsStrip';
import ManagerOverviewTab from '../components/manager/ManagerOverviewTab';
import StaffCard from '../components/manager/ManagerStaffCard';
import ManagerDelayedTab from '../components/manager/ManagerDelayedTab';
import { DonutSegment } from '../components/manager/ManagerDonutChart';

// ── Constants ─────────────────────────────────────────────────────────────────
const AUTO_RELOAD_MS = 15 * 60 * 1000;

// ── Types ─────────────────────────────────────────────────────────────────────
type TicketScope = 'active' | 'all';
type DateFilter  = 'all_time' | 'this_year' | 'this_month';
type ActiveTab   = 'overview' | 'staff' | 'delayed';

// ── Helpers ───────────────────────────────────────────────────────────────────
function filterByDate(tickets: Ticket[], df: DateFilter): Ticket[] {
  if (df === 'all_time') return tickets;
  const now   = new Date();
  const year  = now.getFullYear();
  const month = now.getMonth();
  return tickets.filter(t => {
    const d = new Date(t.created_on);
    if (df === 'this_year')  return d.getFullYear() === year;
    if (df === 'this_month') return d.getFullYear() === year && d.getMonth() === month;
    return true;
  });
}

function filterTasksByDate(tasks: ProjectTask[], df: DateFilter): ProjectTask[] {
  if (df === 'all_time') return tasks;
  const now   = new Date();
  const year  = now.getFullYear();
  const month = now.getMonth();
  return tasks.filter(t => {
    const raw = t.start_date || t.timeline || t.updated_timeline;
    if (!raw) return false;
    const d = new Date(raw);
    if (df === 'this_year')  return d.getFullYear() === year;
    if (df === 'this_month') return d.getFullYear() === year && d.getMonth() === month;
    return true;
  });
}

// ── Create Sprint Modal (inline in page so we can put the button in toolbar) ──
import { createPortal } from 'react-dom';
import { ProjectStatus, ProjectPriority } from '../lib/project-api';

const STATUS_ORDER_MODAL: ProjectStatus[] = ['Pending', 'In Progress', 'Completed', 'Deferred', 'Continuous'];
const PRIORITY_ORDER_MODAL: ProjectPriority[] = ['Critical', 'High', 'Medium', 'Low'];
const SPRINT_COLOR_MODAL = '#26C6DA';

function CreateSprintModalPage({
  theme, borderColor, onClose, onCreate,
}: {
  theme: string; borderColor: string;
  onClose: () => void;
  onCreate: (p: CreateTaskPayload) => Promise<void>;
}) {
  const isDark      = theme === 'dark';
  const cardBg      = isDark ? 'rgba(15,23,42,0.97)' : '#FFFFFF';
  const primaryText = isDark ? '#F1F5F9' : '#0F172A';
  const mutedText   = isDark ? '#94A3B8' : '#475569';
  const inputBg     = isDark ? 'rgba(30,41,59,0.6)' : 'rgba(248,250,252,0.9)';
  const inputBorder = isDark ? 'rgba(71,85,105,0.5)' : 'rgba(203,213,225,0.8)';

  const [name,        setName]        = useState('');
  const [project,     setProject]     = useState('');
  const [description, setDescription] = useState('');
  const [priority,    setPriority]    = useState<ProjectPriority>('Medium');
  const [status,      setStatus]      = useState<ProjectStatus>('Pending');
  const [timeline,    setTimeline]    = useState('');
  const [poc,         setPoc]         = useState('');
  const [subDept,     setSubDept]     = useState('');
  const [devType,     setDevType]     = useState('');
  const [raisedBy,    setRaisedBy]    = useState('');
  const [startDate,   setStartDate]   = useState('');
  const [comment,     setComment]     = useState('');
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState('');

  const handleCreate = async () => {
    if (!name.trim()) { setError('Sprint name is required.'); return; }
    setSaving(true); setError('');
    await onCreate({
      name, project, description, priority, status, timeline, poc,
      sub_department: subDept, development_type: devType,
      point_raised_by: raisedBy, start_date: startDate, comment,
    });
    setSaving(false);
    onClose();
  };

  const modal = (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(8px)' }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border overflow-hidden"
        style={{ background: cardBg, borderColor, boxShadow: '0 32px 96px rgba(0,0,0,0.4)' }}
      >
        <div className="absolute top-0 left-0 right-0 h-[2px]"
          style={{ background: `linear-gradient(90deg, transparent, ${SPRINT_COLOR_MODAL}, #64B5F6, transparent)` }} />

        <div className="flex items-center justify-between px-6 py-5 border-b shrink-0" style={{ borderColor }}>
          <div>
            <h2 className="text-base font-700" style={{ fontFamily: 'Syne, sans-serif', color: primaryText }}>
              Create New Sprint
            </h2>
            <p className="text-xs mt-0.5" style={{ color: mutedText }}>
              Add a task to the ERP &amp; IT project dashboard
            </p>
          </div>
          <button onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl border shrink-0"
            style={{ borderColor, color: mutedText }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div>
            <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>
              Sprint Name <span className="text-[#EF5350]">*</span>
            </label>
            <input type="text" value={name} onChange={e => setName(e.target.value)}
              placeholder="e.g. Revise UAT Checklist"
              className="w-full px-3 py-2.5 rounded-xl border text-sm"
              style={{ background: inputBg, borderColor: error ? '#EF5350' : inputBorder, color: primaryText }} />
            {error && <p className="text-xs text-[#EF5350] mt-1">{error}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Project</label>
              <input type="text" value={project} onChange={e => setProject(e.target.value)}
                placeholder="ERP Rollout"
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Status</label>
              <select value={status} onChange={e => setStatus(e.target.value as ProjectStatus)}
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }}>
                {STATUS_ORDER_MODAL.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Priority</label>
              <select value={priority} onChange={e => setPriority(e.target.value as ProjectPriority)}
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }}>
                {PRIORITY_ORDER_MODAL.map(p => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Timeline</label>
              <input type="date" value={timeline} onChange={e => setTimeline(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Start Date</label>
              <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>POC</label>
              <input type="text" value={poc} onChange={e => setPoc(e.target.value)}
                placeholder="Point of Contact"
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Raised By</label>
              <input type="text" value={raisedBy} onChange={e => setRaisedBy(e.target.value)}
                placeholder="Requester name"
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Sub Department</label>
              <input type="text" value={subDept} onChange={e => setSubDept(e.target.value)}
                placeholder="e.g. Finance"
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
            </div>
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Development Type</label>
            <input type="text" value={devType} onChange={e => setDevType(e.target.value)}
              placeholder="Enhancement, Bug Fix, New Feature"
              className="w-full px-3 py-2 rounded-xl border text-sm"
              style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Description</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3}
              placeholder="Sprint goal and scope..."
              className="w-full px-3 py-2 rounded-xl border text-sm resize-none"
              style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Comment</label>
            <textarea value={comment} onChange={e => setComment(e.target.value)} rows={2}
              placeholder="Initial notes..."
              className="w-full px-3 py-2 rounded-xl border text-sm resize-none"
              style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
          </div>
        </div>

        <div className="flex gap-3 px-6 py-4 border-t shrink-0" style={{ borderColor }}>
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm border font-500"
            style={{ borderColor, color: mutedText }}>
            Cancel
          </button>
          <button onClick={handleCreate} disabled={saving}
            className="flex-1 py-2.5 rounded-xl text-sm text-white font-700 flex items-center justify-center gap-2"
            style={{ background: `linear-gradient(135deg, ${SPRINT_COLOR_MODAL}, #0097A7)`, opacity: saving ? 0.7 : 1, fontFamily: 'Syne, sans-serif' }}>
            {saving ? (
              <><div className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" /> Creating…</>
            ) : (
              <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
              </svg> Create Sprint</>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modal, document.body);
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function ManagerPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { colors, theme, showToast }     = useTheme();
  const router                           = useRouter();

  // ── Data state ──────────────────────────────────────────────────────────
  const [stats,      setStats]      = useState<ManagerStats | null>(null);
  const [allTickets, setAllTickets] = useState<Ticket[]>([]);
  const [staff,      setStaff]      = useState<ITStaff[]>([]);
  const [allTasks,   setAllTasks]   = useState<ProjectTask[]>([]);
  const [loading,    setLoading]    = useState(true);

  // ── UI state ─────────────────────────────────────────────────────────────
  const [selectedTicket,   setSelectedTicket]   = useState<Ticket | null>(null);
  const [activeTab,        setActiveTab]         = useState<ActiveTab>('overview');
  const [ticketScope,      setTicketScope]       = useState<TicketScope>('active');
  const [dateFilter,       setDateFilter]        = useState<DateFilter>('all_time');
  const [activeStatFilter, setActiveStatFilter]  = useState<string | null>(null);
  const [showCreateSprint, setShowCreateSprint]  = useState(false);

  const fetchAllRef = useRef<(() => Promise<void>) | undefined>(undefined);

  // ── Auth guard ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (!authLoading && (!user || user.role !== 'MANAGER')) {
      router.replace(user ? '/dashboard' : '/login');
    }
  }, [user, authLoading, router]);

  // ── Fetch ────────────────────────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    if (!user || user.role !== 'MANAGER') return;
    setLoading(true);
    try {
      try { await checkAndUpdateSLABreaches(); } catch {
        console.warn('SLA breach check failed');
      }
      const [s, t, st, tasks] = await Promise.all([
        getManagerStats(),
        getTickets(),
        getAllStaff(),
        getAllTasks().catch(() => [] as ProjectTask[]),
      ]);
      setStats(s);
      setAllTickets(t?.items ?? []);
      setStaff((st?.items ?? []).filter((s: ITStaff) => s.is_active === 'Y'));
      setAllTasks(tasks);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { fetchAllRef.current = fetchAll; }, [fetchAll]);
  useEffect(() => { fetchAll(); }, [fetchAll]);

  useEffect(() => {
    const id = setInterval(() => { fetchAllRef.current?.(); }, AUTO_RELOAD_MS);
    return () => clearInterval(id);
  }, []);

  const handleCreateSprint = async (payload: CreateTaskPayload) => {
    const res = await createTask(payload);
    if (res.success) {
      showToast(`Sprint "${payload.name}" created.`, 'success');
      await fetchAll();
    } else {
      showToast(res.error ?? 'Failed to create sprint.', 'error');
    }
  };

  // ── Derived ticket sets ──────────────────────────────────────────────────
  const dateFiltered = useMemo(
    () => filterByDate(allTickets, dateFilter),
    [allTickets, dateFilter],
  );

  const scopedTickets = useMemo(
    () => ticketScope === 'active'
      ? dateFiltered.filter(t => !['RESOLVED', 'CLOSED'].includes(t.status))
      : dateFiltered,
    [dateFiltered, ticketScope],
  );

  const resolvedTotalTickets = useMemo(
    () => dateFiltered.filter(t => t.status === 'RESOLVED'),
    [dateFiltered],
  );

  // ── Derived project sets — apply date + scope filters ───────────────────
  const dateFilteredTasks = useMemo(
    () => filterTasksByDate(allTasks, dateFilter),
    [allTasks, dateFilter],
  );

  const scopedTasks = useMemo(() => {
    if (ticketScope === 'active') {
      return dateFilteredTasks.filter(t => t.status !== 'Completed' && t.status !== 'Deferred');
    }
    return dateFilteredTasks;
  }, [dateFilteredTasks, ticketScope]);

  // ── Staff workload ───────────────────────────────────────────────────────
  const ticketsByAssignee = useMemo(() => {
    const map: Record<string, Ticket[]> = {};
    scopedTickets.forEach(t => {
      const key = t.current_assignee?.toLowerCase() ?? 'unassigned';
      if (!map[key]) map[key] = [];
      map[key].push(t);
    });
    return map;
  }, [scopedTickets]);

  // ── Counts ───────────────────────────────────────────────────────────────
  const delayedTickets  = allTickets.filter(
    t => t.sla_breached === 'Y' && !['RESOLVED', 'CLOSED'].includes(t.status)
  );
  const highPrioTickets = scopedTickets.filter(
    t => t.priority === 'HIGH' && !['RESOLVED', 'CLOSED'].includes(t.status)
  );
  const blockedTickets  = scopedTickets.filter(t => t.status === 'BLOCKED');

  const pendingCount    = scopedTickets.filter(t => t.status === 'PENDING').length;
  const inProgressCount = scopedTickets.filter(t => t.status === 'IN_PROGRESS').length;
  const resolvedCount   = scopedTickets.filter(t => t.status === 'RESOLVED').length;
  const closedCount     = scopedTickets.filter(t => t.status === 'CLOSED').length;
  const overdueCount    = scopedTickets.filter(
    t => t.sla_breached === 'Y' && !['RESOLVED', 'CLOSED'].includes(t.status)
  ).length;

  // ── Project counts from scopedTasks ─────────────────────────────────────
  const projPendingCount    = scopedTasks.filter(t => t.status === 'Pending').length;
  const projInProgressCount = scopedTasks.filter(t => t.status === 'In Progress').length;
  const projBlockedCount    = 0; // projects don't have a "blocked" status
  const projCompletedCount  = scopedTasks.filter(t => t.status === 'Completed').length;
  const projOverdueCount    = scopedTasks.filter(t => {
    const d = t.updated_timeline || t.timeline;
    return d && t.status !== 'Completed' && new Date(d) < new Date();
  }).length;

  // Delayed projects (overdue, not completed)
  const delayedProjects = allTasks.filter(t => {
    const d = t.updated_timeline || t.timeline;
    return d && t.status !== 'Completed' && new Date(d) < new Date();
  });

  // ── Unified Stats strip — each stat maps ticket + project semantics ──────
  // "Pending"     → PENDING tickets + Pending projects
  // "In Progress" → IN_PROGRESS tickets + In Progress projects
  // "Blocked"     → BLOCKED tickets (projects have no blocked)
  // "Resolved"    → RESOLVED tickets + Completed projects
  // "Overdue"     → SLA-breached tickets + overdue projects
  const statDefinitions: StatDefinition[] = [
    {
      label: 'Pending',
      ticketCount: pendingCount,
      projectCount: projPendingCount,
      color: '#FF9800',
      tickets: scopedTickets.filter(t => t.status === 'PENDING'),
    },
    {
      label: 'In Progress',
      ticketCount: inProgressCount,
      projectCount: projInProgressCount,
      color: '#2196F3',
      tickets: scopedTickets.filter(t => t.status === 'IN_PROGRESS'),
    },
    {
      label: 'Blocked',
      ticketCount: blockedTickets.length,
      projectCount: 0,
      color: '#F44336',
      tickets: blockedTickets,
    },
    {
      label: 'Resolved',
      ticketCount: resolvedTotalTickets.length,
      projectCount: projCompletedCount,
      color: '#4CAF50',
      tickets: resolvedTotalTickets,
    },
    {
      label: 'Overdue',
      ticketCount: delayedTickets.length,
      projectCount: projOverdueCount,
      color: '#FF5722',
      tickets: delayedTickets,
    },
  ];

  const activeStatDef     = activeStatFilter ? statDefinitions.find(s => s.label === activeStatFilter) ?? null : null;
  const activeStatTickets = activeStatDef?.tickets ?? [];
  const activeStatColor   = activeStatDef?.color ?? null;

  // ── Donut ────────────────────────────────────────────────────────────────
  const isDark = theme === 'dark';

  const globalSegments: DonutSegment[] = [
    { value: pendingCount,          color: '#FF9800', label: 'Pending'     },
    { value: inProgressCount,       color: '#2196F3', label: 'In Progress' },
    { value: blockedTickets.length, color: '#F44336', label: 'Blocked'     },
    ...(ticketScope === 'all'
      ? [
          { value: resolvedCount, color: '#4CAF50',                      label: 'Resolved' },
          { value: closedCount,   color: isDark ? '#9E9E9E' : '#78909C', label: 'Closed'   },
        ]
      : []
    ),
  ];
  const globalTotal = scopedTickets.length;

  const STAT_TO_DONUT_LABEL: Record<string, string> = {
    'Pending':     'Pending',
    'In Progress': 'In Progress',
    'Blocked':     'Blocked',
    'Resolved':    'Resolved',
  };
  const overviewHighlightLabel = activeStatFilter
    ? (STAT_TO_DONUT_LABEL[activeStatFilter] ?? null)
    : null;

  // ── Theme ─────────────────────────────────────────────────────────────────
  const cardBg        = isDark ? 'rgba(30, 41, 59, 0.5)'  : 'rgba(255,255,255,0.97)';
  const primaryText   = isDark ? '#F1F5F9'  : '#0F172A';
  const secondaryText = isDark ? '#CBD5E1'  : '#1E293B';
  const mutedText     = isDark ? '#94A3B8'  : '#475569';
  const borderColor   = isDark ? 'rgba(71,85,105,0.3)' : 'rgba(203,213,225,0.6)';

  const tabs: { key: ActiveTab; label: string; badge?: number }[] = [
    { key: 'overview',   label: 'Overview'         },
    { key: 'staff',      label: 'Staff Workload'   },
    { key: 'delayed',    label: 'Delayed',  badge: (delayedTickets.length + delayedProjects.length) > 0 ? (delayedTickets.length + delayedProjects.length) : undefined },
  ];

  const scopeBtn = (v: TicketScope) => ({
    background:  ticketScope === v ? (isDark ? 'rgba(33,150,243,0.18)' : 'rgba(33,150,243,0.10)') : 'transparent',
    borderColor: ticketScope === v ? 'rgba(33,150,243,0.45)' : borderColor,
    color:       ticketScope === v ? '#2196F3' : mutedText,
  });
  const dateBtn = (v: DateFilter) => ({
    background:  dateFilter === v ? (isDark ? 'rgba(33,150,243,0.18)' : 'rgba(33,150,243,0.10)') : 'transparent',
    borderColor: dateFilter === v ? 'rgba(33,150,243,0.45)' : borderColor,
    color:       dateFilter === v ? '#2196F3' : mutedText,
  });

  if (authLoading || !user) {
    return (
      <div className={`min-h-screen bg-gradient-to-br ${colors.background} flex items-center justify-center`}>
        <div className="w-8 h-8 rounded-full border-2 border-[#2196F3] border-t-transparent animate-spin" />
      </div>
    );
  }

  const isTicketTab = activeTab === 'overview' || activeTab === 'staff' || activeTab === 'delayed';

  return (
    <div className={`min-h-screen bg-gradient-to-br ${colors.background}`}>
      <Navbar />
      <div className="pt-20 px-4 sm:px-6 max-w-screen-2xl mx-auto pb-12">

        {/* ── Header ── */}
        <div className="mb-5 fade-up fade-up-1">
          <h1 className="font-800 text-2xl" style={{ fontFamily: 'Syne, sans-serif', color: primaryText }}>
            Manager Dashboard
          </h1>
          <p className="text-sm mt-1" style={{ color: mutedText }}>
            {user.display_name} · System Overview
            {!loading && (
              <span style={{ color: mutedText }}>
                {' '}· {allTickets.length} ticket{allTickets.length !== 1 ? 's' : ''}
                {allTasks.length > 0 && ` · ${allTasks.length} sprint${allTasks.length !== 1 ? 's' : ''}`}
                {scopedTickets.length !== allTickets.length && ` · ${scopedTickets.length} shown`}
              </span>
            )}
          </p>
        </div>

        {/* ── Top control bar ── */}
        <div className="flex flex-wrap items-center gap-2 mb-5 fade-up fade-up-2">
          {/* Tab pills */}
          <div className="flex items-center rounded-xl border overflow-hidden shrink-0" style={{ borderColor }}>
            {tabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className="relative px-4 py-2 text-xs font-600 transition-all border-r last:border-r-0 flex items-center gap-1.5"
                style={{
                  fontFamily:        'Syne, sans-serif',
                  background:        activeTab === tab.key
                    ? (isDark ? 'rgba(33,150,243,0.18)' : 'rgba(33,150,243,0.10)')
                    : 'transparent',
                  borderRightColor:  borderColor,
                  borderTopColor:    'transparent',
                  borderBottomColor: 'transparent',
                  borderLeftColor:   'transparent',
                  color: activeTab === tab.key ? '#2196F3' : mutedText,
                }}>
                {tab.label}
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="text-[10px] font-700 px-1.5 py-0.5 rounded-full"
                    style={{ background: 'rgba(239,83,80,0.15)', color: '#EF5350' }}>
                    {tab.badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Scope toggle */}
          {isTicketTab && (
            <div className="flex items-center rounded-xl border overflow-hidden" style={{ borderColor }}>
              {(['active', 'all'] as TicketScope[]).map(v => (
                <button key={v} onClick={() => setTicketScope(v)}
                  className="px-3 py-2 text-xs font-600 transition-all border-r last:border-r-0"
                  style={{
                    backgroundColor:   scopeBtn(v).background,
                    borderTopColor:    'transparent',
                    borderBottomColor: 'transparent',
                    borderLeftColor:   'transparent',
                    borderRightColor:  borderColor,
                    color:             scopeBtn(v).color,
                    fontFamily:        'Syne, sans-serif',
                  }}>
                  {v === 'active' ? 'Active Only' : 'All Tickets'}
                </button>
              ))}
            </div>
          )}

          {/* Date filter */}
          {isTicketTab && (
            <div className="flex items-center rounded-xl border overflow-hidden" style={{ borderColor }}>
              {([
                { v: 'all_time'   as DateFilter, label: 'All Time'   },
                { v: 'this_year'  as DateFilter, label: 'This Year'  },
                { v: 'this_month' as DateFilter, label: 'This Month' },
              ]).map(({ v, label }) => (
                <button key={v} onClick={() => setDateFilter(v)}
                  className="px-3 py-2 text-xs font-600 transition-all border-r last:border-r-0"
                  style={{
                    backgroundColor:   dateBtn(v).background,
                    borderTopColor:    'transparent',
                    borderBottomColor: 'transparent',
                    borderLeftColor:   'transparent',
                    borderRightColor:  borderColor,
                    color:             dateBtn(v).color,
                    fontFamily:        'Syne, sans-serif',
                  }}>
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Add Sprint button — always visible next to Refresh */}
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => setShowCreateSprint(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-600 text-white transition-all"
              style={{ background: 'linear-gradient(135deg, #26C6DA, #0097A7)', fontFamily: 'Syne, sans-serif' }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
              Add Sprint
            </button>

            <button onClick={fetchAll}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs transition-colors"
              style={{ borderColor, color: mutedText }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="23 4 23 10 17 10"/>
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
              </svg>
              Refresh
            </button>
          </div>
        </div>

        {/* ── Unified Stats strip ── */}
        {isTicketTab && (
          <StatsStrip
            stats={statDefinitions}
            loading={loading}
            activeFilter={activeStatFilter}
            onStatFilter={setActiveStatFilter}
            theme={theme}
            cardBg={cardBg}
            mutedText={mutedText}
            borderColor={borderColor}
          />
        )}

        {/* ── Tab panels ── */}
        {activeTab === 'overview' && (
          <ManagerOverviewTab
            globalSegments={globalSegments}
            globalTotal={globalTotal}
            overdueCount={overdueCount}
            ticketScope={ticketScope}
            dateFilter={dateFilter}
            highPrioTickets={highPrioTickets}
            activeStatFilter={activeStatFilter}
            activeStatTickets={activeStatTickets}
            activeStatColor={activeStatColor}
            overviewHighlightLabel={overviewHighlightLabel}
            onTicketClick={setSelectedTicket}
            theme={theme}
            cardBg={cardBg}
            primaryText={primaryText}
            secondaryText={secondaryText}
            mutedText={mutedText}
            borderColor={borderColor}
            showToast={showToast}
            externalTasks={scopedTasks}
            externalTasksLoading={loading}
            onTasksRefresh={fetchAll}
          />
        )}

        {activeTab === 'staff' && (
          <div className="space-y-4 fade-up fade-up-4">
            {(activeStatFilter || ticketScope !== 'active' || dateFilter !== 'all_time') && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs"
                style={{ borderColor, background: 'rgba(33,150,243,0.06)', color: mutedText }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#2196F3" strokeWidth="2.5">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
                <span>
                  Showing{' '}
                  <strong className="text-[#2196F3]">{ticketScope === 'active' ? 'active' : 'all'}</strong>
                  {' '}tickets
                  {dateFilter !== 'all_time' && (
                    <> · <strong className="text-[#2196F3]">{dateFilter === 'this_year' ? 'this year' : 'this month'}</strong></>
                  )}
                  {activeStatFilter && (
                    <> · filtered by <strong className="text-[#2196F3]">{activeStatFilter}</strong></>
                  )}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {staff.map(s => {
                const staffTickets = ticketsByAssignee[s.username.toLowerCase()] ?? [];
                return (
                  <StaffCard
                    key={s.staff_id}
                    staff={s}
                    tickets={staffTickets}
                    tasks={allTasks}
                    onTicketClick={setSelectedTicket}
                    theme={theme}
                    activeStatFilter={activeStatFilter}
                    ticketScope={ticketScope}
                  />
                );
              })}
              {staff.length === 0 && !loading && (
                <div className="col-span-3 text-center py-12" style={{ color: mutedText }}>
                  No active staff found.
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'delayed' && (
          <ManagerDelayedTab
            delayedTickets={delayedTickets}
            delayedProjects={delayedProjects}
            onTicketClick={setSelectedTicket}
            theme={theme}
            cardBg={cardBg}
            primaryText={primaryText}
            secondaryText={secondaryText}
            mutedText={mutedText}
            borderColor={borderColor}
          />
        )}

      </div>

      {selectedTicket && (
        <TicketDetailModal
          ticket={selectedTicket}
          onClose={() => setSelectedTicket(null)}
          onRefresh={fetchAll}
        />
      )}

      {showCreateSprint && (
        <CreateSprintModalPage
          theme={theme}
          borderColor={borderColor}
          onClose={() => setShowCreateSprint(false)}
          onCreate={handleCreateSprint}
        />
      )}
    </div>
  );
}