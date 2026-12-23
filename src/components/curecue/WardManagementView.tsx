import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  BedDouble,
  Building2,
  CheckCircle2,
  History,
  LogOut,
  Plus,
  X,
} from 'lucide-react';
import { Patient, PatientSnapshot, StaffUser, WardName } from '../../types/curecue';
import { WARD_BEDS, WARDS } from '../../data/curecueData';
import { riskPriorityTier } from '../../lib/detectionEngine';

interface WardManagementViewProps {
  snapshots: PatientSnapshot[];
  staff: StaffUser[];
  currentUser: StaffUser;
  initialTransferPatientId?: string | null;
  onClearInitialTransfer?: () => void;
  onSelectPatient: (patientId: string) => void;
  onOpenRegisterIcu?: () => void;
  onCompleteDischarge?: (patientId: string, note: string) => void;
  onTransferPatient: (
    patientId: string,
    targetWard: WardName,
    targetBed: string,
    nurseId: string,
    doctorId: string,
    reason: string
  ) => void;
}

export function WardManagementView({
  snapshots,
  staff,
  currentUser,
  initialTransferPatientId,
  onClearInitialTransfer,
  onSelectPatient,
  onOpenRegisterIcu,
  onCompleteDischarge,
  onTransferPatient,
}: WardManagementViewProps) {
  const [transferTarget, setTransferTarget] = useState<Patient | null>(null);
  const [targetWard, setTargetWard] = useState<WardName>('ICU');
  const [targetBed, setTargetBed] = useState('');
  const [targetNurseId, setTargetNurseId] = useState('');
  const [targetDoctorId, setTargetDoctorId] = useState('');
  const [transferReason, setTransferReason] = useState('');
  const [dischargeTarget, setDischargeTarget] = useState<Patient | null>(null);
  const [dischargeNote, setDischargeNote] = useState('');

  const nurses = useMemo(() => staff.filter((s) => s.role === 'nurse'), [staff]);
  const doctors = useMemo(() => staff.filter((s) => s.role === 'doctor'), [staff]);

  const activeSnapshots = useMemo(
    () => snapshots.filter((s) => s.patient.admissionStatus !== 'Discharged'),
    [snapshots]
  );

  const readyForDischargeSnapshots = useMemo(
    () =>
      activeSnapshots
        .filter((s) => s.patient.admissionStatus === 'Ready for Discharge')
        .sort((a, b) =>
          (b.patient.readyForDischargeAtIso ?? '').localeCompare(
            a.patient.readyForDischargeAtIso ?? ''
          )
        ),
    [activeSnapshots]
  );

  const dischargedSnapshots = useMemo(
    () =>
      snapshots
        .filter((s) => s.patient.admissionStatus === 'Discharged')
        .sort((a, b) =>
          (b.patient.dischargedAtIso ?? '').localeCompare(a.patient.dischargedAtIso ?? '')
        ),
    [snapshots]
  );

  const patientByBed = useMemo(() => {
    const map = new Map<string, PatientSnapshot>();
    activeSnapshots.forEach((s) => map.set(s.patient.bed, s));
    return map;
  }, [activeSnapshots]);

  const totalBeds = WARDS.reduce((sum, w) => {
    const extraBeds = activeSnapshots
      .filter((s) => s.patient.ward === w && !WARD_BEDS[w].includes(s.patient.bed))
      .map((s) => s.patient.bed);
    return sum + WARD_BEDS[w].length + extraBeds.length;
  }, 0);
  const occupiedBeds = activeSnapshots.length;
  const availableBeds = Math.max(0, totalBeds - occupiedBeds);

  const openTransfer = (p: Patient, defaultNextWard?: WardName) => {
    const nextWard = defaultNextWard ?? p.ward;
    setTransferTarget(p);
    setTargetWard(nextWard);
    if (defaultNextWard && defaultNextWard !== p.ward) {
      const freeBed = WARD_BEDS[nextWard].find((b) => !patientByBed.has(b));
      setTargetBed(freeBed ?? WARD_BEDS[nextWard][0]);
      const wardNurse =
        nurses.find((n) => n.ward === nextWard && n.isOnDuty) ??
        nurses.find((n) => n.ward === nextWard) ??
        nurses[0];
      const wardDoc =
        doctors.find((d) => d.ward === nextWard && d.isOnDuty) ??
        doctors.find((d) => d.ward === nextWard) ??
        doctors[0];
      setTargetNurseId(wardNurse?.id ?? p.assignedNurseId);
      setTargetDoctorId(wardDoc?.id ?? p.assignedDoctorId);
      setTransferReason(
        nextWard === 'ICU' ? 'Deterioration detected — escalated to higher level of care' : ''
      );
    } else {
      setTargetBed(p.bed);
      setTargetNurseId(p.assignedNurseId);
      setTargetDoctorId(p.assignedDoctorId);
      setTransferReason('');
    }
  };

  useEffect(() => {
    if (!initialTransferPatientId) return;
    const found = activeSnapshots.find((s) => s.patient.id === initialTransferPatientId);
    if (found) {
      openTransfer(found.patient, found.patient.ward === 'ICU' ? 'ICU' : 'ICU');
    }
    onClearInitialTransfer?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTransferPatientId]);

  const handleWardChange = (nextWard: WardName) => {
    setTargetWard(nextWard);
    const freeBed = WARD_BEDS[nextWard].find((b) => !patientByBed.has(b));
    setTargetBed(freeBed ?? WARD_BEDS[nextWard][0]);
    const wardNurse =
      nurses.find((n) => n.ward === nextWard && n.isOnDuty) ??
      nurses.find((n) => n.ward === nextWard) ??
      nurses[0];
    const wardDoc =
      doctors.find((d) => d.ward === nextWard && d.isOnDuty) ??
      doctors.find((d) => d.ward === nextWard) ??
      doctors[0];
    if (wardNurse) setTargetNurseId(wardNurse.id);
    if (wardDoc) setTargetDoctorId(wardDoc.id);
    if (nextWard === 'ICU' && !transferReason.trim()) {
      setTransferReason('Deterioration detected — escalated to higher level of care');
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#1E2A4A]/10">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-[#1E2A4A]">
            Ward & Bed Management
          </h1>
          <p className="text-sm text-[#465475] mt-1">
            Live bed availability across all {WARDS.length} wards including ICU, discharge-ready patients, and ward transfers that automatically reroute alerts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {currentUser.role === 'admin' && onOpenRegisterIcu && (
            <button
              type="button"
              onClick={onOpenRegisterIcu}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Admit Patient to ICU
            </button>
          )}
          <div className="text-xs font-mono tabular-nums text-[#1E2A4A] bg-white px-4 py-2 rounded-xl shadow-xs">
            {occupiedBeds}/{totalBeds} occupied · {availableBeds} available
          </div>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="curecue-card p-4">
          <div className="text-xs text-[#465475]">Occupied Beds</div>
          <div className="mt-1 text-2xl font-mono font-bold text-[#1E2A4A] tabular-nums">
            {occupiedBeds}
          </div>
          <div className="text-[11px] text-[#64718F] mt-0.5">of {totalBeds} total beds</div>
        </div>
        <div className="curecue-card p-4 bg-[#DCE8FA]">
          <div className="text-xs text-[#1E2A4A]">Available Beds</div>
          <div className="mt-1 text-2xl font-mono font-bold text-[#1E2A4A] tabular-nums">
            {availableBeds}
          </div>
          <div className="text-[11px] text-[#1E2A4A]/75 mt-0.5">Open for admission/transfer</div>
        </div>
        <div className="curecue-card p-4 bg-[#FCE5DC] border border-[#F5B69E]">
          <div className="text-xs text-[#1E2A4A] font-semibold">Ready for Discharge</div>
          <div className="mt-1 text-2xl font-mono font-bold text-[#1E2A4A] tabular-nums">
            {readyForDischargeSnapshots.length}
          </div>
          <div className="text-[11px] text-[#1E2A4A]/75 mt-0.5">Cleared — pending bed release</div>
        </div>
        <div className="curecue-card p-4">
          <div className="text-xs text-[#465475]">Discharged Records</div>
          <div className="mt-1 text-2xl font-mono font-bold text-[#1E2A4A] tabular-nums">
            {dischargedSnapshots.length}
          </div>
          <div className="text-[11px] text-[#64718F] mt-0.5">Beds automatically released</div>
        </div>
      </div>

      {/* Dedicated Ready for Discharge Section */}
      <section className="curecue-card overflow-hidden border border-[#F5B69E]">
        <div className="px-6 py-4 bg-[#FCE5DC] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1E2A4A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1E2A4A] shrink-0" />
            Patients Ready for Discharge ({readyForDischargeSnapshots.length})
          </h2>
          <span className="text-[11px] font-medium text-[#1E2A4A]/80">
            Completing discharge immediately marks the bed Available & preserves history
          </span>
        </div>

        {readyForDischargeSnapshots.length === 0 ? (
          <div className="p-6 text-xs text-[#465475]">
            No patients are currently marked Ready for Discharge. Doctors can mark stable patients ready from their dashboard or patient profile.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[780px]">
              <thead>
                <tr className="bg-[#E9E8F8]/45 border-b border-[#1E2A4A]/10 text-[11px] font-semibold text-[#465475]">
                  <th className="py-2.5 px-6">Patient</th>
                  <th className="py-2.5 px-3">Ward & Bed</th>
                  <th className="py-2.5 px-3">Cleared By</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2A4A]/8">
                {readyForDischargeSnapshots.map((snap) => {
                  const p = snap.patient;
                  return (
                    <tr key={p.id} className="hover:bg-[#FCE5DC]/30">
                      <td className="py-3 px-6">
                        <button
                          type="button"
                          onClick={() => onSelectPatient(p.id)}
                          className="font-bold text-[#1E2A4A] hover:underline cursor-pointer"
                        >
                          {p.name}
                        </button>
                        <div className="text-[11px] font-mono text-[#465475]">
                          {p.id} · {p.age}y {p.sex}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-semibold text-[#1E2A4A]">{p.ward}</div>
                        <div className="text-[11px] font-mono text-[#465475]">Bed {p.bed}</div>
                      </td>
                      <td className="py-3 px-3 text-[#465475]">
                        <div>{p.readyForDischargeBy ?? 'Doctor cleared'}</div>
                        {p.readyForDischargeAtIso && (
                          <div className="text-[10px] font-mono text-[#64718F]">
                            {new Date(p.readyForDischargeAtIso).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FCE5DC] border border-[#F5B69E] text-[11px] font-bold text-[#1E2A4A]">
                          <CheckCircle2 className="w-3 h-3" /> Ready for Discharge
                        </span>
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectPatient(p.id)}
                            className="px-3 py-1.5 text-[11px] font-semibold bg-[#E9E8F8] hover:bg-[#DCE8FA] text-[#1E2A4A] rounded-lg cursor-pointer"
                          >
                            Review
                          </button>
                          {currentUser.role === 'admin' && onCompleteDischarge && (
                            <button
                              type="button"
                              onClick={() => {
                                setDischargeTarget(p);
                                setDischargeNote('');
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-lg cursor-pointer"
                            >
                              <LogOut className="w-3 h-3" /> Discharge & Free Bed
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Wards & Bed Grids */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {WARDS.map((ward) => {
          const extraBeds = activeSnapshots
            .filter((s) => s.patient.ward === ward && !WARD_BEDS[ward].includes(s.patient.bed))
            .map((s) => s.patient.bed);
          const beds = [...WARD_BEDS[ward], ...extraBeds];
          const wardNurses = nurses.filter((n) => n.ward === ward);
          const wardDocs = doctors.filter((d) => d.ward === ward);
          const onDutyCount = wardNurses.filter((n) => n.isOnDuty).length;
          const occupiedInWard = beds.filter((b) => patientByBed.has(b)).length;
          const readyInWard = beds.filter(
            (b) => patientByBed.get(b)?.patient.admissionStatus === 'Ready for Discharge'
          ).length;

          return (
            <section
              key={ward}
              className={`curecue-card p-6 space-y-4 ${ward === 'ICU' ? 'border border-[#8DB9F0]' : ''}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#1E2A4A]/10">
                <div>
                  <h2 className="text-base font-bold text-[#1E2A4A] flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#1E2A4A]" />
                    {ward}
                  </h2>
                  <p className="text-xs text-[#465475] mt-0.5">
                    {onDutyCount} on-duty nurse{onDutyCount === 1 ? '' : 's'} ·{' '}
                    {wardDocs.map((d) => d.name).join(', ') || 'No assigned doctor'}
                  </p>
                  <p className="text-[11px] font-medium text-[#1E2A4A]/75 mt-0.5">
                    {ward === 'ICU'
                      ? 'Continuous vital-sign monitoring active'
                      : 'Patient registration & bed tracking only'}
                  </p>
                </div>
                <div className="text-right space-y-0.5">
                  <div className="text-xs font-mono tabular-nums font-semibold text-[#1E2A4A]">
                    {occupiedInWard}/{beds.length} occupied
                  </div>
                  <div className="text-[10px] font-mono text-[#465475]">
                    {Math.max(0, beds.length - occupiedInWard)} available
                    {readyInWard > 0 && ` · ${readyInWard} ready discharge`}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {beds.map((bed) => {
                  const snap = patientByBed.get(bed);
                  if (!snap) {
                    return (
                      <div
                        key={bed}
                        className="rounded-xl p-3 bg-[#E9E8F8]/60 border border-dashed border-[#1E2A4A]/20 flex flex-col justify-between min-h-[116px]"
                      >
                        <div className="flex items-center justify-between text-xs font-mono text-[#465475]">
                          <span>{bed}</span>
                          <BedDouble className="w-3.5 h-3.5 opacity-60" />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-[#465475]">Available</span>
                          {ward === 'ICU' && currentUser.role === 'admin' && onOpenRegisterIcu && (
                            <button
                              type="button"
                              onClick={onOpenRegisterIcu}
                              className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#1E2A4A] hover:underline cursor-pointer"
                            >
                              <Plus className="w-2.5 h-2.5" /> Admit
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  }

                  const isReady = snap.patient.admissionStatus === 'Ready for Discharge';
                  const priority = riskPriorityTier(snap.combinedRisk);
                  const isCritical = snap.combinedRisk === 'Critical';
                  const cardBg = isReady
                    ? 'bg-[#FCE5DC] border-2 border-[#1E2A4A]/45'
                    : isCritical
                    ? 'bg-[#FDECEC] border-[#C62828]/45'
                    : priority === 'Medium'
                    ? 'bg-[#FCE5DC]/80 border-[#F5B69E]'
                    : 'bg-[#DCE8FA] border-[#8DB9F0]/70';

                  return (
                    <div
                      key={bed}
                      className={`rounded-xl p-3 border flex flex-col justify-between gap-2 min-h-[116px] transition-transform hover:-translate-y-0.5 ${cardBg}`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectPatient(snap.patient.id)}
                        className="text-left space-y-1 cursor-pointer min-w-0"
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono text-[#1E2A4A] gap-1">
                          <span className="font-bold">{bed}</span>
                          <span className={isCritical ? 'text-[#C62828] font-bold' : 'text-[#1E2A4A]/80'}>
                            {ward === 'ICU' ? `${snap.mlResult.riskProbability}%` : 'Occupied'}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-[#1E2A4A] truncate">
                          {snap.patient.name}
                        </div>
                        {isReady ? (
                          <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#1E2A4A] text-white text-[9px] font-bold tracking-wide">
                            <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                            Ready for Discharge
                          </div>
                        ) : (
                          <div
                            className={`text-[10px] font-semibold ${
                              isCritical ? 'text-[#C62828]' : 'text-[#1E2A4A]/80'
                            }`}
                          >
                            {ward === 'ICU' ? `${priority} · ${snap.combinedRisk}` : `ID ${snap.patient.id}`}
                          </div>
                        )}
                      </button>

                      {currentUser.role === 'admin' && (
                        <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-[#1E2A4A]/10">
                          <button
                            type="button"
                            onClick={() => openTransfer(snap.patient)}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1E2A4A] hover:underline cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3 h-3" /> Transfer
                          </button>
                          {isReady && onCompleteDischarge && (
                            <button
                              type="button"
                              onClick={() => {
                                setDischargeTarget(snap.patient);
                                setDischargeNote('');
                              }}
                              className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#1E2A4A] hover:underline cursor-pointer"
                            >
                              <LogOut className="w-2.5 h-2.5" /> Free Bed
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Preserved Discharge History */}
      <section className="curecue-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1E2A4A]/10 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1E2A4A] flex items-center gap-2">
            <History className="w-4 h-4 text-[#1E2A4A]" />
            Discharge History ({dischargedSnapshots.length})
          </h2>
          <span className="text-[11px] text-[#465475]">
            Released beds automatically return to Available status
          </span>
        </div>

        {dischargedSnapshots.length === 0 ? (
          <div className="p-6 text-xs text-[#465475]">
            No patients have been discharged yet. Discharged records will remain archived here.
          </div>
        ) : (
          <div className="divide-y divide-[#1E2A4A]/8">
            {dischargedSnapshots.map((snap) => {
              const p = snap.patient;
              return (
                <div
                  key={p.id}
                  className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-[#E9E8F8]/35"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectPatient(p.id)}
                      className="font-bold text-[#1E2A4A] hover:underline cursor-pointer"
                    >
                      {p.name}
                    </button>{' '}
                    <span className="font-mono text-[#465475]">
                      ({p.id} · Released {p.ward} Bed {p.bed})
                    </span>
                    <div className="text-[11px] text-[#465475] mt-0.5">
                      {p.dischargeNote ?? 'Discharged and bed released'}
                      {p.dischargedBy ? ` · By ${p.dischargedBy}` : ''}
                    </div>
                  </div>
                  <div className="font-mono text-[10px] text-[#64718F] whitespace-nowrap shrink-0">
                    {p.dischargedAtIso
                      ? new Date(p.dischargedAtIso).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Discharged'}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Transfer Patient Modal */}
      {transferTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#1E2A4A]/50 flex items-center justify-center p-4"
          onClick={() => setTransferTarget(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#DCE8FA] flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#1E2A4A]">Transfer Patient Ward / Bed</h2>
                <p className="text-xs text-[#1E2A4A]/75 mt-0.5">
                  {transferTarget.name} ({transferTarget.id}) — reroutes active alerts automatically
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTransferTarget(null)}
                className="p-1.5 rounded-lg text-[#1E2A4A] hover:bg-white/50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              className="p-6 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                onTransferPatient(
                  transferTarget.id,
                  targetWard,
                  targetBed,
                  targetNurseId,
                  targetDoctorId,
                  transferReason.trim() || `Transferred from ${transferTarget.ward} to ${targetWard}`
                );
                setTransferTarget(null);
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#1E2A4A]">Target Ward</label>
                  <select
                    value={targetWard}
                    onChange={(e) => handleWardChange(e.target.value as WardName)}
                    className="mt-1 w-full h-9 px-3 text-xs bg-white border border-[#1E2A4A]/20 rounded-xl"
                  >
                    {WARDS.map((w) => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#1E2A4A]">Target Bed</label>
                  <select
                    value={targetBed}
                    onChange={(e) => setTargetBed(e.target.value)}
                    className="mt-1 w-full h-9 px-3 text-xs bg-white border border-[#1E2A4A]/20 rounded-xl font-mono"
                  >
                    {WARD_BEDS[targetWard].map((b) => {
                      const taken = patientByBed.get(b);
                      return (
                        <option key={b} value={b}>
                          {b}{taken && taken.patient.id !== transferTarget.id ? ' (occupied)' : ' (available)'}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#1E2A4A]">Assigned Ward Nurse</label>
                <select
                  value={targetNurseId}
                  onChange={(e) => setTargetNurseId(e.target.value)}
                  className="mt-1 w-full h-9 px-3 text-xs bg-white border border-[#1E2A4A]/20 rounded-xl"
                >
                  {nurses.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name} — {n.ward ?? 'Unassigned'} ({n.isOnDuty ? 'On Duty' : 'Off Duty'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#1E2A4A]">Assigned Doctor</label>
                <select
                  value={targetDoctorId}
                  onChange={(e) => setTargetDoctorId(e.target.value)}
                  className="mt-1 w-full h-9 px-3 text-xs bg-white border border-[#1E2A4A]/20 rounded-xl"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.isOnDuty ? 'On Duty' : 'Off Duty'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#1E2A4A]">Transfer Reason</label>
                <input
                  type="text"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  placeholder="e.g. Deterioration detected — escalated to ICU care"
                  className="mt-1 w-full h-9 px-3 text-xs bg-white border border-[#1E2A4A]/20 rounded-xl"
                />
                <p className="text-[10px] text-[#64718F] mt-1">
                  {targetWard === 'ICU'
                    ? 'Moving to ICU enables continuous live vital-sign monitoring immediately.'
                    : "Recorded permanently in the patient's Ward Transfer History."}
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setTransferTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-[#465475] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl cursor-pointer"
                >
                  Confirm Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Discharge Confirmation Modal (Ward & Bed Release) */}
      {dischargeTarget && onCompleteDischarge && (
        <div
          className="fixed inset-0 z-50 bg-[#1E2A4A]/50 flex items-center justify-center p-4"
          onClick={() => setDischargeTarget(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#FCE5DC] flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#1E2A4A]">Complete Patient Discharge</h2>
                <p className="text-xs text-[#1E2A4A]/80 mt-0.5">
                  {dischargeTarget.name} ({dischargeTarget.id}) · {dischargeTarget.ward} Bed {dischargeTarget.bed}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDischargeTarget(null)}
                className="p-1.5 rounded-lg text-[#1E2A4A] hover:bg-white/50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              className="p-6 space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                onCompleteDischarge(
                  dischargeTarget.id,
                  dischargeNote.trim() || 'Discharged from Ward & Bed Management'
                );
                setDischargeTarget(null);
              }}
            >
              <p className="text-xs text-[#465475]">
                Confirming discharge will automatically mark <strong>{dischargeTarget.ward} Bed {dischargeTarget.bed}</strong> as <strong>Available</strong> and archive this patient under Discharge History.
              </p>
              <div>
                <label className="text-xs font-semibold text-[#1E2A4A]">Discharge Note (optional)</label>
                <textarea
                  rows={2}
                  value={dischargeNote}
                  onChange={(e) => setDischargeNote(e.target.value)}
                  placeholder="e.g., Stable at discharge, follow-up scheduled"
                  className="mt-1 w-full p-2.5 text-xs bg-white border border-[#1E2A4A]/20 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDischargeTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-[#465475] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl cursor-pointer"
                >
                  Confirm Discharge & Free Bed
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
