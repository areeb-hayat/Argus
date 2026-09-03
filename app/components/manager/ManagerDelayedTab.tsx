// argus/app/components/manager/ManagerDelayedTab.tsx
'use client';

import { useMemo, useState } from 'react';
import { Ticket, computeHealth } from '../../types';
import { StatusBadge, PriorityBadge } from '../StatusBadge';
import HealthBadge from '../HealthBadge';
import { ProjectTask, ProjectStatus } from '../../lib/project-api';

type DateFilter = 'all_time' | 'this_year' | 'this_month';
type SortField  = 'deadline' | 'created';
type SortDir    = 'asc' | 'desc';

interface DelayedTabProps {
  delayedTickets: Ticket[];
  delayedProjects: ProjectTask[];
  onTicketClick: (t: Ticket) => void;
  theme: string;
  cardBg: string;
  primaryText: string;
  secondaryText: string;
  mutedText: string;
  borderColor: string;
}

const PROJ_STATUS_META: Record<string, { color: string; bg: string; border: string }> = {
  'Pending':     { color: '#FF9800', bg: 'rgba(255,152,0,0.10)',    border: 'rgba(255,152,0,0.30)'    },
  'In Progress': { color: '#2196F3', bg: 'rgba(33,150,243,0.10)',  border: 'rgba(33,150,243,0.30)'  },
  'Completed':   { color: '#4CAF50', bg: 'rgba(76,175,80,0.10)',   border: 'rgba(76,175,80,0.30)'   },
  'Deferred':    { color: '#9E9E9E', bg: 'rgba(158,158,158,0.10)', border: 'rgba(158,158,158,0.30)' },
  'Continuous':  { color: '#26C6DA', bg: 'rgba(38,198,218,0.10)',  border: 'rgba(38,198,218,0.30)'  },
};

const TICKET_COLUMNS = [
  { key: 'ticket_no',     label: 'Ticket No.'   },
  { key: 'title',         label: 'Title'         },
  { key: 'assignee',      label: 'Assignee'      },
  { key: 'priority',      label: 'Priority'      },
  { key: 'status',        label: 'Status'        },
  { key: 'created',       label: 'Date Created', sortable: true, field: 'created' as SortField },
  { key: 'deadline',      label: 'Deadline',     sortable: true, field: 'deadline' as SortField },
  { key: 'revised',       label: 'Revised Date'  },
  { key: 'justification', label: 'Justification' },
  { key: 'health',        label: 'Health'        },
] as const;

function filterByDate(tickets: Ticket[], df: DateFilter): Ticket[] {
  if (df === 'all_time') return tickets;
  const now = new Date(); const year = now.getFullYear(); const month = now.getMonth();
  return tickets.filter(t => {
    const d = new Date(t.created_on);
    if (df === 'this_year')  return d.getFullYear() === year;
    if (df === 'this_month') return d.getFullYear() === year && d.getMonth() === month;
    return true;
  });
}

function filterProjectsByDate(tasks: ProjectTask[], df: DateFilter): ProjectTask[] {
  if (df === 'all_time') return tasks;
  const now = new Date(); const year = now.getFullYear(); const month = now.getMonth();
  return tasks.filter(t => {
    const raw = t.updated_timeline || t.timeline;
    if (!raw) return false;
    const d = new Date(raw);
    if (df === 'this_year')  return d.getFullYear() === year;
    if (df === 'this_month') return d.getFullYear() === year && d.getMonth() === month;
    return true;
  });
}

