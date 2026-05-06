// argus/app/lib/apex-api.ts
// All calls go through /api/apex/* (Next.js server-side proxy).

async function apexFetch(path: string, options?: RequestInit) {
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  const proxyUrl  = `/api/apex/${cleanPath}`;

  const res = await fetch(proxyUrl, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`APEX API error ${res.status}: ${text}`);
  }

  return res.json();
}

// ── IT Staff ──────────────────────────────────────────────────────────────────
export async function getStaffByUsername(username: string) {
  return apexFetch(`it_staff/?username=${encodeURIComponent(username)}`);
}

export async function getAllStaff() {
  return apexFetch(`it_staff/?is_active=Y`);
}

// ── User lookup ───────────────────────────────────────────────────────────────
export async function getUserByUsername(username: string): Promise<{
  username: string;
  full_name: string;
  email: string;
}> {
  const data = await apexFetch(`user?username=${encodeURIComponent(username.toUpperCase())}`);
  const record = data?.items?.[0] ?? data;
  return {
    username:  record.username  ?? username.toUpperCase(),
    full_name: record.full_name ?? username,
    email:     record.email     ?? '',
  };
}

// ── Tickets ───────────────────────────────────────────────────────────────────
export async function getTickets(params?: {
  status?: string; priority?: string; assignee?: string; q?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.status)   qs.set('status',   params.status);
  if (params?.priority) qs.set('priority', params.priority);
  if (params?.assignee) qs.set('assignee', params.assignee);
  if (params?.q)        qs.set('q',        params.q);
  const query = qs.toString();
  return apexFetch(`tickets/${query ? `?${query}` : ''}`);
}

export async function getTicket(id: number) {
  return apexFetch(`tickets/${id}`);
}

export async function getTicketHistory(id: number) {
  return apexFetch(`tickets/${id}/history`);
}

export async function updateTicketStatus(
  id: number,
  payload: { new_status: string; action_by: string; comment: string },
) {
  return apexFetch(`tickets/${id}/status`, {
    method: 'POST', body: JSON.stringify(payload),
  });
}

export async function assignTicket(
  id: number,
  payload: { assignee: string; action_by: string; comment: string },
) {
  return apexFetch(`tickets/${id}/assign`, {
    method: 'POST', body: JSON.stringify(payload),
  });
}

export async function blockTicket(
  id: number,
  payload: { blocked_by: string; blocked_reason: string; comment: string },
) {
  return apexFetch(`tickets/${id}/block`, {
    method: 'POST', body: JSON.stringify(payload),
  });
}

export async function unblockTicket(
  id: number,
  payload: { action_by: string; comment: string },
) {
  return apexFetch(`tickets/${id}/unblock`, {
    method: 'POST', body: JSON.stringify(payload),
  });
}

export async function resolveTicket(
  id: number,
  payload: { resolution: string; action_by: string; comment: string },
) {
  return apexFetch(`tickets/${id}/resolve`, {
    method: 'POST', body: JSON.stringify(payload),
  });
}

export async function submitDelayJustification(
  id: number,
  payload: { justification: string; revised_date: string; action_by: string },
) {
  return apexFetch(`tickets/${id}/delay_justification`, {
    method: 'POST', body: JSON.stringify(payload),
  });
}

// ── Manager Stats ─────────────────────────────────────────────────────────────
export async function getManagerStats() {
  return apexFetch(`manager/stats`);
}

