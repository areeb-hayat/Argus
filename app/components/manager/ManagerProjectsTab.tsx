// argus/app/components/manager/ManagerProjectsTab.tsx
// Project Dashboard integration — shows ERP & IT tasks from the external API.
// Features: KPI strip, Kanban board, filters, create sprint modal, inline edit.

'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  getAllTasks,
  createTask,
  updateTask,
  ProjectTask,
  ProjectStatus,
  ProjectPriority,
  CreateTaskPayload,
} from '../../lib/project-api';

// ── Types ─────────────────────────────────────────────────────────────────────

type ViewMode   = 'board' | 'table';
type GroupBy    = 'status' | 'priority' | 'project';
type SortField  = 'name' | 'priority' | 'status' | 'timeline' | 'project';

const STATUS_ORDER: ProjectStatus[] = [
  'Pending',
  'In Progress',
  'Completed',
  'Deferred',
  'Continuous',
];

const PRIORITY_ORDER: ProjectPriority[] = ['Critical', 'High', 'Medium', 'Low'];

const STATUS_META: Record<ProjectStatus, { color: string; bg: string; border: string; dot: string }> = {
  'Pending':     { color: '#FF9800', bg: 'rgba(255,152,0,0.10)', border: 'rgba(255,152,0,0.30)', dot: '#FF9800' },
  'In Progress': { color: '#2196F3', bg: 'rgba(33,150,243,0.10)', border: 'rgba(33,150,243,0.30)', dot: '#2196F3' },
  'Completed':   { color: '#4CAF50', bg: 'rgba(76,175,80,0.10)', border: 'rgba(76,175,80,0.30)', dot: '#4CAF50' },
  'Deferred':    { color: '#9E9E9E', bg: 'rgba(158,158,158,0.10)', border: 'rgba(158,158,158,0.30)', dot: '#9E9E9E' },
  'Continuous':  { color: '#CE93D8', bg: 'rgba(206,147,216,0.10)', border: 'rgba(206,147,216,0.30)', dot: '#CE93D8' },
};

const PRIORITY_META: Record<ProjectPriority, { color: string; bg: string }> = {
  Critical: { color: '#EF5350', bg: 'rgba(239,83,80,0.12)' },
  High:     { color: '#FF9800', bg: 'rgba(255,152,0,0.12)' },
  Medium:   { color: '#2196F3', bg: 'rgba(33,150,243,0.12)' },
  Low:      { color: '#4CAF50', bg: 'rgba(76,175,80,0.12)' },
};

// ── Props ─────────────────────────────────────────────────────────────────────

interface Props {
  theme: string;
  cardBg: string;
  primaryText: string;
  secondaryText: string;
  mutedText: string;
  borderColor: string;
  showToast: (msg: string, type: 'success' | 'error') => void;
}

// ── KPI Strip ─────────────────────────────────────────────────────────────────

