// argus/app/components/TicketActionArea.tsx
// Renders the actions panel (right side of the modal).
'use client';

import { useState } from 'react';
import { FilePicker, CommentField, ActionButtons, ActionBtn, DelayForm } from './TicketModalParts';
import {
  updateTicketStatus, assignTicket, blockTicket, unblockTicket,
  resolveTicket, submitDelayJustification,
  uploadActionAttachments, snapshotMaxHistoryId,
  sendResolutionEmail,
} from '../lib/apex-api';

type ActionMode = 'none' | 'assign_developer' | 'assign_functional' | 'block' | 'unblock' | 'resolve' | 'delay';

interface Props {
  ticket: any;
  user: any;
  allStaff: { username: string; display_name: string; role?: string }[];
  isDelayed: boolean;
  colors: any;
  showToast: (msg: string, type: 'success' | 'error') => void;
  onSuccess: () => void;
}

// ── SVG icons ─────────────────────────────────────────────────────────────────
const IconPlay = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
    <polygon points="5 3 19 12 5 21 5 3"/>
  </svg>
);
const IconCode = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polyline points="16 18 22 12 16 6"/>
    <polyline points="8 6 2 12 8 18"/>
  </svg>
);
const IconBan = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10"/>
    <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
  </svg>
);
const IconTarget = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10"/>
    <circle cx="12" cy="12" r="6"/>
    <circle cx="12" cy="12" r="2"/>
  </svg>
);
const IconUnlock = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
    <path d="M7 11V7a5 5 0 0 1 9.9-1"/>
  </svg>
);
const IconCheck = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
);
const IconClock = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
  </svg>
);
const IconUsers = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
    <circle cx="9" cy="7" r="4"/>
    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
    <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
  </svg>
);

