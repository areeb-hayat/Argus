// argus/app/components/ApprovalsTab.tsx
'use client';

import { useEffect, useState, useCallback } from 'react';
import { useTheme } from '../context/ThemeContext';
import {
  getDelayApproverConfig, setDelayApprover,
  getPendingDelayRequests,
  approveDelayJustification, rejectDelayJustification,
} from '../lib/apex-api';
import { ITStaff } from '../types';

interface Props {
  currentUser: { username: string; display_name: string; role: string };
  allStaff: ITStaff[];
  onRefreshTickets: () => void;
}

interface DelayRequest {
  ticket_id: number;
  ticket_no: string;
  title: string;
  current_assignee: string;
  sla_deadline: string;
  delay_justification: string;
  revised_completion_date: string | null;
  priority: string;
  status: string;
}

export default function ApprovalsTab({ currentUser, allStaff, onRefreshTickets }: Props) {
  const { theme, showToast } = useTheme();

  const isManager = currentUser.role === 'MANAGER';

  const [approverConfig, setApproverConfig]     = useState<{ alwaysapprover: string; set_by: string; set_on: string } | null>(null);
  const [configLoading, setConfigLoading]        = useState(true);
  const [savingApprover, setSavingApprover]      = useState(false);
  const [selectedApprover, setSelectedApprover]  = useState('');

  const [requests, setRequests]               = useState<DelayRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(true);

  const [expandedId, setExpandedId]         = useState<number | null>(null);
  const [revisedDates, setRevisedDates]     = useState<Record<number, string>>({});
  const [rejectComments, setRejectComments] = useState<Record<number, string>>({});
  const [actionMode, setActionMode]         = useState<Record<number, 'approve' | 'reject' | null>>({});
  const [submitting, setSubmitting]         = useState<Record<number, boolean>>({});

  const cardBg      = theme === 'dark' ? 'rgba(30, 41, 59, 0.5)'  : 'rgba(255,255,255,0.92)';
  const primaryText = theme === 'dark' ? '#F1F5F9'                 : '#0F172A';
  const secondaryText = theme === 'dark' ? '#CBD5E1'               : '#1E293B';
  const mutedText   = theme === 'dark' ? '#94A3B8'                 : '#475569';
  const borderColor = theme === 'dark' ? 'rgba(71,85,105,0.3)'     : 'rgba(203,213,225,0.5)';
  const inputBg     = theme === 'dark' ? 'rgba(15,23,42,0.6)'      : 'rgba(248,250,252,0.9)';
  const inputBorder = theme === 'dark' ? 'rgba(71,85,105,0.5)'     : 'rgba(203,213,225,0.8)';
  const rowBg       = theme === 'dark' ? 'rgba(15,23,42,0.35)'     : 'rgba(248,250,252,0.8)';

  const loadConfig = useCallback(async () => {
    setConfigLoading(true);
    try {
      const res  = await getDelayApproverConfig();
      const item = res?.items?.[0] ?? null;
      setApproverConfig(item);
      if (item?.alwaysapprover) setSelectedApprover(item.alwaysapprover);
    } catch {
      setApproverConfig(null);
    } finally {
      setConfigLoading(false);
    }
  }, []);

  const loadRequests = useCallback(async () => {
    setRequestsLoading(true);
    try {
      const res = await getPendingDelayRequests();
      setRequests(res?.items ?? []);
    } catch {
      setRequests([]);
    } finally {
      setRequestsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
    loadRequests();
  }, [loadConfig, loadRequests]);

  const handleSaveApprover = async () => {
    if (!selectedApprover) return;
    setSavingApprover(true);
    try {
      await setDelayApprover({ approver_username: selectedApprover, set_by: currentUser.username });
      await loadConfig();
      showToast('Delay approver updated.', 'success');
    } catch {
      showToast('Failed to update approver.', 'error');
    } finally {
      setSavingApprover(false);
    }
  };

  const handleApprove = async (ticket: DelayRequest) => {
    setSubmitting(prev => ({ ...prev, [ticket.ticket_id]: true }));
    try {
      await approveDelayJustification(ticket.ticket_id, {
        approved_by: currentUser.username,
        revised_date: revisedDates[ticket.ticket_id] || ticket.revised_completion_date || undefined,
      });
      showToast(`Delay approved for ${ticket.ticket_no}.`, 'success');
      setExpandedId(null);
      await loadRequests();
      onRefreshTickets();
    } catch {
      showToast('Failed to approve delay.', 'error');
    } finally {
      setSubmitting(prev => ({ ...prev, [ticket.ticket_id]: false }));
    }
  };

  const handleReject = async (ticket: DelayRequest) => {
    const comment = rejectComments[ticket.ticket_id]?.trim();
    if (!comment) { showToast('A rejection reason is required.', 'error'); return; }
    setSubmitting(prev => ({ ...prev, [ticket.ticket_id]: true }));
    try {
      await rejectDelayJustification(ticket.ticket_id, {
        rejected_by: currentUser.username,
        comment,
      });
      showToast(`Justification rejected for ${ticket.ticket_no}.`, 'success');
      setExpandedId(null);
      await loadRequests();
      onRefreshTickets();
    } catch {
      showToast('Failed to reject justification.', 'error');
    } finally {
      setSubmitting(prev => ({ ...prev, [ticket.ticket_id]: false }));
    }
  };

  // Eligible approvers: active non-manager staff
  const eligibleApprovers = allStaff.filter(s => s.role !== 'MANAGER' && s.is_active === 'Y');

  const priorityColor: Record<string, string> = {
    CRITICAL: '#EF5350', HIGH: '#FF9800', MEDIUM: '#2196F3', LOW: '#9E9E9E',
  };

  const isApprover = currentUser.username.toLowerCase() === approverConfig?.alwaysapprover?.toLowerCase();

  return (
    <div className="space-y-6 fade-up fade-up-4">

      {/* ── Approver Config — MANAGER ONLY ── */}
      {isManager && (
        <div className="relative overflow-hidden rounded-2xl border" style={{ background: cardBg, borderColor }}>
          <div className="absolute top-0 left-0 right-0 h-[2px]"
            style={{ background: 'linear-gradient(90deg, transparent, #CE93D8, transparent)' }} />

          <div className="px-6 py-4 border-b"
            style={{ borderColor, background: theme === 'dark' ? 'rgba(206,147,216,0.05)' : 'rgba(206,147,216,0.04)' }}>
            <h3 className="font-700" style={{ fontFamily: 'Syne, sans-serif', color: primaryText }}>
              Delay Approver Configuration
            </h3>
            <p className="text-xs mt-0.5" style={{ color: mutedText }}>
              Designate the staff member responsible for reviewing and approving delay justifications.
            </p>
          </div>

          <div className="p-6">
            {configLoading ? (
              <div className="flex items-center gap-2" style={{ color: mutedText }}>
                <div className="w-4 h-4 rounded-full border-2 border-[#CE93D8] border-t-transparent animate-spin" />
                <span className="text-sm">Loading config...</span>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
                <div className="flex-1">
                  <label className="block text-xs uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>
                    Assigned Approver
                  </label>
                  <select
                    value={selectedApprover}
                    onChange={e => setSelectedApprover(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border text-sm"
                    style={{ background: inputBg, borderColor: inputBorder, color: primaryText }}>
                    <option value="">— Select a staff member —</option>
                    {eligibleApprovers.map(s => (
                      <option key={s.username} value={s.username}>
                        {s.display_name} ({s.username}) · {s.role}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={handleSaveApprover}
                  disabled={savingApprover || !selectedApprover}
                  className="px-5 py-2.5 rounded-xl text-sm text-white font-600 shrink-0"
                  style={{
                    fontFamily: 'Syne, sans-serif',
                    background: 'linear-gradient(135deg, #CE93D8, #BA68C8)',
                    opacity: savingApprover || !selectedApprover ? 0.6 : 1,
                  }}>
                  {savingApprover ? 'Saving...' : 'Save Approver'}
                </button>
              </div>
            )}

            {approverConfig && (
              <div className="mt-3 flex items-center gap-2 text-xs" style={{ color: mutedText }}>
                <div className="w-1.5 h-1.5 rounded-full bg-[#4CAF50]" />
                Currently set to{' '}
                <span className="font-600 text-[#CE93D8]">{approverConfig.alwaysapprover}</span>
                {' '}by {approverConfig.set_by}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Approver identity banner — shown to the designated approver who is not a manager ── */}
      {isApprover && !isManager && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-[#CE93D8]/30 bg-[#CE93D8]/8"
          style={{ background: theme === 'dark' ? 'rgba(206,147,216,0.08)' : 'rgba(206,147,216,0.06)' }}>
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: 'rgba(206,147,216,0.15)' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#CE93D8" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
          </div>
          <div>
            <p className="text-xs font-600 text-[#CE93D8]">You are the designated delay approver</p>
            <p className="text-xs mt-0.5" style={{ color: mutedText }}>
              Review and action the pending justifications below.
            </p>
          </div>
        </div>
      )}

      {/* ── Pending Approvals Queue ── */}
      <div className="relative overflow-hidden rounded-2xl border" style={{ background: cardBg, borderColor }}>
        <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ background: '#FF9800' }} />

        <div className="px-6 py-4 border-b"
          style={{ borderColor, background: theme === 'dark' ? 'rgba(255,152,0,0.05)' : 'rgba(255,152,0,0.04)' }}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-700" style={{ fontFamily: 'Syne, sans-serif', color: primaryText }}>
                Pending Delay Justifications ({requestsLoading ? '…' : requests.length})
              </h3>
              <p className="text-xs mt-0.5" style={{ color: mutedText }}>
                {isApprover
                  ? 'Review and approve or reject delay justifications submitted by staff.'
                  : 'Delay justifications awaiting review by the designated approver.'}
              </p>
            </div>
            <button
              onClick={loadRequests}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs transition-colors"
              style={{ borderColor, color: mutedText }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
              </svg>
              Refresh
            </button>
          </div>
        </div>

        {requestsLoading ? (
          <div className="flex items-center justify-center py-12 gap-2">
            <div className="w-5 h-5 rounded-full border-2 border-[#FF9800] border-t-transparent animate-spin" />
            <span className="text-sm" style={{ color: mutedText }}>Loading requests...</span>
          </div>
        ) : requests.length === 0 ? (
          <div className="flex flex-col items-center py-14 gap-2">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center"
              style={{ background: 'rgba(76,175,80,0.1)' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4CAF50" strokeWidth="1.5">
                <path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
            </div>
            <p className="text-sm" style={{ color: mutedText }}>No pending delay justifications.</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor }}>
            {requests.map(req => {
              const isExpanded   = expandedId === req.ticket_id;
              const isSubmitting = submitting[req.ticket_id] ?? false;
              const mode         = actionMode[req.ticket_id] ?? null;

              return (
                <div key={req.ticket_id} className="transition-colors"
                  style={{ background: isExpanded ? (theme === 'dark' ? 'rgba(255,152,0,0.04)' : 'rgba(255,152,0,0.02)') : 'transparent' }}>

                  {/* Row header */}
                  <button
                    className="w-full flex items-center gap-4 px-6 py-4 text-left hover:bg-[#FF9800]/5 transition-colors"
                    onClick={() => setExpandedId(isExpanded ? null : req.ticket_id)}>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-700 text-[#64B5F6]"
                          style={{ fontFamily: 'Syne, sans-serif' }}>{req.ticket_no}</span>
                        <span className="text-xs px-1.5 py-0.5 rounded font-500"
                          style={{ color: priorityColor[req.priority] ?? '#9E9E9E', background: `${priorityColor[req.priority] ?? '#9E9E9E'}15` }}>
                          {req.priority}
                        </span>
                        <span className="text-xs px-1.5 py-0.5 rounded"
                          style={{ background: 'rgba(255,152,0,0.15)', color: '#FF9800' }}>
                          AWAITING APPROVAL
                        </span>
                      </div>
                      <p className="text-sm mt-0.5 truncate" style={{ color: primaryText }}>{req.title}</p>
                      <p className="text-xs mt-0.5" style={{ color: mutedText }}>
                        Assignee: {req.current_assignee} · SLA: {req.sla_deadline}
                      </p>
                    </div>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                      style={{ color: mutedText, transform: isExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', flexShrink: 0 }}>
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  {/* Expanded detail */}
                  {isExpanded && (
                    <div className="px-6 pb-5 space-y-4">

                      {/* Justification */}
                      <div className="p-3 rounded-xl border border-[#FF9800]/20 bg-[#FF9800]/5">
                        <div className="text-[10px] text-[#FF9800] uppercase tracking-wider mb-1">Submitted Justification</div>
                        <p className="text-sm" style={{ color: theme === 'dark' ? '#FFE0B2' : '#7C4700' }}>
                          {req.delay_justification}
                        </p>
                      </div>

                      {/* Revised date from assignee */}
                      {req.revised_completion_date && (
                        <div className="p-3 rounded-xl" style={{ background: rowBg }}>
                          <div className="text-[10px] uppercase tracking-wider mb-1" style={{ color: mutedText }}>
                            Proposed Revised Date
                          </div>
                          <p className="text-sm font-500" style={{ color: primaryText }}>{req.revised_completion_date}</p>
                        </div>
                      )}

                      {/* ── Approver actions ── */}
                      {isApprover && (
                        <>
                          {mode === null && (
                            <div className="flex gap-3">
                              <button
                                onClick={() => setActionMode(prev => ({ ...prev, [req.ticket_id]: 'approve' }))}
                                className="flex-1 py-2.5 rounded-xl text-sm text-white font-600 flex items-center justify-center gap-2"
                                style={{ background: 'linear-gradient(135deg, #4CAF50, #81C784)', fontFamily: 'Syne, sans-serif' }}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                  <polyline points="20 6 9 17 4 12"/>
                                </svg>
                                Approve
                              </button>
                              <button
                                onClick={() => setActionMode(prev => ({ ...prev, [req.ticket_id]: 'reject' }))}
                                className="flex-1 py-2.5 rounded-xl text-sm font-600 flex items-center justify-center gap-2 border"
                                style={{
                                  color: '#EF5350', borderColor: 'rgba(244,67,54,0.3)',
                                  background: 'rgba(244,67,54,0.05)', fontFamily: 'Syne, sans-serif',
                                }}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                                </svg>
                                Reject
                              </button>
                            </div>
                          )}

                          {mode === 'approve' && (
                            <div className="space-y-3 p-4 rounded-xl border border-[#4CAF50]/20 bg-[#4CAF50]/5">
                              <p className="text-xs text-[#4CAF50] font-600 uppercase tracking-wider">Approving Delay</p>
                              <div>
                                <label className="block text-xs uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>
                                  Revised Completion Date
                                  <span className="normal-case text-[10px] opacity-60 ml-1">(you may adjust before approving)</span>
                                </label>
                                <input
                                  type="date"
                                  value={revisedDates[req.ticket_id] ?? req.revised_completion_date ?? ''}
                                  onChange={e => setRevisedDates(prev => ({ ...prev, [req.ticket_id]: e.target.value }))}
                                  className="w-full px-3 py-2 rounded-xl border text-sm"
                                  style={{ background: inputBg, borderColor: inputBorder, color: primaryText }}
                                />
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => setActionMode(prev => ({ ...prev, [req.ticket_id]: null }))}
                                  className="flex-1 py-2.5 rounded-xl text-sm border font-500"
                                  style={{ borderColor, color: mutedText }}>
                                  Back
                                </button>
                                <button
                                  onClick={() => handleApprove(req)}
                                  disabled={isSubmitting}
                                  className="flex-1 py-2.5 rounded-xl text-sm text-white font-700"
                                  style={{
                                    background: 'linear-gradient(135deg, #4CAF50, #81C784)',
                                    opacity: isSubmitting ? 0.7 : 1,
                                    fontFamily: 'Syne, sans-serif',
                                  }}>
                                  {isSubmitting ? 'Approving...' : 'Confirm Approval'}
                                </button>
                              </div>
                            </div>
                          )}

                          {mode === 'reject' && (
                            <div className="space-y-3 p-4 rounded-xl border border-[#F44336]/20 bg-[#F44336]/5">
                              <p className="text-xs text-[#EF5350] font-600 uppercase tracking-wider">Rejecting Justification</p>
                              <div>
                                <label className="block text-xs uppercase tracking-wider mb-1.5" style={{ color: mutedText }}>
                                  Rejection Reason <span className="text-[#EF5350]">*</span>
                                </label>
                                <textarea
                                  rows={2}
                                  value={rejectComments[req.ticket_id] ?? ''}
                                  onChange={e => setRejectComments(prev => ({ ...prev, [req.ticket_id]: e.target.value }))}
                                  placeholder="Explain why the justification is insufficient..."
                                  className="w-full px-3 py-2 rounded-xl border text-sm resize-none"
                                  style={{ background: inputBg, borderColor: inputBorder, color: primaryText }}
                                />
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => setActionMode(prev => ({ ...prev, [req.ticket_id]: null }))}
                                  className="flex-1 py-2.5 rounded-xl text-sm border font-500"
                                  style={{ borderColor, color: mutedText }}>
                                  Back
                                </button>
                                <button
                                  onClick={() => handleReject(req)}
                                  disabled={isSubmitting}
                                  className="flex-1 py-2.5 rounded-xl text-sm text-white font-700"
                                  style={{
                                    background: 'linear-gradient(135deg, #F44336, #EF9A9A)',
                                    opacity: isSubmitting ? 0.7 : 1,
                                    fontFamily: 'Syne, sans-serif',
                                  }}>
                                  {isSubmitting ? 'Rejecting...' : 'Confirm Rejection'}
                                </button>
                              </div>
                            </div>
                          )}
                        </>
                      )}

                      {/* Read-only notice for non-approvers */}
                      {!isApprover && (
                        <div className="flex items-center gap-2 p-3 rounded-xl border border-[#64B5F6]/20 bg-[#64B5F6]/5">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64B5F6" strokeWidth="2">
                            <circle cx="12" cy="12" r="10"/>
                            <line x1="12" y1="8" x2="12" y2="12"/>
                            <line x1="12" y1="16" x2="12.01" y2="16"/>
                          </svg>
                          <p className="text-xs" style={{ color: secondaryText }}>
                            Awaiting review by <span className="font-600 text-[#64B5F6]">{approverConfig?.alwaysapprover ?? 'the designated approver'}</span>.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}