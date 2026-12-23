import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AcvpuLevel, PatientRecord, VitalObservation } from '../types/clinical';

interface LogObservationModalProps {
  open: boolean;
  patients: PatientRecord[];
  defaultPatientId: string | null;
  onClose: () => void;
  onSaveObservation: (patientId: string, obs: VitalObservation) => void;
}

export function LogObservationModal({
  open,
  patients,
  defaultPatientId,
  onClose,
  onSaveObservation,
}: LogObservationModalProps) {
  const [patientId, setPatientId] = useState(defaultPatientId ?? patients[0]?.id ?? '');
  const [hoursOffset, setHoursOffset] = useState('1.0');
  const [rr, setRr] = useState('');
  const [spo2, setSpo2] = useState('');
  const [onOxygen, setOnOxygen] = useState<'air' | 'o2' | 'missing'>('air');
  const [sbp, setSbp] = useState('');
  const [hr, setHr] = useState('');
  const [temp, setTemp] = useState('');
  const [acvpu, setAcvpu] = useState<AcvpuLevel | 'missing'>('A');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPatientId(defaultPatientId ?? patients[0]?.id ?? '');
      setHoursOffset('1.0');
      setRr('');
      setSpo2('');
      setOnOxygen('air');
      setSbp('');
      setHr('');
      setTemp('');
      setAcvpu('A');
      setNote('');
      setError(null);
    }
  }, [open, defaultPatientId, patients]);

  if (!open) return null;

  const parseOptNum = (val: string): number | null => {
    const t = val.trim();
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const patient = patients.find((p) => p.id === patientId);
    if (!patient) return;

    const rrVal = parseOptNum(rr);
    const spo2Val = parseOptNum(spo2);
    const sbpVal = parseOptNum(sbp);
    const hrVal = parseOptNum(hr);
    const tempVal = parseOptNum(temp);
    const o2Val = onOxygen === 'missing' ? null : onOxygen === 'o2';
    const acvpuVal = acvpu === 'missing' ? null : acvpu;

    if (
      rrVal === null &&
      spo2Val === null &&
      sbpVal === null &&
      hrVal === null &&
      tempVal === null &&
      o2Val === null &&
      acvpuVal === null
    ) {
      setError('Record at least one vital sign measurement.');
      return;
    }

    const offset = Math.max(0.1, Number(hoursOffset) || 1.0);
    const maxTime = patient.observations.reduce((m, o) => Math.max(m, o.timestampHours), 0);
    const newTime = +(maxTime + offset).toFixed(1);
    const totalMinutes = Math.round((6 + newTime) * 60);
    const hh = ((Math.floor(totalMinutes / 60) % 24) + 24) % 24;
    const mm = ((totalMinutes % 60) + 60) % 60;
    const clockLabel = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;

    const obs: VitalObservation = {
      id: `${patient.id}-manual-${Date.now()}`,
      timestampHours: newTime,
      clockLabel,
      rr: rrVal,
      spo2: spo2Val,
      onOxygen: o2Val,
      sbp: sbpVal,
      hr: hrVal,
      temp: tempVal,
      acvpu: acvpuVal,
      note: note.trim() || undefined,
      isManualEntry: true,
    };

    onSaveObservation(patient.id, obs);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="obs-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border border-[#DDE2EA] rounded-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E6EAF0] flex items-center justify-between gap-4">
          <div>
            <h2 id="obs-modal-title" className="text-base font-semibold text-[#0F172A]">
              Log New Vital Observation
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Leave any field blank to simulate partial or missing measurements.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close observation modal"
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded hover:bg-[#F1F4F8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-3">
            <div className="space-y-1">
              <label htmlFor="obs-patient" className="text-xs font-medium text-[#334155]">
                Patient
              </label>
              <select
                id="obs-patient"
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full h-9 px-3 text-xs bg-white border border-[#DDE2EA] rounded-md text-[#0F172A]"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.bed} · {p.name} ({p.caseCode})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="obs-offset" className="text-xs font-medium text-[#334155]">
                Hours after last check
              </label>
              <input
                id="obs-offset"
                type="number"
                step="0.5"
                min="0.5"
                max="12"
                value={hoursOffset}
                onChange={(e) => setHoursOffset(e.target.value)}
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#DDE2EA] rounded-md text-[#0F172A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label htmlFor="obs-rr" className="text-xs font-medium text-[#334155]">
                Resp. Rate (/min)
              </label>
              <input
                id="obs-rr"
                type="number"
                min="4"
                max="60"
                placeholder="blank = missing"
                value={rr}
                onChange={(e) => setRr(e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#DDE2EA] rounded-md text-[#0F172A]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="obs-spo2" className="text-xs font-medium text-[#334155]">
                SpO₂ (%)
              </label>
              <input
                id="obs-spo2"
                type="number"
                min="60"
                max="100"
                placeholder="blank = missing"
                value={spo2}
                onChange={(e) => setSpo2(e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#DDE2EA] rounded-md text-[#0F172A]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="obs-o2" className="text-xs font-medium text-[#334155]">
                Air or Oxygen
              </label>
              <select
                id="obs-o2"
                value={onOxygen}
                onChange={(e) => setOnOxygen(e.target.value as 'air' | 'o2' | 'missing')}
                className="w-full h-9 px-2.5 text-xs bg-white border border-[#DDE2EA] rounded-md text-[#0F172A]"
              >
                <option value="air">Room Air</option>
                <option value="o2">Supplemental O₂</option>
                <option value="missing">Not recorded</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="obs-sbp" className="text-xs font-medium text-[#334155]">
                Systolic BP (mmHg)
              </label>
              <input
                id="obs-sbp"
                type="number"
                min="50"
                max="260"
                placeholder="blank = missing"
                value={sbp}
                onChange={(e) => setSbp(e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#DDE2EA] rounded-md text-[#0F172A]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="obs-hr" className="text-xs font-medium text-[#334155]">
                Heart Rate (bpm)
              </label>
              <input
                id="obs-hr"
                type="number"
                min="25"
                max="220"
                placeholder="blank = missing"
                value={hr}
                onChange={(e) => setHr(e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#DDE2EA] rounded-md text-[#0F172A]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="obs-temp" className="text-xs font-medium text-[#334155]">
                Temperature (°C)
              </label>
              <input
                id="obs-temp"
                type="number"
                step="0.1"
                min="32"
                max="43"
                placeholder="blank = missing"
                value={temp}
                onChange={(e) => setTemp(e.target.value)}
                className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-[#DDE2EA] rounded-md text-[#0F172A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-3">
            <div className="space-y-1">
              <label htmlFor="obs-acvpu" className="text-xs font-medium text-[#334155]">
                Consciousness
              </label>
              <select
                id="obs-acvpu"
                value={acvpu}
                onChange={(e) => setAcvpu(e.target.value as AcvpuLevel | 'missing')}
                className="w-full h-9 px-2.5 text-xs bg-white border border-[#DDE2EA] rounded-md text-[#0F172A]"
              >
                <option value="A">A — Alert</option>
                <option value="C">C — New Confusion</option>
                <option value="V">V — Voice</option>
                <option value="P">P — Pain</option>
                <option value="U">U — Unresponsive</option>
                <option value="missing">Not recorded</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="obs-note" className="text-xs font-medium text-[#334155]">
                Observation note (optional)
              </label>
              <input
                id="obs-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Repeat check at rest, cuff verified"
                className="w-full h-9 px-2.5 text-xs bg-white border border-[#DDE2EA] rounded-md text-[#0F172A]"
              />
            </div>
          </div>

          {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] rounded-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#1D4ED8] text-white rounded-md hover:bg-[#1E40AF] transition-colors cursor-pointer"
            >
              Add Observation
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
