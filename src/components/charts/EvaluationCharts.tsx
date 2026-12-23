import { useState } from 'react';
import { PatientEvaluationResult, ThresholdCurvePoint } from '../../types/clinical';

interface ThresholdTradeoffChartProps {
  curve: ThresholdCurvePoint[];
  activeThreshold: number;
  onSelectThreshold: (t: number) => void;
}

export function ThresholdTradeoffChart({
  curve,
  activeThreshold,
  onSelectThreshold,
}: ThresholdTradeoffChartProps) {
  const [hoverT, setHoverT] = useState<number | null>(null);

  const width = 480;
  const height = 240;
  const pad = { top: 20, right: 24, bottom: 38, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxFA = Math.max(80, ...curve.map((p) => p.falseAlarmsPer100PtDays));
  const maxLead = Math.max(10, ...curve.map((p) => p.medianLeadTimeHours ?? 0));

  const toX = (fa: number) => pad.left + (fa / maxFA) * plotW;
  const toY = (lead: number) => pad.top + (1 - lead / maxLead) * plotH;

  const activePoint = curve.find((p) => p.threshold === (hoverT ?? activeThreshold));

  const pathD = curve
    .filter((p) => p.medianLeadTimeHours !== null)
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.falseAlarmsPer100PtDays)} ${toY(p.medianLeadTimeHours!)}`)
    .join(' ');

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" role="img" aria-label="Lead time versus false alarm rate trade-off curve">
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const y = pad.top + (1 - frac) * plotH;
          const x = pad.left + frac * plotW;
          return (
            <g key={frac}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="#E2E8F0" strokeWidth={1} />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#64748B] text-[10px]"
                style={{ fontFamily: 'IBM Plex Mono, monospace' }}
              >
                {(frac * maxLead).toFixed(0)}h
              </text>
              <text
                x={x}
                y={height - 18}
                textAnchor="middle"
                className="fill-[#64748B] text-[10px]"
                style={{ fontFamily: 'IBM Plex Mono, monospace' }}
              >
                {Math.round(frac * maxFA)}
              </text>
            </g>
          );
        })}

        <text
          x={pad.left + plotW / 2}
          y={height - 4}
          textAnchor="middle"
          className="fill-[#475569] text-[10px]"
        >
          False alarms per 100 patient-days (lower is better)
        </text>
        <text
          x={14}
          y={pad.top + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
          className="fill-[#475569] text-[10px]"
        >
          Median lead time
        </text>

        {pathD && <path d={pathD} fill="none" stroke="#1D4ED8" strokeWidth={1.8} />}

        {curve.map((p) => {
          if (p.medianLeadTimeHours === null) return null;
          const cx = toX(p.falseAlarmsPer100PtDays);
          const cy = toY(p.medianLeadTimeHours);
          const isActive = p.threshold === activeThreshold;
          const isHover = p.threshold === hoverT;
          return (
            <g
              key={p.threshold}
              className="cursor-pointer"
              onMouseEnter={() => setHoverT(p.threshold)}
              onMouseLeave={() => setHoverT(null)}
              onClick={() => onSelectThreshold(p.threshold)}
            >
              {isActive && <circle cx={cx} cy={cy} r={10} fill="#1D4ED8" fillOpacity={0.14} />}
              <circle
                cx={cx}
                cy={cy}
                r={isActive ? 5.5 : isHover ? 5 : 4}
                fill={isActive ? '#1D4ED8' : '#FFFFFF'}
                stroke="#1D4ED8"
                strokeWidth={2}
              />
              <text
                x={cx}
                y={cy - 9}
                textAnchor="middle"
                className={`text-[9.5px] ${isActive ? 'fill-[#1D4ED8] font-semibold' : 'fill-[#475569]'}`}
                style={{ fontFamily: 'IBM Plex Mono, monospace' }}
              >
                ≥{p.threshold}
              </text>
            </g>
          );
        })}
      </svg>

      {activePoint && (
        <div className="mt-2 pt-2 border-t border-[#E6EAF0] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-[#475569]">
          <span className="font-semibold text-[#0F172A]">Threshold ≥ {activePoint.threshold}</span>
          <span>
            Sens {(activePoint.sensitivity * 100).toFixed(0)}% · PPV {(activePoint.ppv * 100).toFixed(0)}% ·{' '}
            {activePoint.falseAlarmsPer100PtDays} FA/100pt-d · Lead{' '}
            {activePoint.medianLeadTimeHours !== null ? `${activePoint.medianLeadTimeHours}h` : '—'}
          </span>
        </div>
      )}
    </div>
  );
}

interface RocCurveChartProps {
  curve: ThresholdCurvePoint[];
  activeThreshold: number;
  onSelectThreshold: (t: number) => void;
}

export function RocCurveChart({ curve, activeThreshold, onSelectThreshold }: RocCurveChartProps) {
  const [hoverT, setHoverT] = useState<number | null>(null);

  const width = 480;
  const height = 240;
  const pad = { top: 20, right: 24, bottom: 38, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const toX = (fpr: number) => pad.left + fpr * plotW;
  const toY = (tpr: number) => pad.top + (1 - tpr) * plotH;

  // Sort by FPR ascending for clean ROC polyline
  const sorted = [...curve].sort((a, b) => a.falsePositiveRate - b.falsePositiveRate || a.sensitivity - b.sensitivity);
  const pathD = sorted
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.falsePositiveRate)} ${toY(p.sensitivity)}`)
    .join(' ');

  const activePoint = curve.find((p) => p.threshold === (hoverT ?? activeThreshold));

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto block" role="img" aria-label="ROC curve across NEWS2 thresholds">
        {[0, 0.25, 0.5, 0.75, 1].map((v) => {
          const y = toY(v);
          const x = toX(v);
          return (
            <g key={v}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="#E2E8F0" strokeWidth={1} />
              <line x1={x} x2={x} y1={pad.top} y2={pad.top + plotH} stroke="#F1F5F9" strokeWidth={1} />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#64748B] text-[10px]"
                style={{ fontFamily: 'IBM Plex Mono, monospace' }}
              >
                {Math.round(v * 100)}%
              </text>
              <text
                x={x}
                y={height - 18}
                textAnchor="middle"
                className="fill-[#64748B] text-[10px]"
                style={{ fontFamily: 'IBM Plex Mono, monospace' }}
              >
                {Math.round(v * 100)}%
              </text>
            </g>
          );
        })}

        {/* Diagonal chance reference */}
        <line
          x1={toX(0)}
          y1={toY(0)}
          x2={toX(1)}
          y2={toY(1)}
          stroke="#CBD5E1"
          strokeWidth={1.2}
          strokeDasharray="4 4"
        />

        <text
          x={pad.left + plotW / 2}
          y={height - 4}
          textAnchor="middle"
          className="fill-[#475569] text-[10px]"
        >
          Patient-level False Positive Rate (1 − Specificity)
        </text>
        <text
          x={14}
          y={pad.top + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
          className="fill-[#475569] text-[10px]"
        >
          Sensitivity (Recall)
        </text>

        <path d={pathD} fill="none" stroke="#0F766E" strokeWidth={2} />

        {curve.map((p) => {
          const cx = toX(p.falsePositiveRate);
          const cy = toY(p.sensitivity);
          const isActive = p.threshold === activeThreshold;
          const isHover = p.threshold === hoverT;
          return (
            <g
              key={p.threshold}
              className="cursor-pointer"
              onMouseEnter={() => setHoverT(p.threshold)}
              onMouseLeave={() => setHoverT(null)}
              onClick={() => onSelectThreshold(p.threshold)}
            >
              {isActive && <circle cx={cx} cy={cy} r={10} fill="#0F766E" fillOpacity={0.14} />}
              <circle
                cx={cx}
                cy={cy}
                r={isActive ? 5.5 : isHover ? 5 : 3.8}
                fill={isActive ? '#0F766E' : '#FFFFFF'}
                stroke="#0F766E"
                strokeWidth={2}
              />
            </g>
          );
        })}
      </svg>

      {activePoint && (
        <div className="mt-2 pt-2 border-t border-[#E6EAF0] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-[#475569]">
          <span className="font-semibold text-[#0F172A]">Click any point to apply threshold</span>
          <span>
            TP {activePoint.tp} · FP {activePoint.fp} · FN {activePoint.fn} · TN {activePoint.tn}
          </span>
        </div>
      )}
    </div>
  );
}

