import { ReactElement, useMemo, useState } from 'react';
import {
  AlertEvent,
  News2Assessment,
  ObservationQuality,
  ResolvedObservation,
  Spo2Scale,
} from '../../types/clinical';

export type ChartMetricKey = 'news2' | 'rr' | 'spo2' | 'sbp' | 'hr' | 'temp';

interface VitalTrendChartProps {
  metric: ChartMetricKey;
  resolvedTimeline: ResolvedObservation[];
  assessments: News2Assessment[];
  quality: ObservationQuality;
  firedAlerts: AlertEvent[];
  spo2Scale: Spo2Scale;
  threshold: number;
  eventTimestampHours: number | null;
  eventLabel: string | null;
  showOutcomeMarker: boolean;
}

interface MetricSpec {
  label: string;
  unit: string;
  yMin: number;
  yMax: number;
  normalLow: number;
  normalHigh: number;
  color: string;
  ticks: number[];
}

function getMetricSpec(metric: ChartMetricKey, scale: Spo2Scale): MetricSpec {
  switch (metric) {
    case 'news2':
      return {
        label: 'NEWS2 Aggregate Score',
        unit: 'pts',
        yMin: 0,
        yMax: 15,
        normalLow: 0,
        normalHigh: 4,
        color: '#1D4ED8',
        ticks: [0, 3, 5, 7, 10, 14],
      };
    case 'rr':
      return {
        label: 'Respiratory Rate',
        unit: '/min',
        yMin: 6,
        yMax: 34,
        normalLow: 12,
        normalHigh: 20,
        color: '#0F766E',
        ticks: [8, 12, 20, 24, 30],
      };
    case 'spo2':
      return {
        label: scale === 2 ? 'SpO₂ (Scale 2 Target)' : 'SpO₂ Saturation',
        unit: '%',
        yMin: 80,
        yMax: 100,
        normalLow: scale === 2 ? 88 : 96,
        normalHigh: scale === 2 ? 92 : 100,
        color: '#0369A1',
        ticks: [82, 88, 92, 96, 100],
      };
    case 'sbp':
      return {
        label: 'Systolic Blood Pressure',
        unit: 'mmHg',
        yMin: 70,
        yMax: 170,
        normalLow: 111,
        normalHigh: 150,
        color: '#4338CA',
        ticks: [80, 90, 110, 130, 150, 170],
      };
    case 'hr':
      return {
        label: 'Heart Rate',
        unit: 'bpm',
        yMin: 40,
        yMax: 145,
        normalLow: 51,
        normalHigh: 90,
        color: '#B91C1C',
        ticks: [50, 70, 90, 110, 130],
      };
    case 'temp':
      return {
        label: 'Temperature',
        unit: '°C',
        yMin: 34.5,
        yMax: 40.2,
        normalLow: 36.1,
        normalHigh: 38.0,
        color: '#B45309',
        ticks: [35, 36.1, 37, 38, 39, 40],
      };
  }
}

