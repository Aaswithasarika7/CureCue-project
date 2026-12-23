import { useMemo, useState } from 'react';
import { ArrowUpDown, Search } from 'lucide-react';
import {
  AlertPolicy,
  MissingDataPolicy,
  PatientEvaluationResult,
  PatientReviewState,
  RiskTier,
} from '../types/clinical';
import { Sparkline } from './charts/Sparkline';

interface PatientListViewProps {
  results: PatientEvaluationResult[];
  reviews: Record<string, PatientReviewState>;
  policy: AlertPolicy;
  onChangeMissingPolicy: (mode: MissingDataPolicy) => void;
  onSelectPatient: (patientId: string) => void;
  onOpenEvaluation: () => void;
}

type QueueFilter = 'all' | 'alerts' | 'unreviewed' | 'sparse' | 'high';
type SortKey = 'score' | 'completeness' | 'bed' | 'gap';

const RISK_TEXT_STYLE: Record<RiskTier, string> = {
  High: 'text-[#B91C1C] font-semibold',
  Medium: 'text-[#B45309] font-semibold',
  'Low-Medium': 'text-[#B45309] font-medium',
  Low: 'text-[#0F766E] font-medium',
};

const RISK_GLYPH: Record<RiskTier, string> = {
  High: '▲',
  Medium: '◆',
  'Low-Medium': '◆',
  Low: '●',
};

