// argus/app/components/TicketModalParts.tsx
// Sub-components used by TicketDetailModal — kept separate to stay under 400 lines.
'use client';

import { useRef } from 'react';

// ── File Picker ───────────────────────────────────────────────────────────────
export function FilePicker({ files, setFiles, colors }: {
  files: File[];
  setFiles: (f: File[]) => void;
  colors: any;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    setFiles([...files, ...picked]);
    if (inputRef.current) inputRef.current.value = '';
  };

  const remove = (idx: number) => setFiles(files.filter((_, i) => i !== idx));

  const fmt = (bytes: number) => {
    if (bytes < 1024)        return `${bytes} B`;
    if (bytes < 1_048_576)   return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1_048_576).toFixed(1)} MB`;
  };

  return (
    <div>
      <label className={`block text-xs uppercase tracking-wider ${colors.textMuted} mb-1.5`}>
        Attachments{' '}
        <span className="normal-case text-[10px] opacity-60">(optional)</span>
      </label>

      {files.length > 0 && (
        <div className="space-y-1 mb-2">
          {files.map((f, i) => (
            <div key={i} className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border ${colors.borderSubtle} text-xs`}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#64B5F6" strokeWidth="2">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
              </svg>
              <span className={`flex-1 truncate ${colors.textSecondary}`}>{f.name}</span>
              <span className={`shrink-0 ${colors.textMuted}`}>{fmt(f.size)}</span>
              <button type="button" onClick={() => remove(i)}
                className="text-[#EF5350] hover:opacity-70 font-bold leading-none ml-1">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      <button type="button" onClick={() => inputRef.current?.click()}
        className={`flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed ${colors.borderSubtle} ${colors.textMuted} hover:border-[#2196F3]/50 hover:text-[#64B5F6] transition-all text-xs w-full justify-center`}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
        {files.length === 0 ? 'Attach files' : 'Add more files'}
      </button>

      <input ref={inputRef} type="file" multiple className="hidden" onChange={handleAdd} />
    </div>
  );
}

// ── Comment Field ─────────────────────────────────────────────────────────────
export function CommentField({ comment, setComment, colors, optional }: {
  comment: string;
  setComment: (v: string) => void;
  colors: any;
  optional?: boolean;
}) {
  return (
    <div>
      <label className={`block text-xs uppercase tracking-wider ${colors.textMuted} mb-1`}>
        Comment{' '}
        {optional
          ? <span className="normal-case text-[10px] opacity-60">(optional)</span>
          : <span className="text-[#EF5350]">*</span>}
      </label>
      <textarea
        value={comment}
        onChange={e => setComment(e.target.value)}
        rows={2}
        placeholder="Add a comment..."
        className={`w-full px-3 py-2 rounded-xl border ${colors.inputBorder} ${colors.inputBg} ${colors.inputText} ${colors.inputPlaceholder} text-sm resize-none`}
      />
    </div>
  );
}

// ── Cancel + Submit Pair ──────────────────────────────────────────────────────
export function ActionButtons({ onCancel, onSubmit, submitting, dangerLabel, successLabel, colors }: {
  onCancel: () => void;
  onSubmit: () => void;
  submitting: boolean;
  dangerLabel?: string;
  successLabel?: string;
  colors: any;
}) {
  const bg = dangerLabel
    ? 'linear-gradient(135deg, #F44336, #EF9A9A)'
    : successLabel
      ? 'linear-gradient(135deg, #4CAF50, #81C784)'
      : 'linear-gradient(135deg, #2196F3, #64B5F6)';

  return (
    <div className="flex gap-2 pt-1">
      <button
        type="button"
        onClick={onCancel}
        className={`flex-1 py-3 rounded-xl text-sm border ${colors.borderSubtle} ${colors.textMuted} transition-colors font-500`}>
        Cancel
      </button>
      <button
        type="button"
        onClick={onSubmit}
        disabled={submitting}
        className="flex-1 py-3 rounded-xl text-sm text-white font-700 transition-opacity"
        style={{ background: bg, opacity: submitting ? 0.7 : 1, fontFamily: 'Syne, sans-serif' }}>
        {submitting ? 'Saving...' : (dangerLabel ?? successLabel ?? 'Save')}
      </button>
    </div>
  );
}

