import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  AlertRecord,
  Patient,
  StaffUser,
  VitalReading,
  WardName,
} from '../../types/curecue';
import { WARD_BEDS, WARDS } from '../../data/curecueData';

/* ── Nurse Acknowledge Alert Modal ── */
interface AckModalProps {
  alert: AlertRecord | null;
  onClose: () => void;
  onConfirm: (alertId: string, note: string) => void;
}

export function AcknowledgeAlertModal({ alert, onClose, onConfirm }: AckModalProps) {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNote('');
    setError(null);
  }, [alert]);

  if (!alert) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) {
      setError('Record the bedside check or observation action taken.');
      return;
    }
    onConfirm(alert.id, note.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F2942]/40 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md bg-white border border-[#D8E3F0] rounded-xl shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E6EEF7] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F2942]">Acknowledge Alert</h2>
            <p className="text-xs text-[#5F758E] mt-0.5">
              {alert.patientName} ({alert.patientId}) · {alert.bed}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-[#5F758E] hover:text-[#0F2942] rounded cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-4">
          <div className="p-3 rounded-lg bg-[#F3F7FC] border border-[#D8E3F0] text-xs space-y-1">
            <div className="font-semibold text-[#B91C1C]">
              {alert.severity} · {alert.source}
            </div>
            <div className="font-mono text-[#0F2942]">{alert.abnormalVitals.join(' · ')}</div>
            <div className="text-[#5F758E]">
              Note: Acknowledging pauses auto-escalation but does <strong className="text-[#0F2942]">not</strong> mark this alert resolved.
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ack-note" className="text-xs font-medium text-[#3B5571]">
              Nurse observation & action taken
            </label>
            <textarea
              id="ack-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Sensor checked, manual vitals repeated, patient evaluated at bedside..."
              className="w-full p-2.5 text-xs bg-white border border-[#D8E3F0] rounded-lg text-[#0F2942] focus:border-[#1D5EA8] focus:outline-none"
            />
          </div>
          {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs text-[#3B5571] cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#1D5EA8] hover:bg-[#174C88] text-white rounded-lg cursor-pointer"
            >
              Confirm Acknowledgement
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Doctor Clinical Response & Close Modal ── */
interface DocResponseModalProps {
  alert: AlertRecord | null;
  onClose: () => void;
  onConfirm: (alertId: string, note: string, markResolved: boolean, falseAlarmCategory?: string) => void;
}

export function DoctorResponseModal({ alert, onClose, onConfirm }: DocResponseModalProps) {
  const [note, setNote] = useState('');
  const [disposition, setDisposition] = useState<'review' | 'resolved' | 'false_alarm'>('resolved');
  const [falseReason, setFalseReason] = useState('Sensor artifact');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNote('');
    setDisposition('resolved');
    setError(null);
  }, [alert]);

  if (!alert) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) {
      setError('Document your clinical assessment or review outcome.');
      return;
    }
    onConfirm(
      alert.id,
      note.trim(),
      disposition !== 'review',
      disposition === 'false_alarm' ? falseReason : undefined
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F2942]/40 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md bg-white border border-[#D8E3F0] rounded-xl shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E6EEF7] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F2942]">Record Clinical Response</h2>
            <p className="text-xs text-[#5F758E] mt-0.5">
              {alert.patientName} ({alert.patientId}) · {alert.ward}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-[#5F758E] hover:text-[#0F2942] rounded cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="doc-disp" className="text-xs font-medium text-[#3B5571]">
              Alert closure disposition
            </label>
            <select
              id="doc-disp"
              value={disposition}
              onChange={(e) => setDisposition(e.target.value as 'review' | 'resolved' | 'false_alarm')}
              className="w-full h-9 px-3 text-xs bg-white border border-[#D8E3F0] rounded-lg text-[#0F2942]"
            >
              <option value="review">Record response only (keep alert open)</option>
              <option value="resolved">Resolve & close alert (clinically addressed)</option>
              <option value="false_alarm">Close as False Alarm / Artifact</option>
            </select>
          </div>

          {disposition === 'false_alarm' && (
            <div className="space-y-1.5">
              <label htmlFor="doc-fa-cat" className="text-xs font-medium text-[#3B5571]">
                False-alarm category
              </label>
              <select
                id="doc-fa-cat"
                value={falseReason}
                onChange={(e) => setFalseReason(e.target.value)}
                className="w-full h-9 px-3 text-xs bg-white border border-[#D8E3F0] rounded-lg text-[#0F2942]"
              >
                <option>Sensor artifact</option>
                <option>Transient pain or activity</option>
                <option>Chronic baseline</option>
                <option>Documentation error</option>
                <option>Other</option>
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="doc-note" className="text-xs font-medium text-[#3B5571]">
              Clinical assessment & action record
            </label>
            <textarea
              id="doc-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Document bedside evaluation findings, monitoring plan, and closure note..."
              className="w-full p-2.5 text-xs bg-white border border-[#D8E3F0] rounded-lg text-[#0F2942] focus:border-[#1D5EA8] focus:outline-none"
            />
          </div>
          {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs text-[#3B5571] cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#1D5EA8] hover:bg-[#174C88] text-white rounded-lg cursor-pointer"
            >
              Save Response
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Log New Vital Reading Modal ── */
interface LogVitalModalProps {
  open: boolean;
  patients: Patient[];
  defaultPatientId?: string;
  onClose: () => void;
  onSave: (patientId: string, reading: VitalReading) => void;
}

export function LogVitalModal({ open, patients, defaultPatientId, onClose, onSave }: LogVitalModalProps) {
  const [patientId, setPatientId] = useState(defaultPatientId ?? patients[0]?.id ?? '');
  const [hr, setHr] = useState('');
  const [spo2, setSpo2] = useState('');
  const [bpSys, setBpSys] = useState('');
  const [bpDia, setBpDia] = useState('');
  const [temp, setTemp] = useState('');
  const [rr, setRr] = useState('');
  const [bloodSugar, setBloodSugar] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPatientId(defaultPatientId ?? patients[0]?.id ?? '');
      setHr('');
      setSpo2('');
      setBpSys('');
      setBpDia('');
      setTemp('');
      setRr('');
      setBloodSugar('');
      setNote('');
      setError(null);
    }
  }, [open, defaultPatientId, patients]);

  if (!open) return null;

  const num = (v: string) => (v.trim() === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const reading: VitalReading = {
      id: `${patientId}-man-${Date.now()}`,
      timestampIso: new Date().toISOString(),
      label: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      hr: num(hr),
      spo2: num(spo2),
      bpSys: num(bpSys),
      bpDia: num(bpDia),
      temp: num(temp),
      rr: num(rr),
      bloodSugar: num(bloodSugar),
      source: 'Manual Entry',
      note: note.trim() || undefined,
    };
    if (
      reading.hr === null &&
      reading.spo2 === null &&
      reading.bpSys === null &&
      reading.temp === null &&
      reading.rr === null &&
      (reading.bloodSugar === null || reading.bloodSugar === undefined)
    ) {
      setError('Enter at least one observation value (leave others blank to track missing readings).');
      return;
    }
    onSave(patientId, reading);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F2942]/40 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-lg bg-white border border-[#D8E3F0] rounded-xl shadow-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E6EEF7] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F2942]">Record Vital Signs</h2>
            <p className="text-xs text-[#5F758E] mt-0.5">
              Triggers immediate rule-based and ML risk scoring. Blank fields demonstrate missing-data handling.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-[#5F758E] hover:text-[#0F2942] rounded cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submit} className="p-5 space-y-4">
          <div>
            <label htmlFor="lv-pt" className="text-xs font-medium text-[#3B5571]">Patient</label>
            <select
              id="lv-pt"
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="mt-1 w-full h-9 px-3 text-xs bg-white border border-[#D8E3F0] rounded-lg text-[#0F2942]"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} · {p.name} ({p.ward} / {p.bed})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="lv-hr" className="text-xs font-medium text-[#3B5571]">Heart Rate (bpm)</label>
              <input id="lv-hr" type="number" min="25" max="220" placeholder="blank = missing" value={hr} onChange={(e) => setHr(e.target.value)} className="mt-1 w-full h-9 px-2.5 text-xs font-mono border border-[#D8E3F0] rounded-lg" />
            </div>
            <div>
              <label htmlFor="lv-spo2" className="text-xs font-medium text-[#3B5571]">SpO₂ (%)</label>
              <input id="lv-spo2" type="number" min="60" max="100" placeholder="blank = missing" value={spo2} onChange={(e) => setSpo2(e.target.value)} className="mt-1 w-full h-9 px-2.5 text-xs font-mono border border-[#D8E3F0] rounded-lg" />
            </div>
            <div>
              <label htmlFor="lv-rr" className="text-xs font-medium text-[#3B5571]">Resp. Rate (/min)</label>
              <input id="lv-rr" type="number" min="4" max="60" placeholder="blank = missing" value={rr} onChange={(e) => setRr(e.target.value)} className="mt-1 w-full h-9 px-2.5 text-xs font-mono border border-[#D8E3F0] rounded-lg" />
            </div>
            <div>
              <label htmlFor="lv-sys" className="text-xs font-medium text-[#3B5571]">BP Systolic</label>
              <input id="lv-sys" type="number" min="50" max="260" placeholder="mmHg" value={bpSys} onChange={(e) => setBpSys(e.target.value)} className="mt-1 w-full h-9 px-2.5 text-xs font-mono border border-[#D8E3F0] rounded-lg" />
            </div>
            <div>
              <label htmlFor="lv-dia" className="text-xs font-medium text-[#3B5571]">BP Diastolic</label>
              <input id="lv-dia" type="number" min="30" max="160" placeholder="mmHg" value={bpDia} onChange={(e) => setBpDia(e.target.value)} className="mt-1 w-full h-9 px-2.5 text-xs font-mono border border-[#D8E3F0] rounded-lg" />
            </div>
            <div>
              <label htmlFor="lv-temp" className="text-xs font-medium text-[#3B5571]">Temperature (°C)</label>
              <input id="lv-temp" type="number" step="0.1" min="32" max="43" placeholder="blank = missing" value={temp} onChange={(e) => setTemp(e.target.value)} className="mt-1 w-full h-9 px-2.5 text-xs font-mono border border-[#D8E3F0] rounded-lg" />
            </div>
            <div>
              <label htmlFor="lv-bs" className="text-xs font-medium text-[#3B5571]">Blood Sugar (mg/dL)</label>
              <input id="lv-bs" type="number" min="20" max="600" placeholder="e.g., 110" value={bloodSugar} onChange={(e) => setBloodSugar(e.target.value)} className="mt-1 w-full h-9 px-2.5 text-xs font-mono border border-[#D8E3F0] rounded-lg" />
            </div>
          </div>

          <div>
            <label htmlFor="lv-note" className="text-xs font-medium text-[#3B5571]">Note (optional)</label>
            <input id="lv-note" type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g., Rechecked manually after rest" className="mt-1 w-full h-9 px-3 text-xs border border-[#D8E3F0] rounded-lg" />
          </div>

          {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs text-[#3B5571] cursor-pointer">Cancel</button>
            <button type="submit" className="px-4 py-2 text-xs font-medium bg-[#1D5EA8] hover:bg-[#174C88] text-white rounded-lg cursor-pointer">
              Save & Analyse Vitals
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Register Patient Modal (Admin) ── */
interface RegisterPatientModalProps {
  open: boolean;
  staff: StaffUser[];
  patients: Patient[];
  defaultWard?: WardName;
  onClose: () => void;
  onRegister: (patient: Patient) => void;
}

function getNextPatientId(patients: Patient[]): string {
  let maxNum = 1000;
  for (const p of patients) {
    const match = /^CC-(\d+)$/.exec(p.id);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `CC-${maxNum + 1}`;
}

export function RegisterPatientModal({
  open,
  staff,
  patients,
  defaultWard = 'General Ward A',
  onClose,
  onRegister,
}: RegisterPatientModalProps) {
  const nurses = staff.filter((s) => s.role === 'nurse');
  const doctors = staff.filter((s) => s.role === 'doctor');

  const occupiedBeds = new Set(
    patients.filter((p) => p.admissionStatus !== 'Discharged').map((p) => p.bed)
  );

  const pickFreeBed = (w: WardName): string => {
    const free = WARD_BEDS[w].find((b) => !occupiedBeds.has(b));
    return free ?? WARD_BEDS[w][0];
  };

  const pickWardNurse = (w: WardName): string => {
    const match =
      nurses.find((n) => n.ward === w && n.isOnDuty) ??
      nurses.find((n) => n.ward === w) ??
      nurses[0];
    return match?.id ?? '';
  };

  const pickWardDoctor = (w: WardName): string => {
    const match =
      doctors.find((d) => d.ward === w && d.isOnDuty) ??
      doctors.find((d) => d.ward === w) ??
      doctors[0];
    return match?.id ?? '';
  };

  const [name, setName] = useState('');
  const [age, setAge] = useState('54');
  const [sex, setSex] = useState<'F' | 'M'>('F');
  const [ward, setWard] = useState<WardName>(defaultWard);
  const [bed, setBed] = useState(() => pickFreeBed(defaultWard));
  const [diagnosis, setDiagnosis] = useState('');
  const [nurseId, setNurseId] = useState(() => pickWardNurse(defaultWard));
  const [doctorId, setDoctorId] = useState(() => pickWardDoctor(defaultWard));
  const [hr, setHr] = useState('78');
  const [spo2, setSpo2] = useState('97');
  const [bpSys, setBpSys] = useState('120');
  const [bpDia, setBpDia] = useState('76');
  const [temp, setTemp] = useState('36.8');
  const [rr, setRr] = useState('16');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setAge('54');
    setSex('F');
    setWard(defaultWard);
    setBed(pickFreeBed(defaultWard));
    setDiagnosis('');
    setNurseId(pickWardNurse(defaultWard));
    setDoctorId(pickWardDoctor(defaultWard));
    setHr(defaultWard === 'ICU' ? '92' : '78');
    setSpo2(defaultWard === 'ICU' ? '94' : '97');
    setBpSys(defaultWard === 'ICU' ? '108' : '120');
    setBpDia(defaultWard === 'ICU' ? '68' : '76');
    setTemp(defaultWard === 'ICU' ? '37.4' : '36.8');
    setRr(defaultWard === 'ICU' ? '20' : '16');
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultWard]);

  if (!open) return null;

  const handleWardSelect = (nextWard: WardName) => {
    setWard(nextWard);
    setBed(pickFreeBed(nextWard));
    const nId = pickWardNurse(nextWard);
    const dId = pickWardDoctor(nextWard);
    if (nId) setNurseId(nId);
    if (dId) setDoctorId(dId);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !bed.trim() || !diagnosis.trim()) {
      setError('Complete patient name, bed number, and admission reason.');
      return;
    }
    const id = getNextPatientId(patients);
    const now = new Date();
    const patient: Patient = {
      id,
      name: name.trim(),
      age: Math.max(18, Number(age) || 50),
      sex,
      ward,
      bed: bed.trim(),
      diagnosis: diagnosis.trim(),
      assignedNurseId: nurseId,
      assignedDoctorId: doctorId,
      admissionStatus: 'Admitted',
      admittedAtIso: now.toISOString(),
      hasGroundTruthEvent: false,
      vitalsHistory: [
        {
          id: `${id}-v1`,
          timestampIso: now.toISOString(),
          label: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          hr: Number(hr) || 78,
          spo2: Number(spo2) || 97,
          bpSys: Number(bpSys) || 120,
          bpDia: Number(bpDia) || 76,
          temp: Number(temp) || 36.8,
          rr: Number(rr) || 16,
          source: 'Manual Entry',
          note: 'Initial admission baseline',
        },
      ],
      observations: [],
    };
    onRegister(patient);
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E2A4A]/50 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl shadow-xl overflow-hidden animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`px-6 py-4 flex items-center justify-between ${ward === 'ICU' ? 'bg-[#DCE8FA]' : 'bg-[#E9E8F8]/70'}`}>
          <div>
            <h2 className="text-base font-bold text-[#1E2A4A]">
              {ward === 'ICU' ? 'Admit / Register Patient to ICU' : 'Register New Patient'}
            </h2>
            <p className="text-xs text-[#465475] mt-0.5">
              {ward === 'ICU'
                ? 'Appears immediately in ICU with continuous vital-sign monitoring & charts.'
                : 'Add patient record, ward & bed assignment, and assigned clinical staff.'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-[#465475] hover:text-[#1E2A4A] rounded-lg cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-3.5 max-h-[82vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_76px_76px] gap-3">
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Full Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Patient name" className="mt-1 w-full h-9 px-3 text-xs border border-[#1E2A4A]/20 rounded-xl" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Age</label>
              <input type="number" value={age} onChange={(e) => setAge(e.target.value)} className="mt-1 w-full h-9 px-2 text-xs font-mono border border-[#1E2A4A]/20 rounded-xl" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Sex</label>
              <select value={sex} onChange={(e) => setSex(e.target.value as 'F' | 'M')} className="mt-1 w-full h-9 px-2 text-xs border border-[#1E2A4A]/20 rounded-xl bg-white">
                <option value="F">F</option>
                <option value="M">M</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Ward</label>
              <select value={ward} onChange={(e) => handleWardSelect(e.target.value as WardName)} className="mt-1 w-full h-9 px-3 text-xs border border-[#1E2A4A]/20 rounded-xl bg-white">
                {WARDS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Bed Number</label>
              <select value={bed} onChange={(e) => setBed(e.target.value)} className="mt-1 w-full h-9 px-3 text-xs font-mono border border-[#1E2A4A]/20 rounded-xl bg-white">
                {WARD_BEDS[ward].map((b) => {
                  const taken = occupiedBeds.has(b);
                  return (
                    <option key={b} value={b}>
                      {b}{taken ? ' (occupied)' : ' (available)'}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#1E2A4A]">Admission Diagnosis / Reason</label>
            <input value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder={ward === 'ICU' ? 'e.g., Acute respiratory failure / Sepsis watch' : 'e.g., Post-op observation'} className="mt-1 w-full h-9 px-3 text-xs border border-[#1E2A4A]/20 rounded-xl" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Assigned Nurse</label>
              <select value={nurseId} onChange={(e) => setNurseId(e.target.value)} className="mt-1 w-full h-9 px-2.5 text-xs border border-[#1E2A4A]/20 rounded-xl bg-white">
                {nurses.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}{n.ward === ward ? ' ★' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Attending Doctor</label>
              <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="mt-1 w-full h-9 px-2.5 text-xs border border-[#1E2A4A]/20 rounded-xl bg-white">
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}{d.ward === ward ? ' ★' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-[#1E2A4A]/10">
            <div className="text-[11px] font-semibold text-[#465475] mb-2">
              {ward === 'ICU' ? 'Initial ICU Monitoring Baseline' : 'Admission Baseline Observations'}
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-xs">
              <div><label className="text-[10px] text-[#465475]">HR</label><input type="number" value={hr} onChange={(e) => setHr(e.target.value)} className="w-full h-8 px-2 font-mono border border-[#1E2A4A]/20 rounded-lg" /></div>
              <div><label className="text-[10px] text-[#465475]">SpO₂</label><input type="number" value={spo2} onChange={(e) => setSpo2(e.target.value)} className="w-full h-8 px-2 font-mono border border-[#1E2A4A]/20 rounded-lg" /></div>
              <div><label className="text-[10px] text-[#465475]">Sys BP</label><input type="number" value={bpSys} onChange={(e) => setBpSys(e.target.value)} className="w-full h-8 px-2 font-mono border border-[#1E2A4A]/20 rounded-lg" /></div>
              <div><label className="text-[10px] text-[#465475]">Dia BP</label><input type="number" value={bpDia} onChange={(e) => setBpDia(e.target.value)} className="w-full h-8 px-2 font-mono border border-[#1E2A4A]/20 rounded-lg" /></div>
              <div><label className="text-[10px] text-[#465475]">Temp</label><input type="number" step="0.1" value={temp} onChange={(e) => setTemp(e.target.value)} className="w-full h-8 px-2 font-mono border border-[#1E2A4A]/20 rounded-lg" /></div>
              <div><label className="text-[10px] text-[#465475]">RR</label><input type="number" value={rr} onChange={(e) => setRr(e.target.value)} className="w-full h-8 px-2 font-mono border border-[#1E2A4A]/20 rounded-lg" /></div>
            </div>
          </div>

          {error && <p className="text-xs text-[#C62828] font-medium">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs text-[#465475] cursor-pointer">Cancel</button>
            <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl cursor-pointer">
              {ward === 'ICU' ? 'Admit to ICU' : 'Register Patient'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Edit Patient Details Modal (Admin Only) ── */
interface EditPatientModalProps {
  patient: Patient | null;
  staff: StaffUser[];
  patients: Patient[];
  onClose: () => void;
  onSave: (patientId: string, updates: Pick<Patient, 'name' | 'age' | 'sex' | 'ward' | 'bed' | 'diagnosis' | 'assignedNurseId' | 'assignedDoctorId'>) => void;
}

export function EditPatientModal({
  patient,
  staff,
  patients,
  onClose,
  onSave,
}: EditPatientModalProps) {
  const nurses = staff.filter((s) => s.role === 'nurse');
  const doctors = staff.filter((s) => s.role === 'doctor');

  const [name, setName] = useState('');
  const [age, setAge] = useState('50');
  const [sex, setSex] = useState<'F' | 'M'>('F');
  const [ward, setWard] = useState<WardName>('General Ward A');
  const [bed, setBed] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [nurseId, setNurseId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (patient) {
      setName(patient.name);
      setAge(String(patient.age));
      setSex(patient.sex);
      setWard(patient.ward);
      setBed(patient.bed);
      setDiagnosis(patient.diagnosis);
      setNurseId(patient.assignedNurseId);
      setDoctorId(patient.assignedDoctorId);
      setError(null);
    }
  }, [patient]);

  if (!patient) return null;

  const occupiedByOthers = new Set(
    patients
      .filter((p) => p.id !== patient.id && p.admissionStatus !== 'Discharged')
      .map((p) => p.bed)
  );

  const handleWardChange = (nextWard: WardName) => {
    setWard(nextWard);
    if (!WARD_BEDS[nextWard].includes(bed)) {
      const freeBed = WARD_BEDS[nextWard].find((b) => !occupiedByOthers.has(b));
      setBed(freeBed ?? WARD_BEDS[nextWard][0]);
    }
    const wardNurse = nurses.find((n) => n.ward === nextWard && n.isOnDuty) ?? nurses.find((n) => n.ward === nextWard);
    const wardDoc = doctors.find((d) => d.ward === nextWard && d.isOnDuty) ?? doctors.find((d) => d.ward === nextWard);
    if (wardNurse) setNurseId(wardNurse.id);
    if (wardDoc) setDoctorId(wardDoc.id);
  };

  const bedOptions = WARD_BEDS[ward].includes(bed)
    ? WARD_BEDS[ward]
    : [bed, ...WARD_BEDS[ward]];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !bed.trim() || !diagnosis.trim()) {
      setError('Patient name, bed number, and diagnosis are required.');
      return;
    }
    onSave(patient.id, {
      name: name.trim(),
      age: Math.max(18, Number(age) || 50),
      sex,
      ward,
      bed: bed.trim(),
      diagnosis: diagnosis.trim(),
      assignedNurseId: nurseId,
      assignedDoctorId: doctorId,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1E2A4A]/50 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl shadow-xl overflow-hidden animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#E9E8F8]/70 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#1E2A4A]">Edit Patient Details</h2>
            <p className="text-xs text-[#465475] mt-0.5 font-mono">
              {patient.id} · Admin record management
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-[#465475] hover:text-[#1E2A4A] rounded-lg cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_76px_76px] gap-3">
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Full Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full h-9 px-3 text-xs border border-[#1E2A4A]/20 rounded-xl" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Age</label>
              <input type="number" value={age} onChange={(e) => setAge(e.target.value)} className="mt-1 w-full h-9 px-2 text-xs font-mono border border-[#1E2A4A]/20 rounded-xl" />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Sex</label>
              <select value={sex} onChange={(e) => setSex(e.target.value as 'F' | 'M')} className="mt-1 w-full h-9 px-2 text-xs border border-[#1E2A4A]/20 rounded-xl bg-white">
                <option value="F">F</option>
                <option value="M">M</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Ward</label>
              <select value={ward} onChange={(e) => handleWardChange(e.target.value as WardName)} className="mt-1 w-full h-9 px-3 text-xs border border-[#1E2A4A]/20 rounded-xl bg-white">
                {WARDS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Bed Number</label>
              <select value={bed} onChange={(e) => setBed(e.target.value)} className="mt-1 w-full h-9 px-3 text-xs font-mono border border-[#1E2A4A]/20 rounded-xl bg-white">
                {bedOptions.map((b) => (
                  <option key={b} value={b}>
                    {b}{occupiedByOthers.has(b) ? ' (occupied)' : ' (available)'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#1E2A4A]">Admission Diagnosis / Reason</label>
            <input value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} className="mt-1 w-full h-9 px-3 text-xs border border-[#1E2A4A]/20 rounded-xl" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Assigned Nurse</label>
              <select value={nurseId} onChange={(e) => setNurseId(e.target.value)} className="mt-1 w-full h-9 px-2.5 text-xs border border-[#1E2A4A]/20 rounded-xl bg-white">
                {nurses.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name} ({n.isOnDuty ? 'On Duty' : 'Off Duty'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Attending Doctor</label>
              <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="mt-1 w-full h-9 px-2.5 text-xs border border-[#1E2A4A]/20 rounded-xl bg-white">
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>

          {error && <p className="text-xs text-[#C62828] font-medium">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs text-[#465475] cursor-pointer">Cancel</button>
            <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl cursor-pointer">
              Save Patient Details
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