export function VitalTrendChart({
  metric,
  resolvedTimeline,
  assessments,
  quality,
  firedAlerts,
  spo2Scale,
  threshold,
  eventTimestampHours,
  eventLabel,
  showOutcomeMarker,
}: VitalTrendChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 820;
  const height = 276;
  const pad = { top: 24, right: 24, bottom: 38, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const spec = getMetricSpec(metric, spo2Scale);

  const { tMin, tMax, points } = useMemo(() => {
    const times = resolvedTimeline.map((r) => r.raw.timestampHours);
    if (showOutcomeMarker && eventTimestampHours !== null) times.push(eventTimestampHours);
    const min = Math.min(...times, 0);
    const max = Math.max(...times, min + 12);

    const pts = resolvedTimeline.map((r, i) => {
      const a = assessments[i];
      if (metric === 'news2') {
        return {
          idx: i,
          t: r.raw.timestampHours,
          clock: r.raw.clockLabel,
          value: a.aggregateScore,
          minPossible: a.minPossibleScore,
          maxPossible: a.maxPossibleScore,
          source: r.missingCount > 0 ? 'partial' : r.carriedCount > 0 ? 'carried' : 'observed',
          ageHours: 0,
          missingCount: r.missingCount,
          carriedCount: r.carriedCount,
          assessment: a,
          rawNote: r.raw.note,
        };
      }
      const field = r[metric];
      return {
        idx: i,
        t: r.raw.timestampHours,
        clock: r.raw.clockLabel,
        value: field.value,
        minPossible: null as number | null,
        maxPossible: null as number | null,
        source: field.source,
        ageHours: field.ageHours,
        missingCount: r.missingCount,
        carriedCount: r.carriedCount,
        assessment: a,
        rawNote: r.raw.note,
      };
    });

    return { tMin: min, tMax: max, points: pts };
  }, [metric, resolvedTimeline, assessments, eventTimestampHours, showOutcomeMarker]);

  const dynYMax = useMemo(() => {
    if (metric === 'news2') {
      const highest = Math.max(
        spec.yMax,
        ...points.map((p) => p.maxPossible ?? p.value ?? 0)
      );
      return Math.min(20, Math.max(12, Math.ceil(highest / 2) * 2));
    }
    return spec.yMax;
  }, [metric, points, spec.yMax]);

  const toX = (t: number) =>
    tMax === tMin ? pad.left + plotW / 2 : pad.left + ((t - tMin) / (tMax - tMin)) * plotW;

  const toY = (v: number) =>
    pad.top + (1 - (v - spec.yMin) / (dynYMax - spec.yMin)) * plotH;

  const xTicks = useMemo(() => {
    const count = 6;
    const arr: number[] = [];
    for (let i = 0; i <= count; i++) {
      arr.push(+(tMin + ((tMax - tMin) * i) / count).toFixed(1));
    }
    return arr;
  }, [tMin, tMax]);

  const hovered = hoverIdx !== null ? points[hoverIdx] : null;
  const alertTimes = new Set(firedAlerts.map((a) => a.timestampHours));

  return (
    <div className="relative w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 text-xs text-[#475569]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-medium text-[#0F172A]">
            {spec.label} <span className="font-mono font-normal text-[#64748B]">({spec.unit})</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full" style={{ backgroundColor: spec.color }} />
            Observed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full border-2 bg-white" style={{ borderColor: '#64748B' }} />
            Carried / Imputed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3 h-2.5 border border-[#CBD5E1] gap-hatch" />
            Gap ≥ 4h
          </span>
          {metric === 'news2' && (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-0.5 bg-[#B91C1C]" />
              Threshold ≥ {threshold}
            </span>
          )}
        </div>
        <div className="font-mono text-[11px] text-[#64748B] tabular-nums">
          Reference band: {spec.normalLow}–{spec.normalHigh} {spec.unit}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[600px] h-auto block select-none"
          role="img"
          aria-label={`${spec.label} trend chart`}
        >
          <defs>
            <pattern id="obs-gap-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#94A3B8" strokeWidth="1" strokeOpacity="0.32" />
            </pattern>
          </defs>

          {/* Normal reference band */}
          <rect
            x={pad.left}
            y={toY(Math.min(dynYMax, spec.normalHigh))}
            width={plotW}
            height={Math.max(
              0,
              toY(Math.max(spec.yMin, spec.normalLow)) - toY(Math.min(dynYMax, spec.normalHigh))
            )}
            fill="#0F766E"
            fillOpacity={0.055}
          />

          {/* Horizontal gridlines */}
          {spec.ticks.map((tick) => {
            if (tick < spec.yMin || tick > dynYMax) return null;
            const y = toY(tick);
            return (
              <g key={tick}>
                <line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={y}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#64748B] text-[10px]"
                  style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Shaded observation gap zones (>= 4h) */}
          {quality.gapSpans.map((g, idx) => {
            const x1 = toX(g.startHours);
            const x2 = toX(g.endHours);
            return (
              <g key={idx}>
                <rect
                  x={x1}
                  y={pad.top}
                  width={Math.max(2, x2 - x1)}
                  height={plotH}
                  fill="url(#obs-gap-hatch)"
                />
                <text
                  x={(x1 + x2) / 2}
                  y={pad.top + 12}
                  textAnchor="middle"
                  className="fill-[#64748B] text-[9.5px]"
                  style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                >
                  {g.durationHours.toFixed(1)}h gap
                </text>
              </g>
            );
          })}

          {/* Threshold reference line for NEWS2 */}
          {metric === 'news2' && threshold <= dynYMax && (
            <g>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={toY(threshold)}
                y2={toY(threshold)}
                stroke="#B91C1C"
                strokeWidth={1.25}
                strokeDasharray="5 4"
                strokeOpacity={0.75}
              />
              <text
                x={width - pad.right - 2}
                y={toY(threshold) - 5}
                textAnchor="end"
                className="fill-[#B91C1C] text-[9.5px] font-medium"
                style={{ fontFamily: 'IBM Plex Mono, monospace' }}
              >
                Alert threshold ({threshold})
              </text>
            </g>
          )}

          {/* Ground-truth clinical deterioration event marker (optional evaluation context) */}
          {showOutcomeMarker && eventTimestampHours !== null && (
            <g>
              <line
                x1={toX(eventTimestampHours)}
                x2={toX(eventTimestampHours)}
                y1={pad.top}
                y2={pad.top + plotH}
                stroke="#0F172A"
                strokeWidth={1.2}
                strokeDasharray="3 3"
              />
              <rect
                x={Math.min(width - pad.right - 92, toX(eventTimestampHours) - 44)}
                y={pad.top - 18}
                width={88}
                height={15}
                rx={2}
                fill="#0F172A"
              />
              <text
                x={Math.min(width - pad.right - 48, toX(eventTimestampHours))}
                y={pad.top - 7}
                textAnchor="middle"
                className="fill-white text-[9px] font-medium"
                style={{ fontFamily: 'IBM Plex Mono, monospace' }}
              >
                {eventLabel ? 'Event Onset' : 'Outcome'}
              </text>
            </g>
          )}

          {/* Fired alert vertical ticks along bottom */}
          {firedAlerts.map((a) => {
            const ax = toX(a.timestampHours);
            return (
              <g key={a.id}>
                <line
                  x1={ax}
                  x2={ax}
                  y1={pad.top + plotH - 8}
                  y2={pad.top + plotH + 2}
                  stroke="#B91C1C"
                  strokeWidth={2}
                />
                <polygon
                  points={`${ax},${pad.top + plotH - 13} ${ax - 4},${pad.top + plotH - 7} ${ax + 4},${pad.top + plotH - 7}`}
                  fill="#B91C1C"
                />
              </g>
            );
          })}

          {/* Uncertainty interval whiskers on NEWS2 when parameters are missing */}
          {metric === 'news2' &&
            points.map((p) => {
              if (p.minPossible === null || p.maxPossible === null || p.maxPossible <= p.minPossible) {
                return null;
              }
              const x = toX(p.t);
              const yLow = toY(p.minPossible);
              const yHigh = toY(Math.min(dynYMax, p.maxPossible));
              return (
                <g key={`unc-${p.idx}`}>
                  <line
                    x1={x}
                    x2={x}
                    y1={yLow}
                    y2={yHigh}
                    stroke="#64748B"
                    strokeWidth={2}
                    strokeOpacity={0.45}
                    strokeDasharray="2 2"
                  />
                  <line x1={x - 4} x2={x + 4} y1={yHigh} y2={yHigh} stroke="#64748B" strokeWidth={1.5} />
                </g>
              );
            })}

          {/* Connecting line segments (solid observed, dashed across carried/missing gaps) */}
          {(() => {
            const segs: ReactElement[] = [];
            let prevValid: (typeof points)[number] | null = null;
            for (const p of points) {
              if (p.value === null) continue;
              if (prevValid) {
                const isImputed =
                  p.source === 'carried' ||
                  p.source === 'median' ||
                  prevValid.source === 'carried' ||
                  prevValid.source === 'median' ||
                  p.idx - prevValid.idx > 1;
                segs.push(
                  <line
                    key={`seg-${prevValid.idx}-${p.idx}`}
                    x1={toX(prevValid.t)}
                    y1={toY(prevValid.value!)}
                    x2={toX(p.t)}
                    y2={toY(p.value)}
                    stroke={isImputed ? '#64748B' : spec.color}
                    strokeWidth={isImputed ? 1.5 : 2.1}
                    strokeDasharray={isImputed ? '4 3' : undefined}
                  />
                );
              }
              prevValid = p;
            }
            return segs;
          })()}

          {/* Hover crosshair */}
          {hovered && (
            <line
              x1={toX(hovered.t)}
              x2={toX(hovered.t)}
              y1={pad.top}
              y2={pad.top + plotH}
              stroke="#475569"
              strokeWidth={1}
              strokeDasharray="2 2"
            />
          )}

          {/* Data markers */}
          {points.map((p) => {
            const cx = toX(p.t);
            const isAlert = alertTimes.has(p.t);
            const isHovered = hoverIdx === p.idx;

            if (p.value === null) {
              return (
                <g key={`pt-${p.idx}`}>
                  <line
                    x1={cx - 4}
                    x2={cx + 4}
                    y1={pad.top + plotH - 4}
                    y2={pad.top + plotH - 12}
                    stroke="#94A3B8"
                    strokeWidth={1.5}
                  />
                  <line
                    x1={cx - 4}
                    x2={cx + 4}
                    y1={pad.top + plotH - 12}
                    y2={pad.top + plotH - 4}
                    stroke="#94A3B8"
                    strokeWidth={1.5}
                  />
                </g>
              );
            }

            const cy = toY(p.value);
            const isHollow = p.source === 'carried' || p.source === 'median';
            const strokeColor = isAlert ? '#B91C1C' : isHollow ? '#64748B' : spec.color;

            return (
              <g key={`pt-${p.idx}`}>
                {isHovered && (
                  <circle cx={cx} cy={cy} r={8} fill={strokeColor} fillOpacity={0.14} />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isAlert ? 4.8 : isHovered ? 4.5 : 3.6}
                  fill={isHollow ? '#FFFFFF' : strokeColor}
                  stroke={strokeColor}
                  strokeWidth={isHollow ? 2 : 1.5}
                />
                {p.source === 'partial' && (
                  <circle cx={cx} cy={cy} r={6.2} fill="none" stroke="#B45309" strokeWidth={1.2} strokeDasharray="2 1.5" />
                )}
              </g>
            );
          })}

          {/* Axes */}
          <line x1={pad.left} x2={width - pad.right} y1={pad.top + plotH} y2={pad.top + plotH} stroke="#CBD5E1" strokeWidth={1} />
          {xTicks.map((t) => (
            <text
              key={t}
              x={toX(t)}
              y={height - 14}
              textAnchor="middle"
              className="fill-[#64748B] text-[10px]"
              style={{ fontFamily: 'IBM Plex Mono, monospace' }}
            >
              +{t}h
            </text>
          ))}

          {/* Invisible interactive hit columns */}
          {points.map((p, i) => {
            const x = toX(p.t);
            const left = i === 0 ? pad.left : (toX(points[i - 1].t) + x) / 2;
            const right = i === points.length - 1 ? width - pad.right : (x + toX(points[i + 1].t)) / 2;
            return (
              <rect
                key={`hit-${p.idx}`}
                x={left}
                y={pad.top}
                width={Math.max(8, right - left)}
                height={plotH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            );
          })}
        </svg>
      </div>

      {/* Live readout bar below chart (no overlapping tooltip collisions) */}
      <div className="mt-2 pt-2.5 border-t border-[#E6EAF0] min-h-[28px] flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
        {hovered ? (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
              <span className="font-semibold text-[#0F172A]">
                {hovered.clock} (+{hovered.t.toFixed(1)}h)
              </span>
              <span className="text-[#CBD5E1]">·</span>
              <span className="text-[#0F172A]">
                {hovered.value === null
                  ? 'Missing'
                  : `${hovered.value}${metric === 'temp' ? '' : ''} ${spec.unit}`}
                {metric === 'news2' &&
                  hovered.maxPossible !== null &&
                  hovered.maxPossible > (hovered.value ?? 0) && (
                    <span className="text-[#B45309] ml-1">
                      (bound {hovered.value}–{hovered.maxPossible})
                    </span>
                  )}
              </span>
              <span className="text-[#CBD5E1]">·</span>
              <span>
                {hovered.source === 'observed'
                  ? 'Observed'
                  : hovered.source === 'partial'
                  ? `Partial (${hovered.missingCount} missing, ${hovered.carriedCount} carried)`
                  : hovered.source === 'carried'
                  ? `Carried (${hovered.ageHours.toFixed(1)}h old)`
                  : hovered.source === 'median'
                  ? 'Imputed baseline'
                  : 'Not recorded'}
              </span>
              <span className="text-[#CBD5E1]">·</span>
              <span>NEWS2 {hovered.assessment.aggregateScore} ({hovered.assessment.riskTier})</span>
            </div>
            {hovered.rawNote && (
              <span className="text-[#64748B] truncate max-w-[340px]">Note: {hovered.rawNote}</span>
            )}
          </>
        ) : (
          <span className="text-[#64748B]">
            Hover over the chart to inspect exact observation values, data-source flags, and uncertainty bounds.
          </span>
        )}
      </div>
    </div>
  );
}
