// argus/app/lib/email-templates.ts
// Reusable HTML email builder — light-mode, Outlook-compatible (inline styles only).
// No emojis. No CSS classes that Outlook strips. Tables for layout. No CTA buttons.

export interface TicketEmailData {
  ticketNo: string;
  title: string;
  issueType: string;
  applicationName: string;
  priority: string;
  status: string;
  description: string;
  createdOn?: string;
  slaDeadline: string;
  assigneeName: string;
  assigneeEmail: string;
  creatorName: string;
  creatorEmail: string;
  resolution?: string;
  resolvedBy?: string;
  resolvedOn?: string;
  // File names of attachments included in the email (binaries sent by nodemailer)
  attachmentNames?: string[];
}

// ── Light-mode palette (mirrors ThemeContext lightColors) ──────────────────────
// background : #F9F7F4  card: #FFFFFF  border: #E0E0E0
// accent     : #2196F3  textPrimary: #2C3E50  textMuted: #78909C
// success    : #2E7D32 / #E8F5E9   warning: #E65100 / #FFF3E0
// ──────────────────────────────────────────────────────────────────────────────

function priorityStyle(priority: string): { bg: string; color: string; border: string } {
  switch ((priority ?? '').toUpperCase()) {
    case 'CRITICAL': return { bg: '#FFEBEE', color: '#B71C1C', border: '#EF9A9A' };
    case 'HIGH':     return { bg: '#FFF3E0', color: '#E65100', border: '#FFCC80' };
    case 'MEDIUM':   return { bg: '#E3F2FD', color: '#1565C0', border: '#90CAF9' };
    case 'LOW':      return { bg: '#E8F5E9', color: '#2E7D32', border: '#A5D6A7' };
    default:         return { bg: '#F5F5F5', color: '#546E7A', border: '#CFD8DC' };
  }
}