function KPIStrip({
  tasks,
  activeFilter,
  onFilter,
  theme,
  cardBg,
  mutedText,
  borderColor,
}: {
  tasks: ProjectTask[];
  activeFilter: string | null;
  onFilter: (f: string | null) => void;
  theme: string;
  cardBg: string;
  mutedText: string;
  borderColor: string;
}) {
  const isDark = theme === 'dark';

  const total       = tasks.length;
  const pending     = tasks.filter(t => t.status === 'Pending').length;
  const inProgress  = tasks.filter(t => t.status === 'In Progress').length;
  const completed   = tasks.filter(t => t.status === 'Completed').length;
  const deferred    = tasks.filter(t => t.status === 'Deferred').length;
  const continuous  = tasks.filter(t => t.status === 'Continuous').length;
  const overdue     = tasks.filter(t => {
    const d = t.updated_timeline || t.timeline;
    if (!d || t.status === 'Completed') return false;
    return new Date(d) < new Date();
  }).length;
  const critical    = tasks.filter(t => t.priority === 'Critical').length;

  const tiles = [
    { label: 'Total Sprints', value: total,      color: '#64B5F6', filter: null },
    { label: 'Pending',       value: pending,    color: '#FF9800', filter: 'Pending' },
    { label: 'In Progress',   value: inProgress, color: '#2196F3', filter: 'In Progress' },
    { label: 'Completed',     value: completed,  color: '#4CAF50', filter: 'Completed' },
    { label: 'Deferred',      value: deferred,   color: '#9E9E9E', filter: 'Deferred' },
    { label: 'Continuous',    value: continuous, color: '#CE93D8', filter: 'Continuous' },
    { label: 'Overdue',       value: overdue,    color: '#EF5350', filter: '__overdue__' },
    { label: 'Critical',      value: critical,   color: '#FF5722', filter: '__critical__' },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 mb-5">
      {tiles.map(t => {
        const isActive = activeFilter === t.filter || (t.filter === null && activeFilter === null && false);
        const active   = activeFilter === t.filter;
        return (
          <div
            key={t.label}
            onClick={() => t.value > 0 && onFilter(active ? null : t.filter)}
            className="relative overflow-hidden rounded-xl border p-3 transition-all duration-200"
            style={{
              background:   cardBg,
              borderColor:  active ? t.color : `${t.color}30`,
              boxShadow:    active ? `0 0 0 1px ${t.color}50, 0 4px 16px ${t.color}20` : 'none',
              cursor:       t.value > 0 ? 'pointer' : 'default',
              transform:    active ? 'translateY(-1px)' : 'none',
            }}
          >
            <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: t.color, opacity: active ? 1 : 0.7 }} />
            <div className="text-xl font-800" style={{ color: t.color, fontFamily: 'Syne, sans-serif' }}>{t.value}</div>
            <div className="text-[10px] mt-0.5 font-500 leading-tight" style={{ color: mutedText }}>{t.label}</div>
            {active && <div className="absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rounded-full" style={{ background: t.color }} />}
          </div>
        );
      })}
    </div>
  );
}

// ── Sprint Card (Kanban) ───────────────────────────────────────────────────────

