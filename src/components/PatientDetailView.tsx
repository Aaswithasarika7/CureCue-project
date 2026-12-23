import { useMemo, useState } from 'react';
import { ArrowLeft, Plus, ShieldAlert } from 'lucide-react';
import {
  AlertPolicy,
  AuditLogEntry,
  FalseAlarmReason,
  PatientEvaluationResult,
  PatientReviewState,
  ReviewStatus,
  StaffSession,
} from '../types/clinical';
import { ChartMetricKey, VitalTrendChart } from './charts/VitalTrendChart';

interface PatientDetailViewProps {
  evaluation: PatientEvaluationResult;
  reviewState: PatientReviewState | undefined;
  auditEntries: AuditLogEntry[];
  policy: AlertPolicy;
  staff: StaffSession;
  onBack: () => void;
  onSubmitReview: (payload: {
    patientId: string;
    status: ReviewStatus;
    note: string;
    falseAlarmReason?: FalseAlarmReason;
  }) => void;
  onOpenLogObservation: (patientId: string) => void;
}

const METRIC_TABS: Array<{ key: ChartMetricKey; label: string }> = [
  { key: 'news2', label: 'NEWS2 Score' },
  { key: 'rr', label: 'Resp. Rate' },
  { key: 'spo2', label: 'SpO₂' },
  { key: 'sbp', label: 'Systolic BP' },
  { key: 'hr', label: 'Heart Rate' },
  { key: 'temp', label: 'Temp' },
];

const FALSE_ALARM_REASONS: FalseAlarmReason[] = [
  'Motion artifact',
  'Sensor detachment',
  'Post-procedure expected',
  'Chronic baseline',
  'Transient pain or anxiety',
  'Documentation error',
  'Other',
];

const REVIEW_ACTIONS: Array<{ status: ReviewStatus; label: string; hint: string }> = [
  { status: 'Acknowledged', label: 'Acknowledge', hint: 'Confirm alert seen' },
  { status: 'Bedside Review Active', label: 'Start Bedside Review', hint: 'Clinician evaluating' },
  { status: 'Escalated', label: 'Escalate', hint: 'Request urgent review' },
  { status: 'Resolved', label: 'Mark Resolved', hint: 'Trend stabilised' },
  { status: 'False Alarm', label: 'Mark False Alarm', hint: 'Artifact / expected' },
];

