// argus/app/components/manager/ManagerOverviewTab.tsx
'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Ticket } from '../../types';
import { StatusBadge, PriorityBadge } from '../StatusBadge';
import DonutChart, { DonutSegment } from './ManagerDonutChart';
import {
  getAllTasks, updateTask,
  ProjectTask, ProjectStatus, ProjectPriority,
} from '../../lib/project-api';

// ── Colour maps ───────────────────────────────────────────────────────────────
const STATUS_META: Record<ProjectStatus, { color: string; bg: string; border: string; dot: string }> = {
  'Pending':     { color: '#FF9800', bg: 'rgba(255,152,0,0.10)',    border: 'rgba(255,152,0,0.30)',    dot: '#FF9800' },
  'In Progress': { color: '#2196F3', bg: 'rgba(33,150,243,0.10)',  border: 'rgba(33,150,243,0.30)',  dot: '#2196F3' },
  'Completed':   { color: '#4CAF50', bg: 'rgba(76,175,80,0.10)',   border: 'rgba(76,175,80,0.30)',   dot: '#4CAF50' },
  'Deferred':    { color: '#9E9E9E', bg: 'rgba(158,158,158,0.10)', border: 'rgba(158,158,158,0.30)', dot: '#9E9E9E' },
  'Continuous':  { color: '#26C6DA', bg: 'rgba(38,198,218,0.10)',  border: 'rgba(38,198,218,0.30)',  dot: '#26C6DA' },
};
const PRIORITY_META: Record<ProjectPriority, { color: string; bg: string }> = {
  Critical: { color: '#EF5350', bg: 'rgba(239,83,80,0.12)'  },
  High:     { color: '#FF9800', bg: 'rgba(255,152,0,0.12)'  },
  Medium:   { color: '#2196F3', bg: 'rgba(33,150,243,0.12)' },
  Low:      { color: '#4CAF50', bg: 'rgba(76,175,80,0.12)'  },
};
const STATUS_ORDER: ProjectStatus[] = ['Pending', 'In Progress', 'Completed', 'Deferred', 'Continuous'];
const PRIORITY_ORDER: ProjectPriority[] = ['Critical', 'High', 'Medium', 'Low'];

// Sprint accent colour — teal replaces lavender everywhere in this file
const SPRINT_COLOR = '#26C6DA';
const SPRINT_COLOR_DIM = 'rgba(38,198,218,0.12)';


