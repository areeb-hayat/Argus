// argus/app/components/StatusBadge.tsx
'use client';

type Status = 'PENDING' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED' | 'BLOCKED';
type Priority = 'HIGH' | 'MEDIUM' | 'LOW';

const statusConfig: Record<Status, { label: string; cls: string }> = {
  PENDING:     { label: 'Pending',     cls: 'text-[#FF9800] border-[#FF9800]/30 bg-[#FF9800]/10' },
  IN_PROGRESS: { label: 'In Progress', cls: 'text-[#2196F3] border-[#2196F3]/30 bg-[#2196F3]/10' },
  BLOCKED:     { label: 'Blocked',     cls: 'text-[#F44336] border-[#F44336]/30 bg-[#F44336]/10' },
  RESOLVED:    { label: 'Resolved',    cls: 'text-[#4CAF50] border-[#4CAF50]/30 bg-[#4CAF50]/10' },
  CLOSED:      { label: 'Closed',      cls: 'text-[#9E9E9E] border-[#9E9E9E]/30 bg-[#9E9E9E]/10' },
};

const priorityConfig: Record<Priority, { label: string; cls: string }> = {
  HIGH:   { label: 'High',   cls: 'text-[#FF9800] border-[#FF9800]/30 bg-[#FF9800]/10' },
  MEDIUM: { label: 'Medium', cls: 'text-[#2196F3] border-[#2196F3]/30 bg-[#2196F3]/10' },
  LOW:    { label: 'Low',    cls: 'text-[#4CAF50] border-[#4CAF50]/30 bg-[#4CAF50]/10' },
};

export function StatusBadge({ status }: { status: Status }) {
  const cfg = statusConfig[status] ?? { label: status, cls: '' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-xs font-500 ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const cfg = priorityConfig[priority as Priority] ?? { label: priority, cls: 'text-[#9E9E9E] border-[#9E9E9E]/30 bg-[#9E9E9E]/10' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-xs font-600 ${cfg.cls}`}
      style={{ fontFamily: 'Syne, sans-serif' }}>
      {cfg.label}
    </span>
  );
}