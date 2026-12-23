import { useMemo, useState } from 'react';
import { Download, Search, Volume2, VolumeX } from 'lucide-react';
import { AlertLifecycleStatus, AlertRecord, CureCueSettings, StaffUser } from '../../types/curecue';
import { exportCsvFile } from '../../lib/curecueStorage';
import { testEmergencyAlarm } from '../../lib/alarmAudio';

interface AlertsHistoryViewProps {
  alerts: AlertRecord[];
  currentUser: StaffUser;
  settings: CureCueSettings;
  onUpdateSettings: (patch: Partial<CureCueSettings>) => void;
  onSelectPatient: (patientId: string) => void;
  onAcknowledgeAlert: (alert: AlertRecord) => void;
  onEscalateAlert: (alert: AlertRecord) => void;
  onRespondToAlert: (alert: AlertRecord) => void;
}

const STATUS_TABS: Array<'all' | AlertLifecycleStatus> = [
  'all',
  'Active',
  'Escalated',
  'Acknowledged',
  'Resolved',
  'False Alarm',
];

export function AlertsHistoryView({
  alerts,
  currentUser,
  settings,
  onUpdateSettings,
  onSelectPatient,
  onAcknowledgeAlert,
  onEscalateAlert,
  onRespondToAlert,
}: AlertsHistoryViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | AlertLifecycleStatus>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...alerts]
      .sort((a, b) => b.detectedAtIso.localeCompare(a.detectedAtIso))
      .filter((a) => {
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (!q) return true;
        return (
          a.patientName.toLowerCase().includes(q) ||
          a.patientId.toLowerCase().includes(q) ||
          a.ward.toLowerCase().includes(q) ||
          a.abnormalVitals.join(' ').toLowerCase().includes(q) ||
          a.assignedNurseName.toLowerCase().includes(q)
        );
      });
  }, [alerts, statusFilter, search]);

  const handleExport = () => {
    exportCsvFile(
      'curecue-alert-history.csv',
      [
        'alert_id',
        'patient_id',
        'patient_name',
        'ward',
        'bed',
        'severity',
        'source',
        'status',
        'risk_score',
        'abnormal_vitals',
        'detected_at',
        'acknowledged_at',
        'acknowledged_by',
        'nurse_note',
        'escalated_at',
        'escalated_to',
        'doctor_action',
        'resolved_at',
        'false_alarm_category',
      ],
      filtered.map((a) => [
        a.id,
        a.patientId,
        a.patientName,
        a.ward,
        a.bed,
        a.severity,
        a.source,
        a.status,
        a.riskScore,
        a.abnormalVitals.join('; '),
        a.detectedAtIso,
        a.acknowledgedAtIso,
        a.acknowledgedBy,
        a.nurseActionNote,
        a.escalatedAtIso,
        a.escalatedToDoctor,
        a.doctorClinicalAction,
        a.resolvedAtIso,
        a.falseAlarmCategory,
      ])
    );
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#1E2A4A]/10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1E2A4A]">
            Live Alert Centre & History
          </h1>
          <p className="text-sm text-[#465475] mt-1">
            Buzzing alarms trigger strictly for Critical alerts and pending assistance requests. Ordinary warnings remain quiet in the alert log.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onUpdateSettings({ alarmSoundEnabled: !settings.alarmSoundEnabled })}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap ${
              settings.alarmSoundEnabled ? 'bg-[#8DB9F0] text-[#1E2A4A]' : 'bg-white text-[#465475] shadow-xs'
            }`}
          >
            {settings.alarmSoundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {settings.alarmSoundEnabled ? 'Alarm Buzz On' : 'Alarm Buzz Muted'}
          </button>
          <button
            type="button"
            onClick={testEmergencyAlarm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FCE5DC] hover:bg-[#F5B69E] text-[#1E2A4A] rounded-xl cursor-pointer whitespace-nowrap"
          >
            Test Buzz
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-white rounded-xl shadow-xs">
          {STATUS_TABS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === s
                  ? 'bg-[#8DB9F0] text-[#1E2A4A]'
                  : 'text-[#465475] hover:bg-[#E9E8F8]/70'
              }`}
            >
              {s === 'all' ? `All (${alerts.length})` : s}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#465475] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient, ward, vital..."
            className="h-9 w-60 pl-8 pr-3 text-xs bg-white rounded-xl shadow-xs border border-[#1E2A4A]/15"
          />
        </div>
      </div>

      <div className="curecue-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[940px]">
            <thead>
              <tr className="bg-[#E9E8F8]/55 border-b border-[#1E2A4A]/10 text-[11px] font-semibold text-[#465475]">
                <th className="py-3 px-5">Detected</th>
                <th className="py-3 px-3">Patient / Ward</th>
                <th className="py-3 px-3">Severity & Source</th>
                <th className="py-3 px-3">Abnormal Vitals</th>
                <th className="py-3 px-3">Status & Timeline</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2A4A]/8">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#465475]">
                    No alerts match the selected filter.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => {
                  const statusCls =
                    a.status === 'Active' || a.status === 'Escalated'
                      ? 'text-[#C62828] font-bold'
                      : a.status === 'Acknowledged'
                      ? 'text-[#1E2A4A] font-semibold'
                      : 'text-[#465475]';
                  return (
                    <tr key={a.id} className="hover:bg-[#E9E8F8]/35">
                      <td className="py-3 px-5 font-mono tabular-nums text-[#465475] whitespace-nowrap">
                        {new Date(a.detectedAtIso).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => onSelectPatient(a.patientId)}
                          className="font-bold text-[#1E2A4A] hover:underline cursor-pointer"
                        >
                          {a.patientName}
                        </button>
                        <div className="text-[11px] text-[#465475] font-mono">
                          {a.patientId} · {a.ward} · Bed {a.bed}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className={a.severity === 'Critical' ? 'text-[#C62828] font-bold' : 'text-[#1E2A4A] font-semibold'}>
                          {a.severity} · {a.riskScore}%
                        </div>
                        <div className="text-[11px] text-[#64718F]">{a.source}</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[#C62828] max-w-[210px]">
                        {a.abnormalVitals.join(' · ')}
                      </td>
                      <td className="py-3 px-3 max-w-[240px]">
                        <div className={statusCls}>{a.status}</div>
                        <div className="text-[11px] text-[#465475] leading-snug mt-0.5">
                          {a.doctorClinicalAction
                            ? `Doctor: ${a.doctorClinicalAction}`
                            : a.escalationReason
                            ? a.escalationReason
                            : a.nurseActionNote
                            ? `Nurse: ${a.nurseActionNote}`
                            : `Assigned: ${a.assignedNurseName}`}
                        </div>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap space-x-1.5">
                        {a.status === 'Active' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onAcknowledgeAlert(a)}
                              className="px-2.5 py-1.5 bg-[#1E2A4A] text-white rounded-lg text-[11px] font-semibold cursor-pointer"
                            >
                              Acknowledge
                            </button>
                            <button
                              type="button"
                              onClick={() => onEscalateAlert(a)}
                              className="px-2.5 py-1.5 bg-[#FDECEC] text-[#C62828] rounded-lg text-[11px] font-semibold cursor-pointer"
                            >
                              Escalate
                            </button>
                          </>
                        )}
                        {(a.status === 'Acknowledged' || a.status === 'Escalated') &&
                          (currentUser.role === 'doctor' || currentUser.role === 'admin' || a.status === 'Acknowledged') && (
                            <button
                              type="button"
                              onClick={() => onRespondToAlert(a)}
                              className="px-2.5 py-1.5 bg-[#8DB9F0] text-[#1E2A4A] rounded-lg text-[11px] font-semibold cursor-pointer"
                            >
                              Respond / Close
                            </button>
                          )}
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
