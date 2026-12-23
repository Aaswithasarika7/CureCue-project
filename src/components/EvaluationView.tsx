import { AlertPolicy, CohortEvaluationSummary, MissingDataPolicy } from '../types/clinical';
import {
  CohortTimelineMatrix,
  RocCurveChart,
  ThresholdTradeoffChart,
} from './charts/EvaluationCharts';
import { Download } from 'lucide-react';
import { downloadTextFile } from '../lib/storage';

interface EvaluationViewProps {
  evaluation: CohortEvaluationSummary;
  policy: AlertPolicy;
  onUpdatePolicy: (patch: Partial<AlertPolicy>, presetName?: string) => void;
  onOpenPatient: (patientId: string) => void;
}

const PRESETS: Array<{ name: string; description: string; patch: Partial<AlertPolicy> }> = [
  {
    name: 'High Sensitivity',
    description: 'NEWS2 ≥ 4 · Persist 1 · Cooldown 45m',
    patch: {
      aggregateThreshold: 4,
      singleParamRedTrigger: true,
      persistenceCount: 1,
      cooldownMinutes: 45,
      includeTrendEscalation: true,
    },
  },
  {
    name: 'Balanced RCP',
    description: 'NEWS2 ≥ 5 · Persist 2 · Cooldown 90m',
    patch: {
      aggregateThreshold: 5,
      singleParamRedTrigger: true,
      persistenceCount: 2,
      cooldownMinutes: 90,
      includeTrendEscalation: true,
    },
  },
  {
    name: 'Low-Fatigue',
    description: 'NEWS2 ≥ 6 · Persist 2 · Cooldown 120m',
    patch: {
      aggregateThreshold: 6,
      singleParamRedTrigger: false,
      persistenceCount: 2,
      cooldownMinutes: 120,
      includeTrendEscalation: false,
    },
  },
];

