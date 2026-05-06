// argus/app/components/manager/ManagerStaffCard.tsx
'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Ticket, ITStaff } from '../../types';
import { StatusBadge, PriorityBadge } from '../StatusBadge';
import DonutChart, { DonutSegment } from './ManagerDonutChart';
import { ProjectTask, ProjectStatus } from '../../lib/project-api';

// ── Fuzzy staff name matcher ──────────────────────────────────────────────────
function staffOwnsTask(task: ProjectTask, staff: ITStaff): boolean {
  const candidateFields = [task.poc ?? '', task.point_raised_by ?? ''];
  const staffTokens = [
    staff.username.toLowerCase(),
    ...staff.display_name.toLowerCase().split(/\s+/),
  ];
  for (const field of candidateFields) {
    const fieldLower = field.toLowerCase().trim();
    if (!fieldLower) continue;
    for (const token of staffTokens) {
      if (token.length >= 3 && fieldLower.includes(token)) return true;
      if (fieldLower.length >= 3 && token.includes(fieldLower)) return true;
    }
  }
  return false;
}

// ── Project status colours ────────────────────────────────────────────────────
const PROJ_STATUS_META: Record<ProjectStatus, { color: string; bg: string; border: string }> = {
  'Pending':     { color: '#FF9800', bg: 'rgba(255,152,0,0.10)',    border: 'rgba(255,152,0,0.30)'    },
  'In Progress': { color: '#2196F3', bg: 'rgba(33,150,243,0.10)',  border: 'rgba(33,150,243,0.30)'  },
  'Completed':   { color: '#4CAF50', bg: 'rgba(76,175,80,0.10)',   border: 'rgba(76,175,80,0.30)'   },
  'Deferred':    { color: '#9E9E9E', bg: 'rgba(158,158,158,0.10)', border: 'rgba(158,158,158,0.30)' },
  'Continuous':  { color: '#26C6DA', bg: 'rgba(38,198,218,0.10)',  border: 'rgba(38,198,218,0.30)'  },
};

// Maps unified stat filter label → project status(es) to highlight in donut
const STAT_TO_PROJ_STATUS: Record<string, ProjectStatus[]> = {
  'Pending':     ['Pending'],
  'In Progress': ['In Progress'],
  'Blocked':     [],                              // no blocked in projects
  'Resolved':    ['Completed'],
  'Overdue':     [],                              // handled specially
};

// Maps unified stat filter label → ticket status for filtering
const STAT_TO_TICKET_STATUS: Record<string, string> = {
  'Pending':     'PENDING',
  'In Progress': 'IN_PROGRESS',
  'Blocked':     'BLOCKED',
  'Resolved':    'RESOLVED',
  'Overdue':     'OVERDUE',
};

// ── Staff Tickets Modal ───────────────────────────────────────────────────────
interface StaffTicketsModalProps {
  staff: ITStaff;
  tickets: Ticket[];
  tasks: ProjectTask[];
  onClose: () => void;
  onTicketClick: (t: Ticket) => void;
  theme: string;
  initialStatusFilter?: string;
}