// ── Single Action Button (chooser grid) ───────────────────────────────────────
export function ActionBtn({ label, icon, onClick, colors, danger, success, disabled, wide }: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  colors: any;
  danger?: boolean;
  success?: boolean;
  disabled?: boolean;
  wide?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl border text-sm font-600 transition-all duration-200 ${wide ? 'col-span-2' : ''} ${
        danger
          ? 'border-[#F44336]/30 text-[#EF9A9A] hover:bg-[#F44336]/10'
          : success
            ? 'border-[#4CAF50]/30 text-[#4CAF50] hover:bg-[#4CAF50]/10'
            : `${colors.borderSubtle} ${colors.textSecondary} hover:border-[#2196F3]/30 hover:text-[#64B5F6]`
      }`}
      style={{ opacity: disabled ? 0.5 : 1, fontFamily: 'Syne, sans-serif' }}>
      <span className="flex items-center">{icon}</span>
      {label}
    </button>
  );
}

// ── Delay Justification Form ──────────────────────────────────────────────────
export function DelayForm({ justification, setJustification, revisedDate, setRevisedDate,
  formError, submitting, colors, onSubmit, onCancel }: {
  justification: string; setJustification: (v: string) => void;
  revisedDate: string;   setRevisedDate: (v: string) => void;
  formError: string;     submitting: boolean;
  colors: any;           onSubmit: () => void;
  onCancel?: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2 p-3 rounded-xl border border-[#FF9800]/30 bg-[#FF9800]/8">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#FF9800" strokeWidth="2" className="shrink-0 mt-0.5">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
        <p className="text-xs text-[#FFB74D]">
          Provide a reason for the delay and an updated completion date. Work can continue normally after submission.
        </p>
      </div>

      <div>
        <label className={`block text-xs uppercase tracking-wider ${colors.textMuted} mb-1`}>
          Justification <span className="text-[#EF5350]">*</span>
        </label>
        <textarea
          value={justification}
          onChange={e => setJustification(e.target.value)}
          rows={3}
          placeholder="Explain the reason for the delay..."
          className={`w-full px-3 py-2 rounded-xl border ${colors.inputBorder} ${colors.inputBg} ${colors.inputText} ${colors.inputPlaceholder} text-sm resize-none`}
        />
      </div>

      <div>
        <label className={`block text-xs uppercase tracking-wider ${colors.textMuted} mb-1`}>
          Revised Completion Date <span className="text-[#EF5350]">*</span>
        </label>
        <input
          type="date"
          value={revisedDate}
          onChange={e => setRevisedDate(e.target.value)}
          className={`w-full px-3 py-2 rounded-xl border ${colors.inputBorder} ${colors.inputBg} ${colors.inputText} text-sm`}
        />
      </div>

      {formError && <p className="text-xs text-[#EF5350]">{formError}</p>}

      <div className="flex gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className={`flex-1 py-3 rounded-xl text-sm border ${colors.borderSubtle} ${colors.textMuted} transition-colors font-500`}>
            Cancel
          </button>
        )}
        <button
          type="button"
          onClick={onSubmit}
          disabled={submitting}
          className={`py-3 rounded-xl text-sm text-white font-700 ${onCancel ? 'flex-1' : 'w-full'}`}
          style={{ background: 'linear-gradient(135deg, #FF9800, #FFB74D)', opacity: submitting ? 0.7 : 1, fontFamily: 'Syne, sans-serif' }}>
          {submitting ? 'Submitting...' : 'Submit Justification'}
        </button>
      </div>
    </div>
  );
}

// ── Timeline Entry ─────────────────────────────────────────────────────────────
export function TimelineEntry({ h, attachments, rowBg, colors, theme, getAttachmentUrl }: {
  h: any;
  attachments: any[];
  rowBg: string;
  colors: any;
  theme?: string;
  getAttachmentUrl: (id: number) => string;
}) {
  const entryAttachments = attachments.filter(a => {
    if (a.history_id != null) {
      return Number(a.history_id) === Number(h.history_id);
    }
    return h.action_type === 'TICKET_CREATED' && a.attachment_context === 'CREATION';
  });
  const dotColor = actionTypeColor(h.action_type);

  const secondaryText = theme === 'dark' ? '#CBD5E1' : '#1E293B';
  const mutedText     = theme === 'dark' ? '#94A3B8' : '#475569';
  const primaryText   = theme === 'dark' ? '#E2E8F0' : '#0F172A';

  return (
    <div className="relative pl-5">
      <div
        className="absolute left-0 top-1.5 w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0"
        style={{ background: dotColor, boxShadow: `0 0 6px ${dotColor}60` }}>
        <svg width="5" height="5" viewBox="0 0 24 24" fill="white"><circle cx="12" cy="12" r="6" /></svg>
      </div>

      <div className={`p-2.5 rounded-xl border ${colors.borderSubtle}`} style={{ background: rowBg }}>
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <span className="text-[11px] font-600 text-[#2196F3]" style={{ fontFamily: 'Syne, sans-serif' }}>
            {formatActionType(h.action_type)}
          </span>
          <span className="text-[10px] shrink-0" style={{ color: mutedText }}>{formatDate(h.action_date)}</span>
        </div>

        <p className="text-[10px]" style={{ color: secondaryText }}>by {h.action_by_display || h.action_by}</p>

        {h.comment_text && (
          <p className="text-xs mt-1" style={{ color: primaryText }}>{h.comment_text}</p>
        )}

        {(h.old_status || h.new_status) && (
          <div className="flex items-center gap-1 mt-1.5 flex-wrap">
            {h.old_status && (
              <span className="text-[10px] px-1.5 py-0.5 rounded"
                style={{ background: theme === 'dark' ? '#334155' : '#E2E8F0', color: theme === 'dark' ? '#94A3B8' : '#475569' }}>
                {h.old_status}
              </span>
            )}
            {h.old_status && h.new_status && (
              <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#64B5F6" strokeWidth="2">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            )}
            {h.new_status && (
              <span className="text-[10px] px-1.5 py-0.5 rounded"
                style={{ background: theme === 'dark' ? '#1E3A5F' : '#DBEAFE', color: theme === 'dark' ? '#64B5F6' : '#1D4ED8' }}>
                {h.new_status}
              </span>
            )}
          </div>
        )}

        {(h.assigned_from || h.assigned_to) && (
          <div className="flex items-center gap-1 mt-1.5 flex-wrap">
            {h.assigned_from && (
              <span className="text-[10px] px-1.5 py-0.5 rounded"
                style={{ background: theme === 'dark' ? '#334155' : '#E2E8F0', color: theme === 'dark' ? '#94A3B8' : '#475569' }}>
                {h.assigned_from}
              </span>
            )}
            <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#64B5F6" strokeWidth="2">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
            {h.assigned_to && (
              <span className="text-[10px] px-1.5 py-0.5 rounded"
                style={{ background: theme === 'dark' ? '#1E3A5F' : '#DBEAFE', color: theme === 'dark' ? '#64B5F6' : '#1D4ED8' }}>
                {h.assigned_to}
              </span>
            )}
          </div>
        )}

        {entryAttachments.length > 0 && (
          <div className="mt-2 space-y-1">
            {entryAttachments.map((a: any) => (
              <a
                key={a.attachment_id}
                href={getAttachmentUrl(a.attachment_id)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#2196F3]/10 border border-[#2196F3]/20 hover:border-[#2196F3]/50 transition-colors group">
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#64B5F6" strokeWidth="2">
                  <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                </svg>
                <span className="text-[10px] text-[#64B5F6] group-hover:text-[#90CAF9] truncate flex-1">{a.file_name}</span>
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#64B5F6" strokeWidth="2" className="shrink-0">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
                </svg>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function actionTypeColor(type: string): string {
  const map: Record<string, string> = {
    TICKET_CREATED: '#2196F3', STATUS_CHANGE: '#FF9800', REASSIGN: '#9C27B0',
    BLOCK: '#F44336', UNBLOCK: '#4CAF50', RESOLVE: '#4CAF50',
    CLOSED: '#9E9E9E', DELAY_JUSTIFICATION: '#FF9800', COMMENT: '#64B5F6',
  };
  return map[type] ?? '#64B5F6';
}

function formatActionType(type: string): string {
  return type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  } catch { return iso; }
}