export default function TicketActionArea({
  ticket, user, allStaff, isDelayed, colors, showToast, onSuccess,
}: Props) {
  const isManager    = user?.role === 'MANAGER';
  const isFunctional = user?.role === 'FUNCTIONAL';
  const canUnblock   =
    ticket.status === 'BLOCKED' &&
    ticket.blocked_by?.toLowerCase() === user?.username?.toLowerCase();

  const needsDelayJustification =
    isDelayed &&
    !ticket.delay_justification &&
    !['RESOLVED', 'CLOSED'].includes(ticket.status);


  // ── Manager: view-only ────────────────────────────────────────────────────
  // if (isManager) {
  //   return (
  //     <div className="flex flex-col items-center gap-3 py-4">
  //       <div className="w-10 h-10 rounded-xl flex items-center justify-center"
  //         style={{ background: 'rgba(100,181,246,0.10)' }}>
  //         <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
  //              stroke="#64B5F6" strokeWidth="2">
  //           <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
  //           <circle cx="12" cy="12" r="3"/>
  //         </svg>
  //       </div>
  //       <p className="text-sm font-500 text-center"
  //          style={{ color: '#90CAF9', fontFamily: 'Syne, sans-serif' }}>
  //         View Only
  //       </p>
  //       <p className="text-xs text-center" style={{ color: colors.textMuted ?? '#94A3B8' }}>
  //         Managers can monitor tickets but cannot perform actions on them.
  //       </p>
  //     </div>
  //   );
  // }

  const [mode, setMode]                   = useState<ActionMode>('none');
  const [submitting, setSubmitting]       = useState(false);
  const [formError, setFormError]         = useState('');
  const [comment, setComment]             = useState('');
  const [assignee, setAssignee]           = useState('');
  const [blockedReason, setBlockedReason] = useState('');
  const [resolution, setResolution]       = useState('');
  const [justification, setJustification] = useState('');
  const [revisedDate, setRevisedDate]     = useState('');
  const [actionFiles, setActionFiles]     = useState<File[]>([]);

  const reset = () => {
    setMode('none');
    setComment(''); setAssignee(''); setBlockedReason('');
    setResolution(''); setJustification(''); setRevisedDate('');
    setActionFiles([]); setFormError('');
  };

  const tryUpload = async (prevMaxHistoryId: number) => {
    if (actionFiles.length === 0) return;
    const { failed } = await uploadActionAttachments(
      ticket.ticket_id, actionFiles, user.username, prevMaxHistoryId,
    );
    if (failed > 0) {
      showToast(`Action saved, but ${failed} file(s) failed to upload.`, 'error');
    }
  };

  const handleMarkInProgress = async () => {
    setSubmitting(true);
    try {
      await updateTicketStatus(ticket.ticket_id, {
        new_status: 'IN_PROGRESS', action_by: user.username,
        comment: 'Marked as In Progress.',
      });
      showToast('Ticket is now In Progress.', 'success');
      onSuccess();
    } catch {
      showToast('Failed to update status.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = async () => {
    setSubmitting(true);
    try {
      await updateTicketStatus(ticket.ticket_id, {
        new_status: 'CLOSED', action_by: user.username,
        comment: 'Closed by creator.',
      });
      showToast('Ticket closed.', 'success');
      onSuccess();
    } catch {
      showToast('Failed to close ticket.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelaySubmit = async () => {
    setSubmitting(true);
    setFormError('');
    try {
      if (!justification.trim() || !revisedDate) {
        setFormError('Both justification and revised date are required.');
        setSubmitting(false);
        return;
      }
      const prevMaxHistoryId = await snapshotMaxHistoryId(ticket.ticket_id);
      await submitDelayJustification(ticket.ticket_id, {
        justification,
        revised_date: revisedDate,
        action_by: user.username,
      });
      await tryUpload(prevMaxHistoryId);
      showToast('Delay justification submitted.', 'success');
      reset();
      onSuccess();
    } catch {
      showToast('Action failed. Please try again.', 'error');
      setFormError('An error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setFormError('');
    try {
      const by = user.username;
      const prevMaxHistoryId = await snapshotMaxHistoryId(ticket.ticket_id);

      switch (mode) {
        case 'assign_developer':
          if (!assignee) {
            setFormError('Select an assignee.');
            setSubmitting(false);
            return;
          }
          await assignTicket(ticket.ticket_id, {
            assignee,
            action_by: by,
            comment: comment.trim() || 'Reassigned.',
          });
          break;

        case 'assign_functional':
          if (!assignee) {
            setFormError('Select an assignee.');
            setSubmitting(false);
            return;
          }
          await assignTicket(ticket.ticket_id, {
            assignee,
            action_by: by,
            comment: comment.trim() || 'Reassigned to functional.',
          });
          break;

        case 'block':
          if (!blockedReason.trim()) {
            setFormError('Block reason is required.');
            setSubmitting(false);
            return;
          }
          await blockTicket(ticket.ticket_id, {
            blocked_by: by,
            blocked_reason: blockedReason,
            comment: comment.trim() || blockedReason,
          });
          break;

        case 'unblock':
          await unblockTicket(ticket.ticket_id, {
            action_by: by,
            comment: comment.trim() || 'Unblocked.',
          });
          break;

        case 'resolve': {
          if (!resolution.trim()) {
            setFormError('Resolution description is required.');
            setSubmitting(false);
            return;
          }

          // 1. Resolve the ticket in APEX
          await resolveTicket(ticket.ticket_id, {
            resolution,
            action_by: by,
            comment: comment.trim() || resolution,
          });

          // 2. Upload any attached files — must complete BEFORE the email
          //    is sent so the route can find them via APEX attachments API.
          await tryUpload(prevMaxHistoryId);

          // 3. Fire resolution notification email (non-blocking on failure)
          const emailResult = await sendResolutionEmail({
            ticket_id:        ticket.ticket_id,   // enables attachment lookup
            ticket_no:        ticket.ticket_no,
            title:            ticket.title,
            issue_type:       ticket.issue_type_name,
            application_name: ticket.application_name,
            priority:         ticket.priority,
            description:      ticket.description,
            sla_deadline:     ticket.sla_deadline,
            resolution,
            resolved_by:      by,
            created_by:       ticket.created_by,
          });

          if (!emailResult.success) {
            console.warn('[sendResolutionEmail] failed:', emailResult.error);
            showToast('Ticket resolved, but notification email failed to send.', 'error');
          } else {
            const attachNote =
              emailResult.attachments && emailResult.attachments > 0
                ? ` with ${emailResult.attachments} attachment(s)`
                : '';
            showToast(
              `Ticket resolved and creator notified by email${attachNote}.`,
              'success',
            );
          }

          reset();
          onSuccess();
          return; // early return — toast already shown above
        }

        case 'delay':
          if (!justification.trim() || !revisedDate) {
            setFormError('Both justification and revised date are required.');
            setSubmitting(false);
            return;
          }
          await submitDelayJustification(ticket.ticket_id, {
            justification,
            revised_date: revisedDate,
            action_by: by,
          });
          break;
      }

      await tryUpload(prevMaxHistoryId);
      showToast('Action completed successfully.', 'success');
      reset();
      onSuccess();
    } catch {
      showToast('Action failed. Please try again.', 'error');
      setFormError('An error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Forced delay form ─────────────────────────────────────────────────────
  if (needsDelayJustification) {
    return (
      <DelayForm
        justification={justification} setJustification={setJustification}
        revisedDate={revisedDate}       setRevisedDate={setRevisedDate}
        formError={formError}           submitting={submitting}
        colors={colors}                 onSubmit={handleDelaySubmit}
      />
    );
  }

  if (mode === 'delay') {
    return (
      <DelayForm
        justification={justification} setJustification={setJustification}
        revisedDate={revisedDate}       setRevisedDate={setRevisedDate}
        formError={formError}           submitting={submitting}
        colors={colors}                 onSubmit={handleDelaySubmit}
        onCancel={reset}
      />
    );
  }

  const developerStaff   = allStaff.filter((s) => (s as any).role === 'DEVELOPER');
  const functionalStaff  = allStaff.filter(
    (s) => ((s as any).role === 'FUNCTIONAL' || (s as any).role === 'MANAGER') && s.username.toLowerCase() !== user?.username?.toLowerCase()
  );

  const delayedBanner =
    isDelayed && ticket.delay_justification ? (
      <div className="flex items-start gap-2 p-3 rounded-xl border border-[#FF9800]/30 bg-[#FF9800]/8 mb-3">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
             stroke="#FF9800" strokeWidth="2" className="shrink-0 mt-0.5">
          <circle cx="12" cy="12" r="10"/>
          <polyline points="12 6 12 12 16 14"/>
        </svg>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-[#FFB74D] font-500">This ticket is delayed.</p>
          {ticket.revised_completion_date && (
            <p className="text-[10px] text-[#FF9800] mt-0.5 opacity-80">
              Revised deadline: {ticket.revised_completion_date}
            </p>
          )}
        </div>
      </div>
    ) : null;

  // ── Shared assign_functional form ─────────────────────────────────────────
  if (mode === 'assign_functional')
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 p-2.5 rounded-xl border border-[#CE93D8]/20 bg-[#CE93D8]/5">
          <IconUsers />
          <p className="text-xs" style={{ color: '#CE93D8' }}>
            Reassign this ticket to another functional user.
          </p>
        </div>
        {functionalStaff.length === 0 ? (
          <p className="text-xs text-center py-2" style={{ color: colors.textMuted }}>
            No other functional users available.
          </p>
        ) : (
          <AssigneeSelect
            allStaff={functionalStaff} assignee={assignee}
            setAssignee={setAssignee} colors={colors} label="Assign Functional"
          />
        )}
        <CommentField comment={comment} setComment={setComment} colors={colors} optional />
        <FilePicker files={actionFiles} setFiles={setActionFiles} colors={colors} />
        {formError && <p className="text-xs text-[#EF5350]">{formError}</p>}
        <ActionButtons onCancel={reset} onSubmit={handleSubmit}
                       submitting={submitting} colors={colors} />
      </div>
    );

  // ── PENDING ───────────────────────────────────────────────────────────────
  if (ticket.status === 'PENDING') {
    if (mode === 'none')
      return (
        <>
          {delayedBanner}
          <div className="grid grid-cols-2 gap-3">
            {!isFunctional && (
              <ActionBtn
                label="Mark In Progress" icon={<IconPlay />}
                onClick={handleMarkInProgress} colors={colors}
                success disabled={submitting} wide
              />
            )}
            {(isFunctional || isManager) && (
              <>
                <ActionBtn
                  label="Mark In Progress" icon={<IconPlay />}
                  onClick={handleMarkInProgress} colors={colors}
                  success disabled={submitting}
                />
                <ActionBtn
                  label="Assign Developer" icon={<IconCode />}
                  onClick={() => setMode('assign_developer')} colors={colors}
                />
                <ActionBtn
                  label="Assign Functional" icon={<IconUsers />}
                  onClick={() => setMode('assign_functional')} colors={colors}
                  wide
                />
              </>
            )}
          </div>
        </>
      );

    if (mode === 'assign_developer')
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2 p-2.5 rounded-xl border border-[#64B5F6]/20 bg-[#64B5F6]/5">
            <IconCode />
            <p className="text-xs" style={{ color: '#64B5F6' }}>
              Assigning to a developer will escalate this ticket to them.
            </p>
          </div>
          {developerStaff.length === 0 ? (
            <p className="text-xs text-center py-2" style={{ color: colors.textMuted }}>
              No developers available.
            </p>
          ) : (
            <AssigneeSelect
              allStaff={developerStaff} assignee={assignee}
              setAssignee={setAssignee} colors={colors} label="Assign Developer"
            />
          )}
          <CommentField comment={comment} setComment={setComment} colors={colors} optional />
          <FilePicker files={actionFiles} setFiles={setActionFiles} colors={colors} />
          {formError && <p className="text-xs text-[#EF5350]">{formError}</p>}
          <ActionButtons onCancel={reset} onSubmit={handleSubmit}
                         submitting={submitting} colors={colors} />
        </div>
      );
  }

  // ── IN_PROGRESS ───────────────────────────────────────────────────────────
  if (ticket.status === 'IN_PROGRESS') {
    if (mode === 'none')
      return (
        <>
          {delayedBanner}
          <div className="grid grid-cols-2 gap-3">
            {(isFunctional || isManager)  && (
              <>
                <ActionBtn
                  label="Assign Developer" icon={<IconCode />}
                  onClick={() => setMode('assign_developer')} colors={colors}
                />
                <ActionBtn
                  label="Assign Functional" icon={<IconUsers />}
                  onClick={() => setMode('assign_functional')} colors={colors}
                />
              </>
            )}
            <ActionBtn
              label="Block" icon={<IconBan />}
              onClick={() => setMode('block')} colors={colors} danger
            />
            <ActionBtn
              label="Resolve" icon={<IconTarget />}
              onClick={() => setMode('resolve')} colors={colors}
              success wide={!isFunctional}
            />
            {isDelayed && ticket.delay_justification && (
              <ActionBtn
                label="Update Delay" icon={<IconClock />}
                onClick={() => setMode('delay')} colors={colors} wide
              />
            )}
          </div>
        </>
      );

    if (mode === 'assign_developer')
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2 p-2.5 rounded-xl border border-[#64B5F6]/20 bg-[#64B5F6]/5">
            <IconCode />
            <p className="text-xs" style={{ color: '#64B5F6' }}>
              Reassign this ticket to a developer.
            </p>
          </div>
          {developerStaff.length === 0 ? (
            <p className="text-xs text-center py-2" style={{ color: colors.textMuted }}>
              No developers available.
            </p>
          ) : (
            <AssigneeSelect
              allStaff={developerStaff} assignee={assignee}
              setAssignee={setAssignee} colors={colors} label="Assign Developer"
            />
          )}
          <CommentField comment={comment} setComment={setComment} colors={colors} optional />
          <FilePicker files={actionFiles} setFiles={setActionFiles} colors={colors} />
          {formError && <p className="text-xs text-[#EF5350]">{formError}</p>}
          <ActionButtons onCancel={reset} onSubmit={handleSubmit}
                         submitting={submitting} colors={colors} />
        </div>
      );

    if (mode === 'block')
      return (
        <div className="space-y-3">
          <div>
            <label className={`block text-xs uppercase tracking-wider ${colors.textMuted} mb-1`}>
              Block Reason <span className="text-[#EF5350]">*</span>
            </label>
            <textarea
              value={blockedReason} onChange={(e) => setBlockedReason(e.target.value)}
              rows={2} placeholder="Why is this ticket being blocked?"
              className={`w-full px-3 py-2 rounded-xl border ${colors.inputBorder} ${colors.inputBg} ${colors.inputText} ${colors.inputPlaceholder} text-sm resize-none`}
            />
          </div>
          <CommentField comment={comment} setComment={setComment} colors={colors} optional />
          <FilePicker files={actionFiles} setFiles={setActionFiles} colors={colors} />
          {formError && <p className="text-xs text-[#EF5350]">{formError}</p>}
          <ActionButtons
            onCancel={reset} onSubmit={handleSubmit}
            submitting={submitting} dangerLabel="Block Ticket" colors={colors}
          />
        </div>
      );

    if (mode === 'resolve')
      return (
        <div className="space-y-3">
          <div>
            <label className={`block text-xs uppercase tracking-wider ${colors.textMuted} mb-1`}>
              Resolution <span className="text-[#EF5350]">*</span>
            </label>
            <textarea
              value={resolution} onChange={(e) => setResolution(e.target.value)}
              rows={2} placeholder="Describe how this was resolved..."
              className={`w-full px-3 py-2 rounded-xl border ${colors.inputBorder} ${colors.inputBg} ${colors.inputText} ${colors.inputPlaceholder} text-sm resize-none`}
            />
          </div>
          <CommentField comment={comment} setComment={setComment} colors={colors} optional />
          <FilePicker files={actionFiles} setFiles={setActionFiles} colors={colors} />
          {formError && <p className="text-xs text-[#EF5350]">{formError}</p>}
          <ActionButtons
            onCancel={reset} onSubmit={handleSubmit}
            submitting={submitting} successLabel="Mark Resolved" colors={colors}
          />
        </div>
      );
  }

  // ── BLOCKED ───────────────────────────────────────────────────────────────
  if (ticket.status === 'BLOCKED') {
    if (!canUnblock)
      return (
        <p className={`text-sm ${colors.textMuted} text-center py-3`}>
          Only the blocker can unblock this ticket.
        </p>
      );

    if (mode === 'none')
      return (
        <div className="grid grid-cols-1 gap-3">
          <ActionBtn
            label="Unblock Ticket" icon={<IconUnlock />}
            onClick={() => setMode('unblock')} colors={colors} success wide
          />
        </div>
      );

    if (mode === 'unblock')
      return (
        <div className="space-y-3">
          <p className={`text-sm ${colors.textSecondary}`}>
            This will restore the ticket to its previous status.
          </p>
          <CommentField comment={comment} setComment={setComment} colors={colors} optional />
          <FilePicker files={actionFiles} setFiles={setActionFiles} colors={colors} />
          {formError && <p className="text-xs text-[#EF5350]">{formError}</p>}
          <ActionButtons
            onCancel={reset} onSubmit={handleSubmit}
            submitting={submitting} successLabel="Unblock Ticket" colors={colors}
          />
        </div>
      );
  }

  // ── RESOLVED / CLOSED ─────────────────────────────────────────────────────
  if (['RESOLVED', 'CLOSED'].includes(ticket.status)) {
    const canClose =
      ticket.status === 'RESOLVED' &&
      ticket.created_by?.toLowerCase() === user?.username?.toLowerCase();

    if (canClose)
      return (
        <button
          type="button" onClick={handleClose} disabled={submitting}
          className="w-full py-3 rounded-xl font-700 text-sm text-white flex items-center justify-center gap-2"
          style={{
            background: 'linear-gradient(135deg, #4CAF50, #81C784)',
            opacity: submitting ? 0.7 : 1,
            fontFamily: 'Syne, sans-serif',
          }}
        >
          <IconCheck />
          {submitting ? 'Closing...' : 'Close Ticket'}
        </button>
      );

    return (
      <p className={`text-sm ${colors.textMuted} text-center py-3`}>
        This ticket is {ticket.status.toLowerCase()} &mdash; no further actions available.
      </p>
    );
  }

  return null;
}

// ── Inline helper ─────────────────────────────────────────────────────────────
function AssigneeSelect({
  allStaff, assignee, setAssignee, colors, label,
}: {
  allStaff: { username: string; display_name: string; role?: string }[];
  assignee: string;
  setAssignee: (v: string) => void;
  colors: any;
  label?: string;
}) {
  return (
    <div>
      <label className={`block text-xs uppercase tracking-wider ${colors.textMuted} mb-1`}>
        {label ?? 'Assign To'}
      </label>
      <select
        value={assignee} onChange={(e) => setAssignee(e.target.value)}
        className={`w-full px-3 py-2.5 rounded-xl border ${colors.inputBorder} ${colors.inputBg} ${colors.inputText} text-sm`}
      >
        <option value="">Select staff...</option>
        {allStaff.map((s) => (
          <option key={s.username} value={s.username}>
            {s.display_name} ({s.username}){s.role ? ` · ${s.role}` : ''}
          </option>
        ))}
      </select>
    </div>
  );
}