function StaffTicketsModal({
  staff, tickets, tasks, onClose, onTicketClick, theme,
  initialStatusFilter = 'ALL',
}: StaffTicketsModalProps) {
  const isDark = theme === 'dark';
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);
  const [activeView, setActiveView]     = useState<'tickets' | 'projects'>('tickets');

  const overlayBg   = isDark ? 'rgba(2,8,23,0.85)'  : 'rgba(15,23,42,0.6)';
  const modalBg     = isDark ? 'rgba(15,23,42,0.97)' : '#FFFFFF';
  const border      = isDark ? 'rgba(71,85,105,0.4)' : 'rgba(203,213,225,0.8)';
  const primaryText = isDark ? '#F1F5F9'  : '#0F172A';
  const mutedText   = isDark ? '#94A3B8'  : '#475569';
  const theadBg     = isDark ? 'rgba(15,23,42,0.5)' : 'rgba(241,245,249,0.9)';
  const theadText   = isDark ? '#94A3B8'  : '#334155';

  const roleColor: Record<string, string> = {
    MANAGER: '#CE93D8', DEVELOPER: '#2196F3', FUNCTIONAL: '#4CAF50',
  };
  const accent   = roleColor[staff.role] ?? '#2196F3';
  const rowHover = isDark ? `${accent}0D` : `${accent}08`;

  const statusOptions = ['ALL', 'PENDING', 'IN_PROGRESS', 'BLOCKED', 'RESOLVED', 'CLOSED'];
  const staffTasks = tasks.filter(t => staffOwnsTask(t, staff));

  const displayedTickets = statusFilter === 'ALL'
    ? tickets
    : tickets.filter(t => t.status === statusFilter);

  const modal = (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background: overlayBg, backdropFilter: 'blur(8px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border overflow-hidden"
        style={{ background: modalBg, borderColor: border, boxShadow: '0 32px 96px rgba(0,0,0,0.4)' }}
      >
        <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: accent }} />

        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b" style={{ borderColor: border }}>
          <div>
            <h2 className="font-700 text-lg" style={{ fontFamily: 'Syne, sans-serif', color: primaryText }}>
              {staff.display_name}
            </h2>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="text-xs" style={{ color: mutedText }}>{staff.username}</span>
              <span className="text-xs px-2 py-0.5 rounded-lg border font-600"
                style={{ color: accent, borderColor: `${accent}30`, background: `${accent}15`, fontFamily: 'Syne, sans-serif' }}>
                {staff.role}
              </span>
              <span className="text-xs font-600 tabular-nums" style={{ color: '#2196F3' }}>
                {tickets.length} ticket{tickets.length !== 1 ? 's' : ''}
              </span>
              <span className="text-xs font-600 tabular-nums" style={{ color: '#26C6DA' }}>
                {staffTasks.length} sprint{staffTasks.length !== 1 ? 's' : ''}
              </span>
            </div>
          </div>
          <button onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl border transition-colors shrink-0"
            style={{ borderColor: border, color: mutedText }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        {/* View toggle + filters */}
        <div className="flex items-center gap-3 px-6 py-3 border-b flex-wrap" style={{ borderColor: border }}>
          <div className="flex items-center rounded-xl border overflow-hidden shrink-0" style={{ borderColor: border }}>
            <button
              onClick={() => setActiveView('tickets')}
              className="px-3 py-1.5 text-xs font-600 border-r transition-all"
              style={{
                background:       activeView === 'tickets' ? 'rgba(33,150,243,0.12)' : 'transparent',
                borderRightColor: border, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: 'transparent',
                color:            activeView === 'tickets' ? '#2196F3' : mutedText,
                fontFamily:       'Syne, sans-serif',
              }}>
              Tickets ({tickets.length})
            </button>
            <button
              onClick={() => setActiveView('projects')}
              className="px-3 py-1.5 text-xs font-600 transition-all"
              style={{
                background: activeView === 'projects' ? 'rgba(38,198,218,0.12)' : 'transparent',
                color:      activeView === 'projects' ? '#26C6DA' : mutedText,
                fontFamily: 'Syne, sans-serif',
              }}>
              Sprints ({staffTasks.length})
            </button>
          </div>

          {activeView === 'tickets' && (
            <div className="flex flex-wrap gap-2">
              {statusOptions.map(s => {
                const count = s === 'ALL' ? tickets.length : tickets.filter(t => t.status === s).length;
                if (count === 0 && s !== 'ALL') return null;
                const active = statusFilter === s;
                return (
                  <button key={s} onClick={() => setStatusFilter(s)}
                    className="px-3 py-1 rounded-lg text-xs font-600 border transition-all"
                    style={{
                      fontFamily:  'Syne, sans-serif',
                      background:  active ? 'rgba(33,150,243,0.12)' : 'transparent',
                      borderColor: active ? 'rgba(33,150,243,0.45)' : border,
                      color:       active ? '#2196F3' : mutedText,
                    }}>
                    {s === 'ALL' ? 'All' : s.replace('_', ' ')}
                    <span className="ml-1.5 tabular-nums opacity-70">{count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Content */}
        <div className="overflow-y-auto flex-1">
          {activeView === 'tickets' ? (
            displayedTickets.length === 0 ? (
              <div className="flex items-center justify-center py-16">
                <p className="text-sm" style={{ color: mutedText }}>No tickets for this filter.</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10" style={{ background: theadBg }}>
                  <tr style={{ borderBottom: `1px solid ${border}` }}>
                    {['Ticket No.', 'Title', 'Priority', 'Status', 'Deadline', 'SLA'].map(h => (
                      <th key={h}
                        className="text-left px-5 py-3 text-xs font-600 uppercase tracking-wider"
                        style={{ fontFamily: 'Syne, sans-serif', color: theadText }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {displayedTickets.map(t => (
                    <tr key={t.ticket_id}
                      className="cursor-pointer transition-colors"
                      style={{ borderBottom: `1px solid ${border}` }}
                      onClick={() => { onTicketClick(t); onClose(); }}
                      onMouseEnter={e => (e.currentTarget.style.background = rowHover)}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                      <td className="px-5 py-3">
                        <span className="text-xs font-700 text-[#2196F3]" style={{ fontFamily: 'Syne, sans-serif' }}>
                          {t.ticket_no}
                        </span>
                      </td>
                      <td className="px-5 py-3 max-w-[220px]">
                        <span className="text-xs line-clamp-1 font-500" style={{ color: primaryText }}>{t.title}</span>
                      </td>
                      <td className="px-5 py-3"><PriorityBadge priority={t.priority} /></td>
                      <td className="px-5 py-3"><StatusBadge status={t.status} /></td>
                      <td className="px-5 py-3">
                        <span className="text-xs tabular-nums" style={{ color: mutedText }}>{t.sla_deadline ?? '—'}</span>
                      </td>
                      <td className="px-5 py-3">
                        {t.sla_breached === 'Y' && !['RESOLVED', 'CLOSED'].includes(t.status) ? (
                          <span className="text-xs font-600 text-[#EF5350]">Overdue</span>
                        ) : (
                          <span className="text-xs font-500" style={{ color: '#4CAF50' }}>On Track</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : (
            staffTasks.length === 0 ? (
              <div className="flex items-center justify-center py-16">
                <p className="text-sm" style={{ color: mutedText }}>No sprints assigned to this staff member.</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10" style={{ background: theadBg }}>
                  <tr style={{ borderBottom: `1px solid ${border}` }}>
                    {['#', 'Sprint Name', 'Project', 'Status', 'Priority', 'Timeline'].map(h => (
                      <th key={h}
                        className="text-left px-5 py-3 text-xs font-600 uppercase tracking-wider whitespace-nowrap"
                        style={{ fontFamily: 'Syne, sans-serif', color: theadText }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {staffTasks.map(t => {
                    const meta     = PROJ_STATUS_META[t.status] ?? PROJ_STATUS_META['Pending'];
                    const deadline = t.updated_timeline || t.timeline;
                    const overdue  = deadline && t.status !== 'Completed' && new Date(deadline) < new Date();
                    return (
                      <tr key={t.id} style={{ borderBottom: `1px solid ${border}` }}>
                        <td className="px-5 py-3">
                          <span className="text-xs font-700 text-[#64B5F6]">{t.id}</span>
                        </td>
                        <td className="px-5 py-3 max-w-[200px]">
                          <span className="text-xs font-500 line-clamp-1" style={{ color: primaryText }}>{t.name}</span>
                        </td>
                        <td className="px-5 py-3">
                          <span className="text-xs" style={{ color: mutedText }}>{t.project || '—'}</span>
                        </td>
                        <td className="px-5 py-3">
                          <span className="text-xs px-2 py-0.5 rounded-md border font-500"
                            style={{ color: meta.color, borderColor: meta.border, background: meta.bg }}>
                            {t.status}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <span className="text-xs font-600" style={{ color: meta.color }}>{t.priority}</span>
                        </td>
                        <td className="px-5 py-3">
                          <span className="text-xs tabular-nums font-500"
                            style={{ color: overdue ? '#EF5350' : mutedText }}>
                            {deadline || '—'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t flex items-center justify-between" style={{ borderColor: border }}>
          <span className="text-xs" style={{ color: mutedText }}>
            {activeView === 'tickets'
              ? `Showing ${displayedTickets.length} of ${tickets.length} ticket${tickets.length !== 1 ? 's' : ''}`
              : `${staffTasks.length} sprint${staffTasks.length !== 1 ? 's' : ''} assigned`}
          </span>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modal, document.body);
}

// ── Staff Card ────────────────────────────────────────────────────────────────
interface StaffCardProps {
  staff: ITStaff;
  tickets: Ticket[];
  tasks: ProjectTask[];
  onTicketClick: (t: Ticket) => void;
  theme: string;
  activeStatFilter: string | null;
  ticketScope: 'active' | 'all';
}

export default function StaffCard({
  staff, tickets, tasks, onTicketClick, theme, activeStatFilter, ticketScope,
}: StaffCardProps) {
  const isDark = theme === 'dark';
  const [modalOpen, setModalOpen] = useState(false);

  // Filter tasks for this staff member
  const staffTasks = tasks.filter(t => staffOwnsTask(t, staff));

  // Apply ticketScope to projects too: active = exclude Completed & Deferred
  const scopedStaffTasks = ticketScope === 'active'
    ? staffTasks.filter(t => t.status !== 'Completed' && t.status !== 'Deferred')
    : staffTasks;

  // Ticket counts
  const pending    = tickets.filter(t => t.status === 'PENDING').length;
  const inProgress = tickets.filter(t => t.status === 'IN_PROGRESS').length;
  const blocked    = tickets.filter(t => t.status === 'BLOCKED').length;
  const resolved   = tickets.filter(t => t.status === 'RESOLVED').length;
  const closed     = tickets.filter(t => t.status === 'CLOSED').length;
  const overdue    = tickets.filter(
    t => t.sla_breached === 'Y' && !['RESOLVED', 'CLOSED'].includes(t.status)
  ).length;
  const totalTickets = tickets.length;

  // Project sprint counts from scoped tasks
  const projPending    = scopedStaffTasks.filter(t => t.status === 'Pending').length;
  const projInProgress = scopedStaffTasks.filter(t => t.status === 'In Progress').length;
  const projCompleted  = scopedStaffTasks.filter(t => t.status === 'Completed').length;
  const projDeferred   = scopedStaffTasks.filter(t => t.status === 'Deferred').length;
  const projContinuous = scopedStaffTasks.filter(t => t.status === 'Continuous').length;
  const totalProjects  = scopedStaffTasks.length;
  const projOverdue    = scopedStaffTasks.filter(t => {
    const d = t.updated_timeline || t.timeline;
    return d && t.status !== 'Completed' && new Date(d) < new Date();
  }).length;

  // ── Highlight logic: map stat filter to donut segments ──────────────────
  // For tickets donut
  const ticketHighlightLabel: string | null = (() => {
    if (!activeStatFilter) return null;
    const map: Record<string, string> = {
      'Pending':     'Pending',
      'In Progress': 'In Progress',
      'Blocked':     'Blocked',
      'Resolved':    'Resolved',
    };
    return map[activeStatFilter] ?? null;
  })();

  // For projects donut
  const projHighlightLabel: string | null = (() => {
    if (!activeStatFilter) return null;
    const map: Record<string, string> = {
      'Pending':     'Pending',
      'In Progress': 'In Progress',
      'Resolved':    'Completed', // Resolved → Completed
    };
    return map[activeStatFilter] ?? null;
  })();

  // Overdue highlight is special — dim non-overdue in a different way
  const isOverdueFilter = activeStatFilter === 'Overdue';

  // Preview tickets filtered by active stat
  const previewTickets = (() => {
    if (!activeStatFilter) return tickets.slice(0, 3);
    if (activeStatFilter === 'Overdue')
      return tickets.filter(t => t.sla_breached === 'Y' && !['RESOLVED', 'CLOSED'].includes(t.status)).slice(0, 3);
    const statusKey = STAT_TO_TICKET_STATUS[activeStatFilter];
    if (statusKey && statusKey !== 'OVERDUE') return tickets.filter(t => t.status === statusKey).slice(0, 3);
    return tickets.slice(0, 3);
  })();

  const activeStatCount = (() => {
    if (!activeStatFilter) return null;
    if (activeStatFilter === 'Overdue')     return overdue;
    if (activeStatFilter === 'Pending')     return pending;
    if (activeStatFilter === 'In Progress') return inProgress;
    if (activeStatFilter === 'Blocked')     return blocked;
    if (activeStatFilter === 'Resolved')    return resolved;
    return null;
  })();

  // Ticket donut segments
  const ticketSegments: DonutSegment[] = [
    { value: pending,    color: '#FF9800', label: 'Pending'     },
    { value: inProgress, color: '#2196F3', label: 'In Progress' },
    { value: blocked,    color: '#F44336', label: 'Blocked'     },
    { value: resolved,   color: '#4CAF50', label: 'Resolved'    },
    { value: closed,     color: isDark ? '#9E9E9E' : '#78909C', label: 'Closed' },
  ];

  // Project donut segments — mirrors ticket donut style
  // Mapping: Pending→Pending, In Progress→In Progress, Completed→Resolved, Deferred→Closed, Continuous→Continuous
  const projectSegments: DonutSegment[] = [
    { value: projPending,    color: '#FF9800', label: 'Pending'     },
    { value: projInProgress, color: '#2196F3', label: 'In Progress' },
    { value: projCompleted,  color: '#4CAF50', label: 'Completed'   },
    { value: projDeferred,   color: isDark ? '#9E9E9E' : '#78909C', label: 'Deferred' },
    { value: projContinuous, color: '#26C6DA', label: 'Continuous'  },
  ];

  // Dim non-highlighted segments for overdue (show which are overdue via the badge)
  const effectiveTicketHighlight = isOverdueFilter ? null : ticketHighlightLabel;
  const effectiveProjHighlight   = isOverdueFilter ? null : projHighlightLabel;

  const projCompletionPct = totalProjects > 0
    ? Math.round((projCompleted / totalProjects) * 100)
    : 0;

  // Theme
  const cardBg      = isDark ? 'rgba(30, 41, 59, 0.55)' : 'rgba(255,255,255,0.97)';
  const borderBase  = isDark ? 'rgba(71,85,105,0.35)'   : 'rgba(203,213,225,0.8)';
  const shadow      = isDark ? '0 4px 20px rgba(0,0,0,0.18)' : '0 4px 20px rgba(0,0,0,0.06)';
  const primaryText = isDark ? '#F1F5F9' : '#0F172A';
  const secondText  = isDark ? '#CBD5E1' : '#1E293B';
  const mutedText   = isDark ? '#94A3B8' : '#475569';
  const rowBorder   = isDark ? 'rgba(71,85,105,0.3)' : 'rgba(203,213,225,0.6)';

  const roleColor: Record<string, string> = {
    MANAGER: '#CE93D8', DEVELOPER: '#2196F3', FUNCTIONAL: '#4CAF50',
  };
  const accent = roleColor[staff.role] ?? '#2196F3';
  const modalInitialFilter = activeStatFilter ? (STAT_TO_TICKET_STATUS[activeStatFilter] ?? 'ALL') : 'ALL';
  const hasPreviewTickets  = previewTickets.length > 0;

  return (
    <>
      <div
        className="relative overflow-hidden rounded-2xl border transition-all duration-300 hover:shadow-xl cursor-pointer group"
        style={{ background: cardBg, borderColor: borderBase, boxShadow: shadow }}
        onClick={() => setModalOpen(true)}
        title="Click to view all tickets and sprints"
      >
        {/* Role accent bar */}
        <div className="absolute top-0 left-0 right-0 h-[2px]"
          style={{ background: `linear-gradient(90deg, transparent, ${accent}, transparent)` }} />

        {/* View-all hover hint */}
        <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-[10px] font-600 px-2 py-0.5 rounded-full"
          style={{ background: `${accent}18`, color: accent, fontFamily: 'Syne, sans-serif' }}>
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
            <rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
          </svg>
          View all
        </div>

        <div className="p-5">
          {/* Header */}
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="font-700 text-base" style={{ fontFamily: 'Syne, sans-serif', color: primaryText }}>
                {staff.display_name}
              </h3>
              <p className="text-xs mt-0.5" style={{ color: mutedText }}>{staff.username}</p>
            </div>
            <span className="text-xs px-2 py-1 rounded-lg border font-600"
              style={{ color: accent, borderColor: `${accent}30`, background: `${accent}15`, fontFamily: 'Syne, sans-serif' }}>
              {staff.role}
            </span>
          </div>

          {/* ── Dual Donut Row ── */}
          <div className="grid grid-cols-2 gap-3 mb-4">

            {/* Ticket donut */}
            <div className="rounded-xl border p-3" style={{ borderColor: isDark ? 'rgba(33,150,243,0.2)' : 'rgba(33,150,243,0.15)', background: isDark ? 'rgba(33,150,243,0.05)' : 'rgba(33,150,243,0.03)' }}>
              <p className="text-[9px] uppercase tracking-wider font-700 text-[#2196F3] mb-2" style={{ fontFamily: 'Syne, sans-serif' }}>
                Tickets
              </p>
              <div className="flex flex-col items-center gap-1.5">
                <DonutChart
                  segments={ticketSegments}
                  total={totalTickets}
                  size={80}
                  strokeWidth={9}
                  theme={theme}
                  highlightLabel={effectiveTicketHighlight}
                  subLabel="tickets"
                />
                {overdue > 0 && (
                  <span className="text-[9px] font-600 tabular-nums px-1.5 py-0.5 rounded-full transition-all"
                    style={{
                      background: isOverdueFilter ? 'rgba(255,87,34,0.22)' : 'rgba(255,87,34,0.12)',
                      color:      '#FF5722',
                      outline:    isOverdueFilter ? '1px solid rgba(255,87,34,0.5)' : 'none',
                    }}>
                    {overdue} overdue
                  </span>
                )}
              </div>
              {/* Mini legend */}
              <div className="mt-2 space-y-0.5">
                {ticketSegments.filter(s => s.value > 0).map(s => {
                  const dimmed = effectiveTicketHighlight && s.label !== effectiveTicketHighlight;
                  return (
                    <div key={s.label} className="flex items-center justify-between transition-opacity"
                      style={{ opacity: dimmed ? 0.3 : 1 }}>
                      <div className="flex items-center gap-1">
                        <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: s.color }} />
                        <span className="text-[9px]" style={{ color: mutedText }}>{s.label}</span>
                      </div>
                      <span className="text-[9px] font-600 tabular-nums"
                        style={{ color: s.label === 'Closed' ? mutedText : s.color }}>
                        {s.value}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sprint donut — mirrors ticket donut, reacts to same filters */}
            <div className="rounded-xl border p-3" style={{ borderColor: isDark ? 'rgba(38,198,218,0.2)' : 'rgba(38,198,218,0.15)', background: isDark ? 'rgba(38,198,218,0.05)' : 'rgba(38,198,218,0.03)' }}>
              <p className="text-[9px] uppercase tracking-wider font-700 mb-2" style={{ fontFamily: 'Syne, sans-serif', color: '#26C6DA' }}>
                Sprints {ticketScope === 'active' ? '(active)' : ''}
              </p>
              <div className="flex flex-col items-center gap-1.5">
                <DonutChart
                  segments={projectSegments}
                  total={totalProjects}
                  size={80}
                  strokeWidth={9}
                  theme={theme}
                  highlightLabel={effectiveProjHighlight}
                  centreLabel={totalProjects > 0 ? `${projCompletionPct}%` : '0'}
                  subLabel={totalProjects > 0 ? 'done' : 'sprints'}
                />
                {projOverdue > 0 && (
                  <span className="text-[9px] font-600 tabular-nums px-1.5 py-0.5 rounded-full transition-all"
                    style={{
                      background: isOverdueFilter ? 'rgba(239,83,80,0.22)' : 'rgba(239,83,80,0.12)',
                      color:      '#EF5350',
                      outline:    isOverdueFilter ? '1px solid rgba(239,83,80,0.5)' : 'none',
                    }}>
                    {projOverdue} late
                  </span>
                )}
              </div>
              {/* Mini legend */}
              <div className="mt-2 space-y-0.5">
                {projectSegments.filter(s => s.value > 0).map(s => {
                  const dimmed = effectiveProjHighlight && s.label !== effectiveProjHighlight;
                  return (
                    <div key={s.label} className="flex items-center justify-between transition-opacity"
                      style={{ opacity: dimmed ? 0.3 : 1 }}>
                      <div className="flex items-center gap-1">
                        <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: s.color }} />
                        <span className="text-[9px]" style={{ color: mutedText }}>{s.label}</span>
                      </div>
                      <span className="text-[9px] font-600 tabular-nums" style={{ color: s.color }}>{s.value}</span>
                    </div>
                  );
                })}
                {totalProjects === 0 && (
                  <p className="text-[9px] text-center py-1" style={{ color: mutedText }}>No sprints</p>
                )}
              </div>
            </div>
          </div>

          {/* Highlighted count badge when stat filter is active */}
          {activeStatFilter && activeStatCount !== null && (
            <div className="mb-3 flex items-center gap-2 px-3 py-1.5 rounded-xl border"
              style={{ borderColor: 'rgba(33,150,243,0.3)', background: 'rgba(33,150,243,0.07)' }}>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#2196F3" strokeWidth="2.5">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <span className="text-xs font-600 text-[#2196F3]">
                {activeStatCount} {activeStatFilter.toLowerCase()} ticket{activeStatCount !== 1 ? 's' : ''}
              </span>
            </div>
          )}

          {/* Ticket preview */}
          {hasPreviewTickets ? (
            <div onClick={e => e.stopPropagation()}>
              <div className="text-[10px] uppercase tracking-wider mb-2" style={{ color: mutedText }}>
                {activeStatFilter ? `${activeStatFilter} Tickets` : 'Recent Tickets'}
              </div>
              <div className="space-y-1">
                {previewTickets.map(t => (
                  <button key={t.ticket_id}
                    onClick={e => { e.stopPropagation(); onTicketClick(t); }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl border hover:border-[#2196F3]/30 transition-all text-left group/row"
                    style={{ borderColor: rowBorder }}>
                    <StatusBadge status={t.status} />
                    <span className="flex-1 text-xs truncate group-hover/row:text-[#2196F3] transition-colors"
                      style={{ color: secondText }}>
                      {t.title}
                    </span>
                    <PriorityBadge priority={t.priority} />
                  </button>
                ))}
                {(() => {
                  const remaining = (activeStatCount ?? totalTickets) - previewTickets.length;
                  if (remaining > 0) {
                    return (
                      <p className="text-xs text-center mt-1" style={{ color: mutedText }}>
                        +{remaining} more — click card to see all
                      </p>
                    );
                  }
                  return null;
                })()}
              </div>
            </div>
          ) : activeStatFilter && activeStatCount === 0 ? (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs"
              style={{
                borderColor: 'rgba(100,181,246,0.2)',
                background:  isDark ? 'rgba(100,181,246,0.05)' : 'rgba(33,150,243,0.04)',
                color:       mutedText,
              }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4CAF50" strokeWidth="2">
                <path d="M9 11l3 3L22 4"/>
              </svg>
              No {activeStatFilter.toLowerCase()} tickets
            </div>
          ) : totalTickets === 0 && totalProjects === 0 ? (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs"
              style={{ borderColor: rowBorder, color: mutedText }}>
              No tickets or sprints assigned.
            </div>
          ) : null}
        </div>
      </div>

      {/* Modal */}
      {modalOpen && (
        <StaffTicketsModal
          staff={staff}
          tickets={tickets}
          tasks={staffTasks}
          onClose={() => setModalOpen(false)}
          onTicketClick={onTicketClick}
          theme={theme}
          initialStatusFilter={modalInitialFilter}
        />
      )}
    </>
  );
}