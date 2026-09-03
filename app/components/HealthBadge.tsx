// argus/app/components/HealthBadge.tsx
'use client';

import { HealthStatus } from '../types';

const config: Record<HealthStatus, { label: string; color: string; dot: string }> = {
  green:   { label: 'On Track',  color: 'text-[#4CAF50] border-[#4CAF50]/30 bg-[#4CAF50]/10', dot: 'bg-[#4CAF50]' },
  yellow:  { label: 'At Risk',   color: 'text-[#FF9800] border-[#FF9800]/30 bg-[#FF9800]/10', dot: 'bg-[#FF9800]' },
  red:     { label: 'Overdue',   color: 'text-[#F44336] border-[#F44336]/30 bg-[#F44336]/10', dot: 'bg-[#F44336]' },
  blocked: { label: 'Blocked',   color: 'text-[#9E9E9E] border-[#9E9E9E]/30 bg-[#9E9E9E]/10', dot: 'bg-[#9E9E9E]' },
  resolved:{ label: '',          color: '', dot: '' },
};

export default function HealthBadge({ status }: { status: HealthStatus }) {
  if (status === 'resolved') return null;
  const { label, color, dot } = config[status];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-xs font-500 ${color}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot} ${status !== 'blocked' ? 'health-pulse' : ''}`} />
      {label}
    </span>
  );
}