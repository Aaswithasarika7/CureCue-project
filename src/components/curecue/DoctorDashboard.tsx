import { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardCheck, Stethoscope, UserCheck } from 'lucide-react';
import { AlertRecord, PatientSnapshot, StaffUser } from '../../types/curecue';
import { riskPriorityTier } from '../../lib/detectionEngine';

interface DoctorDashboardProps {
  currentUser: StaffUser;
  snapshots: PatientSnapshot[];
  alerts: AlertRecord[];
  onSelectPatient: (patientId: string) => void;
  onRespondToAlert: (alert: AlertRecord) => void;
  onToggleSelfDuty: () => void;
  onToggleReadyForDischarge: (patientId: string) => void;
}

function riskPriorityLabel(risk: PatientSnapshot['combinedRisk']): string {
  return `${riskPriorityTier(risk)} Priority`;
}

export function DoctorDashboard({
  currentUser,
  snapshots,
  alerts,
  onSelectPatient,
  onRespondToAlert,
  onToggleSelfDuty,
  onToggleReadyForDischarge,
}: DoctorDashboardProps) {
  const scopedSnapshots = useMemo(
    () =>
      snapshots.filter(
        (s) =>
          s.patient.admissionStatus !== 'Discharged' &&
          s.patient.assignedDoctorId === currentUser.id
      ),
    [snapshots, currentUser.id]
  );

  const scopedAlerts = useMemo(
    () => alerts.filter((a) => a.assignedDoctorId === currentUser.id),
    [alerts, currentUser.id]
  );

  const escalated = useMemo(
    () =>
      scopedAlerts
        .filter((a) => a.status === 'Escalated' || (a.status === 'Active' && a.severity === 'Critical'))
        .sort((a, b) =>
          a.status === 'Escalated'
            ? -1
            : b.status === 'Escalated'
            ? 1
            : b.detectedAtIso.localeCompare(a.detectedAtIso)
        ),
    [scopedAlerts]
  );

  const openAlerts = useMemo(
    () =>
      scopedAlerts
        .filter((a) => a.status !== 'Resolved' && a.status !== 'False Alarm')
        .sort((a, b) => b.detectedAtIso.localeCompare(a.detectedAtIso)),
    [scopedAlerts]
  );

  const attentionPatients = useMemo(
    () =>
      scopedSnapshots
        .filter((s) => s.combinedRisk !== 'Stable')
        .sort((a, b) => b.mlResult.riskProbability - a.mlResult.riskProbability),
    [scopedSnapshots]
  );

  const doctorResponses = useMemo(
    () =>
      scopedAlerts
        .filter((a) => a.doctorClinicalAction)
        .sort((a, b) => (b.doctorResponseAtIso ?? '').localeCompare(a.doctorResponseAtIso ?? '')),
    [scopedAlerts]
  );

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#1E2A4A]/10">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-[#1E2A4A]">
            Doctor Clinical Review Dashboard
          </h1>
          <p className="text-sm text-[#465475] mt-1">
            {currentUser.name} · {currentUser.title} — Assigned patients, escalated emergencies, and duty availability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleSelfDuty}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              currentUser.isOnDuty
                ? 'bg-[#8DB9F0] text-[#1E2A4A]'
                : 'bg-white text-[#465475] border border-[#1E2A4A]/20'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            {currentUser.isOnDuty ? 'Status: On Duty' : 'Status: Off Duty'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="curecue-card p-5 border border-[#C62828]/35">
          <div className="text-xs text-[#C62828] font-semibold">Escalated Emergencies</div>
          <div className="mt-1 text-3xl font-mono font-bold text-[#C62828] tabular-nums">
            {scopedAlerts.filter((a) => a.status === 'Escalated').length}
          </div>
          <div className="mt-1 text-[11px] text-[#465475]">Awaiting doctor action</div>
        </div>
        <div className="curecue-card p-5 bg-[#FCE5DC]">
          <div className="text-xs text-[#1E2A4A]">Patients Requiring Review</div>
          <div className="mt-1 text-3xl font-mono font-bold text-[#1E2A4A] tabular-nums">
            {attentionPatients.length}
          </div>
          <div className="mt-1 text-[11px] text-[#1E2A4A]/75">Elevated risk or critical</div>
        </div>
        <div className="curecue-card p-5 bg-[#DCE8FA]">
          <div className="text-xs text-[#1E2A4A]">Nurse-Acknowledged Open</div>
          <div className="mt-1 text-3xl font-mono font-bold text-[#1E2A4A] tabular-nums">
            {scopedAlerts.filter((a) => a.status === 'Acknowledged').length}
          </div>
          <div className="mt-1 text-[11px] text-[#1E2A4A]/75">Pending clinical closure</div>
        </div>
        <div className="curecue-card p-5">
          <div className="text-xs text-[#465475]">Documented Responses</div>
          <div className="mt-1 text-3xl font-mono font-bold text-[#1E2A4A] tabular-nums">
            {doctorResponses.length}
          </div>
          <div className="mt-1 text-[11px] text-[#64718F]">Recorded clinical actions</div>
        </div>
      </div>

      {/* Escalated Emergency Queue */}
      <section className="curecue-card overflow-hidden border border-[#C62828]/35">
        <div className="px-6 py-4 bg-[#FDECEC] flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#C62828] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Escalated & Critical Alerts Requiring Doctor Review ({escalated.length})
          </h2>
        </div>

        {escalated.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#465475]">
            No escalated or critical alerts are currently open for your assigned patients.
          </div>
        ) : (
          <div className="divide-y divide-[#1E2A4A]/10">
            {escalated.map((alert) => (
              <div
                key={alert.id}
                className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    <span className="font-bold text-[#C62828]">
                      {alert.status === 'Escalated' ? 'Escalated' : alert.severity}
                    </span>
                    <span className="text-[#1E2A4A]/30">·</span>
                    <button
                      type="button"
                      onClick={() => onSelectPatient(alert.patientId)}
                      className="font-bold text-[#1E2A4A] hover:underline cursor-pointer"
                    >
                      {alert.patientName} ({alert.patientId})
                    </button>
                    <span className="font-mono text-[#465475]">
                      {alert.ward} · Bed {alert.bed}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-[#C62828] font-medium">
                    {alert.abnormalVitals.join(' · ')}
                  </div>
                  <div className="text-xs text-[#465475]">
                    {alert.escalationReason ?? alert.summary} · Ward Nurse:{' '}
                    <span className="font-semibold text-[#1E2A4A]">{alert.assignedNurseName}</span>
                  </div>
                  {alert.nurseActionNote && (
                    <div className="text-xs text-[#1E2A4A] bg-[#E9E8F8] rounded-xl px-3.5 py-2 mt-1">
                      Nurse note: {alert.nurseActionNote}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRespondToAlert(alert)}
                    className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl whitespace-nowrap cursor-pointer"
                  >
                    Record Clinical Response
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectPatient(alert.patientId)}
                    className="px-3.5 py-2 text-xs font-semibold bg-[#8DB9F0] hover:bg-[#77A8E8] text-[#1E2A4A] rounded-xl whitespace-nowrap cursor-pointer"
                  >
                    Patient Profile
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Patients Requiring Attention Table */}
      <section className="curecue-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1E2A4A]/10 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1E2A4A] flex items-center gap-2">
            <Stethoscope className="w-4 h-4 text-[#1E2A4A]" />
            Patients Requiring Attention ({attentionPatients.length})
          </h2>
          <span className="text-[11px] text-[#465475]">
            Sorted by ML deterioration risk estimate (demonstration surrogate)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[780px]">
            <thead>
              <tr className="bg-[#E9E8F8]/55 border-b border-[#1E2A4A]/10 text-[11px] font-semibold text-[#465475]">
                <th className="py-3 px-6">Patient / Location</th>
                <th className="py-3 px-3">Risk Priority</th>
                <th className="py-3 px-3 text-right">ML Risk</th>
                <th className="py-3 px-3">Threshold Flags</th>
                <th className="py-3 px-3">Alert Status</th>
                <th className="py-3 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2A4A]/8">
              {attentionPatients.map((snap) => {
                const ptAlert = openAlerts.find((a) => a.patientId === snap.patient.id);
                const isCrit = snap.combinedRisk === 'Critical';
                return (
                  <tr
                    key={snap.patient.id}
                    className="hover:bg-[#E9E8F8]/40 cursor-pointer"
                    onClick={() => onSelectPatient(snap.patient.id)}
                  >
                    <td className="py-3.5 px-6">
                      <div className="font-bold text-[#1E2A4A]">{snap.patient.name}</div>
                      <div className="text-[11px] text-[#465475] font-mono">
                        {snap.patient.id} · {snap.patient.ward} · Bed {snap.patient.bed}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className={`font-bold ${isCrit ? 'text-[#C62828]' : 'text-[#1E2A4A]'}`}>
                        {snap.combinedRisk}
                      </div>
                      <div className="text-[10px] font-mono text-[#465475] mt-0.5">
                        {riskPriorityLabel(snap.combinedRisk)}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums font-bold text-[#1E2A4A]">
                      {snap.mlResult.riskProbability}%
                      <div className="text-[10px] font-normal text-[#465475]">
                        conf {snap.mlResult.confidencePct}%
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-[#465475] max-w-[240px]">
                      {snap.ruleResult.summary}
                    </td>
                    <td className="py-3.5 px-3">
                      {ptAlert ? (
                        <span
                          className={`font-semibold ${
                            ptAlert.status === 'Active' || ptAlert.status === 'Escalated'
                              ? 'text-[#C62828]'
                              : 'text-[#1E2A4A]'
                          }`}
                        >
                          {ptAlert.status}
                        </span>
                      ) : (
                        <span className="text-[#64718F]">No active alert</span>
                      )}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleReadyForDischarge(snap.patient.id);
                          }}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg cursor-pointer ${
                            snap.patient.admissionStatus === 'Ready for Discharge'
                              ? 'bg-[#FCE5DC] text-[#1E2A4A]'
                              : 'bg-[#E9E8F8] hover:bg-[#DCE8FA] text-[#1E2A4A]'
                          }`}
                        >
                          {snap.patient.admissionStatus === 'Ready for Discharge'
                            ? 'Undo Ready'
                            : 'Ready Discharge'}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectPatient(snap.patient.id);
                          }}
                          className="text-[#1E2A4A] font-semibold hover:underline cursor-pointer"
                        >
                          Review →
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Active Patients — Discharge Readiness */}
      <section className="curecue-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1E2A4A]/10 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1E2A4A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1E2A4A]" />
            Active Patients & Discharge Readiness ({scopedSnapshots.length})
          </h2>
          <span className="text-[11px] text-[#465475]">
            Mark stable patients Ready for Discharge — Admin completes final bed release
          </span>
        </div>
        <div className="divide-y divide-[#1E2A4A]/8">
          {scopedSnapshots.map((snap) => {
            const isReady = snap.patient.admissionStatus === 'Ready for Discharge';
            return (
              <div
                key={snap.patient.id}
                className="px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-[#E9E8F8]/35"
              >
                <button
                  type="button"
                  onClick={() => onSelectPatient(snap.patient.id)}
                  className="text-left min-w-0 cursor-pointer"
                >
                  <div className="font-bold text-[#1E2A4A]">
                    {snap.patient.name}{' '}
                    <span className="font-mono font-normal text-[#465475]">
                      ({snap.patient.id} · {snap.patient.ward} · Bed {snap.patient.bed})
                    </span>
                  </div>
                  <div className="text-[11px] text-[#465475]">
                    {riskPriorityLabel(snap.combinedRisk)} · Obs {snap.completenessPct}%
                    {isReady && snap.patient.readyForDischargeBy
                      ? ` · Marked ready by ${snap.patient.readyForDischargeBy}`
                      : ''}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleReadyForDischarge(snap.patient.id)}
                  className={`px-3 py-1.5 text-[11px] font-semibold rounded-xl cursor-pointer whitespace-nowrap ${
                    isReady
                      ? 'bg-[#FCE5DC] hover:bg-[#F5B69E] text-[#1E2A4A]'
                      : 'bg-[#8DB9F0] hover:bg-[#77A8E8] text-[#1E2A4A]'
                  }`}
                >
                  {isReady ? 'Undo Ready for Discharge' : 'Mark Ready for Discharge'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recorded Responses */}
      <section className="curecue-card p-6 space-y-3">
        <h2 className="text-sm font-bold text-[#1E2A4A] flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-[#1E2A4A]" />
          Recorded Doctor Responses ({doctorResponses.length})
        </h2>
        {doctorResponses.length === 0 ? (
          <p className="text-xs text-[#465475]">
            No doctor responses recorded yet. Select &ldquo;Record Clinical Response&rdquo; on any escalated alert above.
          </p>
        ) : (
          <div className="divide-y divide-[#1E2A4A]/8">
            {doctorResponses.map((a) => (
              <div key={a.id} className="py-3 text-xs space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-bold text-[#1E2A4A]">
                    {a.patientName} ({a.patientId}) · {a.status}
                  </span>
                  <span className="font-mono text-[11px] text-[#64718F]">
                    {a.doctorResponseAtIso
                      ? new Date(a.doctorResponseAtIso).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : ''}
                  </span>
                </div>
                <p className="text-[#465475]">{a.doctorClinicalAction}</p>
                <div className="text-[11px] text-[#64718F]">{a.doctorName}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
