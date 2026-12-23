import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  ArrowRightLeft,
  BedDouble,
  CheckCircle2,
  HandHelping,
  HeartPulse,
  LogOut,
  RotateCcw,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import {
  AlertRecord,
  CureCueSettings,
  Patient,
  PatientSnapshot,
  StaffUser,
} from '../../types/curecue';
import { isAbnormalVital, riskPriorityTier } from '../../lib/detectionEngine';

interface PatientProfileViewProps {
  snapshot: PatientSnapshot;
  alerts: AlertRecord[];
  staff: StaffUser[];
  currentUser: StaffUser;
  settings: CureCueSettings;
  onBack: () => void;
  onInjectSpike: (patientId: string) => void;
  onAddObservation: (patientId: string, note: string) => void;
  onAcknowledgeAlert: (alert: AlertRecord) => void;
  onRespondToAlert: (alert: AlertRecord) => void;
  onRequestAssistance: (patient: Patient, alert?: AlertRecord) => void;
  onToggleReadyForDischarge: (patientId: string) => void;
  onCompleteDischarge: (patientId: string, note: string) => void;
  onReadmitPatient: (patientId: string) => void;
  onOpenWards?: () => void;
}

export function PatientProfileView({
  snapshot,
  alerts,
  staff,
  currentUser,
  settings,
  onBack,
  onInjectSpike,
  onAddObservation,
  onAcknowledgeAlert,
  onRespondToAlert,
  onRequestAssistance,
  onToggleReadyForDischarge,
  onCompleteDischarge,
  onReadmitPatient,
  onOpenWards,
}: PatientProfileViewProps) {
  const { patient, latestResolved, resolvedTimeline, ruleResult, mlResult, combinedRisk, riskHistory, missingObservations } = snapshot;
  const [obsText, setObsText] = useState('');
  const [confirmingDischarge, setConfirmingDischarge] = useState(false);
  const [dischargeNote, setDischargeNote] = useState('');

  const assignedNurse = staff.find((s) => s.id === patient.assignedNurseId);
  const assignedDoctor = staff.find((s) => s.id === patient.assignedDoctorId);
  const admStatus = patient.admissionStatus ?? 'Admitted';
  const isDischarged = admStatus === 'Discharged';
  const isIcu = patient.ward === 'ICU';
  const priorityTier = riskPriorityTier(combinedRisk);
  const transferHistory = patient.transferHistory ?? [];

  const patientAlerts = alerts
    .filter((a) => a.patientId === patient.id)
    .sort((a, b) => b.detectedAtIso.localeCompare(a.detectedAtIso));
  const activeAlerts = patientAlerts.filter((a) => a.status !== 'Resolved' && a.status !== 'False Alarm');
  const pastAlerts = patientAlerts.filter((a) => a.status === 'Resolved' || a.status === 'False Alarm');

  const chartData = resolvedTimeline.map((r, idx) => ({
    label: r.raw.label,
    hr: r.hr.value,
    spo2: r.spo2.value,
    bpSys: r.bpSys.value,
    bpDia: r.bpDia.value,
    temp: r.temp.value,
    rr: r.rr.value,
    risk: riskHistory[idx]?.riskProbability ?? 0,
  }));

  const submitObs = (e: React.FormEvent) => {
    e.preventDefault();
    if (!obsText.trim()) return;
    onAddObservation(patient.id, obsText.trim());
    setObsText('');
  };

  const bloodSugarVal = latestResolved.raw.bloodSugar ?? null;
  const bsState: 'normal' | 'warning' | 'critical' | 'missing' =
    bloodSugarVal === null
      ? 'missing'
      : bloodSugarVal < 54 || bloodSugarVal > 300
      ? 'critical'
      : bloodSugarVal < 70 || bloodSugarVal > 180
      ? 'warning'
      : 'normal';

  const vitalCards = [
    { label: 'Heart Rate', value: latestResolved.hr.value !== null ? `${latestResolved.hr.value}` : '—', unit: 'BPM', normal: '51–104', mode: latestResolved.hr.mode, age: latestResolved.hr.ageMin, state: isAbnormalVital('hr', latestResolved.hr.value) },
    { label: 'Oxygen Saturation', value: latestResolved.spo2.value !== null ? `${latestResolved.spo2.value}` : '—', unit: '% SpO₂', normal: '94–100', mode: latestResolved.spo2.mode, age: latestResolved.spo2.ageMin, state: isAbnormalVital('spo2', latestResolved.spo2.value) },
    { label: 'Blood Pressure', value: latestResolved.bpSys.value !== null ? `${latestResolved.bpSys.value}/${latestResolved.bpDia.value ?? '—'}` : '—', unit: 'mmHg', normal: '101–164 sys', mode: latestResolved.bpSys.mode, age: latestResolved.bpSys.ageMin, state: isAbnormalVital('bpSys', latestResolved.bpSys.value) },
    { label: 'Body Temperature', value: latestResolved.temp.value !== null ? latestResolved.temp.value.toFixed(1) : '—', unit: '°C', normal: '36.0–38.0', mode: latestResolved.temp.mode, age: latestResolved.temp.ageMin, state: isAbnormalVital('temp', latestResolved.temp.value) },
    { label: 'Respiratory Rate', value: latestResolved.rr.value !== null ? `${latestResolved.rr.value}` : '—', unit: '/min', normal: '11–21', mode: latestResolved.rr.mode, age: latestResolved.rr.ageMin, state: isAbnormalVital('rr', latestResolved.rr.value) },
    { label: 'Blood Sugar', value: bloodSugarVal !== null ? `${bloodSugarVal}` : '—', unit: 'mg/dL', normal: '70–180', mode: bloodSugarVal !== null ? 'observed' as const : 'missing' as const, age: 0, state: bsState },
  ];

  const isCrit = combinedRisk === 'Critical';

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#1E2A4A]/10">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#465475] hover:text-[#1E2A4A] mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </button>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-[#1E2A4A]">{patient.name}</h1>
            <span className="font-mono text-sm text-[#465475]">{patient.id}</span>
            <span className={`text-sm font-bold ${isCrit ? 'text-[#C62828]' : 'text-[#1E2A4A]'}`}>
              · {priorityTier} Priority ({combinedRisk})
            </span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-[#DCE8FA] text-[#1E2A4A]">
              {admStatus}
            </span>
          </div>
          <p className="text-xs text-[#465475] mt-1">
            {patient.ward} · Bed {patient.bed} · {patient.age}y {patient.sex} · {patient.diagnosis} · Nurse:{' '}
            {assignedNurse?.name ?? 'Unassigned'} · Doctor: {assignedDoctor?.name ?? 'Unassigned'}
          </p>
          {admStatus === 'Ready for Discharge' && patient.readyForDischargeBy && (
            <p className="text-[11px] font-semibold text-[#1E2A4A] mt-1">
              Marked Ready for Discharge by {patient.readyForDischargeBy}
              {patient.readyForDischargeAtIso &&
                ` at ${new Date(patient.readyForDischargeAtIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
            </p>
          )}
          {isDischarged && (
            <p className="text-[11px] font-semibold text-[#465475] mt-1">
              Discharged{patient.dischargedBy ? ` by ${patient.dischargedBy}` : ''}
              {patient.dischargeNote ? ` — ${patient.dischargeNote}` : ''}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {currentUser.role === 'nurse' && !isDischarged && (
            <button
              type="button"
              onClick={() => onRequestAssistance(patient, activeAlerts[0])}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#F5B69E] hover:bg-[#EFA284] text-[#1E2A4A] rounded-xl cursor-pointer whitespace-nowrap"
            >
              <HandHelping className="w-3.5 h-3.5" /> Request Assistance
            </button>
          )}
          {currentUser.role === 'doctor' && !isDischarged && (
            <button
              type="button"
              onClick={() => onToggleReadyForDischarge(patient.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap ${
                admStatus === 'Ready for Discharge'
                  ? 'bg-[#FCE5DC] hover:bg-[#F5B69E] text-[#1E2A4A]'
                  : 'bg-[#8DB9F0] hover:bg-[#77A8E8] text-[#1E2A4A]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {admStatus === 'Ready for Discharge' ? 'Undo Ready for Discharge' : 'Mark Ready for Discharge'}
            </button>
          )}
          {currentUser.role === 'admin' && (
            isDischarged ? (
              <button
                type="button"
                onClick={() => onReadmitPatient(patient.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#8DB9F0] hover:bg-[#77A8E8] text-[#1E2A4A] rounded-xl cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Re-admit Patient
              </button>
            ) : (
              <>
                {onOpenWards && (
                  <button
                    type="button"
                    onClick={onOpenWards}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#DCE8FA] hover:bg-[#8DB9F0] text-[#1E2A4A] rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" /> Transfer Ward
                  </button>
                )}
                {isIcu && (
                  <button
                    type="button"
                    onClick={() => onInjectSpike(patient.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#FDECEC] hover:bg-[#FBD7D7] text-[#C62828] rounded-xl cursor-pointer whitespace-nowrap"
                  >
                    <Zap className="w-3.5 h-3.5" /> Test Critical Spike
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmingDischarge((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#FCE5DC] hover:bg-[#F5B69E] text-[#1E2A4A] rounded-xl cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" /> Discharge
                </button>
              </>
            )
          )}
        </div>
      </div>

      {/* Inline Admin Discharge Confirmation */}
      {confirmingDischarge && currentUser.role === 'admin' && !isDischarged && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCompleteDischarge(patient.id, dischargeNote.trim() || 'Discharged by Hospital Administrator');
            setConfirmingDischarge(false);
            setDischargeNote('');
          }}
          className="curecue-card bg-[#FCE5DC] p-4 flex flex-col md:flex-row md:items-center gap-3"
        >
          <div className="text-xs text-[#1E2A4A] flex-1">
            <strong>Complete discharge for {patient.name}:</strong>{' '}
            {admStatus === 'Ready for Discharge'
              ? 'Cleared by doctor.'
              : 'Not yet marked Ready for Discharge by doctor.'}
          </div>
          <input
            type="text"
            value={dischargeNote}
            onChange={(e) => setDischargeNote(e.target.value)}
            placeholder="Optional discharge note..."
            className="h-9 px-3 text-xs bg-white border border-[#1E2A4A]/20 rounded-xl md:w-64"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmingDischarge(false)}
              className="px-3 py-2 text-xs font-medium text-[#1E2A4A] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] text-white rounded-xl cursor-pointer whitespace-nowrap"
            >
              Confirm Discharge
            </button>
          </div>
        </form>
      )}

      {!isIcu ? (
        <section className="curecue-card p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#1E2A4A]/10">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#DCE8FA] flex items-center justify-center shrink-0">
                <BedDouble className="w-5 h-5 text-[#1E2A4A]" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#1E2A4A]">
                  General Ward Registration & Care Summary
                </h2>
                <p className="text-xs text-[#465475] mt-0.5">
                  Continuous vital-sign monitoring and live charts are active only for patients admitted or transferred to ICU.
                </p>
              </div>
            </div>
            {currentUser.role === 'admin' && !isDischarged && onOpenWards && (
              <button
                type="button"
                onClick={onOpenWards}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#8DB9F0] hover:bg-[#77A8E8] text-[#1E2A4A] rounded-xl cursor-pointer whitespace-nowrap"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" /> Transfer to ICU
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[#E9E8F8]/60">
              <div className="text-[11px] text-[#465475]">Patient ID</div>
              <div className="font-mono font-bold text-[#1E2A4A] mt-0.5">{patient.id}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#E9E8F8]/60">
              <div className="text-[11px] text-[#465475]">Age / Sex</div>
              <div className="font-semibold text-[#1E2A4A] mt-0.5">{patient.age}y · {patient.sex}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#E9E8F8]/60">
              <div className="text-[11px] text-[#465475]">Ward & Bed</div>
              <div className="font-semibold text-[#1E2A4A] mt-0.5">{patient.ward} · Bed {patient.bed}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#E9E8F8]/60">
              <div className="text-[11px] text-[#465475]">Admission Status</div>
              <div className="font-semibold text-[#1E2A4A] mt-0.5">{admStatus}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#E9E8F8]/60 sm:col-span-2">
              <div className="text-[11px] text-[#465475]">Primary Diagnosis</div>
              <div className="font-semibold text-[#1E2A4A] mt-0.5">{patient.diagnosis}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#E9E8F8]/60">
              <div className="text-[11px] text-[#465475]">Assigned Nurse</div>
              <div className="font-semibold text-[#1E2A4A] mt-0.5">{assignedNurse?.name ?? 'Unassigned'}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#E9E8F8]/60">
              <div className="text-[11px] text-[#465475]">Assigned Doctor</div>
              <div className="font-semibold text-[#1E2A4A] mt-0.5">{assignedDoctor?.name ?? 'Unassigned'}</div>
            </div>
          </div>

          <div className="p-3.5 bg-[#DCE8FA] rounded-xl flex items-start gap-2.5 text-xs text-[#1E2A4A]">
            <ShieldAlert className="w-4 h-4 text-[#1E2A4A] shrink-0 mt-0.5" />
            <p>
              <strong>Observation Completeness:</strong>{' '}
              <span className="font-mono font-bold">{snapshot.completenessPct}%</span>
              {missingObservations.length > 0
                ? ` — Pending: ${missingObservations.join(', ')}.`
                : ' — All 6 baseline observations documented.'}
            </p>
          </div>
        </section>
      ) : (
        <>
          {/* Animated Live Vital Waveform Strip (ICU only) */}
          <div className="rounded-2xl bg-[#1E2A4A] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs text-white/90 shrink-0">
              <HeartPulse className="w-4 h-4 text-[#8DB9F0]" />
              <span className="font-semibold">ICU Live Monitor Waveform</span>
              <span className="font-mono text-[#F5B69E]">
                {isDischarged ? 'Discharged' : settings.liveFeedEnabled ? 'Streaming' : 'Paused'}
              </span>
            </div>
            <svg viewBox="0 0 640 56" className="w-full max-w-[520px] h-10 overflow-visible" aria-hidden="true">
              <path
                d="M0 30 L50 30 L68 30 L80 18 L92 42 L106 6 L120 48 L132 26 L146 30 L210 30 L228 30 L240 20 L252 40 L266 8 L280 46 L292 26 L306 30 L370 30 L388 30 L400 18 L412 42 L426 6 L440 48 L452 26 L466 30 L530 30 L548 30 L560 20 L572 40 L586 8 L600 46 L612 26 L640 30"
                fill="none"
                stroke={isCrit ? '#F5B69E' : '#8DB9F0'}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-ecg"
              />
            </svg>
          </div>

          {/* Scope Boundary Notice */}
          <div className="p-3.5 bg-[#DCE8FA] rounded-2xl flex items-start gap-2.5 text-xs text-[#1E2A4A]">
            <ShieldAlert className="w-4 h-4 text-[#1E2A4A] shrink-0 mt-0.5" />
            <p>
              <strong>Decision-Support Notice:</strong> Readings and ML deterioration estimates are simulated for demonstration and are not clinically validated for diagnosis or treatment orders. Always verify at the bedside.
            </p>
          </div>

          {/* 6 Required Observation Cards (including Blood Sugar) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {vitalCards.map((vc) => (
              <div
                key={vc.label}
                className={`curecue-card p-4 ${
                  vc.state === 'critical'
                    ? 'border-2 border-[#C62828]/50 bg-[#FDECEC]/60'
                    : vc.state === 'warning'
                    ? 'bg-[#FCE5DC]'
                    : 'bg-white'
                }`}
              >
                <div className="text-[11px] font-semibold text-[#465475]">{vc.label}</div>
                <div
                  className={`mt-1 text-2xl font-mono font-bold tabular-nums ${
                    vc.state === 'critical' ? 'text-[#C62828]' : 'text-[#1E2A4A]'
                  }`}
                >
                  {vc.value}
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-[#465475] font-mono">
                  <span>{vc.unit}</span>
                  <span>ref {vc.normal}</span>
                </div>
                {vc.mode !== 'observed' && (
                  <div className="mt-1 text-[10px] font-semibold text-[#1E2A4A]">
                    {vc.mode === 'carried' ? `Carried (${vc.age}m old)` : vc.mode === 'baseline' ? 'Estimated' : 'Missing'}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Parallel Detection Paths */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="curecue-card p-6 space-y-3">
              <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[#1E2A4A]/10">
                <h2 className="text-sm font-bold text-[#1E2A4A]">
                  Threshold-Based Emergency Detection
                </h2>
                <span className={`text-xs font-bold ${ruleResult.triggered ? 'text-[#C62828]' : 'text-[#1E2A4A]'}`}>
                  {ruleResult.triggered ? `${ruleResult.highestSeverity} Trigger` : 'Clear'}
                </span>
              </div>
              {ruleResult.flags.length === 0 ? (
                <p className="text-xs text-[#465475]">All observed vitals are within configured normal thresholds.</p>
              ) : (
                <div className="divide-y divide-[#1E2A4A]/8">
                  {ruleResult.flags.map((f, i) => (
                    <div key={i} className="py-2 flex items-baseline justify-between gap-3 text-xs">
                      <div>
                        <span className="font-semibold text-[#1E2A4A]">{f.parameter}</span>
                        <span className="text-[#465475] ml-2">{f.thresholdRule}</span>
                      </div>
                      <span className={`font-mono font-bold ${f.severity === 'Critical' ? 'text-[#C62828]' : 'text-[#1E2A4A]'}`}>
                        {f.valueDisplay}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="curecue-card p-6 space-y-3">
              <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-[#1E2A4A]/10">
                <h2 className="text-sm font-bold text-[#1E2A4A]">
                  ML Deterioration Risk Explanation
                </h2>
                <span className={`text-xs font-mono font-bold tabular-nums ${isCrit ? 'text-[#C62828]' : 'text-[#1E2A4A]'}`}>
                  {mlResult.riskProbability}% ({mlResult.predictedRisk})
                </span>
              </div>
              <div className="text-[11px] text-[#465475] font-mono">
                {mlResult.treeVotes}/{mlResult.totalTrees} trees flagged · Confidence {mlResult.confidencePct}%
              </div>
              <div className="space-y-2 pt-1">
                {mlResult.contributions.map((c) => (
                  <div key={c.feature} className="space-y-0.5 text-xs">
                    <div className="flex justify-between">
                      <span className="font-semibold text-[#1E2A4A]">
                        {c.feature}{' '}
                        <span className="font-mono font-normal text-[#465475]">{c.valueDisplay}</span>
                      </span>
                      <span className="font-mono text-[#465475]">{c.weight}% share</span>
                    </div>
                    <div className="w-full h-2 bg-[#E9E8F8] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${c.direction === 'elevates_risk' ? 'bg-[#8DB9F0]' : 'bg-[#1E2A4A]/25'}`}
                        style={{ width: `${c.weight}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-[#64718F]">{c.detail}</div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Observation Completeness Checklist */}
          <div className="curecue-card px-5 py-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-bold text-[#1E2A4A]">Observation completeness: </span>
                <span className="font-mono tabular-nums text-[#1E2A4A]">{snapshot.completenessPct}%</span>
              </div>
            </div>
            {missingObservations.length > 0 ? (
              <div className="rounded-xl bg-[#FCE5DC] px-4 py-2.5 text-[#1E2A4A]">
                <strong>Pending missing observations:</strong> {missingObservations.join(', ')}
              </div>
            ) : (
              <div className="rounded-xl bg-[#DCE8FA] px-4 py-2 text-[#1E2A4A] font-medium">
                All 6 required observations recorded (Heart Rate, SpO₂, Blood Pressure, Temperature, Respiratory Rate, Blood Sugar).
              </div>
            )}
          </div>

          {/* Trend Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="curecue-card p-6">
              <h3 className="text-sm font-bold text-[#1E2A4A] mb-3">Heart Rate & Respiratory Rate Trends</h3>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 6, right: 10, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9E8F8" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#465475' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#465475' }} />
                    <Tooltip />
                    <ReferenceLine y={125} stroke="#C62828" strokeDasharray="4 4" label={{ value: 'HR Crit 125', fontSize: 9, fill: '#C62828' }} />
                    <Line type="monotone" dataKey="hr" name="HR (bpm)" stroke="#C62828" strokeWidth={2.2} connectNulls={false} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="rr" name="RR (/min)" stroke="#1E2A4A" strokeWidth={2} connectNulls={false} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="curecue-card p-6">
              <h3 className="text-sm font-bold text-[#1E2A4A] mb-3">SpO₂ Oxygen Saturation (%)</h3>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 6, right: 10, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9E8F8" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#465475' }} />
                    <YAxis domain={[80, 100]} tick={{ fontSize: 10, fill: '#465475' }} />
                    <Tooltip />
                    <ReferenceLine y={90} stroke="#C62828" strokeDasharray="4 4" label={{ value: 'Crit 90%', fontSize: 9, fill: '#C62828' }} />
                    <Line type="monotone" dataKey="spo2" name="SpO₂ %" stroke="#8DB9F0" strokeWidth={2.8} connectNulls={false} dot={{ r: 3, fill: '#1E2A4A' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="curecue-card p-6">
              <h3 className="text-sm font-bold text-[#1E2A4A] mb-3">Blood Pressure (mmHg) & Temperature (°C)</h3>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 6, right: 10, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9E8F8" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#465475' }} />
                    <YAxis yAxisId="bp" domain={[40, 175]} tick={{ fontSize: 10, fill: '#465475' }} />
                    <YAxis yAxisId="temp" orientation="right" domain={[35, 41]} tick={{ fontSize: 10, fill: '#1E2A4A' }} />
                    <Tooltip />
                    <ReferenceLine yAxisId="bp" y={90} stroke="#C62828" strokeDasharray="4 4" />
                    <Line yAxisId="bp" type="monotone" dataKey="bpSys" name="Systolic" stroke="#1E2A4A" strokeWidth={2.2} connectNulls={false} dot={{ r: 3 }} />
                    <Line yAxisId="bp" type="monotone" dataKey="bpDia" name="Diastolic" stroke="#8DB9F0" strokeWidth={1.8} connectNulls={false} dot={{ r: 2.5 }} />
                    <Line yAxisId="temp" type="monotone" dataKey="temp" name="Temp °C" stroke="#F5B69E" strokeWidth={2.6} connectNulls={false} dot={{ r: 3, fill: '#1E2A4A' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="curecue-card p-6">
              <h3 className="text-sm font-bold text-[#1E2A4A] mb-3">ML Deterioration Risk Trend (%)</h3>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 6, right: 10, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9E8F8" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#465475' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#465475' }} />
                    <Tooltip />
                    <ReferenceLine y={settings.mlAlertThreshold} stroke="#C62828" strokeDasharray="4 4" label={{ value: `Alert ${settings.mlAlertThreshold}%`, fontSize: 9, fill: '#C62828' }} />
                    <Area type="monotone" dataKey="risk" name="Risk %" stroke="#1E2A4A" fill="#8DB9F0" fillOpacity={0.35} strokeWidth={2.2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </>
      )}

      {/* Alerts & Clinical Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="curecue-card p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#1E2A4A]">Active & Previous Alerts ({patientAlerts.length})</h3>
          {activeAlerts.length === 0 && pastAlerts.length === 0 && (
            <p className="text-xs text-[#465475]">No alerts recorded for this patient.</p>
          )}
          {activeAlerts.length > 0 && (
            <div className="space-y-2.5">
              {activeAlerts.map((a) => (
                <div key={a.id} className="p-4 rounded-xl bg-[#FDECEC] text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#C62828]">
                      {a.severity} · {a.status}
                    </span>
                    <span className="font-mono text-[10px] text-[#465475]">
                      {new Date(a.detectedAtIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="font-mono text-[#C62828]">{a.abnormalVitals.join(' · ')}</div>
                  {a.nurseActionNote && <div className="text-[#1E2A4A]">Nurse: {a.nurseActionNote}</div>}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {a.status === 'Active' && (
                      <button
                        type="button"
                        onClick={() => onAcknowledgeAlert(a)}
                        className="px-3 py-1.5 bg-[#1E2A4A] text-white rounded-lg font-semibold cursor-pointer"
                      >
                        Acknowledge
                      </button>
                    )}
                    {(currentUser.role === 'doctor' || currentUser.role === 'admin' || a.status === 'Acknowledged' || a.status === 'Escalated') && (
                      <button
                        type="button"
                        onClick={() => onRespondToAlert(a)}
                        className="px-3 py-1.5 bg-[#8DB9F0] text-[#1E2A4A] rounded-lg font-semibold cursor-pointer"
                      >
                        Record Response / Close
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {pastAlerts.length > 0 && (
            <div className="pt-2 border-t border-[#1E2A4A]/10 space-y-2">
              <div className="text-[11px] font-semibold text-[#465475]">Previous Alerts</div>
              {pastAlerts.map((a) => (
                <div key={a.id} className="text-xs pb-2 border-b border-[#1E2A4A]/8 last:border-b-0">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#1E2A4A]">{a.status} · {a.severity}</span>
                    <span className="font-mono text-[10px] text-[#64718F]">
                      {new Date(a.detectedAtIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-[#465475] mt-0.5">{a.doctorClinicalAction ?? a.nurseActionNote ?? a.summary}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="curecue-card p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#1E2A4A]">
            Observations & Clinical Notes ({patient.observations.length})
          </h3>
          <form onSubmit={submitObs} className="flex gap-2">
            <input
              type="text"
              value={obsText}
              onChange={(e) => setObsText(e.target.value)}
              placeholder="Add bedside observation note..."
              className="flex-1 h-9 px-3 text-xs border border-[#1E2A4A]/20 rounded-xl focus:border-[#1E2A4A] focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 h-9 text-xs font-semibold bg-[#1E2A4A] text-white rounded-xl hover:bg-[#141D35] cursor-pointer whitespace-nowrap"
            >
              Add Note
            </button>
          </form>

          <div className="divide-y divide-[#1E2A4A]/8 max-h-60 overflow-y-auto">
            {patient.observations.length === 0 ? (
              <p className="text-xs text-[#465475] py-3">No observations documented yet.</p>
            ) : (
              [...patient.observations].reverse().map((obs) => (
                <div key={obs.id} className="py-2.5 text-xs space-y-0.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold text-[#1E2A4A]">
                      {obs.authorName} · {obs.authorRole}
                    </span>
                    <span className="font-mono text-[10px] text-[#64718F]">
                      {new Date(obs.timestampIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-[#465475]">{obs.note}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Ward Transfer History */}
      <section className="curecue-card p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1E2A4A]/10">
          <h3 className="text-sm font-bold text-[#1E2A4A] flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-[#1E2A4A]" />
            Ward Transfer History ({transferHistory.length})
          </h3>
          {currentUser.role === 'admin' && !isDischarged && onOpenWards && (
            <button
              type="button"
              onClick={onOpenWards}
              className="text-xs font-semibold text-[#1E2A4A] hover:underline cursor-pointer"
            >
              Transfer in Wards & Beds →
            </button>
          )}
        </div>
        {transferHistory.length === 0 ? (
          <p className="text-xs text-[#465475]">
            No ward transfers recorded since admission. Current location: {patient.ward} · Bed {patient.bed}.
          </p>
        ) : (
          <div className="divide-y divide-[#1E2A4A]/8">
            {[...transferHistory].reverse().map((tr) => (
              <div key={tr.id} className="py-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <div className="font-bold text-[#1E2A4A]">
                    {tr.fromWard} ({tr.fromBed}) → {tr.toWard} ({tr.toBed})
                  </div>
                  <div className="text-[#465475]">{tr.reason}</div>
                  <div className="text-[11px] text-[#64718F]">
                    Assigned: {tr.newNurseName} · {tr.newDoctorName} · By {tr.transferredBy}
                  </div>
                </div>
                <span className="font-mono text-[10px] text-[#64718F] whitespace-nowrap shrink-0">
                  {new Date(tr.transferredAtIso).toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