export default function ManagerDelayedTab({
  delayedTickets,
  delayedProjects,
  onTicketClick,
  theme,
  cardBg,
  primaryText,
  mutedText,
  borderColor,
}: DelayedTabProps) {
  const isDark    = theme === 'dark';
  const theadBg   = isDark ? 'rgba(15,23,42,0.4)'  : 'rgba(241,245,249,0.9)';
  const theadText = isDark ? '#94A3B8' : '#334155';

  const [dateFilter,  setDateFilter]  = useState<DateFilter>('all_time');
  const [staffFilter, setStaffFilter] = useState<string>('all');
  const [sortField,   setSortField]   = useState<SortField>('deadline');
  const [sortDir,     setSortDir]     = useState<SortDir>('asc');
  const [projSearch, setProjSearch]   = useState('');

  const assignees = useMemo(() => (
    Array.from(new Set(delayedTickets.map(t => t.current_assignee).filter((a): a is string => !!a))).sort()
  ), [delayedTickets]);

  const displayedTickets = useMemo(() => {
    let list = filterByDate(delayedTickets, dateFilter);
    if (staffFilter !== 'all') {
      list = list.filter(t => (t.current_assignee ?? '').toLowerCase() === staffFilter.toLowerCase());
    }
    list = [...list].sort((a, b) => {
      const aVal = sortField === 'deadline' ? (a.sla_deadline ?? '') : (a.created_on ?? '');
      const bVal = sortField === 'deadline' ? (b.sla_deadline ?? '') : (b.created_on ?? '');
      return sortDir === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
    });
    return list;
  }, [delayedTickets, dateFilter, staffFilter, sortField, sortDir]);

  const displayedProjects = useMemo(() => {
    let list = filterProjectsByDate(delayedProjects, dateFilter);
    if (projSearch.trim()) {
      const q = projSearch.toLowerCase();
      list = list.filter(t =>
        t.name?.toLowerCase().includes(q) ||
        t.project?.toLowerCase().includes(q) ||
        t.poc?.toLowerCase().includes(q)
      );
    }
    return [...list].sort((a, b) => {
      const aD = a.updated_timeline || a.timeline || '';
      const bD = b.updated_timeline || b.timeline || '';
      return aD.localeCompare(bD);
    });
  }, [delayedProjects, dateFilter, projSearch]);

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  };

  const dateBtn = (v: DateFilter) => ({
    background:  dateFilter === v ? (isDark ? 'rgba(239,83,80,0.15)' : 'rgba(239,83,80,0.08)') : 'transparent',
    borderColor: dateFilter === v ? 'rgba(239,83,80,0.45)' : borderColor,
    color:       dateFilter === v ? '#EF5350' : mutedText,
  });

  const SortIcon = ({ field }: { field: SortField }) => {
    const isActive = sortField === field;
    return (
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none"
        stroke={isActive ? '#EF5350' : theadText} strokeWidth="2.5"
        style={{ display: 'inline-block', marginLeft: 4, opacity: isActive ? 1 : 0.4,
          transform: isActive && sortDir === 'desc' ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
        <polyline points="18 15 12 9 6 15" />
      </svg>
    );
  };

  const FilterBar = () => (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center rounded-xl border overflow-hidden" style={{ borderColor }}>
        {([
          { v: 'all_time'   as DateFilter, label: 'All Time'   },
          { v: 'this_year'  as DateFilter, label: 'This Year'  },
          { v: 'this_month' as DateFilter, label: 'This Month' },
        ]).map(({ v, label }) => (
          <button key={v} onClick={() => setDateFilter(v)}
            className="px-3 py-1.5 text-xs font-600 transition-all border-r last:border-r-0"
            style={{
              backgroundColor: dateBtn(v).background,
              borderTopColor: 'transparent', borderBottomColor: 'transparent',
              borderLeftColor: 'transparent', borderRightColor: borderColor,
              color: dateBtn(v).color, fontFamily: 'Syne, sans-serif',
            }}>
            {label}
          </button>
        ))}
      </div>
      {(dateFilter !== 'all_time' || staffFilter !== 'all') && (
        <button onClick={() => { setDateFilter('all_time'); setStaffFilter('all'); }}
          className="text-xs font-600 px-2.5 py-1.5 rounded-xl border transition-colors"
          style={{ borderColor, color: mutedText }}>
          Clear ✕
        </button>
      )}
    </div>
  );

  return (
    <div className="fade-up fade-up-4 space-y-6">

      {/* ══ DELAYED TICKETS — first ══════════════════════════════════════════ */}
      <div className="relative overflow-hidden rounded-2xl border" style={{ background: cardBg, borderColor }}>
        <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: '#EF5350' }} />

        <div className="px-6 py-4 border-b"
          style={{ borderColor, background: isDark ? 'rgba(239,83,80,0.05)' : 'rgba(239,83,80,0.03)' }}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-700 flex items-center gap-2"
                style={{ fontFamily: 'Syne, sans-serif', color: primaryText }}>
                {/* ticket icon */}
                <span className="flex items-center gap-1.5">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#EF5350" strokeWidth="2">
                    <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                  </svg>
                  <span className="text-[#EF5350]">Delayed Tickets</span>
                </span>
                <span className="text-sm px-2 py-0.5 rounded-full font-600 tabular-nums"
                  style={{ background: 'rgba(239,83,80,0.12)', color: '#EF5350' }}>
                  {displayedTickets.length}{displayedTickets.length !== delayedTickets.length ? ` / ${delayedTickets.length}` : ''}
                </span>
              </h3>
              <p className="text-xs mt-0.5" style={{ color: mutedText }}>
                Active tickets that have exceeded their SLA deadline.
              </p>
            </div>

            {delayedTickets.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <FilterBar />
                {assignees.length > 1 && (
                  <div className="relative">
                    <select value={staffFilter} onChange={e => setStaffFilter(e.target.value)}
                      className="appearance-none text-xs font-600 pl-3 pr-7 py-1.5 rounded-xl border transition-all"
                      style={{
                        background:  isDark ? 'rgba(15,23,42,0.5)' : 'rgba(241,245,249,0.9)',
                        borderColor: staffFilter !== 'all' ? 'rgba(239,83,80,0.45)' : borderColor,
                        color:       staffFilter !== 'all' ? '#EF5350' : mutedText,
                        fontFamily:  'Syne, sans-serif', cursor: 'pointer',
                      }}>
                      <option value="all">All Staff</option>
                      {assignees.map(a => <option key={a} value={a}>{a}</option>)}
                    </select>
                    <svg className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
                      width="10" height="10" viewBox="0 0 24 24" fill="none"
                      stroke={staffFilter !== 'all' ? '#EF5350' : mutedText} strokeWidth="2.5">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {delayedTickets.length === 0 ? (
          <div className="flex flex-col items-center py-14 gap-3">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(76,175,80,0.1)' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4CAF50" strokeWidth="1.5">
                <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
              </svg>
            </div>
            <p className="text-sm" style={{ color: mutedText }}>All active tickets are on schedule.</p>
          </div>
        ) : displayedTickets.length === 0 ? (
          <div className="flex flex-col items-center py-12 gap-2">
            <p className="text-sm" style={{ color: mutedText }}>No delayed tickets match the current filters.</p>
            <button onClick={() => { setDateFilter('all_time'); setStaffFilter('all'); }}
              className="text-xs font-600 mt-1 text-[#EF5350] hover:underline">Clear filters</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: `1px solid ${borderColor}`, background: theadBg }}>
                  {TICKET_COLUMNS.map(col => (
                    <th key={col.key}
                      className={`text-left px-5 py-3 text-xs font-600 uppercase tracking-wider${'sortable' in col && col.sortable ? ' cursor-pointer select-none' : ''}`}
                      style={{ fontFamily: 'Syne, sans-serif', color: 'field' in col && sortField === col.field ? '#EF5350' : theadText, whiteSpace: 'nowrap' }}
                      onClick={() => 'field' in col && col.sortable ? handleSort(col.field as SortField) : undefined}>
                      {col.label}
                      {'field' in col && col.sortable && <SortIcon field={col.field as SortField} />}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {displayedTickets.map(t => (
                  <tr key={t.ticket_id}
                    className="cursor-pointer transition-colors hover:bg-[#EF5350]/5"
                    style={{ borderBottom: `1px solid ${borderColor}` }}
                    onClick={() => onTicketClick(t)}>
                    <td className="px-5 py-3">
                      <span className="text-xs font-700 text-[#2196F3]" style={{ fontFamily: 'Syne, sans-serif' }}>{t.ticket_no}</span>
                    </td>
                    <td className="px-5 py-3 max-w-[180px]">
                      <span className="text-xs line-clamp-1 font-500" style={{ color: primaryText }}>{t.title}</span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="text-xs font-500" style={{ color: mutedText }}>{t.current_assignee ?? '—'}</span>
                    </td>
                    <td className="px-5 py-3"><PriorityBadge priority={t.priority} /></td>
                    <td className="px-5 py-3"><StatusBadge status={t.status} /></td>
                    <td className="px-5 py-3">
                      <span className="text-xs tabular-nums" style={{ color: mutedText }}>
                        {t.created_on ? new Date(t.created_on).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="text-xs font-600 text-[#EF5350]">{t.sla_deadline ?? '—'}</span>
                    </td>
                    <td className="px-5 py-3">
                      {t.revised_completion_date ? (
                        <span className="text-xs font-600 text-[#FF9800]">{t.revised_completion_date}</span>
                      ) : (
                        <span className="text-xs" style={{ color: mutedText }}>—</span>
                      )}
                    </td>
                    <td className="px-5 py-3 max-w-[200px]">
                      {t.delay_justification ? (
                        <span className="text-xs line-clamp-2"
                          style={{ color: isDark ? '#FFE0B2' : '#7C4700' }}>{t.delay_justification}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-600 text-[#FF9800]">
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                          </svg>
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3"><HealthBadge status={computeHealth(t)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ══ DELAYED SPRINTS — second ════════════════════════════════════════ */}
      <div className="relative overflow-hidden rounded-2xl border" style={{ background: cardBg, borderColor }}>
        <div className="absolute top-0 left-0 right-0 h-[2px]"
          style={{ background: 'linear-gradient(90deg, transparent, #FF9800, transparent)' }} />

        <div className="px-6 py-4 border-b"
          style={{ borderColor, background: isDark ? 'rgba(255,152,0,0.05)' : 'rgba(255,152,0,0.03)' }}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-700 flex items-center gap-2"
                style={{ fontFamily: 'Syne, sans-serif', color: primaryText }}>
                <span className="flex items-center gap-1.5">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FF9800" strokeWidth="2">
                    <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
                    <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>
                  </svg>
                  <span className="text-[#FF9800]">Delayed Sprints</span>
                </span>
                <span className="text-sm px-2 py-0.5 rounded-full font-600 tabular-nums"
                  style={{ background: 'rgba(255,152,0,0.12)', color: '#FF9800' }}>
                  {displayedProjects.length}{displayedProjects.length !== delayedProjects.length ? ` / ${delayedProjects.length}` : ''}
                </span>
              </h3>
              <p className="text-xs mt-0.5" style={{ color: mutedText }}>
                Active project sprints that have exceeded their timeline deadline.
              </p>
            </div>

            {delayedProjects.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <FilterBar />
                <div className="relative">
                  <div className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: mutedText }}>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
                    </svg>
                  </div>
                  <input value={projSearch} onChange={e => setProjSearch(e.target.value)}
                    placeholder="Search sprints…"
                    className="pl-7 pr-3 py-1.5 rounded-xl border text-xs w-36"
                    style={{
                      background:  isDark ? 'rgba(15,23,42,0.5)' : 'rgba(241,245,249,0.9)',
                      borderColor: projSearch ? 'rgba(255,152,0,0.45)' : borderColor,
                      color:       primaryText,
                    }} />
                </div>
              </div>
            )}
          </div>
        </div>

        {delayedProjects.length === 0 ? (
          <div className="flex flex-col items-center py-14 gap-3">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(76,175,80,0.1)' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4CAF50" strokeWidth="1.5">
                <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
              </svg>
            </div>
            <p className="text-sm" style={{ color: mutedText }}>All project sprints are on schedule.</p>
          </div>
        ) : displayedProjects.length === 0 ? (
          <div className="flex flex-col items-center py-12 gap-2">
            <p className="text-sm" style={{ color: mutedText }}>No delayed sprints match the current filters.</p>
            <button onClick={() => { setDateFilter('all_time'); setProjSearch(''); }}
              className="text-xs font-600 mt-1 text-[#FF9800] hover:underline">Clear filters</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: `1px solid ${borderColor}`, background: theadBg }}>
                  {['#', 'Sprint Name', 'Project', 'Status', 'Priority', 'POC', 'Original Deadline', 'Revised Deadline', 'Days Late'].map(h => (
                    <th key={h}
                      className="text-left px-5 py-3 text-xs font-600 uppercase tracking-wider"
                      style={{ fontFamily: 'Syne, sans-serif', color: theadText, whiteSpace: 'nowrap' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {displayedProjects.map(t => {
                  const sm       = PROJ_STATUS_META[t.status] ?? PROJ_STATUS_META['Pending'];
                  const deadline = t.updated_timeline || t.timeline || '';
                  const daysLate = deadline
                    ? Math.floor((Date.now() - new Date(deadline).getTime()) / 86_400_000)
                    : null;
                  return (
                    <tr key={t.id}
                      className="transition-colors hover:bg-[#FF9800]/5"
                      style={{ borderBottom: `1px solid ${borderColor}` }}>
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
                        <span className="text-xs px-2 py-0.5 rounded-md border font-500 whitespace-nowrap"
                          style={{ color: sm.color, borderColor: sm.border, background: sm.bg }}>
                          {t.status}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs font-600" style={{ color: sm.color }}>{t.priority}</span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs" style={{ color: mutedText }}>{t.poc || '—'}</span>
                      </td>
                      <td className="px-5 py-3">
                        <span className="text-xs font-600 text-[#EF5350] tabular-nums">
                          {t.timeline || '—'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        {t.updated_timeline ? (
                          <span className="text-xs font-600 text-[#FF9800] tabular-nums">{t.updated_timeline}</span>
                        ) : (
                          <span className="text-xs" style={{ color: mutedText }}>—</span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        {daysLate !== null && daysLate > 0 ? (
                          <span className="text-xs font-700 px-2 py-0.5 rounded-full tabular-nums"
                            style={{ background: 'rgba(239,83,80,0.12)', color: '#EF5350' }}>
                            {daysLate}d
                          </span>
                        ) : (
                          <span className="text-xs" style={{ color: mutedText }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}