interface CohortTimelineMatrixProps {
  results: PatientEvaluationResult[];
  onOpenPatient: (patientId: string) => void;
}

export function CohortTimelineMatrix({ results, onOpenPatient }: CohortTimelineMatrixProps) {
  const maxHour = Math.max(
    20,
    ...results.map((r) =>
      Math.max(
        r.quality.windowHours,
        r.patient.eventTimestampHours ?? 0,
        ...r.firedAlerts.map((a) => a.timestampHours)
      )
    )
  );

  const outcomeStyle: Record<PatientEvaluationResult['outcomeClassification'], string> = {
    TP: 'text-[#0F766E] font-semibold',
    FP: 'text-[#B45309] font-semibold',
    FN: 'text-[#B91C1C] font-semibold',
    TN: 'text-[#64748B]',
  };

  return (
    <div className="w-full overflow-x-auto">
      <div className="min-w-[680px]">
        <div className="grid grid-cols-[170px_1fr_76px_80px] gap-3 pb-2 border-b border-[#DDE2EA] text-[11px] font-medium text-[#64748B]">
          <span>Case / Pattern</span>
          <div className="flex justify-between font-mono tabular-nums px-1">
            <span>0h</span>
            <span>{Math.round(maxHour * 0.25)}h</span>
            <span>{Math.round(maxHour * 0.5)}h</span>
            <span>{Math.round(maxHour * 0.75)}h</span>
            <span>{Math.round(maxHour)}h</span>
          </div>
          <span className="text-right">Lead Time</span>
          <span className="text-right">Outcome</span>
        </div>

        <div className="divide-y divide-[#EEF1F5]">
          {results.map((r) => {
            const pct = (h: number) => `${Math.max(0, Math.min(100, (h / maxHour) * 100))}%`;
            return (
              <button
                key={r.patient.id}
                type="button"
                onClick={() => onOpenPatient(r.patient.id)}
                className="w-full grid grid-cols-[170px_1fr_76px_80px] gap-3 items-center py-2.5 text-left hover:bg-[#F8FAFC] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#0F172A] truncate">
                    {r.patient.caseCode}{' '}
                    <span className="text-[#64748B] font-normal">· {r.patient.bed}</span>
                  </div>
                  <div className="text-[11px] text-[#64748B] truncate">{r.patient.patternArchetype}</div>
                </div>

                <div className="relative h-6 bg-[#F1F4F8] rounded-sm overflow-hidden">
                  {/* Monitoring coverage span */}
                  <div
                    className="absolute top-2.5 h-1 bg-[#CBD5E1]"
                    style={{ left: '0%', width: pct(r.quality.windowHours) }}
                  />
                  {/* Observation gap bands */}
                  {r.quality.gapSpans.map((g, gi) => (
                    <div
                      key={gi}
                      title={`${g.durationHours.toFixed(1)}h observation gap`}
                      className="absolute top-0 bottom-0 gap-hatch border-x border-[#CBD5E1]/70"
                      style={{
                        left: pct(g.startHours),
                        width: `${Math.max(1.5, ((g.endHours - g.startHours) / maxHour) * 100)}%`,
                      }}
                    />
                  ))}
                  {/* Fired alert ticks */}
                  {r.firedAlerts.map((a) => (
                    <div
                      key={a.id}
                      title={`Alert fired at +${a.timestampHours}h (NEWS2 ${a.news2Score})`}
                      className={`absolute top-1 bottom-1 w-1.5 -translate-x-1/2 rounded-[1px] ${
                        r.patient.hasGroundTruthEvent ? 'bg-[#1D4ED8]' : 'bg-[#B45309]'
                      }`}
                      style={{ left: pct(a.timestampHours) }}
                    />
                  ))}
                  {/* Ground truth clinical event onset */}
                  {r.patient.eventTimestampHours !== null && (
                    <div
                      title={`Ground-truth event onset at +${r.patient.eventTimestampHours}h`}
                      className="absolute top-0 bottom-0 w-0.5 bg-[#0F172A] -translate-x-1/2"
                      style={{ left: pct(r.patient.eventTimestampHours) }}
                    />
                  )}
                </div>

                <div className="text-right font-mono text-xs tabular-nums text-[#0F172A]">
                  {r.leadTimeHours !== null ? `${r.leadTimeHours >= 0 ? '+' : ''}${r.leadTimeHours.toFixed(1)}h` : '—'}
                </div>

                <div className={`text-right font-mono text-xs tabular-nums ${outcomeStyle[r.outcomeClassification]}`}>
                  {r.outcomeClassification}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-[#64748B]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2 h-3 bg-[#1D4ED8] rounded-[1px]" /> True-event alert
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-2 h-3 bg-[#B45309] rounded-[1px]" /> False-alarm alert
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-0.5 h-3.5 bg-[#0F172A]" /> Ground-truth event onset
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-3 h-2.5 border border-[#CBD5E1] gap-hatch" /> Observation gap ≥ 4h
          </span>
        </div>
      </div>
    </div>
  );
}