function SprintCard({
  task,
  theme,
  borderColor,
  onEdit,
}: {
  task: ProjectTask;
  theme: string;
  borderColor: string;
  onEdit: (t: ProjectTask) => void;
}) {
  const isDark  = theme === 'dark';
  const sm      = STATUS_META[task.status] ?? STATUS_META['Pending'];
  const pm      = PRIORITY_META[task.priority as ProjectPriority] ?? PRIORITY_META['Medium'];
  const cardBg  = isDark ? 'rgba(30,41,59,0.6)' : 'rgba(255,255,255,0.97)';
  const primary = isDark ? '#E2E8F0' : '#0F172A';
  const muted   = isDark ? '#94A3B8' : '#475569';

  const deadline = task.updated_timeline || task.timeline;
  const isOverdue = deadline && task.status !== 'Completed' && new Date(deadline) < new Date();

  return (
    <div
      className="rounded-xl border p-3 cursor-pointer hover:shadow-lg transition-all duration-200 group"
      style={{ background: cardBg, borderColor, borderLeft: `3px solid ${sm.dot}` }}
      onClick={() => onEdit(task)}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <p className="text-xs font-600 leading-tight line-clamp-2 flex-1 group-hover:text-[#2196F3] transition-colors"
           style={{ color: primary, fontFamily: 'Syne, sans-serif' }}>
          {task.name || '(Unnamed)'}
        </p>
        <span className="text-[9px] font-700 px-1.5 py-0.5 rounded shrink-0"
              style={{ background: pm.bg, color: pm.color }}>
          {task.priority}
        </span>
      </div>

      {/* Project */}
      {task.project && (
        <div className="flex items-center gap-1 mb-2">
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#64B5F6" strokeWidth="2">
            <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
            <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>
          </svg>
          <span className="text-[10px] text-[#64B5F6] truncate">{task.project}</span>
        </div>
      )}

      {/* Description */}
      {task.description && (
        <p className="text-[10px] line-clamp-2 mb-2" style={{ color: muted }}>{task.description}</p>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between mt-auto pt-1 border-t" style={{ borderColor }}>
        {deadline ? (
          <span className="text-[10px] tabular-nums font-500" style={{ color: isOverdue ? '#EF5350' : muted }}>
            {isOverdue ? '⚠ ' : ''}{deadline}
          </span>
        ) : <span />}
        {task.poc && (
          <span className="text-[10px]" style={{ color: muted }}>POC: {task.poc}</span>
        )}
      </div>
    </div>
  );
}

// ── Edit / View Modal ─────────────────────────────────────────────────────────

function TaskDetailModal({
  task,
  theme,
  borderColor,
  onClose,
  onSave,
}: {
  task: ProjectTask;
  theme: string;
  borderColor: string;
  onClose: () => void;
  onSave: (id: string, changes: UpdateTaskPayload['changes']) => Promise<void>;
}) {
  const isDark      = theme === 'dark';
  const cardBg      = isDark ? 'rgba(15,23,42,0.97)' : '#FFFFFF';
  const primaryText = isDark ? '#F1F5F9' : '#0F172A';
  const mutedText   = isDark ? '#94A3B8' : '#475569';
  const inputBg     = isDark ? 'rgba(30,41,59,0.6)' : 'rgba(248,250,252,0.9)';
  const inputBorder = isDark ? 'rgba(71,85,105,0.5)' : 'rgba(203,213,225,0.8)';

  const [status,          setStatus]          = useState<ProjectStatus>(task.status);
  const [priority,        setPriority]        = useState<ProjectPriority>(task.priority as ProjectPriority);
  const [updatedTimeline, setUpdatedTimeline] = useState(task.updated_timeline || task.timeline || '');
  const [comment,         setComment]         = useState(task.comment || '');
  const [project,         setProject]         = useState(task.project || '');
  const [description,     setDescription]     = useState(task.description || '');
  const [saving,          setSaving]          = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await onSave(task.id, {
      status,
      priority,
      updated_timeline: updatedTimeline,
      comment,
      project,
      description,
    });
    setSaving(false);
    onClose();
  };

  const sm = STATUS_META[status] ?? STATUS_META['Pending'];

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(8px)' }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border overflow-hidden"
        style={{ background: cardBg, borderColor, boxShadow: '0 32px 96px rgba(0,0,0,0.4)' }}
      >
        <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: sm.dot }} />

        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b shrink-0" style={{ borderColor }}>
          <div className="flex-1 min-w-0 pr-4">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span className="text-xs font-700 text-[#64B5F6]" style={{ fontFamily: 'Syne, sans-serif' }}>
                #{task.id}
              </span>
              <span className="text-xs px-2 py-0.5 rounded-lg border font-600"
                    style={{ color: sm.color, borderColor: sm.border, background: sm.bg }}>
                {task.status}
              </span>
            </div>
            <h2 className="text-base font-700 leading-snug" style={{ fontFamily: 'Syne, sans-serif', color: primaryText }}>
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Two-col grid */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Status</label>
              <select value={status} onChange={e => setStatus(e.target.value as ProjectStatus)}
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }}>
                {STATUS_ORDER.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Priority</label>
              <select value={priority} onChange={e => setPriority(e.target.value as ProjectPriority)}
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }}>
                {PRIORITY_ORDER.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Revised Timeline</label>
              <input type="date" value={updatedTimeline} onChange={e => setUpdatedTimeline(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Project</label>
              <input type="text" value={project} onChange={e => setProject(e.target.value)}
                placeholder="Project name"
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Description</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3}
              placeholder="Sprint description..."
              className="w-full px-3 py-2 rounded-xl border text-sm resize-none"
              style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
          </div>

          <div>
            <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Comment</label>
            <textarea value={comment} onChange={e => setComment(e.target.value)} rows={2}
              placeholder="Add a comment..."
              className="w-full px-3 py-2 rounded-xl border text-sm resize-none"
              style={{ background: inputBg, borderColor: inputBorder, color: primaryText }} />
          </div>

          {/* Read-only fields */}
          {(task.poc || task.point_raised_by || task.sub_department) && (
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'POC',           value: task.poc },
                { label: 'Raised By',     value: task.point_raised_by },
                { label: 'Sub Dept',      value: task.sub_department },
              ].filter(r => r.value).map(r => (
                <div key={r.label} className="p-2.5 rounded-xl" style={{ background: isDark ? 'rgba(15,23,42,0.4)' : 'rgba(248,250,252,0.8)' }}>
                  <div className="text-[9px] uppercase tracking-wider mb-0.5" style={{ color: mutedText }}>{r.label}</div>
                  <div className="text-xs font-500 truncate" style={{ color: primaryText }}>{r.value}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t shrink-0" style={{ borderColor }}>
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm border font-500"
            style={{ borderColor, color: mutedText }}>
            Cancel
          </button>
          <button onClick={handleSave} disabled={saving}
            className="flex-1 py-2.5 rounded-xl text-sm text-white font-700"
            style={{
              background: 'linear-gradient(135deg, #2196F3, #64B5F6)',
              opacity: saving ? 0.7 : 1,
              fontFamily: 'Syne, sans-serif',
            }}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Create Sprint Modal ────────────────────────────────────────────────────────

function CreateSprintModal({
  theme,
  borderColor,
  onClose,
  onCreate,
}: {
  theme: string;
  borderColor: string;
  onClose: () => void;
  onCreate: (payload: CreateTaskPayload) => Promise<void>;
}) {
  const isDark      = theme === 'dark';
  const cardBg      = isDark ? 'rgba(15,23,42,0.97)' : '#FFFFFF';
  const primaryText = isDark ? '#F1F5F9' : '#0F172A';
  const mutedText   = isDark ? '#94A3B8' : '#475569';
  const inputBg     = isDark ? 'rgba(30,41,59,0.6)' : 'rgba(248,250,252,0.9)';
  const inputBorder = isDark ? 'rgba(71,85,105,0.5)' : 'rgba(203,213,225,0.8)';

  const [name,          setName]          = useState('');
  const [project,       setProject]       = useState('');
  const [description,   setDescription]   = useState('');
  const [priority,      setPriority]      = useState<ProjectPriority>('Medium');
  const [status,        setStatus]        = useState<ProjectStatus>('Pending');
  const [timeline,      setTimeline]      = useState('');
  const [poc,           setPoc]           = useState('');
  const [subDept,       setSubDept]       = useState('');
  const [devType,       setDevType]       = useState('');
  const [pointRaisedBy, setPointRaisedBy] = useState('');
  const [startDate,     setStartDate]     = useState('');
  const [comment,       setComment]       = useState('');
  const [saving,        setSaving]        = useState(false);
  const [error,         setError]         = useState('');

  const handleCreate = async () => {
    if (!name.trim()) { setError('Sprint name is required.'); return; }
    setSaving(true);
    setError('');
    await onCreate({
      name,
      project,
      description,
      priority,
      status,
      timeline,
      poc,
      sub_department: subDept,
      development_type: devType,
      point_raised_by: pointRaisedBy,
      start_date: startDate,
      comment,
    });
    setSaving(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(8px)' }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border overflow-hidden"
        style={{ background: cardBg, borderColor, boxShadow: '0 32px 96px rgba(0,0,0,0.4)' }}
      >
        <div className="absolute top-0 left-0 right-0 h-[2px]"
             style={{ background: 'linear-gradient(90deg, transparent, #2196F3, #64B5F6, transparent)' }} />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b shrink-0" style={{ borderColor }}>
          <div>
            <h2 className="text-base font-700" style={{ fontFamily: 'Syne, sans-serif', color: primaryText }}>
              Create New Sprint
            </h2>
            <p className="text-xs mt-0.5" style={{ color: mutedText }}>Add a new task to the ERP &amp; IT project dashboard</p>
          </div>
          <button onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl border shrink-0"
            style={{ borderColor, color: mutedText }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Required */}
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
                {STATUS_ORDER.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>Priority</label>
              <select value={priority} onChange={e => setPriority(e.target.value as ProjectPriority)}
                className="w-full px-3 py-2 rounded-xl border text-sm"
                style={{ background: inputBg, borderColor: inputBorder, color: primaryText }}>
                {PRIORITY_ORDER.map(p => <option key={p} value={p}>{p}</option>)}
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
              <input type="text" value={pointRaisedBy} onChange={e => setPointRaisedBy(e.target.value)}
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
              placeholder="e.g. Enhancement, Bug Fix, New Feature"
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

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t shrink-0" style={{ borderColor }}>
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm border font-500"
            style={{ borderColor, color: mutedText }}>
            Cancel
          </button>
          <button onClick={handleCreate} disabled={saving}
            className="flex-1 py-2.5 rounded-xl text-sm text-white font-700 flex items-center justify-center gap-2"
            style={{
              background: 'linear-gradient(135deg, #2196F3, #64B5F6)',
              opacity: saving ? 0.7 : 1,
              fontFamily: 'Syne, sans-serif',
            }}>
            {saving ? (
              <>
                <div className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                Create Sprint
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Kanban Board ──────────────────────────────────────────────────────────────

function KanbanBoard({
  tasks,
  theme,
  borderColor,
  cardBg,
  mutedText,
  primaryText,
  onEdit,
}: {
  tasks: ProjectTask[];
  theme: string;
  borderColor: string;
  cardBg: string;
  mutedText: string;
  primaryText: string;
  onEdit: (t: ProjectTask) => void;
}) {
  const isDark = theme === 'dark';

  return (
    <div className="flex gap-4 overflow-x-auto pb-2" style={{ minHeight: 300 }}>
      {STATUS_ORDER.map(status => {
        const col  = tasks.filter(t => t.status === status);
        const meta = STATUS_META[status];
        return (
          <div key={status} className="flex-shrink-0 w-64 flex flex-col">
            {/* Column header */}
            <div className="flex items-center gap-2 mb-3 px-1">
              <div className="w-2 h-2 rounded-full" style={{ background: meta.dot }} />
              <span className="text-xs font-700" style={{ color: meta.color, fontFamily: 'Syne, sans-serif' }}>
                {status}
              </span>
              <span className="text-xs tabular-nums ml-auto px-1.5 py-0.5 rounded-md font-600"
                    style={{ background: meta.bg, color: meta.color }}>
                {col.length}
              </span>
            </div>

            {/* Cards */}
            <div className="flex flex-col gap-2 flex-1">
              {col.length === 0 ? (
                <div className="flex items-center justify-center py-8 rounded-xl border border-dashed"
                     style={{ borderColor }}>
                  <span className="text-xs" style={{ color: mutedText }}>No tasks</span>
                </div>
              ) : (
                col.map(t => (
                  <SprintCard key={t.id} task={t} theme={theme} borderColor={borderColor} onEdit={onEdit} />
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Table View ─────────────────────────────────────────────────────────────────

function TableView({
  tasks,
  theme,
  borderColor,
  primaryText,
  mutedText,
  onEdit,
}: {
  tasks: ProjectTask[];
  theme: string;
  borderColor: string;
  primaryText: string;
  mutedText: string;
  onEdit: (t: ProjectTask) => void;
}) {
  const isDark   = theme === 'dark';
  const theadBg  = isDark ? 'rgba(15,23,42,0.4)' : 'rgba(241,245,249,0.9)';
  const theadTxt = isDark ? '#94A3B8' : '#334155';

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr style={{ borderBottom: `1px solid ${borderColor}`, background: theadBg }}>
            {['#', 'Name', 'Project', 'Status', 'Priority', 'POC', 'Timeline', 'Comment'].map(h => (
              <th key={h} className="text-left px-4 py-3 text-xs font-600 uppercase tracking-wider"
                  style={{ fontFamily: 'Syne, sans-serif', color: theadTxt, whiteSpace: 'nowrap' }}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tasks.map(t => {
            const sm = STATUS_META[t.status] ?? STATUS_META['Pending'];
            const pm = PRIORITY_META[t.priority as ProjectPriority] ?? PRIORITY_META['Medium'];
            const deadline = t.updated_timeline || t.timeline;
            const overdue  = deadline && t.status !== 'Completed' && new Date(deadline) < new Date();
            return (
              <tr key={t.id}
                  className="cursor-pointer hover:bg-[#2196F3]/5 transition-colors"
                  style={{ borderBottom: `1px solid ${borderColor}` }}
                  onClick={() => onEdit(t)}>
                <td className="px-4 py-2.5">
                  <span className="text-xs font-700 text-[#64B5F6]">{t.id}</span>
                </td>
                <td className="px-4 py-2.5 max-w-[180px]">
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
                <td className="px-4 py-2.5 max-w-[160px]">
                  <span className="text-xs line-clamp-1" style={{ color: mutedText }}>{t.comment || '—'}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {tasks.length === 0 && (
        <div className="flex items-center justify-center py-16">
          <p className="text-sm" style={{ color: mutedText }}>No tasks match the current filters.</p>
        </div>
      )}
    </div>
  );
}

// ── Analytics Panel ───────────────────────────────────────────────────────────

function AnalyticsPanel({
  tasks,
  theme,
  cardBg,
  borderColor,
  primaryText,
  mutedText,
}: {
  tasks: ProjectTask[];
  theme: string;
  cardBg: string;
  borderColor: string;
  primaryText: string;
  mutedText: string;
}) {
  const isDark = theme === 'dark';

  // Completion rate
  const total     = tasks.length;
  const completed = tasks.filter(t => t.status === 'Completed').length;
  const pct       = total > 0 ? Math.round((completed / total) * 100) : 0;

  // By project
  const byProject = useMemo(() => {
    const map: Record<string, number> = {};
    tasks.forEach(t => {
      const key = t.project || '(No Project)';
      map[key] = (map[key] ?? 0) + 1;
    });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [tasks]);

  const maxProj = byProject[0]?.[1] ?? 1;

  // Overdue
  const overdue = tasks.filter(t => {
    const d = t.updated_timeline || t.timeline;
    return d && t.status !== 'Completed' && new Date(d) < new Date();
  }).length;

  const rowBg = isDark ? 'rgba(15,23,42,0.4)' : 'rgba(248,250,252,0.8)';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
      {/* Completion rate */}
      <div className="relative overflow-hidden rounded-2xl border p-5"
           style={{ background: cardBg, borderColor }}>
        <div className="absolute top-0 left-0 right-0 h-[2px]"
             style={{ background: 'linear-gradient(90deg, transparent, #4CAF50, transparent)' }} />
        <p className="text-[10px] uppercase tracking-wider mb-3 font-600"
           style={{ color: mutedText, fontFamily: 'Syne, sans-serif' }}>Completion Rate</p>
        <div className="flex items-center gap-4">
          {/* Circle */}
          <div className="relative w-20 h-20 shrink-0">
            <svg width="80" height="80" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r="32" fill="none"
                stroke={isDark ? 'rgba(76,175,80,0.12)' : 'rgba(76,175,80,0.1)'}
                strokeWidth="8" />
              <circle cx="40" cy="40" r="32" fill="none"
                stroke="#4CAF50" strokeWidth="8"
                strokeDasharray={`${(pct / 100) * 2 * Math.PI * 32} ${2 * Math.PI * 32}`}
                strokeLinecap="butt"
                transform="rotate(-90 40 40)"
                style={{ transition: 'stroke-dasharray 0.8s ease' }} />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-800" style={{ color: '#4CAF50', fontFamily: 'Syne, sans-serif' }}>{pct}%</span>
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#4CAF50]" />
              <span className="text-xs" style={{ color: mutedText }}>Completed</span>
              <span className="text-xs font-700 ml-auto text-[#4CAF50]">{completed}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#EF5350]" />
              <span className="text-xs" style={{ color: mutedText }}>Overdue</span>
              <span className="text-xs font-700 ml-auto text-[#EF5350]">{overdue}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#64B5F6]" />
              <span className="text-xs" style={{ color: mutedText }}>Total</span>
              <span className="text-xs font-700 ml-auto" style={{ color: primaryText }}>{total}</span>
            </div>
          </div>
        </div>
      </div>

      {/* By project */}
      <div className="relative overflow-hidden rounded-2xl border p-5 lg:col-span-2"
           style={{ background: cardBg, borderColor }}>
        <div className="absolute top-0 left-0 right-0 h-[2px]"
             style={{ background: 'linear-gradient(90deg, transparent, #2196F3, transparent)' }} />
        <p className="text-[10px] uppercase tracking-wider mb-3 font-600"
           style={{ color: mutedText, fontFamily: 'Syne, sans-serif' }}>Tasks by Project</p>
        <div className="space-y-2">
          {byProject.length === 0 ? (
            <p className="text-xs" style={{ color: mutedText }}>No data</p>
          ) : byProject.map(([proj, count]) => (
            <div key={proj} className="flex items-center gap-3">
              <span className="text-xs truncate w-32 shrink-0" style={{ color: mutedText }}>{proj}</span>
              <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: isDark ? 'rgba(33,150,243,0.1)' : 'rgba(33,150,243,0.08)' }}>
                <div className="h-full rounded-full transition-all duration-700"
                     style={{ width: `${(count / maxProj) * 100}%`, background: 'linear-gradient(90deg, #2196F3, #64B5F6)' }} />
              </div>
              <span className="text-xs font-700 w-6 text-right tabular-nums" style={{ color: '#64B5F6' }}>{count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Main Tab ──────────────────────────────────────────────────────────────────

export default function ManagerProjectsTab({
  theme,
  cardBg,
  primaryText,
  secondaryText,
  mutedText,
  borderColor,
  showToast,
}: Props) {
  const isDark = theme === 'dark';
  const inputBg     = isDark ? 'rgba(30,41,59,0.6)' : 'rgba(248,250,252,0.9)';
  const inputBorder = isDark ? 'rgba(71,85,105,0.5)' : 'rgba(203,213,225,0.8)';

  const [tasks,          setTasks]          = useState<ProjectTask[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [viewMode,       setViewMode]       = useState<ViewMode>('board');
  const [showCreate,     setShowCreate]     = useState(false);
  const [editingTask,    setEditingTask]    = useState<ProjectTask | null>(null);
  const [activeFilter,   setActiveFilter]   = useState<string | null>(null);
  const [searchQuery,    setSearchQuery]    = useState('');
  const [projectFilter,  setProjectFilter]  = useState<string>('all');
  const [showAnalytics,  setShowAnalytics]  = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAllTasks();
      setTasks(data);
    } catch (e: any) {
      showToast('Failed to load project tasks.', 'error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Unique projects for filter
  const projects = useMemo(() => {
    const s = new Set(tasks.map(t => t.project).filter(Boolean));
    return Array.from(s).sort();
  }, [tasks]);

  // Filtered tasks
  const filtered = useMemo(() => {
    let list = tasks;

    if (activeFilter === '__overdue__') {
      list = list.filter(t => {
        const d = t.updated_timeline || t.timeline;
        return d && t.status !== 'Completed' && new Date(d) < new Date();
      });
    } else if (activeFilter === '__critical__') {
      list = list.filter(t => t.priority === 'Critical');
    } else if (activeFilter) {
      list = list.filter(t => t.status === activeFilter);
    }

    if (projectFilter !== 'all') {
      list = list.filter(t => t.project === projectFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(t =>
        t.name?.toLowerCase().includes(q) ||
        t.project?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        t.poc?.toLowerCase().includes(q) ||
        t.comment?.toLowerCase().includes(q)
      );
    }

    return list;
  }, [tasks, activeFilter, projectFilter, searchQuery]);

  const handleCreate = async (payload: CreateTaskPayload) => {
    const res = await createTask(payload);
    if (res.success) {
      showToast(`Sprint "${payload.name}" created.`, 'success');
      await load();
    } else {
      showToast(res.error ?? 'Failed to create sprint.', 'error');
    }
  };

  const handleSave = async (id: string, changes: Parameters<typeof updateTask>[0]['changes']) => {
    const res = await updateTask({ id, changes });
    if (res.success) {
      showToast('Sprint updated.', 'success');
      await load();
    } else {
      showToast(res.error ?? 'Failed to update sprint.', 'error');
    }
  };

  return (
    <div className="fade-up fade-up-4">
      {/* Header row */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div>
          <h2 className="font-700 text-lg" style={{ fontFamily: 'Syne, sans-serif', color: primaryText }}>
            Project Sprints
          </h2>
          <p className="text-xs mt-0.5" style={{ color: mutedText }}>
            ERP &amp; IT Project Dashboard · {tasks.length} total tasks
          </p>
        </div>

        <div className="flex items-center gap-2 ml-auto flex-wrap">
          {/* Analytics toggle */}
          <button
            onClick={() => setShowAnalytics(v => !v)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-600 transition-all"
            style={{
              borderColor: showAnalytics ? 'rgba(33,150,243,0.45)' : borderColor,
              color: showAnalytics ? '#2196F3' : mutedText,
              background: showAnalytics ? 'rgba(33,150,243,0.08)' : 'transparent',
            }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
              <line x1="6" y1="20" x2="6" y2="14"/>
            </svg>
            Analytics
          </button>

          {/* View toggle */}
          <div className="flex rounded-xl border overflow-hidden" style={{ borderColor }}>
            {(['board', 'table'] as ViewMode[]).map(v => (
              <button key={v} onClick={() => setViewMode(v)}
                className="px-3 py-2 text-xs font-600 flex items-center gap-1.5 border-r last:border-r-0 transition-all"
                style={{
                  background: viewMode === v ? (isDark ? 'rgba(33,150,243,0.15)' : 'rgba(33,150,243,0.08)') : 'transparent',
                  borderRightColor: borderColor,
                  color: viewMode === v ? '#2196F3' : mutedText,
                  fontFamily: 'Syne, sans-serif',
                }}>
                {v === 'board' ? (
                  <>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="3" width="7" height="18"/><rect x="14" y="3" width="7" height="11"/>
                    </svg>
                    Board
                  </>
                ) : (
                  <>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/>
                      <line x1="8" y1="18" x2="21" y2="18"/>
                      <line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/>
                      <line x1="3" y1="18" x2="3.01" y2="18"/>
                    </svg>
                    Table
                  </>
                )}
              </button>
            ))}
          </div>

          {/* Refresh */}
          <button onClick={load}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs transition-colors"
            style={{ borderColor, color: mutedText }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="23 4 23 10 17 10"/>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
            </svg>
            Refresh
          </button>

          {/* Create */}
          <button onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm text-white font-600"
            style={{ background: 'linear-gradient(135deg, #2196F3, #64B5F6)', fontFamily: 'Syne, sans-serif' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            Add Sprint
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <KPIStrip
        tasks={tasks}
        activeFilter={activeFilter}
        onFilter={setActiveFilter}
        theme={theme}
        cardBg={cardBg}
        mutedText={mutedText}
        borderColor={borderColor}
      />

      {/* Analytics panel */}
      {showAnalytics && (
        <AnalyticsPanel
          tasks={filtered}
          theme={theme}
          cardBg={cardBg}
          borderColor={borderColor}
          primaryText={primaryText}
          mutedText={mutedText}
        />
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <div className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: mutedText }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
            </svg>
          </div>
          <input
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search tasks..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border text-sm"
            style={{ background: inputBg, borderColor: inputBorder, color: primaryText }}
          />
        </div>

        {/* Project filter */}
        {projects.length > 0 && (
          <select value={projectFilter} onChange={e => setProjectFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border text-xs font-600"
            style={{
              background: inputBg, borderColor: projectFilter !== 'all' ? 'rgba(33,150,243,0.45)' : inputBorder,
              color: projectFilter !== 'all' ? '#2196F3' : mutedText,
              fontFamily: 'Syne, sans-serif',
            }}>
            <option value="all">All Projects</option>
            {projects.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        )}

        {/* Clear */}
        {(activeFilter || searchQuery || projectFilter !== 'all') && (
          <button
            onClick={() => { setActiveFilter(null); setSearchQuery(''); setProjectFilter('all'); }}
            className="px-3 py-2 rounded-xl border text-xs font-600 transition-colors"
            style={{ borderColor, color: mutedText }}>
            Clear ✕
          </button>
        )}

        <span className="text-xs tabular-nums ml-auto" style={{ color: mutedText }}>
          {filtered.length} result{filtered.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Main content panel */}
      <div className="relative overflow-hidden rounded-2xl border"
           style={{ background: cardBg, borderColor }}>
        <div className="absolute top-0 left-0 right-0 h-[2px]"
             style={{ background: 'linear-gradient(90deg, transparent, #2196F3 30%, #64B5F6 70%, transparent)' }} />

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 rounded-full border-2 border-[#2196F3] border-t-transparent animate-spin" />
              <p className="text-sm" style={{ color: mutedText }}>Loading project tasks...</p>
            </div>
          </div>
        ) : viewMode === 'board' ? (
          <div className="p-5">
            <KanbanBoard
              tasks={filtered}
              theme={theme}
              borderColor={borderColor}
              cardBg={isDark ? 'rgba(15,23,42,0.6)' : 'rgba(248,250,252,0.9)'}
              mutedText={mutedText}
              primaryText={primaryText}
              onEdit={setEditingTask}
            />
          </div>
        ) : (
          <TableView
            tasks={filtered}
            theme={theme}
            borderColor={borderColor}
            primaryText={primaryText}
            mutedText={mutedText}
            onEdit={setEditingTask}
          />
        )}
      </div>

      {/* Modals — rendered via portal so they always appear at document root */}
      {typeof document !== 'undefined' && showCreate && createPortal(
        <CreateSprintModal
          theme={theme}
          borderColor={borderColor}
          onClose={() => setShowCreate(false)}
          onCreate={handleCreate}
        />,
        document.body,
      )}

      {typeof document !== 'undefined' && editingTask && createPortal(
        <TaskDetailModal
          task={editingTask}
          theme={theme}
          borderColor={borderColor}
          onClose={() => setEditingTask(null)}
          onSave={handleSave}
        />,
        document.body,
      )}
    </div>
  );
}

// re-export UpdateTaskPayload for use in handleSave
type UpdateTaskPayload = { id: string | number; changes: Parameters<typeof updateTask>[0]['changes'] };