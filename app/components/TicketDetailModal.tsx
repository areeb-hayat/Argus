// argus/app/components/TicketDetailModal.tsx
// Main modal shell — layout, data loading, header, detail panel, timeline.
// Action logic lives in TicketActionArea.tsx; sub-components in TicketModalParts.tsx.
'use client';

import { useEffect, useState, useCallback } from 'react';
import { useAuth }  from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Ticket, WorkflowHistory, Attachment, computeHealth } from '../types';
import { StatusBadge, PriorityBadge } from './StatusBadge';
import HealthBadge from './HealthBadge';
import { TimelineEntry } from './TicketModalParts';
import TicketActionArea from './TicketActionArea';
import { getTicketHistory, getAttachments, getAttachmentUrl, getAllStaff } from '../lib/apex-api';

interface Props {
  ticket: Ticket;
  onClose: () => void;
  onRefresh: () => void;
}

function formatDate(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric',
    });
  } catch { return iso; }
}

export default function TicketDetailModal({ ticket, onClose, onRefresh }: Props) {
  const { user }                     = useAuth();
  const { colors, theme, showToast } = useTheme();

  const [history, setHistory]         = useState<WorkflowHistory[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [allStaff, setAllStaff]       = useState<{ username: string; display_name: string }[]>([]);
  const [loading, setLoading]         = useState(true);

  const isITStaff = !!user;
  const isDelayed = ticket.sla_breached === 'Y' && !['RESOLVED', 'CLOSED'].includes(ticket.status);
  const health    = computeHealth(ticket);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [h, a, s] = await Promise.all([
        getTicketHistory(ticket.ticket_id),
        getAttachments(ticket.ticket_id),
        isITStaff ? getAllStaff() : Promise.resolve({ items: [] }),
      ]);
      setHistory(h?.items ?? []);
      setAttachments(a?.items ?? []);
      setAllStaff(s?.items ?? []);
    } finally {
      setLoading(false);
    }
  }, [ticket.ticket_id, isITStaff]);

  useEffect(() => { load(); }, [load]);

  const handleSuccess = () => { onRefresh(); onClose(); };

  const cardBg  = theme === 'dark' ? 'rgba(30, 41, 59, 0.6)'  : 'rgba(255,255,255,0.97)';
  const rowBg   = theme === 'dark' ? 'rgba(15, 23, 42, 0.4)'  : 'rgba(248, 250, 252, 0.8)';
  const borderC = theme === 'dark' ? 'rgba(71,85,105,0.3)'    : 'rgba(203,213,225,0.5)';

  const primaryText   = theme === 'dark' ? '#E2E8F0' : '#0F172A';
  const secondaryText = theme === 'dark' ? '#CBD5E1' : '#1E293B';
  const mutedText     = theme === 'dark' ? '#94A3B8' : '#475569';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: theme === 'dark' ? 'rgba(0,0,0,0.65)' : 'rgba(0,0,0,0.35)', backdropFilter: 'blur(8px)' }}
      onClick={e => e.target === e.currentTarget && onClose()}>

      <div
        className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border overflow-hidden"
        style={{ background: cardBg, borderColor: theme === 'dark' ? 'rgba(71,85,105,0.5)' : 'rgba(203,213,225,0.7)', boxShadow: theme === 'dark' ? '0 25px 60px rgba(0,0,0,0.4)' : '0 25px 60px rgba(0,0,0,0.15)' }}>

        {/* Top accent line */}
        <div className="absolute top-0 left-0 right-0 h-[2px]"
          style={{ background: 'linear-gradient(90deg, transparent, #2196F3, #64B5F6, transparent)' }} />

        {/* ── Header ── */}
        <div
          className="flex items-start justify-between px-6 py-4 border-b shrink-0"
          style={{
            borderColor: borderC,
            background: theme === 'dark' ? 'rgba(33,150,243,0.08)' : 'rgba(33,150,243,0.05)',
          }}>

          <div className="flex-1 min-w-0 pr-4">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-xs font-700 tracking-widest text-[#2196F3]"
                style={{ fontFamily: 'Syne, sans-serif' }}>{ticket.ticket_no}</span>
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              <HealthBadge status={health} />
              {isDelayed && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-500 text-[#FF9800] border-[#FF9800]/30 bg-[#FF9800]/10">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                  </svg>
                  Delayed
                </span>
              )}
            </div>
            <h2 className="text-lg font-700 truncate" style={{ fontFamily: 'Syne, sans-serif', color: primaryText }}>{ticket.title}</h2>
          </div>

          <button type="button" onClick={onClose}
            className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center border transition-colors hover:text-[#EF5350]"
            style={{ color: mutedText, borderColor: borderC }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* ── Body ── */}
        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row min-h-0">

          {/* ── Left: ticket details ── */}
          <div className="lg:w-[52%] overflow-y-auto lg:border-r p-5 space-y-3"
            style={{ borderColor: borderC }}>

            {/* Meta grid */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Issue Type',   value: ticket.issue_type_name },
                { label: 'Application',  value: ticket.application_name },
                { label: 'Created By',   value: ticket.created_by },
                { label: 'Date Created', value: formatDate(ticket.created_on) },
                { label: 'Assignee',     value: ticket.current_assignee ?? '—' },
                { label: 'Deadline',     value: ticket.sla_deadline ?? '—' },
                { label: 'Delayed',      value: ticket.sla_breached === 'Y' ? 'Yes' : 'No' },
                ...(ticket.revised_completion_date ? [{ label: 'Revised Date', value: ticket.revised_completion_date }] : []),
                ...(ticket.blocked_by             ? [{ label: 'Blocked By',   value: ticket.blocked_by }]             : []),
              ].map(({ label, value }) => (
                <div key={label} className="p-2.5 rounded-xl" style={{ background: rowBg }}>
                  <div className="text-[10px] mb-0.5 uppercase tracking-wider" style={{ color: mutedText }}>{label}</div>
                  <div className="text-sm font-500 truncate"
                    style={{ color: label === 'Delayed' && value === 'Yes' ? '#FF9800' : primaryText }}>
                    {value}
                  </div>
                </div>
              ))}
            </div>

            {/* Description */}
            <div className="p-3 rounded-xl" style={{ background: rowBg }}>
              <div className="text-[10px] mb-1 uppercase tracking-wider" style={{ color: mutedText }}>Description</div>
              <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: secondaryText }}>{ticket.description}</p>
            </div>

            {ticket.blocked_reason && (
              <div className="p-3 rounded-xl border border-[#F44336]/20 bg-[#F44336]/5">
                <div className="text-[10px] text-[#EF5350] mb-1 uppercase tracking-wider">Blocked Reason</div>
                <p className="text-sm" style={{ color: theme === 'dark' ? '#FFCDD2' : '#C62828' }}>{ticket.blocked_reason}</p>
              </div>
            )}

            {ticket.resolution_description && (
              <div className="p-3 rounded-xl border border-[#4CAF50]/20 bg-[#4CAF50]/5">
                <div className="text-[10px] text-[#4CAF50] mb-1 uppercase tracking-wider">Resolution</div>
                <p className="text-sm" style={{ color: theme === 'dark' ? '#C8E6C9' : '#2E7D32' }}>{ticket.resolution_description}</p>
              </div>
            )}

            {ticket.delay_justification && (
              <div className="p-3 rounded-xl border border-[#FF9800]/20 bg-[#FF9800]/5">
                <div className="text-[10px] text-[#FF9800] mb-1 uppercase tracking-wider">Delay Justification</div>
                <p className="text-sm" style={{ color: theme === 'dark' ? '#FFE0B2' : '#7C4700' }}>{ticket.delay_justification}</p>
              </div>
            )}

            {ticket.priority_reason && (
              <div className="p-3 rounded-xl" style={{ background: rowBg }}>
                <div className="text-[10px] mb-1 uppercase tracking-wider" style={{ color: mutedText }}>Priority Reason</div>
                <p className="text-sm" style={{ color: secondaryText }}>{ticket.priority_reason}</p>
              </div>
            )}

            {/* Ticket-level attachments (no history_id) */}
            {attachments.filter(a => a.history_id == null).length > 0 && (
              <div>
                <div className="text-[10px] mb-2 uppercase tracking-wider" style={{ color: mutedText }}>Attachments</div>
                <div className="space-y-1">
                  {attachments.filter(a => a.history_id == null).map(a => (
                    <a key={a.attachment_id} href={getAttachmentUrl(a.attachment_id)} target="_blank" rel="noreferrer"
                      className="flex items-center gap-2 px-3 py-2 rounded-lg border hover:border-[#2196F3]/40 transition-colors group"
                      style={{ borderColor: borderC }}>
                      <svg className="shrink-0 group-hover:text-[#64B5F6]" style={{ color: mutedText }} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                      </svg>
                      <span className="text-xs group-hover:text-[#64B5F6] truncate flex-1" style={{ color: secondaryText }}>{a.file_name}</span>
                      <span className="text-xs ml-auto shrink-0" style={{ color: mutedText }}>{a.attachment_context}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ── Right: timeline + actions ── */}
          <div className="lg:w-[48%] flex flex-col min-h-0">

            {/* Timeline */}
            <div className="shrink-0 overflow-y-auto p-4 border-b" style={{ maxHeight: '200px', borderColor: borderC }}>
              <div className="text-[10px] uppercase tracking-widest mb-2 font-600"
                style={{ fontFamily: 'Syne, sans-serif', color: mutedText }}>Activity Timeline</div>

              {loading ? (
                <div className="flex items-center justify-center py-3">
                  <div className="w-4 h-4 rounded-full border-2 border-[#2196F3] border-t-transparent animate-spin" />
                </div>
              ) : history.length === 0 ? (
                <p className="text-xs text-center py-2" style={{ color: mutedText }}>No activity yet.</p>
              ) : (
                <div className="space-y-2">
                  {history.map(h => (
                    <TimelineEntry
                      key={h.history_id}
                      h={h}
                      attachments={attachments}
                      rowBg={rowBg}
                      colors={colors}
                      theme={theme}
                      getAttachmentUrl={getAttachmentUrl}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex-1 overflow-y-auto p-5"
              style={{ background: theme === 'dark' ? 'rgba(15,23,42,0.3)' : 'rgba(248,250,252,0.6)' }}>
              <div className="text-[10px] uppercase tracking-widest mb-3 font-600"
                style={{ fontFamily: 'Syne, sans-serif', color: mutedText }}>Actions</div>

              {isITStaff ? (
                <TicketActionArea
                  ticket={ticket}
                  user={user}
                  allStaff={allStaff}
                  isDelayed={isDelayed}
                  colors={colors}
                  showToast={showToast}
                  onSuccess={handleSuccess}
                />
              ) : (
                <p className="text-sm text-center py-3" style={{ color: mutedText }}>No actions available.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}