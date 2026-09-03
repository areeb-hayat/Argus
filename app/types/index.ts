// argus/app/types/index.ts

export interface ITStaff {
  staff_id: number;
  username: string;
  display_name: string;
  role: 'FUNCTIONAL' | 'DEVELOPER' | 'MANAGER';
  is_active: 'Y' | 'N';
  created_on: string;
}

export interface IssueMapping {
  mapping_id: number;
  issue_type_name: string;
  issue_category: string;
  default_functional: string;
  is_active: 'Y' | 'N';
}

export interface Ticket {
  ticket_id: number;
  ticket_no: string;
  issue_type_id: number;
  issue_type_name: string;
  title: string;
  description: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  priority_reason: string | null;
  status: 'PENDING' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED' | 'BLOCKED';
  pre_block_status: string | null;
  current_assignee: string | null;
  created_by: string;
  sla_deadline: string | null;
  sla_breached: 'Y' | 'N';
  delay_justification: string | null;
  revised_completion_date: string | null;
  blocked_by: string | null;
  blocked_reason: string | null;
  resolution_description: string | null;
  department: string | null;
  application_name: string | null;
  created_on: string;
  updated_on: string;
  updated_by: string | null;
}

export interface WorkflowHistory {
  history_id: number;
  ticket_id: number;
  action_type: string;
  action_by: string;
  action_by_display: string;
  assigned_from: string | null;
  assigned_to: string | null;
  old_status: string | null;
  new_status: string | null;
  comment_text: string | null;
  action_date: string;
}

export interface Attachment {
  attachment_id: number;
  ticket_id: number;
  history_id: number | null;
  attachment_context: 'CREATION' | 'ACTION' | 'RESOLUTION';
  file_name: string;
  mime_type: string;
  uploaded_by: string;
  uploaded_on: string;
}

export interface ManagerStats {
  total_open: number;
  total_in_progress: number;
  total_blocked: number;
  total_resolved_today: number;
  total_sla_breached: number;
  total_pending: number;
}

export type HealthStatus = 'green' | 'yellow' | 'red' | 'blocked' | 'resolved';

export function computeHealth(ticket: Ticket): HealthStatus {
  if (ticket.status === 'RESOLVED' || ticket.status === 'CLOSED') return 'resolved';
  if (ticket.status === 'BLOCKED') return 'blocked';
  const deadline = ticket.revised_completion_date || ticket.sla_deadline;
  if (!deadline) return 'green';
  const daysRemaining = (new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  const priorityWeight: Record<string, number> = { HIGH: 3, MEDIUM: 2, LOW: 1 };
  const weight = priorityWeight[ticket.priority] ?? 1;
  if (daysRemaining < 0) return 'red';
  if (daysRemaining < weight) return 'yellow';
  return 'green';
}