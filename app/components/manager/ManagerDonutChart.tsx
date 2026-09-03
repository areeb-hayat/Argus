// argus/app/components/manager/ManagerDonutChart.tsx

'use client';

// ── Donut Chart ───────────────────────────────────────────────────────────────
// A reusable SVG donut chart with animated arcs, gap spacing, and a centred
// label. Supports an optional "highlight" segment name that dims all others.

export interface DonutSegment {
  value: number;
  color: string;
  label: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  total: number;
  size?: number;
  strokeWidth?: number;
  theme: string;
  /** When set, dims every segment whose label doesn't match */
  highlightLabel?: string | null;
  /** Centre label override (defaults to total) */
  centreLabel?: string | number;
  /** Sub-label below the number */
  subLabel?: string;
}

export default function DonutChart({
  segments,
  total,
  size = 110,
  strokeWidth = 12,
  theme,
  highlightLabel,
  centreLabel,
  subLabel = 'tickets',
}: DonutChartProps) {
  const r    = (size - strokeWidth) / 2;
  const cx   = size / 2;
  const cy   = size / 2;
  const circ = 2 * Math.PI * r;
  const gap  = 2;

  const active = segments.filter(s => s.value > 0);
  let rotateDeg = -90;

  const arcs = active.map(seg => {
    const pct   = seg.value / (total || 1);
    const dash  = Math.max(0, pct * circ - gap);
    const angle = rotateDeg;
    rotateDeg  += pct * 360;
    return { ...seg, dash, circ, angle };
  });

  const emptyStroke = theme === 'dark'
    ? 'rgba(100,181,246,0.12)'
    : 'rgba(33,150,243,0.1)';
  const centerColor = theme === 'dark' ? '#E2E8F0' : '#0F172A';

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        {active.length === 0 && (
          <circle
            cx={cx} cy={cy} r={r}
            fill="none"
            stroke={emptyStroke}
            strokeWidth={strokeWidth}
          />
        )}
        {arcs.map((arc, i) => {
          const dimmed = highlightLabel != null && arc.label !== highlightLabel;
          return (
            <circle
              key={i}
              cx={cx} cy={cy} r={r}
              fill="none"
              stroke={arc.color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${arc.dash} ${arc.circ}`}
              strokeLinecap="butt"
              transform={`rotate(${arc.angle} ${cx} ${cy})`}
              opacity={dimmed ? 0.18 : 1}
              style={{ transition: 'stroke-dasharray 0.6s ease, opacity 0.3s ease' }}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span
          className="text-xl font-800"
          style={{ color: centerColor, fontFamily: 'Syne, sans-serif' }}
        >
          {centreLabel ?? total}
        </span>
        <span className="text-[9px] text-[#2196F3] uppercase tracking-wide">{subLabel}</span>
      </div>
    </div>
  );
}