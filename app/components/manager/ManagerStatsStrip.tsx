// argus/app/components/manager/ManagerStatsStrip.tsx
'use client';

import { Ticket } from '../../types';

export interface StatDefinition {
  label: string;
  ticketCount: number;
  projectCount: number;
  color: string;
  tickets: Ticket[];
}

interface StatsStripProps {
  stats: StatDefinition[];
  loading: boolean;
  activeFilter: string | null;
  onStatFilter: (label: string | null) => void;
  theme: string;
  cardBg: string;
  mutedText: string;
  borderColor: string;
}

export default function StatsStrip({
  stats,
  loading,
  activeFilter,
  onStatFilter,
  theme,
  cardBg,
  mutedText,
  borderColor,
}: StatsStripProps) {
  const isDark = theme === 'dark';

  const handleTileClick = (stat: StatDefinition) => {
    const total = stat.ticketCount + stat.projectCount;
    if (total === 0) return;
    onStatFilter(activeFilter === stat.label ? null : stat.label);
  };

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6 fade-up fade-up-2">
        {stats.map(s => {
          const total     = s.ticketCount + s.projectCount;
          const isActive  = activeFilter === s.label;
          const clickable = total > 0;

          return (
            <div
              key={s.label}
              onClick={() => handleTileClick(s)}
              className="relative overflow-hidden rounded-xl border p-4 transition-all duration-200"
              style={{
                background:  cardBg,
                borderColor: isActive ? s.color : `${s.color}30`,
                boxShadow:   isActive ? `0 0 0 1px ${s.color}50, 0 4px 16px ${s.color}20` : 'none',
                cursor:      clickable ? 'pointer' : 'default',
                transform:   isActive ? 'translateY(-1px)' : 'none',
              }}
            >
              {/* Top accent bar */}
              <div
                className="absolute top-0 left-0 right-0 h-[2px] transition-opacity"
                style={{ background: s.color, opacity: isActive ? 1 : 0.7 }}
              />

              {/* Label */}
              <div className="flex items-center gap-1.5 mb-2.5">
                <span className="text-xs font-600" style={{ color: mutedText, fontFamily: 'Syne, sans-serif' }}>
                  {s.label}
                </span>
                {clickable && (
                  <svg
                    width="9" height="9" viewBox="0 0 24 24" fill="none"
                    stroke={isActive ? s.color : mutedText} strokeWidth="2.5"
                    style={{ opacity: isActive ? 1 : 0.4, marginLeft: 'auto' }}
                  >
                    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                )}
              </div>

              {/* Two counts side by side */}
              <div className="grid grid-cols-2 gap-1.5">
                {/* Tickets */}
                <div
                  className="flex flex-col items-center justify-center py-2 rounded-lg"
                  style={{ background: `${s.color}12` }}
                >
                  <div
                    className="text-xl font-800 tabular-nums leading-none"
                    style={{ color: s.color, fontFamily: 'Syne, sans-serif' }}
                  >
                    {loading ? '—' : s.ticketCount}
                  </div>
                  <div className="flex items-center gap-0.5 mt-1">
                    <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke={s.color} strokeWidth="2.5" style={{ opacity: 0.7 }}>
                      <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                    </svg>
                    <span className="text-[9px] font-500 uppercase tracking-wide" style={{ color: s.color, opacity: 0.75 }}>
                      tickets
                    </span>
                  </div>
                </div>

                {/* Sprints */}
                <div
                  className="flex flex-col items-center justify-center py-2 rounded-lg"
                  style={{ background: `${s.color}08` }}
                >
                  <div
                    className="text-xl font-800 tabular-nums leading-none"
                    style={{ color: s.color, fontFamily: 'Syne, sans-serif', opacity: 0.85 }}
                  >
                    {loading ? '—' : s.projectCount}
                  </div>
                  <div className="flex items-center gap-0.5 mt-1">
                    <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke={s.color} strokeWidth="2.5" style={{ opacity: 0.7 }}>
                      <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
                      <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>
                    </svg>
                    <span className="text-[9px] font-500 uppercase tracking-wide" style={{ color: s.color, opacity: 0.75 }}>
                      sprints
                    </span>
                  </div>
                </div>
              </div>

              {/* Active indicator dot */}
              {isActive && (
                <div
                  className="absolute bottom-2 right-2 w-1.5 h-1.5 rounded-full"
                  style={{ background: s.color }}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Active filter banner */}
      {activeFilter && (
        <div
          className="flex items-center gap-2 mb-4 px-3 py-2 rounded-xl border text-xs fade-up fade-up-2"
          style={{ borderColor, background: 'rgba(33,150,243,0.06)', color: mutedText }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#2196F3" strokeWidth="2.5">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <span>
            Filtering by{' '}
            <strong className="text-[#2196F3]">{activeFilter}</strong>
            {' '}— overview and staff workload updated
          </span>
          <button
            className="ml-auto font-600 hover:text-[#2196F3] transition-colors"
            onClick={() => onStatFilter(null)}
          >
            Clear ✕
          </button>
        </div>
      )}
    </>
  );
}