export function PatientDetailView({
  evaluation,
  reviewState,
  auditEntries,
  policy,
  staff,
  onBack,
  onSubmitReview,
  onOpenLogObservation,
}: PatientDetailViewProps) {
  const { patient, latestAssessment, latestResolved, resolvedTimeline, assessments, trendProfile, quality, firedAlerts } =
    evaluation;

  const [activeMetric, setActiveMetric] = useState<ChartMetricKey>('news2');
  const [showOutcomeMarker, setShowOutcomeMarker] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState<ReviewStatus>(
    reviewState?.status === 'Unreviewed' || !reviewState ? 'Acknowledged' : reviewState.status
  );
  const [note, setNote] = useState('');
  const [falseAlarmReason, setFalseAlarmReason] = useState<FalseAlarmReason>('Sensor detachment');
  const [formError, setFormError] = useState<string | null>(null);

  const patientAudit = useMemo(
    () =>
      auditEntries
        .filter((a) => a.patientId === patient.id)
        .sort((a, b) => b.timestampIso.localeCompare(a.timestampIso)),
    [auditEntries, patient.id]
  );

  const hasBound = latestAssessment.maxPossibleScore > latestAssessment.minPossibleScore;

  const handleSaveReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staff.canReviewAlerts) {
      setFormError('Your current session role (Quality Auditor) is read-only.');
      return;
    }
    const trimmed = note.trim();
    if (!trimmed) {
      setFormError('Enter a brief clinical review note before documenting this status change.');
      return;
    }
    setFormError(null);
    onSubmitReview({
      patientId: patient.id,
      status: selectedStatus,
      note: trimmed,
      falseAlarmReason: selectedStatus === 'False Alarm' ? falseAlarmReason : undefined,
    });
    setNote('');
  };

  const riskColor =
    latestAssessment.riskTier === 'High'
      ? 'text-[#B91C1C]'
      : latestAssessment.riskTier === 'Medium' || latestAssessment.riskTier === 'Low-Medium'
      ? 'text-[#B45309]'
      : 'text-[#0F766E]';

  const latestStatus = reviewState?.status ?? 'Unreviewed';

  return (
    <div className="space-y-6">
      {/* Top breadcrumb / back control */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#DDE2EA]">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Ward Queue
          </button>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
              {patient.name}
            </h1>
            <span className="font-mono text-sm text-[#475569]">{patient.bed}</span>
            <span className="text-[#CBD5E1]">·</span>
            <span className="text-xs text-[#64748B]">
              {patient.caseCode} · {patient.age}
              {patient.sex} · {patient.ward} · SpO₂ Scale {patient.spo2Scale}
            </span>
          </div>
          <p className="text-xs text-[#475569]">
            {patient.admissionReason} — {patient.baselineNote}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenLogObservation(patient.id)}
          disabled={!staff.canLogObservations}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#1D4ED8] text-white rounded-md hover:bg-[#1E40AF] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Log Observation
        </button>
      </div>

      {/* Explicit scope-boundary notice (no border-l-4; crisp 1px all-around border) */}
      <div className="flex items-start gap-3 p-3.5 bg-[#F8FAFC] border border-[#DDE2EA] rounded-lg text-xs text-[#334155]">
        <ShieldAlert className="w-4 h-4 text-[#475569] shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <div className="font-medium text-[#0F172A]">
            Validated Scope Boundary — Clinical Review Cue Only
          </div>
          <p className="text-[#475569]">
            {latestAssessment.reviewCue} This prototype does not recommend specific medications, fluid volumes, diagnoses, or interventions outside validated NEWS2 physiological screening.
          </p>
        </div>
      </div>

      {/* Key metrics summary row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#DDE2EA] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E6EAF0]">
        <div className="p-4">
          <div className="text-xs text-[#64748B]">Latest NEWS2 Score</div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-2xl font-semibold text-[#0F172A]">
              {latestAssessment.aggregateScore}
            </span>
            {hasBound && (
              <span className="text-xs text-[#B45309]">
                bound {latestAssessment.minPossibleScore}–{latestAssessment.maxPossibleScore}
              </span>
            )}
          </div>
          <div className={`mt-1 text-xs font-medium ${riskColor}`}>
            {latestAssessment.riskTier}
            {latestAssessment.hasSingleParamRedFlag && ' · Single-param = 3'}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">Trajectory & Shock Index</div>
          <div className="mt-1 text-lg font-semibold text-[#0F172A]">
            {trendProfile.trajectoryLabel}
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-[#475569]">
            SI {trendProfile.shockIndexLatest !== null ? trendProfile.shockIndexLatest.toFixed(2) : '—'}
            {trendProfile.shockIndexElevated && (
              <span className="text-[#B45309] ml-1.5">(elevated ≥ 0.90)</span>
            )}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">Data Quality & Gaps</div>
          <div className="mt-1 text-2xl font-mono font-semibold text-[#0F172A] tabular-nums">
            {quality.completenessPct}%
          </div>
          <div className="mt-1 text-xs text-[#475569] font-mono tabular-nums">
            Max gap {quality.maxGapHours.toFixed(1)}h · {latestResolved.missingCount} missing now
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-[#64748B]">Alert & Review Status</div>
          <div className="mt-1 text-base font-semibold text-[#0F172A]">{latestStatus}</div>
          <div className="mt-1 text-xs text-[#475569] font-mono tabular-nums">
            {firedAlerts.length} alert{firedAlerts.length === 1 ? '' : 's'} fired · {evaluation.suppressedByPersistence} persist-suppressed
          </div>
        </div>
      </div>

      {/* Main 2-column analysis layout */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-6 items-start">
        {/* Left column: Chart + Observation table */}
        <div className="space-y-6 min-w-0">
          <section className="bg-white border border-[#DDE2EA] rounded-lg p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap items-center gap-1 p-0.5 bg-[#EDF0F5] rounded-md border border-[#DDE2EA]">
                {METRIC_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveMetric(tab.key)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap cursor-pointer ${
                      activeMetric === tab.key
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {patient.hasGroundTruthEvent && (
                <label className="inline-flex items-center gap-2 text-xs text-[#475569] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showOutcomeMarker}
                    onChange={(e) => setShowOutcomeMarker(e.target.checked)}
                    className="rounded border-[#CBD5E1] text-[#1D4ED8] focus:ring-[#1D4ED8]"
                  />
                  Show research outcome marker
                </label>
              )}
            </div>

            <VitalTrendChart
              metric={activeMetric}
              resolvedTimeline={resolvedTimeline}
              assessments={assessments}
              quality={quality}
              firedAlerts={firedAlerts}
              spo2Scale={patient.spo2Scale}
              threshold={policy.aggregateThreshold}
              eventTimestampHours={patient.eventTimestampHours}
              eventLabel={patient.eventLabel}
              showOutcomeMarker={showOutcomeMarker}
            />
          </section>

          {/* Observation history table with missing / carried cells explicitly flagged */}
          <section className="bg-white border border-[#DDE2EA] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDE2EA] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Observation History ({resolvedTimeline.length} readings)
              </h2>
              <span className="text-[11px] text-[#64748B]">
                <span className="italic">Italic</span> = carried/imputed under {policy.missingDataPolicy.toUpperCase()} · — = missing
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[720px] text-xs font-mono tabular-nums">
                <thead>
                  <tr className="border-b border-[#DDE2EA] bg-[#F8FAFC] text-[11px] font-sans font-medium text-[#64748B]">
                    <th className="py-2 px-4">Time</th>
                    <th className="py-2 px-2.5 text-right">RR</th>
                    <th className="py-2 px-2.5 text-right">SpO₂</th>
                    <th className="py-2 px-2.5">O₂</th>
                    <th className="py-2 px-2.5 text-right">SBP</th>
                    <th className="py-2 px-2.5 text-right">HR</th>
                    <th className="py-2 px-2.5 text-right">Temp</th>
                    <th className="py-2 px-2.5">ACVPU</th>
                    <th className="py-2 px-4 text-right">NEWS2</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1F5]">
                  {[...resolvedTimeline].reverse().map((res) => {
                    const idx = resolvedTimeline.indexOf(res);
                    const ass = assessments[idx];
                    const alertAtTime = firedAlerts.some((a) => a.obsId === res.raw.id);

                    const cellClass = (src: string, isStale: boolean) =>
                      src === 'missing'
                        ? 'text-[#94A3B8]'
                        : src === 'carried' || src === 'median'
                        ? isStale
                          ? 'italic text-[#B45309]'
                          : 'italic text-[#64748B]'
                        : 'text-[#0F172A]';

                    return (
                      <tr
                        key={res.raw.id}
                        className={alertAtTime ? 'bg-red-50/45' : 'hover:bg-[#F8FAFC]'}
                      >
                        <td className="py-2.5 px-4 text-[#0F172A] whitespace-nowrap">
                          {res.raw.clockLabel}{' '}
                          <span className="text-[#64748B]">+{res.raw.timestampHours.toFixed(1)}h</span>
                          {alertAtTime && (
                            <span className="ml-2 font-sans text-[10px] font-semibold text-[#B91C1C]">
                              Alert
                            </span>
                          )}
                          {res.raw.isManualEntry && (
                            <span className="ml-1.5 font-sans text-[10px] text-[#1D4ED8]">
                              New
                            </span>
                          )}
                        </td>
                        <td className={`py-2.5 px-2.5 text-right ${cellClass(res.rr.source, res.rr.isStale)}`}>
                          {res.rr.value ?? '—'}
                        </td>
                        <td className={`py-2.5 px-2.5 text-right ${cellClass(res.spo2.source, res.spo2.isStale)}`}>
                          {res.spo2.value !== null ? `${res.spo2.value}%` : '—'}
                        </td>
                        <td className={`py-2.5 px-2.5 ${cellClass(res.onOxygen.source, res.onOxygen.isStale)}`}>
                          {res.onOxygen.value === null ? '—' : res.onOxygen.value ? 'O₂' : 'Air'}
                        </td>
                        <td className={`py-2.5 px-2.5 text-right ${cellClass(res.sbp.source, res.sbp.isStale)}`}>
                          {res.sbp.value ?? '—'}
                        </td>
                        <td className={`py-2.5 px-2.5 text-right ${cellClass(res.hr.source, res.hr.isStale)}`}>
                          {res.hr.value ?? '—'}
                        </td>
                        <td className={`py-2.5 px-2.5 text-right ${cellClass(res.temp.source, res.temp.isStale)}`}>
                          {res.temp.value !== null ? res.temp.value.toFixed(1) : '—'}
                        </td>
                        <td className={`py-2.5 px-2.5 ${cellClass(res.acvpu.source, res.acvpu.isStale)}`}>
                          {res.acvpu.value ?? '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-semibold text-[#0F172A]">
                          {ass.aggregateScore}
                          {ass.maxPossibleScore > ass.minPossibleScore && (
                            <span className="font-normal text-[#B45309]">–{ass.maxPossibleScore}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Right column: Factor Explainability + Review Documentation + Audit Trail */}
        <div className="space-y-6">
          {/* Factor Contribution Breakdown */}
          <section className="bg-white border border-[#DDE2EA] rounded-lg p-5">
            <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-[#E6EAF0]">
              <h2 className="text-sm font-semibold text-[#0F172A]">Alert Factor Attribution</h2>
              <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                {latestResolved.raw.clockLabel} reading
              </span>
            </div>

            <div className="divide-y divide-[#EEF1F5] mt-1">
              {latestAssessment.contributions.map((c) => {
                const barWidth = c.score !== null ? `${Math.min(100, (c.score / 3) * 100)}%` : '0%';
                const barColor =
                  c.score === 3
                    ? 'bg-[#B91C1C]'
                    : c.score === 2
                    ? 'bg-[#B45309]'
                    : c.score === 1
                    ? 'bg-[#1D4ED8]'
                    : 'bg-[#CBD5E1]';
                return (
                  <div key={c.key} className="py-2.5 space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-[#0F172A]">{c.label}</span>
                      <div className="font-mono tabular-nums text-right">
                        <span className="text-[#0F172A]">
                          {c.valueDisplay}
                          {c.unit && c.valueDisplay !== '—' ? ` ${c.unit}` : ''}
                        </span>
                        <span className="text-[#64748B] ml-2">
                          {c.score !== null ? `+${c.score}` : `?`}
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-1.5 bg-[#F1F4F8] rounded-full overflow-hidden">
                      <div className={`h-full ${barColor}`} style={{ width: barWidth }} />
                    </div>
                    <div className="text-[11px] text-[#64748B]">{c.reason}</div>
                  </div>
                );
              })}
            </div>

            {/* Trend contribution list */}
            <div className="mt-4 pt-3 border-t border-[#E6EAF0] space-y-1.5">
              <div className="text-xs font-medium text-[#0F172A]">Rolling Trend Signals (last ~8h)</div>
              {trendProfile.trendFlags.length > 0 ? (
                <ul className="space-y-1 text-xs text-[#475569]">
                  {trendProfile.trendFlags.map((f, i) => (
                    <li key={i} className="font-mono tabular-nums text-[11px]">
                      • {f}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#64748B]">No adverse multi-hour vital slopes detected.</p>
              )}
            </div>
          </section>

          {/* Authorised Staff Alert Review & Documentation */}
          <section className="bg-white border border-[#DDE2EA] rounded-lg p-5">
            <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-[#E6EAF0]">
              <h2 className="text-sm font-semibold text-[#0F172A]">Review & Document Alert</h2>
              <span className="text-[11px] text-[#64748B] truncate max-w-[140px]">
                {staff.name}
              </span>
            </div>

            {!staff.canReviewAlerts && (
              <div className="mt-3 p-2.5 bg-[#F8FAFC] border border-[#DDE2EA] rounded text-xs text-[#475569]">
                Read-only session ({staff.role}). Switch to an RN, MD, or RRT staff role in the top bar to document alert reviews.
              </div>
            )}

            <form onSubmit={handleSaveReview} className="mt-3 space-y-3">
              <div className="grid grid-cols-1 gap-1.5">
                <label htmlFor="review-status" className="text-xs font-medium text-[#334155]">
                  Review disposition
                </label>
                <select
                  id="review-status"
                  value={selectedStatus}
                  disabled={!staff.canReviewAlerts}
                  onChange={(e) => setSelectedStatus(e.target.value as ReviewStatus)}
                  className="h-9 px-3 text-xs bg-white border border-[#DDE2EA] rounded-md text-[#0F172A] disabled:bg-[#F8FAFC] disabled:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none"
                >
                  {REVIEW_ACTIONS.map((a) => (
                    <option key={a.status} value={a.status}>
                      {a.label} — {a.hint}
                    </option>
                  ))}
                </select>
              </div>

              {selectedStatus === 'False Alarm' && (
                <div className="grid grid-cols-1 gap-1.5">
                  <label htmlFor="fa-reason" className="text-xs font-medium text-[#334155]">
                    False-alarm / artifact category
                  </label>
                  <select
                    id="fa-reason"
                    value={falseAlarmReason}
                    disabled={!staff.canReviewAlerts}
                    onChange={(e) => setFalseAlarmReason(e.target.value as FalseAlarmReason)}
                    className="h-9 px-3 text-xs bg-white border border-[#DDE2EA] rounded-md text-[#0F172A] disabled:bg-[#F8FAFC] focus:border-[#1D4ED8] focus:outline-none"
                  >
                    {FALSE_ALARM_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-1.5">
                <label htmlFor="review-note" className="text-xs font-medium text-[#334155]">
                  Clinical assessment note
                </label>
                <textarea
                  id="review-note"
                  rows={3}
                  value={note}
                  disabled={!staff.canReviewAlerts}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Document verification check, repeat vitals plan, or handoff summary..."
                  className="p-2.5 text-xs bg-white border border-[#DDE2EA] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] disabled:bg-[#F8FAFC] focus:border-[#1D4ED8] focus:outline-none resize-y"
                />
              </div>

              {formError && <p className="text-xs text-[#B91C1C]">{formError}</p>}

              <button
                type="submit"
                disabled={!staff.canReviewAlerts}
                className="w-full py-2 px-4 text-xs font-medium bg-[#1D4ED8] text-white rounded-md hover:bg-[#1E40AF] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Save Review Entry
              </button>
            </form>

            {/* Patient audit trail */}
            <div className="mt-5 pt-4 border-t border-[#E6EAF0]">
              <h3 className="text-xs font-semibold text-[#0F172A] mb-2.5">
                Patient Audit Trail ({patientAudit.length})
              </h3>
              {patientAudit.length === 0 ? (
                <p className="text-xs text-[#64748B]">No review entries recorded yet for this patient.</p>
              ) : (
                <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                  {patientAudit.map((entry) => (
                    <div key={entry.id} className="pb-2.5 border-b border-[#F1F4F8] last:border-b-0 text-xs">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-medium text-[#0F172A]">{entry.actionType}</span>
                        <span className="font-mono text-[10px] text-[#64748B] tabular-nums">
                          {new Date(entry.timestampIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-0.5">
                        {entry.staffName} · {entry.staffRole}
                        {entry.reason ? ` · ${entry.reason}` : ''}
                      </div>
                      <p className="text-[#334155] mt-1 leading-relaxed">{entry.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