export function PatientListView({
  results,
  reviews,
  policy,
  onChangeMissingPolicy,
  onSelectPatient,
  onOpenEvaluation,
}: PatientListViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<QueueFilter>('all');
  const [wardFilter, setWardFilter] = useState<string>('all');
  const [sortKey, setSortKey] = useState<SortKey>('score');
  const [sortDesc, setSortDesc] = useState(true);

  const wards = useMemo(
    () => Array.from(new Set(results.map((r) => r.patient.ward))).sort(),
    [results]
  );

  const stats = useMemo(() => {
    const flagged = results.filter((r) => r.firedAlerts.length > 0);
    const unreviewedFlags = flagged.filter((r) => {
      const rev = reviews[r.patient.id];
      return !rev || rev.status === 'Unreviewed';
    });
    const highRisk = results.filter((r) => r.latestAssessment.riskTier === 'High');
    const sparse = results.filter((r) => r.quality.irregularityBand === 'High');
    const avgCompleteness = Math.round(
      results.reduce((s, r) => s + r.quality.completenessPct, 0) / Math.max(1, results.length)
    );
    return {
      total: results.length,
      flaggedCount: flagged.length,
      unreviewedCount: unreviewedFlags.length,
      highCount: highRisk.length,
      sparseCount: sparse.length,
      avgCompleteness,
    };
  }, [results, reviews]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = results.filter((r) => {
      if (wardFilter !== 'all' && r.patient.ward !== wardFilter) return false;
      const status = reviews[r.patient.id]?.status ?? 'Unreviewed';
      if (filter === 'alerts' && r.firedAlerts.length === 0) return false;
      if (filter === 'unreviewed' && !(r.firedAlerts.length > 0 && status === 'Unreviewed')) return false;
      if (filter === 'sparse' && r.quality.irregularityBand !== 'High') return false;
      if (filter === 'high' && r.latestAssessment.riskTier !== 'High') return false;
      if (!q) return true;
      return (
        r.patient.name.toLowerCase().includes(q) ||
        r.patient.caseCode.toLowerCase().includes(q) ||
        r.patient.bed.toLowerCase().includes(q) ||
        r.patient.admissionReason.toLowerCase().includes(q) ||
        r.patient.patternArchetype.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      let diff = 0;
      if (sortKey === 'score') {
        diff = a.latestAssessment.aggregateScore - b.latestAssessment.aggregateScore;
        if (diff === 0) diff = a.firedAlerts.length - b.firedAlerts.length;
      } else if (sortKey === 'completeness') {
        diff = a.quality.completenessPct - b.quality.completenessPct;
      } else if (sortKey === 'gap') {
        diff = a.quality.maxGapHours - b.quality.maxGapHours;
      } else {
        diff = a.patient.bed.localeCompare(b.patient.bed);
      }
      return sortDesc ? -diff : diff;
    });

    return list;
  }, [results, reviews, search, filter, wardFilter, sortKey, sortDesc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDesc((v) => !v);
    else {
      setSortKey(key);
      setSortDesc(key === 'score' || key === 'gap');
    }
  };

  return (
    <div className="space-y-6">
      {/* Intro summary + Cohort context */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#DDE2EA]">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Ward Deterioration Queue
          </h1>
          <p className="text-sm text-[#475569]">
            Monitoring {stats.total} de-identified synthetic patient trajectories modelled on PhysioNet clinical patterns. Scores flag candidates for timely human review only — no automated treatment orders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span className="text-xs text-[#64748B]">Missing-data policy</span>
          <div
            className="inline-flex items-center p-0.5 bg-[#EDF0F5] rounded-md border border-[#DDE2EA]"
            role="group"
            aria-label="Missing data handling policy"
          >
            {(
              [
                ['locf', 'LOCF 6h'],
                ['strict', 'Strict Observed'],
                ['median', 'Baseline'],
              ] as Array<[MissingDataPolicy, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeMissingPolicy(mode)}
                className={`px-2.5 py-1 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  policy.missingDataPolicy === mode
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Flat unboxed summary metrics strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#DDE2EA] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E6EAF0]">
        <div className="p-4">
          <div className="text-xs text-[#64748B]">Patients with Active Alerts</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-[#0F172A] tabular-nums">
              {stats.flaggedCount}
            </span>
            <span className="text-xs text-[#64748B] font-mono tabular-nums">/ {stats.total}</span>
          </div>
          <div className="mt-1 text-xs text-[#475569]">
            {stats.unreviewedCount} awaiting staff review
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">High-Risk Band (NEWS2 ≥ 7)</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-[#B91C1C] tabular-nums">
              {stats.highCount}
            </span>
            <span className="text-xs text-[#64748B]">latest reading</span>
          </div>
          <div className="mt-1 text-xs text-[#475569]">
            Urgent bedside assessment cue
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">Mean Observation Completeness</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-semibold text-[#0F172A] tabular-nums">
              {stats.avgCompleteness}%
            </span>
            <span className="text-xs text-[#64748B]">of 7 core vitals</span>
          </div>
          <div className="mt-1 text-xs text-[#475569]">
            {stats.sparseCount} case{stats.sparseCount === 1 ? '' : 's'} with gaps ≥ 5h
          </div>
        </div>

        <div className="p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs text-[#64748B]">Active Alert Policy</div>
            <div className="mt-1 text-sm font-mono font-medium text-[#0F172A] tabular-nums">
              NEWS2 ≥ {policy.aggregateThreshold} · Persist {policy.persistenceCount}x
            </div>
            <div className="mt-1 text-xs text-[#475569] font-mono tabular-nums">
              Cooldown {policy.cooldownMinutes}m · {policy.singleParamRedTrigger ? 'Single-3 on' : 'Single-3 off'}
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenEvaluation}
            className="mt-2 self-start text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap"
          >
            Calibrate thresholds →
          </button>
        </div>
      </div>

      {/* Interactive search & filter bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EDF0F5] rounded-md border border-[#DDE2EA]">
          {(
            [
              ['all', `All (${results.length})`],
              ['alerts', `Alerted (${stats.flaggedCount})`],
              ['unreviewed', `Unreviewed (${stats.unreviewedCount})`],
              ['high', `High Risk (${stats.highCount})`],
              ['sparse', `Irregular Data (${stats.sparseCount})`],
            ] as Array<[QueueFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === key
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={wardFilter}
            onChange={(e) => setWardFilter(e.target.value)}
            aria-label="Filter by ward"
            className="h-9 px-3 text-xs bg-white border border-[#DDE2EA] rounded-md text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="all">All Wards</option>
            {wards.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search case, bed, reason..."
              aria-label="Search patients"
              className="h-9 w-56 pl-8 pr-3 text-xs bg-white border border-[#DDE2EA] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* High-density clinical triage table */}
      <div className="bg-white border border-[#DDE2EA] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[960px]">
            <thead>
              <tr className="border-b border-[#DDE2EA] bg-[#F8FAFC] text-[11px] font-medium text-[#64748B]">
                <th className="py-2.5 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('bed')}
                    className="inline-flex items-center gap-1 hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
                  >
                    Patient / Bed <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('score')}
                    className="inline-flex items-center gap-1 hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
                  >
                    Latest NEWS2 <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3">Trend (NEWS2)</th>
                <th className="py-2.5 px-3">Primary Drivers</th>
                <th className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('completeness')}
                    className="inline-flex items-center gap-1 hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
                  >
                    Data Quality <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('gap')}
                    className="inline-flex items-center gap-1 hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
                  >
                    Max Gap <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3">Review Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F5] text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-4 text-center text-[#64748B]">
                    No patients match the selected filters.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setFilter('all');
                        setWardFilter('all');
                        setSearch('');
                      }}
                      className="text-[#1D4ED8] font-medium hover:underline cursor-pointer"
                    >
                      Reset filters
                    </button>
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const ass = r.latestAssessment;
                  const rev = reviews[r.patient.id];
                  const status = rev?.status ?? 'Unreviewed';
                  const hasBound = ass.maxPossibleScore > ass.minPossibleScore;
                  const topDrivers = ass.contributions
                    .filter((c) => (c.score ?? 0) > 0)
                    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
                    .slice(0, 2);

                  const sparkVals = r.assessments.map((a) => a.aggregateScore);
                  const sparkColor =
                    ass.riskTier === 'High'
                      ? '#B91C1C'
                      : ass.riskTier === 'Medium' || ass.riskTier === 'Low-Medium'
                      ? '#B45309'
                      : '#0F766E';

                  const statusStyle =
                    status === 'Escalated'
                      ? 'text-[#B91C1C] font-medium'
                      : status === 'Bedside Review Active' || status === 'Acknowledged'
                      ? 'text-[#1D4ED8] font-medium'
                      : status === 'False Alarm'
                      ? 'text-[#64748B]'
                      : status === 'Resolved'
                      ? 'text-[#0F766E]'
                      : r.firedAlerts.length > 0
                      ? 'text-[#B45309] font-medium'
                      : 'text-[#64748B]';

                  return (
                    <tr
                      key={r.patient.id}
                      onClick={() => onSelectPatient(r.patient.id)}
                      className="hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4 align-middle">
                        <div className="font-medium text-[#0F172A]">
                          {r.patient.name}
                          <span className="ml-2 font-mono font-normal text-[#64748B]">
                            {r.patient.bed}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#64748B]">
                          {r.patient.caseCode} · {r.patient.age}
                          {r.patient.sex} · Scale {r.patient.spo2Scale} · {r.patient.admissionReason}
                        </div>
                      </td>

                      <td className="py-3 px-3 align-middle">
                        <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                          <span className="text-base font-semibold text-[#0F172A]">
                            {ass.aggregateScore}
                          </span>
                          {hasBound && (
                            <span className="text-[11px] text-[#B45309]" title="Lower–upper possible score due to missing parameters">
                              –{ass.maxPossibleScore}
                            </span>
                          )}
                        </div>
                        <div className={`text-[11px] ${RISK_TEXT_STYLE[ass.riskTier]}`}>
                          {RISK_GLYPH[ass.riskTier]} {ass.riskTier}
                          {r.firedAlerts.length > 0 && (
                            <span className="text-[#64748B] font-normal ml-1">
                              · {r.firedAlerts.length} alert{r.firedAlerts.length > 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 align-middle">
                        <div className="flex items-center gap-2.5">
                          <Sparkline
                            values={sparkVals}
                            color={sparkColor}
                            threshold={policy.aggregateThreshold}
                            ariaLabel={`${r.patient.name} NEWS2 trend`}
                          />
                          <span className="text-[11px] text-[#475569] whitespace-nowrap">
                            {r.trendProfile.trajectoryLabel}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3 align-middle max-w-[230px]">
                        {topDrivers.length > 0 ? (
                          <div className="text-[#334155] leading-snug">
                            {topDrivers.map((d, idx) => (
                              <span key={d.key}>
                                {idx > 0 && <span className="text-[#CBD5E1] mx-1">·</span>}
                                <span className="font-mono tabular-nums">
                                  {d.label.replace('Respiratory Rate', 'RR').replace('Systolic BP', 'SBP').replace('Heart Rate', 'HR').replace('Supplemental O₂', 'O₂').replace('Consciousness', 'ACVPU').replace('Temperature', 'Temp')}{' '}
                                  {d.valueDisplay}
                                  <span className="text-[#64748B]"> (+{d.score})</span>
                                </span>
                              </span>
                            ))}
                            {r.trendProfile.trendFlags.length > 0 && (
                              <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                                {r.trendProfile.trendFlags.length} worsening trend{r.trendProfile.trendFlags.length > 1 ? 's' : ''}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[#64748B]">Within normal reference bands</span>
                        )}
                      </td>

                      <td className="py-3 px-3 align-middle">
                        <div className="font-mono tabular-nums text-[#0F172A]">
                          {r.quality.completenessPct}%
                          <span className="text-[#64748B] font-normal ml-1">obs</span>
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {r.latestResolved.missingCount > 0
                            ? `${r.latestResolved.missingCount} missing now`
                            : r.latestResolved.carriedCount > 0
                            ? `${r.latestResolved.carriedCount} carried`
                            : 'Complete'}
                        </div>
                      </td>

                      <td className="py-3 px-3 align-middle font-mono tabular-nums">
                        <span
                          className={
                            r.quality.maxGapHours >= 5
                              ? 'text-[#B45309] font-semibold'
                              : 'text-[#0F172A]'
                          }
                        >
                          {r.quality.maxGapHours.toFixed(1)}h
                        </span>
                        <div className="text-[11px] font-sans text-[#64748B]">
                          med {r.quality.medianIntervalHours.toFixed(1)}h
                        </div>
                      </td>

                      <td className="py-3 px-3 align-middle">
                        <div className={statusStyle}>
                          {status}
                        </div>
                        {rev?.falseAlarmReason && (
                          <div className="text-[11px] text-[#64748B] truncate max-w-[130px]">
                            {rev.falseAlarmReason}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 align-middle text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectPatient(r.patient.id);
                          }}
                          className="px-2.5 py-1 text-xs font-medium text-[#1D4ED8] hover:bg-blue-50 rounded transition-colors whitespace-nowrap cursor-pointer"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
