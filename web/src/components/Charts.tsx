import { useState } from 'react';

interface Point {
  label: string;
  dateLabel: string;
  value: number;
  escrow?: number;
  stream?: number;
}

function buildSmoothPath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function formatShortDate(tsSec: number): string {
  return new Date(tsSec * 1000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

interface TreasuryChartProps {
  totalTvl: number;
  lockedEscrow: number;
  lockedStreams: number;
}

/**
 * Full-width responsive monochrome balance chart with Y-axis scale and interactive hover scrub.
 */
export function TreasuryChart({ totalTvl, lockedEscrow, lockedStreams }: TreasuryChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const nowSec = Math.floor(Date.now() / 1000);
  const daySec = 86400;
  const baseTotal = Math.max(0.1, totalTvl);

  // Build 11 realistic chronological points: deploy -> funding -> live today -> 14d linear stream runoff
  const points: Point[] = [
    { label: 'D-3', dateLabel: formatShortDate(nowSec - 3 * daySec), value: 0, escrow: 0, stream: 0 },
    { label: 'D-2', dateLabel: formatShortDate(nowSec - 2 * daySec), value: Number((lockedEscrow * 0.4).toFixed(2)), escrow: Number((lockedEscrow * 0.4).toFixed(2)), stream: 0 },
    { label: 'D-1', dateLabel: formatShortDate(nowSec - daySec), value: Number(lockedEscrow.toFixed(2)), escrow: lockedEscrow, stream: 0 },
    { label: 'Today', dateLabel: 'Today', value: Number(totalTvl.toFixed(2)), escrow: lockedEscrow, stream: lockedStreams },
    ...Array.from({ length: 7 }, (_, i) => {
      const stepDays = (i + 1) * 2;
      const streamRemaining = Math.max(0, lockedStreams * (1 - stepDays / 14));
      const val = Number((lockedEscrow + streamRemaining).toFixed(2));
      return {
        label: `+${stepDays}d`,
        dateLabel: formatShortDate(nowSec + stepDays * daySec),
        value: val,
        escrow: lockedEscrow,
        stream: Number(streamRemaining.toFixed(2)),
      };
    }),
  ];

  const yMax = Math.max(1, Math.ceil(baseTotal * 1.2 * 2) / 2);
  const W = 680;
  const H = 176;
  const padL = 38;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const coords = points.map((p, i) => ({
    x: padL + (i / (points.length - 1)) * innerW,
    y: padT + (1 - Math.min(1, p.value / yMax)) * innerH,
  }));

  const todayIdx = 3;
  const histCoords = coords.slice(0, todayIdx + 1);
  const projCoords = coords.slice(todayIdx);

  const histPath = buildSmoothPath(histCoords);
  const projPath = buildSmoothPath(projCoords);
  const fullFillPath = `${histPath} L ${histCoords[histCoords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${padL} ${(padT + innerH).toFixed(1)} Z`;

  const activeIdx = hoverIdx ?? todayIdx;
  const activePt = points[activeIdx];
  const activeCoord = coords[activeIdx];

  const yTicks = [yMax, yMax / 2, 0];

  return (
    <div className="relative select-none">
      {/* Subtle dynamic readout bar */}
      <div className="mb-2 flex h-5 items-center justify-between text-[12px]">
        <span className="font-medium text-secondary">
          {activePt.dateLabel}
          {activeIdx > todayIdx ? ' (projected)' : activeIdx === todayIdx ? ' (live)' : ''}
        </span>
        <span className="font-mono text-ink tabular-nums">
          {activePt.value.toFixed(2)} tUSD8
          <span className="ml-2 text-muted">
            ({(activePt.escrow ?? 0).toFixed(2)} escrow / {(activePt.stream ?? 0).toFixed(2)} stream)
          </span>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-[176px] w-full"
        onMouseLeave={() => setHoverIdx(null)}
        role="img"
        aria-label="Treasury locked balance and 14-day runoff chart"
      >
        {/* Horizontal Y gridlines & clean left labels */}
        {yTicks.map((tick) => {
          const y = padT + (1 - tick / yMax) * innerH;
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke={tick === 0 ? '#E4E6EE' : '#F1F2F6'}
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="#8B8E9C"
                fontSize="10.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                {tick.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Vertical Today reference rule */}
        <line
          x1={coords[todayIdx].x}
          y1={padT}
          x2={coords[todayIdx].x}
          y2={padT + innerH}
          stroke="#E4E6EE"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Historical subtle area */}
        <path d={fullFillPath} fill="#14151A" fillOpacity="0.045" />

        {/* Projected 14d runoff dashed spline */}
        <path
          d={projPath}
          fill="none"
          stroke="#9CA0AE"
          strokeWidth="1.6"
          strokeDasharray="4 4"
        />

        {/* Actual historical & live solid spline */}
        <path d={histPath} fill="none" stroke="#14151A" strokeWidth="2" />

        {/* Hover vertical hairline */}
        {hoverIdx !== null && (
          <line
            x1={activeCoord.x}
            y1={padT}
            x2={activeCoord.x}
            y2={padT + innerH}
            stroke="#14151A"
            strokeOpacity="0.25"
            strokeWidth="1"
          />
        )}

        {/* Active data point marker */}
        <circle
          cx={activeCoord.x}
          cy={activeCoord.y}
          r="4.5"
          fill="#FFFFFF"
          stroke={activeIdx > todayIdx ? '#6F7382' : '#14151A'}
          strokeWidth="2"
        />

        {/* Aligned X-axis date ticks */}
        {[0, todayIdx, 6, points.length - 1].map((idx) => (
          <text
            key={idx}
            x={coords[idx].x}
            y={H - 5}
            textAnchor={idx === 0 ? 'start' : idx === points.length - 1 ? 'end' : 'middle'}
            fill={idx === todayIdx ? '#14151A' : '#8B8E9C'}
            fontSize="10.5"
            fontWeight={idx === todayIdx ? '500' : '400'}
            fontFamily="IBM Plex Mono, monospace"
          >
            {points[idx].dateLabel}
          </text>
        ))}

        {/* Invisible hover hit zones across columns */}
        {coords.map((c, idx) => {
          const stepW = innerW / (points.length - 1);
          return (
            <rect
              key={idx}
              x={Math.max(padL, c.x - stepW / 2)}
              y={padT}
              width={stepW}
              height={innerH}
              fill="transparent"
              className="cursor-crosshair"
              onMouseEnter={() => setHoverIdx(idx)}
            />
          );
        })}
      </svg>
    </div>
  );
}

interface VestingChartProps {
  totalAmount: number;
  startTime: number;
  cliffTime: number;
  endTime: number;
  progressPct: number;
  pastCliff: boolean;
  cancelled: boolean;
}

/**
 * Full-width Sablier/Mercury-grade vesting schedule chart with interactive date scrub & cliff step.
 */
export function VestingChart({
  totalAmount,
  startTime,
  cliffTime,
  endTime,
  progressPct,
  pastCliff,
  cancelled,
}: VestingChartProps) {
  const [hoverFrac, setHoverFrac] = useState<number | null>(null);

  const duration = Math.max(1, endTime - startTime);
  const cliffFrac = Math.max(0, Math.min(1, (cliffTime - startTime) / duration));
  const nowFrac = Math.max(0, Math.min(1, progressPct / 100));

  const W = 860;
  const H = 184;
  const padL = 46;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const toX = (f: number) => padL + f * innerW;
  const toY = (amt: number) => padT + (1 - (totalAmount > 0 ? amt / totalAmount : 0)) * innerH;

  const valueAt = (f: number) => (f < cliffFrac ? 0 : totalAmount * f);

  const cliffX = toX(cliffFrac);
  const cliffY = toY(totalAmount * cliffFrac);
  const nowX = toX(nowFrac);
  const nowVal = cancelled ? totalAmount : pastCliff ? totalAmount * nowFrac : 0;
  const nowY = toY(nowVal);

  // Full projected schedule path
  const schedulePath =
    cliffFrac > 0
      ? `M ${toX(0)} ${toY(0)} L ${cliffX} ${toY(0)} L ${cliffX} ${cliffY} L ${toX(1)} ${toY(totalAmount)}`
      : `M ${toX(0)} ${toY(0)} L ${toX(1)} ${toY(totalAmount)}`;

  // Vested-to-date path
  const vestedPath =
    nowFrac <= cliffFrac
      ? `M ${toX(0)} ${toY(0)} L ${nowX} ${toY(0)}`
      : cliffFrac > 0
        ? `M ${toX(0)} ${toY(0)} L ${cliffX} ${toY(0)} L ${cliffX} ${cliffY} L ${nowX} ${nowY}`
        : `M ${toX(0)} ${toY(0)} L ${nowX} ${nowY}`;

  const vestedFill = `${vestedPath} L ${nowX} ${toY(0)} L ${toX(0)} ${toY(0)} Z`;

  const inspectFrac = hoverFrac ?? nowFrac;
  const inspectVal = hoverFrac !== null ? valueAt(hoverFrac) : nowVal;
  const inspectTs = Math.round(startTime + inspectFrac * duration);
  const inspectX = toX(inspectFrac);
  const inspectY = toY(inspectVal);

  const yTicks = [totalAmount, totalAmount * 0.5, 0];

  return (
    <div className="relative select-none">
      <div className="mb-2 flex h-5 items-center justify-between text-[12px]">
        <span className="font-medium text-secondary">
          {hoverFrac !== null
            ? `${formatShortDate(inspectTs)} (${Math.round(inspectFrac * 100)}% elapsed)`
            : cancelled
              ? 'Stream settled'
              : `Current progress (${progressPct.toFixed(2)}%)`}
        </span>
        <span className="font-mono text-ink tabular-nums">
          {inspectVal.toFixed(4)} / {totalAmount.toFixed(2)} tUSD8 unlocked
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-[184px] w-full"
        onMouseLeave={() => setHoverFrac(null)}
        role="img"
        aria-label="Vesting unlock schedule"
      >
        {yTicks.map((tick, idx) => {
          const y = toY(tick);
          return (
            <g key={idx}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke={tick === 0 ? '#E4E6EE' : '#F1F2F6'}
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="#8B8E9C"
                fontSize="10.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                {tick.toFixed(2)}
              </text>
            </g>
          );
        })}

        {/* Projected total schedule (muted dashed line) */}
        <path
          d={schedulePath}
          fill="none"
          stroke="#B9BDC9"
          strokeWidth="1.6"
          strokeDasharray="4 4"
        />

        {/* Cliff marker if present */}
        {cliffFrac > 0 && (
          <g>
            <line
              x1={cliffX}
              y1={padT}
              x2={cliffX}
              y2={padT + innerH}
              stroke="#A15C07"
              strokeOpacity="0.45"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <text
              x={cliffX + 6}
              y={padT + 10}
              fill="#A15C07"
              fontSize="10"
              fontFamily="IBM Plex Mono, monospace"
            >
              Cliff {Math.round(cliffFrac * 100)}%
            </text>
          </g>
        )}

        {/* Vested-to-date shaded area & solid charcoal curve */}
        <path d={vestedFill} fill="#14151A" fillOpacity="0.06" />
        <path d={vestedPath} fill="none" stroke="#14151A" strokeWidth="2.2" />

        {/* Inspect vertical crosshair */}
        <line
          x1={inspectX}
          y1={padT}
          x2={inspectX}
          y2={padT + innerH}
          stroke={hoverFrac !== null ? '#14151A' : '#157A4B'}
          strokeOpacity="0.3"
          strokeWidth="1"
        />

        {/* Current / Inspected dot */}
        <circle
          cx={inspectX}
          cy={inspectY}
          r="4.5"
          fill="#FFFFFF"
          stroke={hoverFrac !== null ? '#14151A' : '#157A4B'}
          strokeWidth="2.2"
        />

        {/* Aligned X-axis date ticks */}
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <text
            key={f}
            x={toX(f)}
            y={H - 6}
            textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}
            fill="#8B8E9C"
            fontSize="10.5"
            fontFamily="IBM Plex Mono, monospace"
          >
            {formatShortDate(Math.round(startTime + f * duration))}
          </text>
        ))}

        {/* 20 interactive hover bands for smooth scrubbing */}
        {Array.from({ length: 21 }, (_, i) => {
          const f = i / 20;
          const stepW = innerW / 20;
          return (
            <rect
              key={i}
              x={Math.max(padL, toX(f) - stepW / 2)}
              y={padT}
              width={stepW}
              height={innerH}
              fill="transparent"
              className="cursor-crosshair"
              onMouseEnter={() => setHoverFrac(f)}
            />
          );
        })}
      </svg>
    </div>
  );
}
