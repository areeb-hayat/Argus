// argus/app/api/email/send-resolution/route.ts
// POST — called from TicketActionArea after resolveTicket() succeeds.
//
// Body (JSON):
// {
//   ticket_id:        number,   ← needed to look up attachments
//   ticket_no:        string,
//   title:            string,
//   issue_type:       string,
//   application_name: string,
//   priority:         string,
//   description:      string,
//   sla_deadline:     string,
//   resolution:       string,
//   resolved_by:      string,   ← APEX username of the resolver
//   created_by:       string,   ← APEX username of the ticket creator
//   resolved_on:      string,
// }

import { NextRequest, NextResponse } from 'next/server';
import { sendMail, MailAttachment } from '@/app/lib/mailer';
import {
  buildResolutionEmail,
  TicketEmailData,
} from '@/app/lib/email-templates';

const APEX_BASE = () => process.env.APEX_BASE_URL!.replace(/\/$/, '');

// ── Fetch a single user from APEX ─────────────────────────────────────────────
async function fetchUser(
  username: string,
): Promise<{ full_name: string; email: string }> {
  const url = `${APEX_BASE()}/user?username=${encodeURIComponent(
    username.toUpperCase(),
  )}`;

  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(
      `User lookup failed for "${username}": HTTP ${res.status}`,
    );
  }

  const json   = await res.json();
  const record = json?.items?.[0] ?? json;

  if (!record?.email) {
    throw new Error(`No email found for username "${username}"`);
  }

  return {
    full_name: record.full_name ?? username,
    email:     record.email,
  };
}

// ── Fetch attachments for a ticket, filtered to ACTION context ────────────────
// Returns an empty array on any failure so the email still sends.
async function fetchActionAttachments(
  ticketId: number,
): Promise<{ attachment_id: number; file_name: string; mime_type: string }[]> {
  try {
    const url = `${APEX_BASE()}/attachments/?ticket_id=${ticketId}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });

    if (!res.ok) return [];

    const json  = await res.json();
    const items: any[] = json?.items ?? (Array.isArray(json) ? json : []);

    // Only include attachments that belong to a resolve/action history entry.
    // The APEX REST endpoint returns all attachments for the ticket; we filter
    // to those with attachment_context = 'ACTION' to avoid attaching ticket
    // creation screenshots, etc.
    return items
      .filter(
        (a) =>
          (a.attachment_context ?? '').toUpperCase() === 'ACTION' &&
          a.attachment_id &&
          a.file_name,
      )
      .map((a) => ({
        attachment_id: Number(a.attachment_id),
        file_name:     String(a.file_name),
        mime_type:     String(a.mime_type ?? 'application/octet-stream'),
      }));
  } catch {
    return [];
  }
}

// ── Download a single attachment binary from APEX ────────────────────────────
// Returns null on failure — callers skip rather than throw.
async function downloadAttachment(
  attachmentId: number,
): Promise<Buffer | null> {
  try {
    const url = `${APEX_BASE()}/attachments/${attachmentId}/file`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch {
    return null;
  }
}

// ── POST handler ──────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const {
      ticket_id,
      ticket_no,
      title,
      issue_type,
      application_name,
      priority,
      description,
      sla_deadline,
      resolution,
      resolved_by,
      created_by,
      resolved_on,
    } = body;

    if (!ticket_no || !resolved_by || !created_by) {
      return NextResponse.json(
        { error: 'ticket_no, resolved_by, and created_by are required.' },
        { status: 400 },
      );
    }

    // ── 1. Resolve user details ──────────────────────────────────────────────
    const [assigneeUser, creatorUser] = await Promise.all([
      fetchUser(resolved_by),
      fetchUser(created_by),
    ]);

    // ── 2. Fetch resolution attachments (best-effort) ────────────────────────
    let nodemailerAttachments: MailAttachment[] = [];
    let attachmentNames: string[] = [];

    if (ticket_id) {
      const apexAttachments = await fetchActionAttachments(Number(ticket_id));

      if (apexAttachments.length > 0) {
        // Download binaries in parallel, drop any that fail
        const downloaded = await Promise.all(
          apexAttachments.map(async (a): Promise<MailAttachment | null> => {
            const buffer = await downloadAttachment(a.attachment_id);
            if (!buffer) return null;
            return {
              filename:    a.file_name,
              content:     buffer,
              contentType: a.mime_type,
            };
          }),
        );

        // Cast is safe: we immediately filter out nulls
        nodemailerAttachments = downloaded.filter(Boolean) as MailAttachment[];

        // Names for the in-email list (only those successfully downloaded)
        attachmentNames = nodemailerAttachments.map((a) => a.filename);
      }
    }

    // ── 3. Build email HTML ──────────────────────────────────────────────────
    const emailData: TicketEmailData = {
      ticketNo:        ticket_no,
      title:           title            ?? '',
      issueType:       issue_type       ?? '',
      applicationName: application_name ?? '',
      priority:        priority         ?? '',
      status:          'RESOLVED',
      description:     description      ?? '',
      slaDeadline:     sla_deadline     ?? '',
      assigneeName:    assigneeUser.full_name,
      assigneeEmail:   assigneeUser.email,
      creatorName:     creatorUser.full_name,
      creatorEmail:    creatorUser.email,
      resolution:      resolution       ?? '',
      resolvedBy:      assigneeUser.full_name,
      resolvedOn:      resolved_on ?? new Date().toLocaleString('en-PK', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true,
      }),
      attachmentNames,
    };

    const html = buildResolutionEmail(emailData);

    // ── 4. Send ──────────────────────────────────────────────────────────────
    await sendMail({
      to:          creatorUser.email,
      cc:          assigneeUser.email,
      subject:     `[Argus] Ticket Resolved: ${ticket_no} \u2014 ${title}`,
      html,
      attachments: nodemailerAttachments,
    });

    return NextResponse.json({
      success:     true,
      attachments: attachmentNames.length,
    });
  } catch (err: any) {
    console.error('[send-resolution]', err);
    return NextResponse.json(
      { error: err?.message ?? 'Failed to send resolution email.' },
      { status: 500 },
    );
  }
}