// ── Attachments ───────────────────────────────────────────────────────────────
export async function getAttachments(ticketId: number) {
  return apexFetch(`attachments/?ticket_id=${ticketId}`);
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = () => resolve((reader.result as string).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function snapshotMaxHistoryId(ticketId: number): Promise<number> {
  try {
    const hist = await getTicketHistory(ticketId);
    const items: any[] = hist?.items ?? [];
    if (items.length === 0) return 0;
    return items.reduce(
      (maxId, item) => Math.max(maxId, Number(item.history_id)),
      0,
    );
  } catch {
    return 0;
  }
}

export async function uploadActionAttachments(
  ticketId: number,
  files: File[],
  uploadedBy: string,
  prevMaxHistoryId: number,
): Promise<{ uploaded: number; failed: number }> {
  if (files.length === 0) return { uploaded: 0, failed: 0 };

  let historyId: number | null = null;
  try {
    const hist = await getTicketHistory(ticketId);
    const items: any[] = hist?.items ?? [];
    const newItems = items.filter(
      (item) => Number(item.history_id) > prevMaxHistoryId,
    );
    if (newItems.length > 0) {
      historyId = newItems.reduce(
        (maxId, item) => Math.max(maxId, Number(item.history_id)),
        -Infinity,
      );
    }
  } catch {
    // history fetch failed — attach without history link
  }

  let uploaded = 0;
  let failed   = 0;

  for (const file of files) {
    try {
      const b64 = await fileToBase64(file);
      await apexFetch('attachments/', {
        method: 'POST',
        body: JSON.stringify({
          ticket_id:          ticketId,
          history_id:         historyId,
          attachment_context: 'ACTION',
          uploaded_by:        uploadedBy,
          file_name:          file.name,
          mime_type:          file.type || 'application/octet-stream',
          file_blob_b64:      b64,
        }),
      });
      uploaded++;
    } catch {
      failed++;
    }
  }

  return { uploaded, failed };
}

export function getAttachmentUrl(attachmentId: number) {
  return `/api/apex/attachments/${attachmentId}/file`;
}

// ── SLA Breach Check ──────────────────────────────────────────────────────────
export async function checkAndUpdateSLABreaches() {
  return apexFetch('check_deadline', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

// ── Resolution Email ──────────────────────────────────────────────────────────
/**
 * Fires the resolution notification email via the Next.js server-side route.
 * Call AFTER resolveTicket() and uploadActionAttachments() both succeed so
 * the server route can find the ACTION attachments when it queries APEX.
 *
 * ticket_id is now required so the route can fetch and attach any files that
 * were uploaded as part of this resolve action.
 */
export async function sendResolutionEmail(payload: {
  ticket_id:         number;   // ← required for attachment lookup
  ticket_no:         string;
  title:             string;
  issue_type?:       string;
  application_name?: string;
  priority?:         string;
  description?:      string;
  sla_deadline?:     string;
  resolution:        string;
  resolved_by:       string;
  created_by:        string;
  resolved_on?:      string;
}): Promise<{ success: boolean; attachments?: number; error?: string }> {
  try {
    const res = await fetch('/api/email/send-resolution', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        resolved_on: payload.resolved_on ?? new Date().toLocaleString('en-PK', {
          day: '2-digit', month: 'short', year: 'numeric',
          hour: '2-digit', minute: '2-digit', hour12: true,
        }),
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      return { success: false, error: text };
    }
    return await res.json();
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}
// ── Delay Approver Config ─────────────────────────────────────────────────────
export async function getDelayApproverConfig() {
  return apexFetch('delay_approver_config/');
}

export async function setDelayApprover(payload: {
  approver_username: string;
  set_by: string;
}) {
  return apexFetch('delay_approver_config/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ── Pending Delay Requests ────────────────────────────────────────────────────
export async function getPendingDelayRequests() {
  return apexFetch('delay_justifications/?status=PENDING');
}

// ── Approve / Reject Delay Justification ──────────────────────────────────────
export async function approveDelayJustification(
  ticketId: number,
  payload: { approved_by: string; revised_date?: string },
) {
  return apexFetch(`tickets/${ticketId}/delay_justification/approve`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function rejectDelayJustification(
  ticketId: number,
  payload: { rejected_by: string; comment: string },
) {
  return apexFetch(`tickets/${ticketId}/delay_justification/reject`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}