// ── Outer shell ───────────────────────────────────────────────────────────────
function htmlShell(
  accentColor: string,
  accentBg: string,
  headerLabel: string,
  headerTitle: string,
  previewText: string,
  body: string,
): string {
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<title>Argus ITSM &mdash; ${headerTitle}</title>
<!--[if mso]>
<noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
<![endif]-->
<style>
  body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}
  table,td{mso-table-lspace:0pt;mso-table-rspace:0pt;}
  img{-ms-interpolation-mode:bicubic;}
  body{margin:0!important;padding:0!important;background-color:#F0F4F8;}
  @media only screen and (max-width:620px){
    .wrapper{width:100%!important;}
    .content-cell{padding:20px 16px!important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:#F0F4F8;font-family:Arial,Helvetica,sans-serif;">

<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;color:#F0F4F8;line-height:1px;">
  ${previewText}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
</div>

<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F0F4F8;">
  <tr>
    <td align="center" style="padding:32px 16px;">

      <table class="wrapper" width="620" cellpadding="0" cellspacing="0" border="0"
             style="background-color:#FFFFFF;border-radius:8px;border:1px solid #DDE3EA;
                    box-shadow:0 2px 12px rgba(44,62,80,0.08);max-width:620px;">

        <!-- Accent bar -->
        <tr>
          <td style="background-color:${accentColor};height:5px;border-radius:8px 8px 0 0;
                     font-size:0;line-height:0;">&nbsp;</td>
        </tr>

        <!-- Header -->
        <tr>
          <td style="background-color:${accentBg};padding:28px 40px 24px;border-bottom:1px solid #DDE3EA;">
            <table width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td valign="top">
                  <p style="margin:0 0 6px;font-family:Arial,Helvetica,sans-serif;font-size:10px;
                             font-weight:700;letter-spacing:4px;text-transform:uppercase;color:#78909C;">
                    MG APPAREL &bull; ARGUS ITSM
                  </p>
                  <h1 style="margin:0 0 4px;font-family:Georgia,serif;font-size:22px;
                              font-weight:700;color:#2C3E50;line-height:1.2;">
                    ${headerTitle}
                  </h1>
                  <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#78909C;">
                    ${headerLabel}
                  </p>
                </td>
                <td align="right" valign="top" style="padding-top:4px;padding-left:16px;white-space:nowrap;">
                  <table cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td style="background-color:${accentColor};border-radius:4px;padding:5px 14px;">
                        <span style="font-family:Arial,Helvetica,sans-serif;font-size:11px;
                                     font-weight:700;color:#FFFFFF;letter-spacing:0.5px;">ARGUS</span>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        ${body}

        <!-- Footer -->
        <tr>
          <td style="background-color:#F8FAFC;border-top:1px solid #DDE3EA;padding:20px 40px;
                     border-radius:0 0 8px 8px;">
            <p style="margin:0 0 4px;font-family:Arial,Helvetica,sans-serif;font-size:11px;
                       color:#90A4AE;text-align:center;line-height:1.6;">
              Copyright &copy; ${year} MG Apparel &mdash;
              Powered by <strong style="color:#78909C;">Argus ITSM</strong>
            </p>
            <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:11px;
                       color:#90A4AE;text-align:center;line-height:1.6;">
              This is a system-generated message. Do not reply to this email.
              &nbsp;&bull;&nbsp;
              <a href="mailto:argus@mgapparel.com"
                 style="color:#2196F3;text-decoration:none;">argus@mgapparel.com</a>
            </p>
          </td>
        </tr>

      </table>

    </td>
  </tr>
</table>
</body>
</html>`;
}

// ── Greeting row ──────────────────────────────────────────────────────────────
function greetingRow(recipientName: string, message: string, borderColor: string): string {
  return `
  <tr>
    <td style="padding:0;border-bottom:1px solid #DDE3EA;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="width:4px;background-color:${borderColor};">&nbsp;</td>
          <td style="padding:18px 36px 18px 20px;">
            <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:14px;
                       color:#546E7A;line-height:1.6;">
              Dear <strong style="color:#2C3E50;">${recipientName}</strong>,<br>
              ${message}
            </p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
  <tr><td style="height:24px;font-size:0;line-height:0;">&nbsp;</td></tr>`;
}

// ── Person info card ──────────────────────────────────────────────────────────
function personRow(
  label: string,
  name: string,
  email: string,
  accentColor: string,
  accentBg: string,
): string {
  const initial = (name ?? '?').charAt(0).toUpperCase();
  return `
  <tr>
    <td class="content-cell" style="padding:0 40px 20px;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0"
             style="border:1px solid ${accentColor}33;border-radius:6px;background-color:${accentBg};">
        <tr>
          <td style="padding:16px 20px;" valign="middle">
            <table cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td valign="middle" style="padding-right:14px;">
                  <table cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td width="40" height="40"
                          style="width:40px;height:40px;border-radius:20px;
                                 background-color:${accentColor};text-align:center;
                                 vertical-align:middle;line-height:40px;
                                 font-family:Arial,Helvetica,sans-serif;
                                 font-size:16px;font-weight:700;color:#FFFFFF;">
                        ${initial}
                      </td>
                    </tr>
                  </table>
                </td>
                <td valign="middle">
                  <p style="margin:0 0 2px;font-family:Arial,Helvetica,sans-serif;font-size:10px;
                             font-weight:700;letter-spacing:2px;text-transform:uppercase;
                             color:${accentColor};">${label}</p>
                  <p style="margin:0 0 1px;font-family:Arial,Helvetica,sans-serif;font-size:14px;
                             font-weight:700;color:#2C3E50;">${name}</p>
                  <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;
                             color:#78909C;">${email}</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </td>
  </tr>`;
}

// ── Ticket detail table ───────────────────────────────────────────────────────
function ticketDetailTable(data: TicketEmailData, includeResolution = false): string {
  const p = priorityStyle(data.priority);

  const resolutionRows = includeResolution && data.resolution
    ? `
      <tr>
        <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FFFFFF;
                   font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#78909C;
                   font-weight:600;width:38%;vertical-align:top;white-space:nowrap;">Resolved By</td>
        <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FFFFFF;
                   font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#2C3E50;
                   vertical-align:top;">${data.resolvedBy ?? '&mdash;'}</td>
      </tr>
      <tr>
        <td style="padding:10px 16px;background-color:#FAFBFC;font-family:Arial,Helvetica,sans-serif;
                   font-size:13px;color:#78909C;font-weight:600;white-space:nowrap;
                   vertical-align:top;">Resolved On</td>
        <td style="padding:10px 16px;background-color:#FAFBFC;font-family:Arial,Helvetica,sans-serif;
                   font-size:13px;color:#2C3E50;vertical-align:top;">${data.resolvedOn ?? '&mdash;'}</td>
      </tr>`
    : '';

  return `
  <tr>
    <td class="content-cell" style="padding:0 40px 24px;">
      <p style="margin:0 0 10px;font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:700;
                 letter-spacing:2px;text-transform:uppercase;color:#90A4AE;">Ticket Details</p>

      <table width="100%" cellpadding="0" cellspacing="0" border="0"
             style="border:1px solid #DDE3EA;border-radius:6px;overflow:hidden;">
        <tr>
          <td colspan="2" style="background-color:#F8FAFC;padding:10px 16px;
                                  border-bottom:1px solid #DDE3EA;">
            <span style="font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:700;
                          letter-spacing:1px;text-transform:uppercase;color:#546E7A;">
              ${data.ticketNo}
            </span>
          </td>
        </tr>
        <tr>
          <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FFFFFF;
                     font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#78909C;
                     font-weight:600;width:38%;vertical-align:top;white-space:nowrap;">Title</td>
          <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FFFFFF;
                     font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#2C3E50;
                     vertical-align:top;">${data.title}</td>
        </tr>
        <tr>
          <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FAFBFC;
                     font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#78909C;
                     font-weight:600;white-space:nowrap;vertical-align:top;">Issue Type</td>
          <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FAFBFC;
                     font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#2C3E50;
                     vertical-align:top;">${data.issueType || '&mdash;'}</td>
        </tr>
        <tr>
          <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FFFFFF;
                     font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#78909C;
                     font-weight:600;white-space:nowrap;vertical-align:top;">Application</td>
          <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FFFFFF;
                     font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#2C3E50;
                     vertical-align:top;">${data.applicationName || '&mdash;'}</td>
        </tr>
        <tr>
          <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FAFBFC;
                     font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#78909C;
                     font-weight:600;white-space:nowrap;vertical-align:top;">Priority</td>
          <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FAFBFC;
                     vertical-align:top;">
            <span style="display:inline-block;padding:2px 10px;border-radius:3px;
                          font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:700;
                          letter-spacing:0.5px;background-color:${p.bg};color:${p.color};
                          border:1px solid ${p.border};">
              ${(data.priority ?? 'N/A').toUpperCase()}
            </span>
          </td>
        </tr>
        <tr>
          <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FFFFFF;
                     font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#78909C;
                     font-weight:600;white-space:nowrap;vertical-align:top;">Status</td>
          <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FFFFFF;
                     font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#2C3E50;
                     vertical-align:top;">${data.status}</td>
        </tr>
        <tr>
          <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FAFBFC;
                     font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#78909C;
                     font-weight:600;white-space:nowrap;vertical-align:top;">Raised By</td>
          <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FAFBFC;
                     font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#2C3E50;
                     vertical-align:top;">${data.creatorName}</td>
        </tr>
        <tr>
          <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FFFFFF;
                     font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#78909C;
                     font-weight:600;white-space:nowrap;vertical-align:top;">Assigned To</td>
          <td style="padding:10px 16px;border-bottom:1px solid #EEF2F6;background-color:#FFFFFF;
                     font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#2C3E50;
                     vertical-align:top;">${data.assigneeName}</td>
        </tr>
        <tr>
          <td style="padding:10px 16px;${includeResolution ? 'border-bottom:1px solid #EEF2F6;' : ''}
                     background-color:#FAFBFC;font-family:Arial,Helvetica,sans-serif;font-size:13px;
                     color:#78909C;font-weight:600;white-space:nowrap;vertical-align:top;">
            SLA Deadline
          </td>
          <td style="padding:10px 16px;${includeResolution ? 'border-bottom:1px solid #EEF2F6;' : ''}
                     background-color:#FAFBFC;font-family:Arial,Helvetica,sans-serif;font-size:13px;
                     font-weight:700;color:#E65100;vertical-align:top;">
            ${data.slaDeadline || '&mdash;'}
          </td>
        </tr>
        ${resolutionRows}
      </table>
    </td>
  </tr>`;
}

// ── Text block (description / resolution) ────────────────────────────────────
function textBlock(
  sectionLabel: string,
  content: string,
  borderColor: string,
  bgColor: string,
): string {
  return `
  <tr>
    <td class="content-cell" style="padding:0 40px 24px;">
      <p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:700;
                 letter-spacing:2px;text-transform:uppercase;color:#90A4AE;">${sectionLabel}</p>
      <table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="width:3px;background-color:${borderColor};border-radius:3px 0 0 3px;">&nbsp;</td>
          <td style="background-color:${bgColor};padding:14px 16px;border-radius:0 6px 6px 0;
                     border:1px solid ${borderColor}33;border-left:none;">
            <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#546E7A;
                       line-height:1.7;word-break:break-word;">
              ${content || '<em style="color:#B0BEC5;">No content provided.</em>'}
            </p>
          </td>
        </tr>
      </table>
    </td>
  </tr>`;
}

// ── Divider ───────────────────────────────────────────────────────────────────
function dividerRow(): string {
  return `
  <tr>
    <td style="padding:0 40px 24px;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="height:1px;background-color:#EEF2F6;font-size:0;line-height:0;">&nbsp;</td>
        </tr>
      </table>
    </td>
  </tr>`;
}

// ── Attachments list ──────────────────────────────────────────────────────────
// Renders a named list of attached files. The actual binaries are sent as
// MIME attachments by nodemailer — this block just provides a visible index.
function attachmentsBlock(names: string[]): string {
  if (!names || names.length === 0) return '';

  const rows = names
    .map(
      (name, i) => `
      <tr>
        <td style="padding:9px 16px;
                   ${i < names.length - 1 ? 'border-bottom:1px solid #EEF2F6;' : ''}
                   background-color:${i % 2 === 0 ? '#FFFFFF' : '#FAFBFC'};
                   font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#546E7A;
                   word-break:break-all;">
          ${name}
        </td>
      </tr>`,
    )
    .join('');

  return `
  <tr>
    <td class="content-cell" style="padding:0 40px 28px;">
      <p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:10px;font-weight:700;
                 letter-spacing:2px;text-transform:uppercase;color:#90A4AE;">
        Attachments (${names.length})
      </p>
      <table width="100%" cellpadding="0" cellspacing="0" border="0"
             style="border:1px solid #DDE3EA;border-radius:6px;overflow:hidden;">
        ${rows}
      </table>
      <p style="margin:6px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:11px;
                 color:#90A4AE;line-height:1.5;">
        The file(s) listed above are included as attachments in this email.
      </p>
    </td>
  </tr>`;
}

// ─────────────────────────────────────────────────────────────────────────────
// TEMPLATE 1 — New ticket assigned (sent to assignee, creator CC'd)
// ─────────────────────────────────────────────────────────────────────────────
export function buildNewTicketEmail(data: TicketEmailData): string {
  const body = `
    ${greetingRow(
      data.assigneeName,
      'A support ticket has been assigned to you. Please review the details and respond within the SLA window.',
      '#2196F3',
    )}
    ${personRow('Assigned To', data.assigneeName, data.assigneeEmail, '#2196F3', '#E3F2FD')}
    ${ticketDetailTable(data)}
    ${dividerRow()}
    ${textBlock('Description', data.description, '#2196F3', '#F5FAFF')}`;

  return htmlShell(
    '#2196F3',
    '#F5FAFF',
    'IT Service Management System',
    'New Ticket Assigned',
    `Ticket ${data.ticketNo} has been assigned to you \u2014 ${data.title}`,
    body,
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TEMPLATE 2 — Ticket resolved (sent to creator, assignee CC'd)
// ─────────────────────────────────────────────────────────────────────────────
export function buildResolutionEmail(data: TicketEmailData): string {
  const hasAttachments =
    Array.isArray(data.attachmentNames) && data.attachmentNames.length > 0;

  const body = `
    ${greetingRow(
      data.creatorName,
      `Your support ticket <strong style="color:#2C3E50;">${data.ticketNo}</strong> has been resolved.
       Please review the resolution details below and close the ticket if you are satisfied.`,
      '#2E7D32',
    )}
    ${personRow('Resolved By', data.assigneeName, data.assigneeEmail, '#2E7D32', '#F1F8F1')}
    ${ticketDetailTable(data, true)}
    ${dividerRow()}
    ${textBlock('Resolution', data.resolution ?? '', '#2E7D32', '#F1F8F1')}
    ${textBlock('Original Description', data.description, '#90A4AE', '#FAFBFC')}
    ${hasAttachments ? attachmentsBlock(data.attachmentNames!) : ''}`;

  return htmlShell(
    '#2E7D32',
    '#F1F8F1',
    'IT Service Management System',
    'Ticket Resolved',
    `Ticket ${data.ticketNo} has been resolved \u2014 ${data.title}`,
    body,
  );
}