export function EvaluationView({
  evaluation,
  policy,
  onUpdatePolicy,
  onOpenPatient,
}: EvaluationViewProps) {
  const handleExportReport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      cohortSource: 'PhysioNet-style illustrative synthetic cohort (n=12)',
      policy,
      summary: {
        tp: evaluation.tp,
        fp: evaluation.fp,
        fn: evaluation.fn,
        tn: evaluation.tn,
        sensitivity: +evaluation.sensitivity.toFixed(3),
        specificity: +evaluation.specificity.toFixed(3),
        ppv: +evaluation.ppv.toFixed(3),
        nne: evaluation.nne,
        alertsPerBed24h: evaluation.alertsPerBed24h,
        falseAlarmsPer100PtDays: evaluation.falseAlarmsPer100PtDays,
        medianLeadTimeHours: evaluation.medianLeadTimeHours,
        earlyDetectionRate: +evaluation.earlyDetectionRate.toFixed(3),
        suppressedByCooldown: evaluation.suppressedByCooldownTotal,
        suppressedByPersistence: evaluation.suppressedByPersistenceTotal,
      },
      cases: evaluation.patientResults.map((r) => ({
        caseCode: r.patient.caseCode,
        archetype: r.patient.patternArchetype,
        groundTruthEvent: r.patient.hasGroundTruthEvent,
        outcome: r.outcomeClassification,
        leadTimeHours: r.leadTimeHours,
        firedAlerts: r.firedAlerts.length,
        completenessPct: r.quality.completenessPct,
        maxGapHours: r.quality.maxGapHours,
      })),
    };
    downloadTextFile(
      `wardline-evaluation-t${policy.aggregateThreshold}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#DDE2EA]">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Alert Quality & False-Alarm Evaluation
          </h1>
          <p className="text-sm text-[#475569]">
            Adjust threshold, persistence, cooldown, and missing-data rules to measure the trade-off between early detection lead time and alarm burden across the labelled PhysioNet-style cohort.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportReport}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white border border-[#DDE2EA] text-[#0F172A] rounded-md hover:bg-[#F8FAFC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> Export Evaluation JSON
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 bg-white border border-[#DDE2EA] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E6EAF0]">
        <div className="p-4">
          <div className="text-xs text-[#64748B]">Sensitivity (Recall)</div>
          <div className="mt-1 text-2xl font-mono font-semibold text-[#0F172A] tabular-nums">
            {(evaluation.sensitivity * 100).toFixed(0)}%
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#64748B]">
            TP {evaluation.tp} / {evaluation.tp + evaluation.fn} events
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">Precision (PPV)</div>
          <div className="mt-1 text-2xl font-mono font-semibold text-[#0F172A] tabular-nums">
            {(evaluation.ppv * 100).toFixed(0)}%
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#64748B]">
            NNE {evaluation.nne !== null ? `${evaluation.nne} reviews` : '—'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">False Alarm Rate</div>
          <div
            className={`mt-1 text-2xl font-mono font-semibold tabular-nums ${
              evaluation.falseAlarmsPer100PtDays > 35 ? 'text-[#B91C1C]' : 'text-[#0F172A]'
            }`}
          >
            {evaluation.falseAlarmsPer100PtDays}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">per 100 patient-days</div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">Median Lead Time</div>
          <div className="mt-1 text-2xl font-mono font-semibold text-[#0F766E] tabular-nums">
            {evaluation.medianLeadTimeHours !== null
              ? `${evaluation.medianLeadTimeHours.toFixed(1)}h`
              : '—'}
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#64748B]">
            {(evaluation.earlyDetectionRate * 100).toFixed(0)}% caught ≥ 2h early
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">Alarm Burden</div>
          <div className="mt-1 text-2xl font-mono font-semibold text-[#0F172A] tabular-nums">
            {evaluation.alertsPerBed24h}
          </div>
          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#64748B]">
            alerts/bed/24h · {evaluation.totalAlerts} total
          </div>
        </div>
      </div>

      {/* Main split: Policy Controls + Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-[310px_1fr] gap-6 items-start">
        {/* Left Calibration Controls */}
        <aside className="bg-white border border-[#DDE2EA] rounded-lg p-5 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">Policy Calibration</h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Changes recalculate ward alerts and evaluation curves immediately.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-[#64748B]">Quick Presets</div>
            <div className="grid grid-cols-1 gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => onUpdatePolicy(p.patch, p.name)}
                  className="text-left px-3 py-2 border border-[#DDE2EA] rounded-md hover:border-[#1D4ED8] hover:bg-blue-50/40 transition-colors cursor-pointer"
                >
                  <div className="text-xs font-medium text-[#0F172A]">{p.name}</div>
                  <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
                    {p.description}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E6EAF0] space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="th-range" className="font-medium text-[#334155]">
                  Aggregate NEWS2 threshold
                </label>
                <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums">
                  ≥ {policy.aggregateThreshold}
                </span>
              </div>
              <input
                id="th-range"
                type="range"
                min={2}
                max={9}
                step={1}
                value={policy.aggregateThreshold}
                onChange={(e) => onUpdatePolicy({ aggregateThreshold: Number(e.target.value) })}
                className="w-full accent-[#1D4ED8] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-[#64748B] tabular-nums">
                <span>2 (Sensitive)</span>
                <span>5 (RCP)</span>
                <span>9 (Specific)</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#334155]">
                Persistence confirmation window
              </div>
              <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#EDF0F5] rounded-md border border-[#DDE2EA]">
                {([1, 2, 3] as Array<1 | 2 | 3>).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => onUpdatePolicy({ persistenceCount: cnt })}
                    className={`py-1.5 text-xs font-mono font-medium rounded-[4px] transition-colors cursor-pointer ${
                      policy.persistenceCount === cnt
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {cnt}x
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#64748B]">
                Consecutive qualifying readings before alerting. Reduces transient spikes & probe artifacts.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="cd-range" className="font-medium text-[#334155]">
                  Alert cooldown window
                </label>
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {policy.cooldownMinutes} min
                </span>
              </div>
              <input
                id="cd-range"
                type="range"
                min={0}
                max={240}
                step={15}
                value={policy.cooldownMinutes}
                onChange={(e) => onUpdatePolicy({ cooldownMinutes: Number(e.target.value) })}
                className="w-full accent-[#1D4ED8] cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="mp-select" className="text-xs font-medium text-[#334155]">
                Missing-data strategy
              </label>
              <select
                id="mp-select"
                value={policy.missingDataPolicy}
                onChange={(e) =>
                  onUpdatePolicy({ missingDataPolicy: e.target.value as MissingDataPolicy })
                }
                className="w-full h-9 px-3 text-xs bg-white border border-[#DDE2EA] rounded-md text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="locf">LOCF (carry forward up to {policy.maxCarryHours}h)</option>
                <option value="strict">Strict observed only (lower/upper bounds)</option>
                <option value="median">Cohort physiological baseline imputation</option>
              </select>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={policy.singleParamRedTrigger}
                onChange={(e) => onUpdatePolicy({ singleParamRedTrigger: e.target.checked })}
                className="mt-0.5 rounded border-[#CBD5E1] text-[#1D4ED8]"
              />
              <span>
                Trigger on single parameter = 3
                <span className="block text-[11px] text-[#64748B]">
                  Catches isolated acute confusion or severe desaturation early
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={policy.includeTrendEscalation}
                onChange={(e) => onUpdatePolicy({ includeTrendEscalation: e.target.checked })}
                className="mt-0.5 rounded border-[#CBD5E1] text-[#1D4ED8]"
              />
              <span>
                Borderline trend cue (threshold − 1 + ≥2 worsening slopes)
                <span className="block text-[11px] text-[#64748B]">
                  Improves lead time on insidious respiratory climbs
                </span>
              </span>
            </label>
          </div>

          <div className="pt-3 border-t border-[#E6EAF0] text-[11px] font-mono tabular-nums text-[#64748B] space-y-1">
            <div className="flex justify-between">
              <span>Suppressed by persistence</span>
              <span className="text-[#0F172A]">{evaluation.suppressedByPersistenceTotal}</span>
            </div>
            <div className="flex justify-between">
              <span>Suppressed by cooldown</span>
              <span className="text-[#0F172A]">{evaluation.suppressedByCooldownTotal}</span>
            </div>
          </div>
        </aside>

        {/* Right Evaluation Charts & Matrices */}
        <div className="space-y-6 min-w-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-[#DDE2EA] rounded-lg p-5">
              <h2 className="text-sm font-semibold text-[#0F172A] mb-1">
                Lead Time vs False Alarm Rate
              </h2>
              <p className="text-xs text-[#64748B] mb-3">
                Sweep across aggregate thresholds 1–10. Click any marker to apply.
              </p>
              <ThresholdTradeoffChart
                curve={evaluation.thresholdCurve}
                activeThreshold={policy.aggregateThreshold}
                onSelectThreshold={(t) => onUpdatePolicy({ aggregateThreshold: t })}
              />
            </section>

            <section className="bg-white border border-[#DDE2EA] rounded-lg p-5">
              <h2 className="text-sm font-semibold text-[#0F172A] mb-1">
                ROC Operating Characteristic
              </h2>
              <p className="text-xs text-[#64748B] mb-3">
                Patient-level sensitivity vs false-positive rate under active policy rules.
              </p>
              <RocCurveChart
                curve={evaluation.thresholdCurve}
                activeThreshold={policy.aggregateThreshold}
                onSelectThreshold={(t) => onUpdatePolicy({ aggregateThreshold: t })}
              />
            </section>
          </div>

          <section className="bg-white border border-[#DDE2EA] rounded-lg p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Cohort Alert Timeline Replay
                </h2>
                <p className="text-xs text-[#64748B]">
                  Compare fired alerts against ground-truth deterioration onset and observation gaps. Select any row to inspect factor attribution.
                </p>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-[#475569]">
                TP {evaluation.tp} · FP {evaluation.fp} · FN {evaluation.fn} · TN {evaluation.tn}
              </span>
            </div>
            <CohortTimelineMatrix
              results={evaluation.patientResults}
              onOpenPatient={onOpenPatient}
            />
          </section>

          {/* Missingness / Irregularity Robustness Table */}
          <section className="bg-white border border-[#DDE2EA] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDE2EA]">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Performance by Observation Irregularity Band
              </h2>
              <p className="text-xs text-[#64748B]">
                Checks whether sparse or delayed measurements increase missed events (FN) or false alarms (FP).
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-mono tabular-nums min-w-[540px]">
                <thead>
                  <tr className="border-b border-[#DDE2EA] bg-[#F8FAFC] text-[11px] font-sans font-medium text-[#64748B]">
                    <th className="py-2.5 px-5">Irregularity Band</th>
                    <th className="py-2.5 px-3 text-right">Cases</th>
                    <th className="py-2.5 px-3 text-right">Avg Completeness</th>
                    <th className="py-2.5 px-3 text-right">Avg Max Gap</th>
                    <th className="py-2.5 px-3 text-right">Alerts Fired</th>
                    <th className="py-2.5 px-5 text-right">TP / FP / FN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F5]">
                  {evaluation.missingnessBreakdown.map((row) => (
                    <tr key={row.band}>
                      <td className="py-2.5 px-5 font-sans font-medium text-[#0F172A]">
                        {row.band} irregularity
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#0F172A]">{row.patientCount}</td>
                      <td className="py-2.5 px-3 text-right text-[#0F172A]">{row.avgCompletenessPct}%</td>
                      <td className="py-2.5 px-3 text-right text-[#0F172A]">{row.avgMaxGapHours.toFixed(1)}h</td>
                      <td className="py-2.5 px-3 text-right text-[#0F172A]">{row.alertCount}</td>
                      <td className="py-2.5 px-5 text-right text-[#475569]">
                        <span className="text-[#0F766E]">{row.tp}</span> /{' '}
                        <span className="text-[#B45309]">{row.fp}</span> /{' '}
                        <span className="text-[#B91C1C]">{row.fn}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