// ── Task Edit Modal ───────────────────────────────────────────────────────────
function TaskEditModal({
  task, theme, borderColor, onClose, onSave,
}: {
  task: ProjectTask; theme: string; borderColor: string;
  onClose: () => void;
  onSave: (id: string, changes: any) => Promise<void>;
}) {
  const isDark      = theme === 'dark';
  const cardBg      = isDark ? 'rgba(15,23,42,0.97)' : '#FFFFFF';
  const primaryText = isDark ? '#F1F5F9' : '#0F172A';
  const mutedText   = isDark ? '#94A3B8' : '#475569';
  const inputBg     = isDark ? 'rgba(30,41,59,0.6)' : 'rgba(248,250,252,0.9)';
  const inputBorder = isDark ? 'rgba(71,85,105,0.5)' : 'rgba(203,213,225,0.8)';

  const [status,   setStatus]   = useState<ProjectStatus>(task.status);
  const [priority, setPriority] = useState<ProjectPriority>(task.priority as ProjectPriority);
  const [timeline, setTimeline] = useState(task.updated_timeline || task.timeline || '');
  const [comment,  setComment]  = useState(task.comment || '');
  const [project,  setProject]  = useState(task.project || '');
  const [desc,     setDesc]     = useState(task.description || '');
  const [saving,   setSaving]   = useState(false);

  const sm = STATUS_META[status] ?? STATUS_META['Pending'];

  const handleSave = async () => {
    setSaving(true);
    await onSave(task.id, { status, priority, updated_timeline: timeline, comment, project, description: desc });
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
        <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: sm.dot }} />
        <div className="flex items-start justify-between px-6 py-5 border-b shrink-0" style={{ borderColor }}>
          <div className="flex-1 min-w-0 pr-4">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-xs font-700 text-[#64B5F6]" style={{ fontFamily: 'Syne, sans-serif' }}>#{task.id}</span>
              <span className="text-xs px-2 py-0.5 rounded-lg border font-600"
                style={{ color: sm.color, borderColor: sm.border, background: sm.bg }}>{task.status}</span>
            </div>
            <h2 className="text-base font-700 leading-snug truncate"
              style={{ fontFamily: 'Syne, sans-serif', color: primaryText }}>
              {task.name || '(Unnamed Sprint)'}
            </h2>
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
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Status</label>
              <select value={status} onChange={e => setStatus(e.target.value as ProjectStatus)}
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }}>
                {STATUS_ORDER.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Priority</label>
              <select value={priority} onChange={e => setPriority(e.target.value as ProjectPriority)}
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }}>
                {PRIORITY_ORDER.map(p => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Revised Timeline</label>
              <input type="date" value={timeline} onChange={e => setTimeline(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Project</label>
              <input type="text" value={project} onChange={e => setProject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
            </div>
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Description</label>
            <textarea value={desc} onChange={e => setDesc(e.target.value)} rows={3}
              className="w-full px-3 py-2 rounded-xl border text-sm resize-none"
              style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Comment</label>
            <textarea value={comment} onChange={e => setComment(e.target.value)} rows={2}
              className="w-full px-3 py-2 rounded-xl border text-sm resize-none"
              style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
          </div>
          {(task.poc || task.point_raised_by || task.sub_department) && (
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'POC',       value: task.poc             },
                { label: 'Raised By', value: task.point_raised_by },
                { label: 'Sub Dept',  value: task.sub_department  },
              ].filter(r => r.value).map(r => (
                <div key={r.label} className="p-2.5 rounded-xl"
                  style={{ background: isDark ? 'rgba(15,23,42,0.4)' : 'rgba(248,250,252,0.8)' }}>
                  <div className="text-[9px] uppercase tracking-wider mb-0.5" style={{ color: mutedText }}>{r.label}</div>
                  <div className="text-xs font-500 truncate" style={{ color: primaryText }}>{r.value}</div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex gap-3 px-6 py-4 border-t shrink-0" style={{ borderColor }}>
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm border font-500"
            style={{ borderColor, color: mutedText }}>Cancel</button>
          <button onClick={handleSave} disabled={saving}
            className="flex-1 py-2.5 rounded-xl text-sm text-white font-700"
            style={{ background: 'linear-gradient(135deg, #2196F3, #64B5F6)', opacity: saving ? 0.7 : 1, fontFamily: 'Syne, sans-serif' }}>
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modal, document.body);
}

// ── Props ─────────────────────────────────────────────────────────────────────
interface OverviewTabProps {
  globalSegments: DonutSegment[];
  globalTotal: number;
  overdueCount: number;
  ticketScope: 'active' | 'all';
  dateFilter: 'all_time' | 'this_year' | 'this_month';
  highPrioTickets: Ticket[];
  activeStatFilter: string | null;
  activeStatTickets: Ticket[];
  activeStatColor: string | null;
  overviewHighlightLabel: string | null;
  onTicketClick: (t: Ticket) => void;
  theme: string;
  cardBg: string;
  primaryText: string;
  secondaryText: string;
  mutedText: string;
  borderColor: string;
  showToast: (msg: string, type: 'success' | 'error') => void;
  // Unified tasks passed from parent so stats strip filters apply
  externalTasks?: ProjectTask[];
  externalTasksLoading?: boolean;
  onTasksRefresh?: () => void;
  // Add sprint handler exposed to parent toolbar (no longer used here — button lives in page)
}

// ── Main component ────────────────────────────────────────────────────────────
export default function ManagerOverviewTab({
  globalSegments, globalTotal, overdueCount,
  ticketScope, dateFilter,
  highPrioTickets,
  activeStatFilter, activeStatTickets, activeStatColor, overviewHighlightLabel,
  onTicketClick,
  theme, cardBg, primaryText, secondaryText, mutedText, borderColor,
  showToast,
  externalTasks,
  externalTasksLoading,
  onTasksRefresh,
}: OverviewTabProps) {
  const isDark = theme === 'dark';

  // ── Project state — use external if provided, else fetch internally ─────
  const [internalTasks,        setInternalTasks]        = useState<ProjectTask[]>([]);
  const [internalTasksLoading, setInternalTasksLoading] = useState(!externalTasks);
  const [editingTask,          setEditingTask]          = useState<ProjectTask | null>(null);
  const [searchQuery,          setSearchQuery]          = useState('');
  const [statusFilter,         setStatusFilter]         = useState<ProjectStatus | 'All'>('All');

  const tasks        = externalTasks        ?? internalTasks;
  const tasksLoading = externalTasksLoading ?? internalTasksLoading;

  const loadTasks = useCallback(async () => {
    if (externalTasks) return;
    setInternalTasksLoading(true);
    try {
      const data = await getAllTasks();
      setInternalTasks(data);
    } catch {
      showToast('Failed to load project sprints.', 'error');
    } finally {
      setInternalTasksLoading(false);
    }
  }, [externalTasks]);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  const handleSave = async (id: string, changes: any) => {
    const res = await updateTask({ id, changes });
    if (res.success) {
      showToast('Sprint updated.', 'success');
      onTasksRefresh ? onTasksRefresh() : await loadTasks();
    } else {
      showToast(res.error ?? 'Failed to update sprint.', 'error');
    }
  };

  // ── Project analytics — computed from tasks (already scoped+date-filtered by parent) ──
  const totalTasks      = tasks.length;
  const completedTasks  = tasks.filter(t => t.status === 'Completed').length;
  const pendingTasks    = tasks.filter(t => t.status === 'Pending').length;
  const inProgressTasks = tasks.filter(t => t.status === 'In Progress').length;
  const deferredTasks   = tasks.filter(t => t.status === 'Deferred').length;
  const continuousTasks = tasks.filter(t => t.status === 'Continuous').length;
  const overdueTasks    = tasks.filter(t => {
    const d = t.updated_timeline || t.timeline;
    return d && t.status !== 'Completed' && new Date(d) < new Date();
  }).length;
  const criticalTasks   = tasks.filter(t => t.priority === 'Critical').length;
  const completionPct   = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const projectSegments: DonutSegment[] = [
    { value: pendingTasks,    color: '#FF9800', label: 'Pending'     },
    { value: inProgressTasks, color: '#2196F3', label: 'In Progress' },
    { value: completedTasks,  color: '#4CAF50', label: 'Completed'   },
    { value: deferredTasks,   color: '#9E9E9E', label: 'Deferred'    },
    { value: continuousTasks, color: SPRINT_COLOR, label: 'Continuous'  },
  ];

  const byProject = useMemo(() => {
    const map: Record<string, number> = {};
    tasks.forEach(t => { const k = t.project || '(No Project)'; map[k] = (map[k] ?? 0) + 1; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [tasks]);
  const maxProj = byProject[0]?.[1] ?? 1;

  // ── Filtered tasks for the table ───────────────────────────────────────
  const filteredTasks = useMemo(() => {
    let list = tasks;

    if (activeStatFilter === 'Pending') {
      list = list.filter(t => t.status === 'Pending');
    } else if (activeStatFilter === 'In Progress') {
      list = list.filter(t => t.status === 'In Progress');
    } else if (activeStatFilter === 'Overdue') {
      list = list.filter(t => {
        const d = t.updated_timeline || t.timeline;
        return d && t.status !== 'Completed' && new Date(d) < new Date();
      });
    }

    if (statusFilter !== 'All') list = list.filter(t => t.status === statusFilter);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(t =>
        t.name?.toLowerCase().includes(q) ||
        t.project?.toLowerCase().includes(q) ||
        t.poc?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [tasks, statusFilter, searchQuery, activeStatFilter]);

  // ── Derive highlight label for the sprint donut based on active stat filter ──
  // Maps unified stat filter → project segment label (mirrors ticket mapping)
  const projHighlightLabel: string | null = (() => {
    if (!activeStatFilter) return null;
    const map: Record<string, string> = {
      'Pending':     'Pending',
      'In Progress': 'In Progress',
      'Resolved':    'Completed',  // Resolved tickets ↔ Completed sprints
    };
    return map[activeStatFilter] ?? null;
  })();
  const isOverdueFilter = activeStatFilter === 'Overdue';

  // ── Ticket section helpers ─────────────────────────────────────────────
  const theadBg   = isDark ? 'rgba(15,23,42,0.4)'  : 'rgba(241,245,249,0.9)';
  const theadText = isDark ? '#94A3B8' : '#334155';
  const accentColor = activeStatColor ?? '#FF9800';
  const rowHover  = isDark ? `${accentColor}12` : `${accentColor}08`;
  const dateLabel =
    dateFilter === 'all_time' ? 'All time' :
    dateFilter === 'this_year' ? 'This year' : 'This month';

  return (
    <div className="space-y-6 fade-up fade-up-4">

      {/* ══ UNIFIED STATS HEADER — Tickets + Projects side by side ═══════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Tickets donut */}
        <div className="relative overflow-hidden rounded-2xl border" style={{ background: cardBg, borderColor }}>
          <div className="absolute top-0 left-0 right-0 h-[2px]"
            style={{ background: 'linear-gradient(90deg, transparent, #2196F3, #64B5F6, transparent)' }} />
          <div className="px-5 py-3 border-b" style={{ borderColor, background: isDark ? 'rgba(33,150,243,0.04)' : 'rgba(33,150,243,0.02)' }}>
            <p className="text-[10px] uppercase tracking-wider font-700 text-[#2196F3]" style={{ fontFamily: 'Syne, sans-serif' }}>
              Ticket Distribution
            </p>
            <p className="text-[10px] mt-0.5" style={{ color: mutedText }}>
              {ticketScope === 'active' ? 'Active' : 'All'} · {dateLabel}
            </p>
          </div>
          <div className="flex items-center gap-5 p-5">
            <div className="flex flex-col items-center gap-1.5">
              <DonutChart
                segments={globalSegments} total={globalTotal}
                theme={theme} highlightLabel={overviewHighlightLabel}
              />
              {overdueCount > 0 && (
                <span className="text-[10px] font-600 tabular-nums px-2 py-0.5 rounded-full"
                  style={{ background: 'rgba(255,87,34,0.12)', color: '#FF5722' }}>
                  {overdueCount} overdue
                </span>
              )}
            </div>
            <div className="space-y-2 flex-1">
              {globalSegments.map(s => {
                const dimmed = overviewHighlightLabel != null && s.label !== overviewHighlightLabel;
                return (
                  <div key={s.label}
                    className="flex justify-between items-center transition-opacity"
                    style={{ opacity: dimmed ? 0.3 : 1 }}>
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color }} />
                      <span className="text-xs" style={{ color: mutedText }}>{s.label}</span>
                    </div>
                    <span className="text-sm font-600 tabular-nums"
                      style={{ color: s.label === 'Closed' ? mutedText : (s.value > 0 ? s.color : mutedText) }}>
                      {s.value}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sprints donut — mirrors ticket donut style, reacts to stat filter */}
        <div className="relative overflow-hidden rounded-2xl border" style={{ background: cardBg, borderColor }}>
          <div className="absolute top-0 left-0 right-0 h-[2px]"
            style={{ background: `linear-gradient(90deg, transparent, ${SPRINT_COLOR} 30%, #64B5F6 70%, transparent)` }} />
          <div className="px-5 py-3 border-b" style={{ borderColor, background: isDark ? `rgba(38,198,218,0.04)` : `rgba(38,198,218,0.02)` }}>
            <p className="text-[10px] uppercase tracking-wider font-700" style={{ fontFamily: 'Syne, sans-serif', color: SPRINT_COLOR }}>
              Sprint Distribution
            </p>
            <p className="text-[10px] mt-0.5" style={{ color: mutedText }}>
              {tasksLoading ? '…' : `${totalTasks} sprint${totalTasks !== 1 ? 's' : ''} shown`}
              {activeStatFilter && ` · highlighting ${activeStatFilter}`}
            </p>
          </div>
          {tasksLoading ? (
            <div className="flex items-center justify-center py-10">
              <div className="w-6 h-6 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: `${SPRINT_COLOR} transparent transparent transparent` }} />
            </div>
          ) : (
            <div className="flex items-center gap-5 p-5">
              <div className="flex flex-col items-center gap-1.5">
                <DonutChart
                  segments={projectSegments} total={totalTasks}
                  theme={theme} size={110} strokeWidth={12}
                  highlightLabel={isOverdueFilter ? null : projHighlightLabel}
                  centreLabel={totalTasks > 0 ? `${completionPct}%` : '0'}
                  subLabel="complete"
                />
                {overdueTasks > 0 && (
                  <span className="text-[10px] font-600 tabular-nums px-2 py-0.5 rounded-full transition-all"
                    style={{
                      background: isOverdueFilter ? 'rgba(239,83,80,0.22)' : 'rgba(239,83,80,0.12)',
                      color:      '#EF5350',
                      outline:    isOverdueFilter ? '1px solid rgba(239,83,80,0.5)' : 'none',
                    }}>
                    {overdueTasks} overdue
                  </span>
                )}
              </div>
              <div className="space-y-2 flex-1">
                {projectSegments.map(s => {
                  if (s.value === 0) return null;
                  const dimmed = !isOverdueFilter && projHighlightLabel != null && s.label !== projHighlightLabel;
                  return (
                    <div key={s.label}
                      className="flex justify-between items-center transition-opacity"
                      style={{ opacity: dimmed ? 0.3 : 1 }}>
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color }} />
                        <span className="text-xs" style={{ color: mutedText }}>{s.label}</span>
                      </div>
                      <span className="text-sm font-600 tabular-nums"
                        style={{ color: s.value > 0 ? s.color : mutedText }}>
                        {s.value}
                      </span>
                    </div>
                  );
                })}
                {criticalTasks > 0 && (
                  <div className="flex items-center justify-between pt-1 border-t" style={{ borderColor }}>
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0 bg-[#FF5722]" />
                      <span className="text-xs" style={{ color: mutedText }}>Critical</span>
                    </div>
                    <span className="text-sm font-600 tabular-nums text-[#FF5722]">{criticalTasks}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ══ TICKETS SECTION ═══════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Stat drill-down OR high priority */}
        {activeStatFilter ? (
          <div className="relative overflow-hidden rounded-2xl border" style={{ background: cardBg, borderColor }}>
            <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: accentColor }} />
            <div className="px-5 py-4 border-b" style={{ borderColor }}>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full" style={{ background: accentColor }} />
                <h3 className="font-700 text-sm" style={{ fontFamily: 'Syne, sans-serif', color: accentColor }}>
                  {activeStatFilter} Tickets
                </h3>
                <span className="ml-auto text-xs font-600 tabular-nums px-2 py-0.5 rounded-full"
                  style={{ background: `${accentColor}18`, color: accentColor }}>
                  {activeStatTickets.length}
                </span>
              </div>
              <p className="text-xs mt-1" style={{ color: mutedText }}>Click a ticket to view details</p>
            </div>
            <div className="overflow-y-auto" style={{ maxHeight: 260 }}>
              {activeStatTickets.length === 0 ? (
                <div className="flex items-center justify-center py-12">
                  <p className="text-sm" style={{ color: mutedText }}>No tickets in this category.</p>
                </div>
              ) : (
                <table className="w-full text-sm">
                  <thead style={{ background: theadBg }}>
                    <tr style={{ borderBottom: `1px solid ${borderColor}` }}>
                      {['#', 'Title', 'Assignee', 'Status'].map(h => (
                        <th key={h} className="text-left px-4 py-2.5 text-xs font-600 uppercase tracking-wider"
                          style={{ fontFamily: 'Syne, sans-serif', color: theadText }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {activeStatTickets.map(t => (
                      <tr key={t.ticket_id} className="cursor-pointer transition-colors"
                        style={{ borderBottom: `1px solid ${borderColor}` }}
                        onClick={() => onTicketClick(t)}
                        onMouseEnter={e => (e.currentTarget.style.background = rowHover)}
                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                        <td className="px-4 py-2.5">
                          <span className="text-xs font-700 text-[#2196F3]" style={{ fontFamily: 'Syne, sans-serif' }}>
                            {t.ticket_no}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 max-w-[120px]">
                          <span className="text-xs line-clamp-1 font-500" style={{ color: primaryText }}>{t.title}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs" style={{ color: mutedText }}>{t.current_assignee ?? '—'}</span>
                        </td>
                        <td className="px-4 py-2.5"><StatusBadge status={t.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        ) : (
          <div className="relative overflow-hidden rounded-2xl border p-6" style={{ background: cardBg, borderColor }}>
            <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: '#FF9800' }} />
            <h3 className="font-700 text-sm mb-4" style={{ fontFamily: 'Syne, sans-serif', color: '#FF9800' }}>
              High Priority Active ({highPrioTickets.length})
            </h3>
            {highPrioTickets.length === 0 ? (
              <div className="flex flex-col items-center py-8 gap-2">
                <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(76,175,80,0.1)' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4CAF50" strokeWidth="1.5">
                    <path d="M9 11l3 3L22 4" />
                  </svg>
                </div>
                <p className="text-sm" style={{ color: mutedText }}>No high priority tickets.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[200px] overflow-y-auto">
                {highPrioTickets.map(t => (
                  <button key={t.ticket_id} onClick={() => onTicketClick(t)}
                    className="w-full flex items-start gap-2 p-2.5 rounded-xl border border-[#FF9800]/20 hover:border-[#FF9800]/40 text-left transition-all bg-[#FF9800]/5 group">
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-700 text-[#2196F3]" style={{ fontFamily: 'Syne, sans-serif' }}>{t.ticket_no}</div>
                      <div className="text-xs truncate mt-0.5 group-hover:text-[#FF9800] transition-colors" style={{ color: secondaryText }}>{t.title}</div>
                      {t.current_assignee && <div className="text-[10px] mt-0.5" style={{ color: mutedText }}>→ {t.current_assignee}</div>}
                    </div>
                    <StatusBadge status={t.status} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Project analytics — completion + by project */}
        <div className="relative overflow-hidden rounded-2xl border" style={{ background: cardBg, borderColor }}>
          <div className="absolute top-0 left-0 right-0 h-[2px]"
            style={{ background: 'linear-gradient(90deg, transparent, #4CAF50, transparent)' }} />
          <div className="px-5 py-4 border-b" style={{ borderColor, background: isDark ? 'rgba(76,175,80,0.04)' : 'rgba(76,175,80,0.02)' }}>
            <h3 className="font-700 text-sm" style={{ fontFamily: 'Syne, sans-serif', color: '#4CAF50' }}>
              Project Analytics
            </h3>
            <p className="text-xs mt-0.5" style={{ color: mutedText }}>Completion &amp; distribution by project</p>
          </div>
          {tasksLoading ? (
            <div className="flex items-center justify-center py-10">
              <div className="w-6 h-6 rounded-full border-2 border-[#4CAF50] border-t-transparent animate-spin" />
            </div>
          ) : (
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-4">
                <div className="relative w-14 h-14 shrink-0">
                  <svg width="56" height="56" viewBox="0 0 56 56">
                    <circle cx="28" cy="28" r="22" fill="none"
                      stroke={isDark ? 'rgba(76,175,80,0.12)' : 'rgba(76,175,80,0.1)'} strokeWidth="5" />
                    <circle cx="28" cy="28" r="22" fill="none"
                      stroke="#4CAF50" strokeWidth="5"
                      strokeDasharray={`${(completionPct / 100) * 2 * Math.PI * 22} ${2 * Math.PI * 22}`}
                      strokeLinecap="butt" transform="rotate(-90 28 28)"
                      style={{ transition: 'stroke-dasharray 0.8s ease' }} />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-xs font-800" style={{ color: '#4CAF50', fontFamily: 'Syne, sans-serif' }}>
                      {completionPct}%
                    </span>
                  </div>
                </div>
                <div className="space-y-1 flex-1">
                  {[
                    { label: 'Completed', value: completedTasks, color: '#4CAF50' },
                    { label: 'Overdue',   value: overdueTasks,   color: '#EF5350' },
                    { label: 'Total',     value: totalTasks,     color: '#64B5F6' },
                  ].map(r => (
                    <div key={r.label} className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full shrink-0" style={{ background: r.color }} />
                      <span className="text-xs" style={{ color: mutedText }}>{r.label}</span>
                      <span className="text-xs font-700 ml-auto tabular-nums" style={{ color: r.color }}>{r.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t pt-3" style={{ borderColor }}>
                <p className="text-[10px] uppercase tracking-wider mb-2 font-600"
                  style={{ color: mutedText, fontFamily: 'Syne, sans-serif' }}>
                  Sprints by Project
                </p>
                <div className="space-y-2">
                  {byProject.length === 0 ? (
                    <p className="text-xs" style={{ color: mutedText }}>No data</p>
                  ) : byProject.slice(0, 4).map(([proj, count]) => (
                    <div key={proj} className="flex items-center gap-2">
                      <span className="text-[10px] truncate shrink-0" style={{ color: mutedText, width: 72 }}>{proj}</span>
                      <div className="flex-1 h-1.5 rounded-full overflow-hidden"
                        style={{ background: isDark ? `rgba(38,198,218,0.1)` : `rgba(38,198,218,0.08)` }}>
                        <div className="h-full rounded-full transition-all duration-700"
                          style={{ width: `${(count / maxProj) * 100}%`, background: `linear-gradient(90deg, ${SPRINT_COLOR}, #64B5F6)` }} />
                      </div>
                      <span className="text-[10px] font-700 tabular-nums w-4 text-right" style={{ color: SPRINT_COLOR }}>
                        {count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ══ PROJECTS TABLE SECTION ══════════════════════════════════════════════ */}
      <div className="relative overflow-hidden rounded-2xl border" style={{ background: cardBg, borderColor }}>
        <div className="absolute top-0 left-0 right-0 h-[2px]"
          style={{ background: `linear-gradient(90deg, transparent, ${SPRINT_COLOR} 30%, #64B5F6 70%, transparent)` }} />

        {/* Section header — no Add Sprint button here, it's moved to top toolbar */}
        <div className="px-6 py-4 border-b flex items-center justify-between gap-4 flex-wrap"
          style={{ borderColor, background: isDark ? 'rgba(38,198,218,0.04)' : 'rgba(38,198,218,0.03)' }}>
          <div>
            <h3 className="font-700 text-sm" style={{ fontFamily: 'Syne, sans-serif', color: primaryText }}>
              Project Sprints
            </h3>
            <p className="text-xs mt-0.5" style={{ color: mutedText }}>
              ERP &amp; IT Dashboard · {tasksLoading ? '…' : `${filteredTasks.length} of ${totalTasks} sprints`}
              {activeStatFilter && ` · filtered by ${activeStatFilter}`}
            </p>
          </div>
        </div>

        {tasksLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: `${SPRINT_COLOR} transparent transparent transparent` }} />
              <p className="text-sm" style={{ color: mutedText }}>Loading sprints…</p>
            </div>
          </div>
        ) : (
          <>
            {/* Analytics strip */}
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-0 border-b" style={{ borderColor }}>
              {[
                { label: 'Total',      value: totalTasks,      color: '#64B5F6' },
                { label: 'Pending',    value: pendingTasks,    color: '#FF9800' },
                { label: 'In Prog.',   value: inProgressTasks, color: '#2196F3' },
                { label: 'Done',       value: completedTasks,  color: '#4CAF50' },
                { label: 'Deferred',   value: deferredTasks,   color: '#9E9E9E' },
                { label: 'Continuous', value: continuousTasks, color: SPRINT_COLOR },
                { label: 'Overdue',    value: overdueTasks,    color: '#EF5350' },
                { label: 'Critical',   value: criticalTasks,   color: '#FF5722' },
              ].map(tile => (
                <div key={tile.label} className="p-4 border-r last:border-r-0" style={{ borderColor }}>
                  <div className="text-xl font-800 tabular-nums"
                    style={{ color: tile.color, fontFamily: 'Syne, sans-serif' }}>
                    {tile.value}
                  </div>
                  <div className="text-[10px] mt-0.5 font-500 whitespace-nowrap" style={{ color: mutedText }}>
                    {tile.label}
                  </div>
                </div>
              ))}
            </div>

            {/* Filter bar */}
            <div className="px-4 py-3 border-b flex items-center gap-3 flex-wrap" style={{ borderColor }}>
              <div className="relative w-48 shrink-0">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: mutedText }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
                  </svg>
                </div>
                <input
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search sprints…"
                  className="w-full pl-8 pr-3 py-2 rounded-xl border text-xs"
                  style={{
                    background:  isDark ? 'rgba(30,41,59,0.6)' : 'rgba(248,250,252,0.9)',
                    borderColor: isDark ? 'rgba(71,85,105,0.5)' : 'rgba(203,213,225,0.8)',
                    color: primaryText,
                  }}
                />
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {(['All', ...STATUS_ORDER] as (ProjectStatus | 'All')[]).map(s => {
                  const active = statusFilter === s;
                  const meta   = s !== 'All' ? STATUS_META[s] : null;
                  return (
                    <button key={s} onClick={() => setStatusFilter(s)}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-600 border transition-all"
                      style={{
                        background:  active ? (meta ? meta.bg : 'rgba(33,150,243,0.12)') : 'transparent',
                        borderColor: active ? (meta ? meta.border : 'rgba(33,150,243,0.4)') : borderColor,
                        color:       active ? (meta ? meta.color : '#2196F3') : mutedText,
                        fontFamily:  'Syne, sans-serif',
                      }}>
                      {s}
                    </button>
                  );
                })}
              </div>

              <span className="text-xs tabular-nums ml-auto" style={{ color: mutedText }}>
                {filteredTasks.length} result{filteredTasks.length !== 1 ? 's' : ''}
              </span>
            </div>

            {/* Task table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ background: theadBg, borderBottom: `1px solid ${borderColor}` }}>
                    {['#', 'Sprint Name', 'Project', 'Status', 'Priority', 'POC', 'Timeline'].map(h => (
                      <th key={h}
                        className="text-left px-4 py-3 text-xs font-600 uppercase tracking-wider whitespace-nowrap"
                        style={{ fontFamily: 'Syne, sans-serif', color: theadText }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredTasks.slice(0, 50).map(t => {
                    const sm      = STATUS_META[t.status] ?? STATUS_META['Pending'];
                    const pm      = PRIORITY_META[t.priority as ProjectPriority] ?? PRIORITY_META['Medium'];
                    const deadline = t.updated_timeline || t.timeline;
                    const overdue  = deadline && t.status !== 'Completed' && new Date(deadline) < new Date();
                    return (
                      <tr key={t.id}
                        className="cursor-pointer transition-colors"
                        style={{ borderBottom: `1px solid ${borderColor}` }}
                        onClick={() => setEditingTask(t)}
                        onMouseEnter={e => (e.currentTarget.style.background = isDark ? `rgba(38,198,218,0.04)` : `rgba(38,198,218,0.03)`)}
                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                        <td className="px-4 py-2.5">
                          <span className="text-xs font-700 text-[#64B5F6]">{t.id}</span>
                        </td>
                        <td className="px-4 py-2.5 max-w-[200px]">
                          <span className="text-xs font-500 line-clamp-1" style={{ color: primaryText }}>{t.name}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs" style={{ color: mutedText }}>{t.project || '—'}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs px-2 py-0.5 rounded-md border font-500"
                            style={{ color: sm.color, borderColor: sm.border, background: sm.bg }}>
                            {t.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs px-2 py-0.5 rounded font-600"
                            style={{ color: pm.color, background: pm.bg }}>
                            {t.priority}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs" style={{ color: mutedText }}>{t.poc || '—'}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs tabular-nums font-500"
                            style={{ color: overdue ? '#EF5350' : mutedText }}>
                            {deadline || '—'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredTasks.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-10 text-sm" style={{ color: mutedText }}>
                        No sprints match your filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {filteredTasks.length > 50 && (
                <p className="text-center py-3 text-xs" style={{ color: mutedText }}>
                  Showing 50 of {filteredTasks.length} — refine your search to see more
                </p>
              )}
            </div>
          </>
        )}
      </div>

      {/* Modals */}
      {editingTask && (
        <TaskEditModal
          task={editingTask} theme={theme} borderColor={borderColor}
          onClose={() => setEditingTask(null)}
          onSave={handleSave}
        />
      )}
    </div>
  );
}

// Export the trigger so the parent page can open the create modal via a ref
export { };