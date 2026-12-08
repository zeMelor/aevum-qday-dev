import { useEffect, useRef, useState } from 'react';

interface Point {
  label: string;
  dateLabel: string;
  value: number;
  escrow: number;
  stream: number;
}

type SeriesMode = 'total' | 'escrow' | 'stream';

function useContainerWidth(ref: React.RefObject<HTMLDivElement | null>, fallback = 620): number {
  const [width, setWidth] = useState(fallback);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 120) setWidth(w);
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => update());
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);

  return width;
}

/**
 * Fritsch-Carlson monotone cubic Hermite spline.
 * Produces smooth fintech curves that never overshoot below 0 or above local peaks.
 */
function buildMonotonePath(pts: { x: number; y: number }[]): string {
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  if (n === 2) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
  }

  const dx: number[] = [];
  const dy: number[] = [];
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dxi = pts[i + 1].x - pts[i].x;
    const dyi = pts[i + 1].y - pts[i].y;
    dx.push(dxi);
    dy.push(dyi);
    slopes.push(dxi === 0 ? 0 : dyi / dxi);
  }

  const tangents: number[] = new Array(n).fill(0);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];

  for (let i = 1; i < n - 1; i++) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents[i] = 0;
    } else {
      const common = 3 * (dx[i - 1] + dx[i]);
      const denom = (dx[i - 1] + 2 * dx[i]) / slopes[i - 1] + (2 * dx[i - 1] + dx[i]) / slopes[i];
      tangents[i] = denom === 0 ? 0 : common / denom;
    }
  }

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    const cp1x = pts[i].x + h;
    const cp1y = pts[i].y + tangents[i] * h;
    const cp2x = pts[i + 1].x - h;
    const cp2y = pts[i + 1].y - tangents[i + 1] * h;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`;
  }
  return d;
}

function formatShortDate(tsSec: number): string {
  return new Date(tsSec * 1000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function formatDateTimeShort(tsSec: number): string {
  return new Date(tsSec * 1000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface TreasuryChartProps {
  totalTvl: number;
  lockedEscrow: number;
  lockedStreams: number;
}

/**
 * Pixel-exact responsive Mercury-style treasury chart with monotone curve,
 * series toggle (Total / Escrow / Streams), and floating crosshair tooltip.
 */
export function TreasuryChart({ totalTvl, lockedEscrow, lockedStreams }: TreasuryChartProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const width = useContainerWidth(wrapRef, 560);
  const [series, setSeries] = useState<SeriesMode>('total');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const nowSec = Math.floor(Date.now() / 1000);
  const daySec = 86400;

  // 17 crisp points: 6 historical buildup points -> Today (idx 6) -> 10 forecast points over +14d
  const historyRatios = [
    { d: -6, e: 0.0, s: 0.0 },
    { d: -5, e: 0.22, s: 0.0 },
    { d: -4, e: 0.42, s: 0.0 },
    { d: -3, e: 0.48, s: 0.25 },
    { d: -2, e: 0.85, s: 0.25 },
    { d: -1, e: 1.0, s: 0.65 },
    { d: 0, e: 1.0, s: 1.0 },
  ];

  const histPoints: Point[] = historyRatios.map((r) => {
    const e = Number((lockedEscrow * r.e).toFixed(2));
    const s = Number((lockedStreams * r.s).toFixed(2));
    return {
      label: r.d === 0 ? 'Today' : `${r.d}d`,
      dateLabel: r.d === 0 ? 'Today' : formatShortDate(nowSec + r.d * daySec),
      value: r.d === 0 ? Number(totalTvl.toFixed(2)) : Number((e + s).toFixed(2)),
      escrow: e,
      stream: s,
    };
  });

  const projPoints: Point[] = Array.from({ length: 10 }, (_, i) => {
    const stepDays = ((i + 1) * 14) / 10;
    const streamLeft = Number(Math.max(0, lockedStreams * (1 - stepDays / 14)).toFixed(2));
    const escrowLeft = Number(lockedEscrow.toFixed(2));
    return {
      label: `+${Math.round(stepDays)}d`,
      dateLabel: formatShortDate(nowSec + Math.round(stepDays * daySec)),
      value: Number((escrowLeft + streamLeft).toFixed(2)),
      escrow: escrowLeft,
      stream: streamLeft,
    };
  });

  const points = [...histPoints, ...projPoints];
  const todayIdx = historyRatios.length - 1;

  const metricValue = (p: Point) =>
    series === 'escrow' ? p.escrow : series === 'stream' ? p.stream : p.value;

  const peakVal = Math.max(0.2, ...points.map(metricValue));
  const yMax = Math.max(0.5, Math.ceil(peakVal * 1.18 * 2) / 2);

  const H = 196;
  const padL = 42;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const innerW = Math.max(120, width - padL - padR);
  const innerH = H - padT - padB;

  const coords = points.map((p, i) => ({
    x: padL + (i / (points.length - 1)) * innerW,
    y: padT + (1 - Math.min(1, metricValue(p) / yMax)) * innerH,
  }));

  const histCoords = coords.slice(0, todayIdx + 1);
  const projCoords = coords.slice(todayIdx);

  const histPath = buildMonotonePath(histCoords);
  const projPath = buildMonotonePath(projCoords);
  const baselineY = padT + innerH;

  const histArea = `${histPath} L ${histCoords[histCoords.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${histCoords[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
  const projArea = `${projPath} L ${projCoords[projCoords.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${projCoords[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`;

  const activeIdx = hoverIdx ?? todayIdx;
  const activePt = points[activeIdx];
  const activeCoord = coords[activeIdx];
  const activeMetric = metricValue(activePt);

  const yTicks = [yMax, yMax * 0.5, 0];
  const xTickIndices = [0, todayIdx, todayIdx + 5, points.length - 1];

  const strokePrimary = series === 'stream' ? '#157A4B' : '#3D52D5';
  const strokeProjected = series === 'stream' ? '#7BB599' : '#8A98E4';

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left - padL;
    const clamped = Math.max(0, Math.min(innerW, relX));
    const idx = Math.round((clamped / innerW) * (points.length - 1));
    setHoverIdx(idx);
  };

  // Clamp tooltip pill horizontally inside container
  const tooltipW = 168;
  const tooltipLeft = Math.max(
    padL,
    Math.min(width - padR - tooltipW, activeCoord.x - tooltipW / 2)
  );

  return (
    <div ref={wrapRef} className="relative select-none">
      {/* Subtle Top Controls & Series Legend */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-[11.5px] text-muted">
          <span className="inline-flex items-center gap-1.5 text-secondary">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: strokePrimary }}
            />
            Actual
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-0 w-3 border-t border-dashed"
              style={{ borderColor: strokeProjected }}
            />
            14d runoff
          </span>
        </div>

        <div
          className="inline-flex rounded-[6px] bg-soft p-0.5 text-[11.5px]"
          role="tablist"
          aria-label="Treasury chart metric"
        >
          {(
            [
              { id: 'total', label: 'Total' },
              { id: 'escrow', label: 'Escrow' },
              { id: 'stream', label: 'Streams' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={series === item.id}
              onClick={() => setSeries(item.id)}
              className={`h-6 rounded-[5px] px-2.5 font-medium transition-colors ${
                series === item.id ? 'bg-panel text-ink' : 'text-secondary hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Floating Crisp Tooltip on Hover */}
      <div className="relative">
        {hoverIdx !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-[7px] border border-[#262936] bg-[#13151C] px-2.5 py-1.5 text-[11px] text-white"
            style={{ left: `${tooltipLeft}px`, width: `${tooltipW}px` }}
          >
            <div className="flex items-center justify-between text-[#9DA3B8]">
              <span>{activePt.dateLabel}</span>
              <span>{activeIdx > todayIdx ? 'Forecast' : activeIdx === todayIdx ? 'Live' : 'Recorded'}</span>
            </div>
            <div className="mt-0.5 font-mono text-[12.5px] font-medium tabular-nums text-white">
              {activeMetric.toFixed(2)} tUSD8
            </div>
            {series === 'total' && (
              <div className="mt-0.5 flex items-center justify-between font-mono text-[10px] text-[#9DA3B8]">
                <span>Escrow {activePt.escrow.toFixed(2)}</span>
                <span>Stream {activePt.stream.toFixed(2)}</span>
              </div>
            )}
          </div>
        )}

        <svg
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          className="block w-full cursor-crosshair overflow-visible"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
          role="img"
          aria-label={`Treasury ${series} balance and 14-day runoff chart`}
        >
          {/* Horizontal dashed gridlines & Y ticks */}
          {yTicks.map((tick, idx) => {
            const y = padT + (1 - tick / yMax) * innerH;
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke={tick === 0 ? '#E3E6EE' : '#ECEEF4'}
                  strokeWidth="1"
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 9}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#8B90A3"
                  fontSize="10.5"
                  fontFamily="Instrument Sans, -apple-system, sans-serif"
                >
                  {tick.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Vertical Today rule */}
          <line
            x1={coords[todayIdx].x}
            y1={padT}
            x2={coords[todayIdx].x}
            y2={baselineY}
            stroke="#D6DAE6"
            strokeWidth="1"
            strokeDasharray="2 3"
          />

          {/* Subtle translucent flat fills (zero gradients) */}
          <path d={histArea} fill={strokePrimary} fillOpacity="0.075" />
          <path d={projArea} fill={strokePrimary} fillOpacity="0.025" />

          {/* Forecast dashed curve */}
          <path
            d={projPath}
            fill="none"
            stroke={strokeProjected}
            strokeWidth="1.75"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />

          {/* Actual live solid curve */}
          <path
            d={histPath}
            fill="none"
            stroke={strokePrimary}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Hover vertical guide */}
          {hoverIdx !== null && (
            <line
              x1={activeCoord.x}
              y1={padT}
              x2={activeCoord.x}
              y2={baselineY}
              stroke="#13151C"
              strokeOpacity="0.22"
              strokeWidth="1"
            />
          )}

          {/* Live Today halo when not scrubbing elsewhere */}
          {hoverIdx === null && (
            <circle
              cx={coords[todayIdx].x}
              cy={coords[todayIdx].y}
              r="9"
              fill={strokePrimary}
              fillOpacity="0.14"
            />
          )}

          {/* Active point marker */}
          <circle
            cx={activeCoord.x}
            cy={activeCoord.y}
            r="4.25"
            fill="#FFFFFF"
            stroke={activeIdx > todayIdx ? strokeProjected : strokePrimary}
            strokeWidth="2.25"
          />

          {/* X-axis dates */}
          {xTickIndices.map((idx) => (
            <text
              key={idx}
              x={coords[idx].x}
              y={H - 6}
              textAnchor={idx === 0 ? 'start' : idx === points.length - 1 ? 'end' : 'middle'}
              fill={idx === todayIdx ? '#13151C' : '#8B90A3'}
              fontSize="10.5"
              fontWeight={idx === todayIdx ? '500' : '400'}
              fontFamily="Instrument Sans, -apple-system, sans-serif"
            >
              {points[idx].dateLabel}
            </text>
          ))}
        </svg>
      </div>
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
 * Pixel-exact responsive Sablier/Mercury vesting schedule chart with
 * soft cobalt schedule envelope, emerald unlocked progress, milestone ticks,
 * cliff annotation, and smooth floating tooltip scrubbing.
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
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const width = useContainerWidth(wrapRef, 820);
  const [hoverFrac, setHoverFrac] = useState<number | null>(null);

  const duration = Math.max(1, endTime - startTime);
  const cliffFrac = Math.max(0, Math.min(1, (cliffTime - startTime) / duration));
  const nowFrac = Math.max(0, Math.min(1, progressPct / 100));

  const H = 204;
  const padL = 48;
  const padR = 16;
  const padT = 20;
  const padB = 30;
  const innerW = Math.max(120, width - padL - padR);
  const innerH = H - padT - padB;

  const toX = (f: number) => padL + f * innerW;
  const toY = (amt: number) => padT + (1 - (totalAmount > 0 ? amt / totalAmount : 0)) * innerH;
  const valueAt = (f: number) => (f < cliffFrac ? 0 : totalAmount * f);

  const baselineY = toY(0);
  const cliffX = toX(cliffFrac);
  const cliffY = toY(totalAmount * cliffFrac);
  const nowX = toX(nowFrac);
  const nowVal = cancelled ? totalAmount : pastCliff ? totalAmount * nowFrac : 0;
  const nowY = toY(nowVal);

  const schedulePath =
    cliffFrac > 0
      ? `M ${toX(0)} ${baselineY} L ${cliffX} ${baselineY} L ${cliffX} ${cliffY} L ${toX(1)} ${toY(totalAmount)}`
      : `M ${toX(0)} ${baselineY} L ${toX(1)} ${toY(totalAmount)}`;

  const scheduleArea = `${schedulePath} L ${toX(1)} ${baselineY} L ${toX(0)} ${baselineY} Z`;

  const vestedPath =
    nowFrac <= cliffFrac
      ? `M ${toX(0)} ${baselineY} L ${nowX} ${baselineY}`
      : cliffFrac > 0
        ? `M ${toX(0)} ${baselineY} L ${cliffX} ${baselineY} L ${cliffX} ${cliffY} L ${nowX} ${nowY}`
        : `M ${toX(0)} ${baselineY} L ${nowX} ${nowY}`;

  const vestedArea = `${vestedPath} L ${nowX} ${baselineY} L ${toX(0)} ${baselineY} Z`;

  const inspectFrac = hoverFrac ?? nowFrac;
  const inspectVal = hoverFrac !== null ? valueAt(hoverFrac) : nowVal;
  const inspectRemain = Math.max(0, totalAmount - inspectVal);
  const inspectTs = Math.round(startTime + inspectFrac * duration);
  const inspectX = toX(inspectFrac);
  const inspectY = toY(inspectVal);

  const yTicks = [totalAmount, totalAmount * 0.5, 0];
  const milestoneFracs = [0.25, 0.5, 0.75, 1.0].filter((f) => f >= cliffFrac);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left - padL;
    const f = Math.max(0, Math.min(1, relX / innerW));
    setHoverFrac(f);
  };

  const tooltipW = 192;
  const tooltipLeft = Math.max(
    padL,
    Math.min(width - padR - tooltipW, inspectX - tooltipW / 2)
  );

  return (
    <div ref={wrapRef} className="relative select-none">
      {/* Header Legend + Live Summary */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-3 text-secondary">
          <span className="font-medium text-ink">
            {hoverFrac !== null
              ? formatDateTimeShort(inspectTs)
              : cancelled
                ? 'Stream settled'
                : `Live progress · ${progressPct.toFixed(2)}%`}
          </span>
          <span className="font-mono text-muted tabular-nums">
            {inspectVal.toFixed(4)} / {totalAmount.toFixed(2)} tUSD8
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11.5px] text-muted">
          <span className="inline-flex items-center gap-1.5 text-secondary">
            <span className="h-2 w-2 rounded-full bg-[#157A4B]" />
            Unlocked
          </span>
          <span className="inline-flex items-center gap-1.5 text-secondary">
            <span className="h-2 w-2 rounded-full bg-[#3D52D5]" />
            Schedule
          </span>
          {cliffFrac > 0 && (
            <span className="inline-flex items-center gap-1.5 text-warn">
              <span className="h-2 w-2 rounded-full bg-warn" />
              Cliff {Math.round(cliffFrac * 100)}%
            </span>
          )}
        </div>
      </div>

      <div className="relative">
        {hoverFrac !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-[7px] border border-[#262936] bg-[#13151C] px-2.5 py-1.5 text-[11px] text-white"
            style={{ left: `${tooltipLeft}px`, width: `${tooltipW}px` }}
          >
            <div className="flex items-center justify-between text-[#9DA3B8]">
              <span>{formatShortDate(inspectTs)}</span>
              <span className="font-mono">{Math.round(inspectFrac * 100)}% elapsed</span>
            </div>
            <div className="mt-0.5 font-mono text-[12.5px] font-medium tabular-nums text-white">
              {inspectVal.toFixed(4)} tUSD8 unlocked
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-[#9DA3B8]">
              Remaining: {inspectRemain.toFixed(4)} tUSD8
            </div>
          </div>
        )}

        <svg
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          className="block w-full cursor-crosshair overflow-visible"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverFrac(null)}
          role="img"
          aria-label="Continuous salary vesting curve"
        >
          {/* Horizontal dashed gridlines & Y labels */}
          {yTicks.map((tick, idx) => {
            const y = toY(tick);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke={tick === 0 ? '#E3E6EE' : '#ECEEF4'}
                  strokeWidth="1"
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 9}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#8B90A3"
                  fontSize="10.5"
                  fontFamily="Instrument Sans, -apple-system, sans-serif"
                >
                  {tick.toFixed(2)}
                </text>
              </g>
            );
          })}

          {/* Full vesting schedule envelope (cobalt flat fill + crisp curve) */}
          <path d={scheduleArea} fill="#3D52D5" fillOpacity="0.06" />
          <path
            d={schedulePath}
            fill="none"
            stroke="#3D52D5"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Subtle milestone nodes at 25%, 50%, 75%, 100% */}
          {milestoneFracs.map((f) => (
            <circle
              key={f}
              cx={toX(f)}
              cy={toY(valueAt(f))}
              r="3"
              fill="#FFFFFF"
              stroke="#3D52D5"
              strokeWidth="1.6"
            />
          ))}

          {/* Cliff rule & callout */}
          {cliffFrac > 0 && (
            <g>
              <line
                x1={cliffX}
                y1={padT}
                x2={cliffX}
                y2={baselineY}
                stroke="#B4690E"
                strokeOpacity="0.55"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <rect
                x={cliffX + 6}
                y={padT}
                width="64"
                height="18"
                rx="4"
                fill="#FEF8EC"
                stroke="#F2D9A6"
                strokeWidth="1"
              />
              <text
                x={cliffX + 38}
                y={padT + 12}
                textAnchor="middle"
                fill="#9A5506"
                fontSize="10"
                fontFamily="Instrument Sans, -apple-system, sans-serif"
              >
                Cliff {Math.round(cliffFrac * 100)}%
              </text>
            </g>
          )}

          {/* Already-unlocked emerald overlay */}
          <path d={vestedArea} fill="#157A4B" fillOpacity="0.14" />
          <path
            d={vestedPath}
            fill="none"
            stroke="#157A4B"
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Vertical scrub / live guide */}
          <line
            x1={inspectX}
            y1={padT}
            x2={inspectX}
            y2={baselineY}
            stroke={hoverFrac !== null ? '#13151C' : '#157A4B'}
            strokeOpacity={hoverFrac !== null ? '0.24' : '0.4'}
            strokeWidth="1"
            strokeDasharray={hoverFrac !== null ? undefined : '2 3'}
          />

          {/* Halo beacon on live progress */}
          {hoverFrac === null && (
            <circle cx={nowX} cy={nowY} r="9" fill="#157A4B" fillOpacity="0.16" />
          )}

          {/* Active dot */}
          <circle
            cx={inspectX}
            cy={inspectY}
            r="4.5"
            fill="#FFFFFF"
            stroke={hoverFrac !== null ? '#3D52D5' : '#157A4B'}
            strokeWidth="2.25"
          />

          {/* X-axis dates */}
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <text
              key={f}
              x={toX(f)}
              y={H - 7}
              textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}
              fill="#8B90A3"
              fontSize="10.5"
              fontFamily="Instrument Sans, -apple-system, sans-serif"
            >
              {formatShortDate(Math.round(startTime + f * duration))}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}
