import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  HandHelping,
  Heart,
  Radio,
  Search,
  Thermometer,
  Volume2,
  Wind,
} from 'lucide-react';
import {
  ActivityLogEntry,
  AlertRecord,
  AssistanceRequest,
  CureCueSettings,
  Patient,
  PatientSnapshot,
  RiskLevel,
  StaffUser,
} from '../../types/curecue';
import { isAbnormalVital, riskPriorityTier } from '../../lib/detectionEngine';
import { testEmergencyAlarm } from '../../lib/alarmAudio';

interface NurseDashboardProps {
  currentUser: StaffUser;
  snapshots: PatientSnapshot[];
  alerts: AlertRecord[];
  assistanceRequests: AssistanceRequest[];
  activity: ActivityLogEntry[];
  settings: CureCueSettings;
  loginTimeIso: string | null;
  onSelectPatient: (patientId: string) => void;
  onAcknowledgeAlert: (alert: AlertRecord) => void;
  onEscalateAlert: (alert: AlertRecord) => void;
  onRequestAssistance: (patient: Patient, alert?: AlertRecord) => void;
}

type AlertedFilter = 'all' | 'Critical' | 'Warning' | 'Active' | 'Acknowledged' | 'Escalated';

const RISK_STYLES: Record<RiskLevel, { card: string; label: string }> = {
  Critical: { card: 'bg-white border-2 border-[#C62828]/45', label: 'text-[#C62828]' },
  'High Risk': { card: 'bg-white border border-[#F5B69E]', label: 'text-[#1E2A4A]' },
  Warning: { card: 'bg-white border border-[#F5B69E]', label: 'text-[#1E2A4A]' },
  Stable: { card: 'bg-white border border-[#8DB9F0]/60', label: 'text-[#1E2A4A]' },
};

function riskPriorityLabel(risk: RiskLevel): string {
  return `${riskPriorityTier(risk)} Priority`;
}

export function NurseDashboard({
  currentUser,
  snapshots,
  alerts,
  assistanceRequests,
  activity,
  settings,
  loginTimeIso,
  onSelectPatient,
  onAcknowledgeAlert,
  onEscalateAlert,
  onRequestAssistance,
}: NurseDashboardProps) {
  const [filter, setFilter] = useState<AlertedFilter>('all');
  const [search, setSearch] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const mySnapshots = useMemo(
    () =>
      snapshots.filter(
        (s) =>
          s.patient.admissionStatus !== 'Discharged' &&
          (currentUser.ward
            ? s.patient.ward === currentUser.ward || s.patient.assignedNurseId === currentUser.id
            : s.patient.assignedNurseId === currentUser.id)
      ),
    [snapshots, currentUser.id, currentUser.ward]
  );

  const incompleteTasks = useMemo(
    () =>
      mySnapshots
        .filter((s) => s.missingObservations.length > 0)
        .sort((a, b) => b.missingObservations.length - a.missingObservations.length),
    [mySnapshots]
  );

  const myOpenAlerts = useMemo(() => {
    const myPatientIds = new Set(mySnapshots.map((s) => s.patient.id));
    return alerts
      .filter(
        (a) =>
          (currentUser.ward ? a.ward === currentUser.ward : a.assignedNurseId === currentUser.id) ||
          myPatientIds.has(a.patientId)
      )
      .filter((a) => a.status !== 'Resolved' && a.status !== 'False Alarm')
      .sort((a, b) => {
        if (a.status === 'Active' && b.status !== 'Active') return -1;
        if (b.status === 'Active' && a.status !== 'Active') return 1;
        if (a.severity !== b.severity) return a.severity === 'Critical' ? -1 : 1;
        return b.detectedAtIso.localeCompare(a.detectedAtIso);
      });
  }, [alerts, currentUser.id, currentUser.ward, mySnapshots]);

  const myAssistance = useMemo(
    () =>
      assistanceRequests.filter(
        (r) =>
          r.status !== 'Resolved' &&
          (r.requestedByNurseId === currentUser.id || (currentUser.ward && r.ward === currentUser.ward))
      ),
    [assistanceRequests, currentUser.id, currentUser.ward]
  );

  const activeAlertByPatientId = useMemo(() => {
    const map = new Map<string, AlertRecord>();
    for (const a of myOpenAlerts) {
      if (!map.has(a.patientId)) map.set(a.patientId, a);
    }
    return map;
  }, [myOpenAlerts]);

  const alertedPatients = useMemo(
    () =>
      mySnapshots.filter(
        (s) => activeAlertByPatientId.has(s.patient.id) || s.combinedRisk !== 'Stable'
      ),
    [mySnapshots, activeAlertByPatientId]
  );

  const kpis = useMemo(() => {
    const critical = alertedPatients.filter((s) => s.combinedRisk === 'Critical').length;
    const warning = alertedPatients.filter(
      (s) => s.combinedRisk === 'Warning' || s.combinedRisk === 'High Risk'
    ).length;
    const unackCount = myOpenAlerts.filter((a) => a.status === 'Active').length;
    const escalatedCount = myOpenAlerts.filter((a) => a.status === 'Escalated').length;
    return {
      alertedTotal: alertedPatients.length,
      critical,
      warning,
      unackCount,
      escalatedCount,
    };
  }, [alertedPatients, myOpenAlerts]);

  const visibleCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return alertedPatients
      .filter((s) => {
        const ptAlert = activeAlertByPatientId.get(s.patient.id);
        if (filter === 'Critical' && s.combinedRisk !== 'Critical' && ptAlert?.severity !== 'Critical') {
          return false;
        }
        if (filter === 'Warning' && s.combinedRisk !== 'Warning' && s.combinedRisk !== 'High Risk') {
          return false;
        }
        if (filter === 'Active' && ptAlert?.status !== 'Active') return false;
        if (filter === 'Acknowledged' && ptAlert?.status !== 'Acknowledged') return false;
        if (filter === 'Escalated' && ptAlert?.status !== 'Escalated') return false;
        if (!q) return true;
        return (
          s.patient.name.toLowerCase().includes(q) ||
          s.patient.id.toLowerCase().includes(q) ||
          s.patient.bed.toLowerCase().includes(q) ||
          s.patient.ward.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.mlResult.riskProbability - a.mlResult.riskProbability);
  }, [alertedPatients, activeAlertByPatientId, filter, search]);

  const vitalColor = (status: 'normal' | 'warning' | 'critical' | 'missing') =>
    status === 'critical'
      ? 'text-[#C62828] font-bold'
      : status === 'warning'
      ? 'text-[#1E2A4A] font-semibold underline decoration-[#F5B69E] decoration-2'
      : status === 'missing'
      ? 'text-[#64718F]'
      : 'text-[#1E2A4A]';

  const myRecentUpdates = useMemo(() => {
    const myIds = new Set(mySnapshots.map((s) => s.patient.id));
    return activity
      .filter((item) => !item.patientId || myIds.has(item.patientId) || item.actorName === currentUser.name)
      .slice(0, 6);
  }, [activity, mySnapshots, currentUser.name]);

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#1E2A4A]/10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1E2A4A]">
            My Alerted Ward Patients
          </h1>
          <p className="text-sm text-[#465475] mt-1">
            {currentUser.ward ?? 'Assigned ward'} · On duty since{' '}
            <span className="font-mono tabular-nums text-[#1E2A4A]">
              {loginTimeIso
                ? new Date(loginTimeIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : 'active'}
            </span>{' '}
            · Attendance recorded automatically
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={testEmergencyAlarm}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FCE5DC] hover:bg-[#F5B69E] text-[#1E2A4A] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" /> Test Alarm Sound
          </button>
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white text-xs font-medium text-[#1E2A4A] shadow-xs">
            <Radio className="w-3.5 h-3.5 text-[#1E2A4A]" />
            <span>{settings.liveFeedEnabled ? 'Live monitoring active' : 'Live stream paused'}</span>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="curecue-card p-5">
          <div className="text-xs text-[#465475]">Alerted Patients</div>
          <div className="mt-1 text-3xl font-mono font-bold text-[#1E2A4A] tabular-nums">
            {kpis.alertedTotal}
          </div>
          <div className="mt-1 text-[11px] text-[#64718F]">
            of {mySnapshots.length} patients in ward
          </div>
        </div>
        <div className="curecue-card p-5 border border-[#C62828]/35">
          <div className="text-xs text-[#C62828] font-semibold">Critical Emergency</div>
          <div className="mt-1 text-3xl font-mono font-bold text-[#C62828] tabular-nums">
            {kpis.critical}
          </div>
          <div className="mt-1 text-[11px] text-[#C62828]">Immediate attention</div>
        </div>
        <div className="curecue-card p-5 bg-[#FCE5DC]">
          <div className="text-xs text-[#1E2A4A]">Warning / High Risk</div>
          <div className="mt-1 text-3xl font-mono font-bold text-[#1E2A4A] tabular-nums">
            {kpis.warning}
          </div>
          <div className="mt-1 text-[11px] text-[#1E2A4A]/75">Elevated trends</div>
        </div>
        <div className="curecue-card p-5 bg-[#DCE8FA]">
          <div className="text-xs text-[#1E2A4A]">Unacknowledged Alerts</div>
          <div className="mt-1 text-3xl font-mono font-bold text-[#C62828] tabular-nums">
            {kpis.unackCount}
          </div>
          <div className="mt-1 text-[11px] text-[#1E2A4A]/75 font-mono tabular-nums">
            {kpis.escalatedCount} escalated · {settings.escalationTimeoutSeconds}s timer
          </div>
        </div>
      </div>

      {/* Active Assistance Status */}
      {myAssistance.length > 0 && (
        <div
          className={`rounded-2xl px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#1E2A4A] border ${
            myAssistance.some((r) => r.status === 'Pending')
              ? 'bg-[#FCE5DC] border-[#F5B69E] animate-assist-ring'
              : 'bg-[#DCE8FA] border-[#8DB9F0]/60'
          }`}
        >
          <div className="flex items-center gap-2.5 font-semibold min-w-0">
            <HandHelping className="w-4 h-4 shrink-0" />
            <span className="leading-snug">
              {myAssistance.length} active assistance request{myAssistance.length > 1 ? 's' : ''} —{' '}
              {myAssistance.some((r) => r.status === 'Pending')
                ? 'Alarm active: awaiting support staff dispatch'
                : `Support assigned: ${myAssistance[0].assignedHelperNames.join(', ')}`}
            </span>
          </div>
          <span className="font-mono text-[11px] shrink-0">{myAssistance[0].patientName}</span>
        </div>
      )}

      {/* Active Ward Alert Notifications */}
      {myOpenAlerts.length > 0 && (
        <section
          className={`curecue-card overflow-hidden ${
            myOpenAlerts.some((a) => a.severity === 'Critical')
              ? 'border border-[#C62828]/40'
              : 'border border-[#F5B69E]'
          }`}
        >
          <div
            className={`px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 ${
              myOpenAlerts.some((a) => a.severity === 'Critical')
                ? 'bg-[#FDECEC]'
                : 'bg-[#FCE5DC]/80'
            }`}
          >
            <div
              className={`flex items-center gap-2 text-sm font-bold ${
                myOpenAlerts.some((a) => a.severity === 'Critical')
                  ? 'text-[#C62828]'
                  : 'text-[#1E2A4A]'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Ward Alerts Routed to {currentUser.ward ?? 'Your Ward'} ({myOpenAlerts.length})
            </div>
            <span
              className={`text-[11px] ${
                myOpenAlerts.some((a) => a.severity === 'Critical')
                  ? 'text-[#C62828]/85'
                  : 'text-[#1E2A4A]/80'
              }`}
            >
              Alarm sounds only for Critical alerts & assistance requests · Warnings appear quietly
            </span>
          </div>

          <div className="divide-y divide-[#1E2A4A]/10">
            {myOpenAlerts.map((alert) => {
              const isCritAlert = alert.severity === 'Critical';
              const elapsedSec = Math.max(
                0,
                Math.floor((nowMs - new Date(alert.detectedAtIso).getTime()) / 1000)
              );
              const remainingSec = Math.max(0, settings.escalationTimeoutSeconds - elapsedSec);
              const snap = snapshots.find((s) => s.patient.id === alert.patientId);
              return (
                <div
                  key={alert.id}
                  className="px-6 py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <span
                        className={`font-bold ${
                          isCritAlert ? 'text-[#C62828]' : 'text-[#1E2A4A]'
                        }`}
                      >
                        {isCritAlert ? 'Critical · Alarm' : 'Warning · Quiet (no alarm)'}
                      </span>
                      <span className="text-[#1E2A4A]/30">·</span>
                      <button
                        type="button"
                        onClick={() => onSelectPatient(alert.patientId)}
                        className="font-bold text-[#1E2A4A] hover:underline cursor-pointer"
                      >
                        {alert.patientName} ({alert.patientId})
                      </button>
                      <span className="text-[#465475] font-mono">
                        {alert.ward} · Bed {alert.bed}
                      </span>
                    </div>
                    <div
                      className={`text-xs font-mono font-medium ${
                        isCritAlert ? 'text-[#C62828]' : 'text-[#1E2A4A]'
                      }`}
                    >
                      {alert.abnormalVitals.join(' · ')}
                    </div>
                    <div className="text-[11px] text-[#465475] flex flex-wrap items-center gap-3 font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(alert.detectedAtIso).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                      {alert.status === 'Active' ? (
                        <span className="text-[#C62828] font-bold">
                          Auto-escalates in {remainingSec}s
                        </span>
                      ) : alert.status === 'Escalated' ? (
                        <span className="text-[#C62828] font-bold">
                          Escalated to {alert.escalatedToDoctor ?? 'Duty Doctor'}
                        </span>
                      ) : (
                        <span className="text-[#1E2A4A] font-semibold">
                          Acknowledged (open pending doctor closure)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {alert.status === 'Active' && (
                      <button
                        type="button"
                        onClick={() => onAcknowledgeAlert(alert)}
                        className="px-3.5 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Acknowledge
                      </button>
                    )}
                    {snap && (
                      <button
                        type="button"
                        onClick={() => onRequestAssistance(snap.patient, alert)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#F5B69E] hover:bg-[#EFA284] text-[#1E2A4A] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <HandHelping className="w-3.5 h-3.5" /> Request Help
                      </button>
                    )}
                    {alert.status === 'Active' && (
                      <button
                        type="button"
                        onClick={() => onEscalateAlert(alert)}
                        className="px-3 py-2 text-xs font-semibold bg-[#FDECEC] hover:bg-[#FBD7D7] text-[#C62828] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Escalate Doctor
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-white rounded-xl shadow-xs">
          {(
            [
              ['all', `All Alerted (${alertedPatients.length})`],
              ['Critical', 'Critical'],
              ['Warning', 'Warning'],
              ['Active', 'Unacknowledged'],
              ['Acknowledged', 'Acknowledged'],
              ['Escalated', 'Escalated'],
            ] as Array<[AlertedFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === key
                  ? 'bg-[#8DB9F0] text-[#1E2A4A]'
                  : 'text-[#465475] hover:bg-[#E9E8F8]/70'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#465475] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search alerted patient or bed..."
            className="h-9 w-64 pl-8 pr-3 text-xs bg-white rounded-xl text-[#1E2A4A] shadow-xs border border-[#1E2A4A]/10 focus:border-[#1E2A4A] focus:outline-none"
          />
        </div>
      </div>

      {/* Alerted Cards + Recent Updates */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-6 items-start">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 min-w-0">
          {visibleCards.length === 0 ? (
            <div className="md:col-span-2 curecue-card p-10 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#1E2A4A] mx-auto" />
              <div className="text-sm font-bold text-[#1E2A4A]">
                No alerted patients in your ward right now
              </div>
              <p className="text-xs text-[#465475] max-w-md mx-auto">
                Only patients with active alerts or elevated deterioration risk appear here. Buzzing alarms and emergency pop-ups trigger strictly for Critical alerts and pending Assistance Requests.
              </p>
            </div>
          ) : (
            visibleCards.map((snap) => {
              const p = snap.patient;
              const v = snap.latestResolved;
              const style = RISK_STYLES[snap.combinedRisk];
              const ptAlert = activeAlertByPatientId.get(p.id);
              const isAlertUrgent =
                ptAlert && (ptAlert.status === 'Active' || ptAlert.status === 'Escalated');

              return (
                <article
                  key={p.id}
                  onClick={() => onSelectPatient(p.id)}
                  className={`curecue-card ${style.card} p-5 cursor-pointer flex flex-col justify-between gap-3.5 min-w-0 overflow-hidden transition-transform hover:-translate-y-0.5`}
                >
                  {/* Header: clean two-row layout so ID, Bed, Alert Status, and Severity never overlap */}
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#465475] whitespace-nowrap">
                        <span className="font-semibold text-[#1E2A4A]">{p.id}</span>
                        <span className="text-[#1E2A4A]/30">·</span>
                        <span>Bed {p.bed}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {ptAlert && (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap ${
                              isAlertUrgent
                                ? 'bg-[#FDECEC] text-[#C62828] border border-[#C62828]/25'
                                : 'bg-[#DCE8FA] text-[#1E2A4A] border border-[#8DB9F0]/60'
                            }`}
                          >
                            {ptAlert.status}
                          </span>
                        )}
                        <span className={`text-[11px] font-bold whitespace-nowrap ${style.label}`}>
                          {snap.combinedRisk}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-start justify-between gap-3 min-w-0">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-base font-bold text-[#1E2A4A] leading-tight truncate">
                          {p.name}
                        </h3>
                        <p className="text-xs text-[#465475] mt-0.5 truncate" title={`${p.ward} · ${p.diagnosis}`}>
                          {p.ward} · {p.diagnosis}
                        </p>
                      </div>
                      <div className="text-right shrink-0 whitespace-nowrap leading-tight pt-0.5">
                        <div className="text-[11px] font-semibold text-[#465475]">
                          {riskPriorityLabel(snap.combinedRisk)}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums font-bold text-[#1E2A4A] mt-0.5">
                          ML {snap.mlResult.riskProbability}%
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Five Core Vital Signs */}
                  <div className="grid grid-cols-5 gap-1 sm:gap-1.5 py-2.5 px-2 rounded-xl bg-[#E9E8F8]/55 text-center">
                    <div className="min-w-0">
                      <div className="text-[10px] text-[#465475] flex items-center justify-center gap-0.5 whitespace-nowrap">
                        <Heart className="w-2.5 h-2.5 shrink-0" /> HR
                      </div>
                      <div className={`text-[13px] font-mono tabular-nums mt-0.5 whitespace-nowrap ${vitalColor(isAbnormalVital('hr', v.hr.value))}`}>
                        {v.hr.value ?? '—'}
                      </div>
                      <div className="text-[9px] text-[#64718F]">bpm</div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-[#465475] whitespace-nowrap">SpO₂</div>
                      <div className={`text-[13px] font-mono tabular-nums mt-0.5 whitespace-nowrap ${vitalColor(isAbnormalVital('spo2', v.spo2.value))}`}>
                        {v.spo2.value !== null ? `${v.spo2.value}%` : '—'}
                      </div>
                      <div className="text-[9px] text-[#64718F]">sat</div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-[#465475] whitespace-nowrap">BP</div>
                      <div className={`text-[12px] font-mono tabular-nums mt-0.5 whitespace-nowrap tracking-tight ${vitalColor(isAbnormalVital('bpSys', v.bpSys.value))}`}>
                        {v.bpSys.value !== null ? `${v.bpSys.value}/${v.bpDia.value ?? '—'}` : '—'}
                      </div>
                      <div className="text-[9px] text-[#64718F]">mmHg</div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-[#465475] flex items-center justify-center gap-0.5 whitespace-nowrap">
                        <Thermometer className="w-2.5 h-2.5 shrink-0" /> T
                      </div>
                      <div className={`text-[13px] font-mono tabular-nums mt-0.5 whitespace-nowrap ${vitalColor(isAbnormalVital('temp', v.temp.value))}`}>
                        {v.temp.value !== null ? v.temp.value.toFixed(1) : '—'}
                      </div>
                      <div className="text-[9px] text-[#64718F]">°C</div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-[#465475] flex items-center justify-center gap-0.5 whitespace-nowrap">
                        <Wind className="w-2.5 h-2.5 shrink-0" /> RR
                      </div>
                      <div className={`text-[13px] font-mono tabular-nums mt-0.5 whitespace-nowrap ${vitalColor(isAbnormalVital('rr', v.rr.value))}`}>
                        {v.rr.value ?? '—'}
                      </div>
                      <div className="text-[9px] text-[#64718F]">/min</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#465475]">
                    <span className="font-mono tabular-nums whitespace-nowrap">
                      Updated{' '}
                      {new Date(snap.lastUpdatedIso).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRequestAssistance(p, ptAlert);
                      }}
                      className="font-semibold text-[#1E2A4A] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Request help · Review →
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Right Rail: Pending Incomplete Observations + Recent Updates */}
        <aside className="space-y-5">
          <div className="curecue-card p-5 space-y-3">
            <div className="pb-2.5 border-b border-[#1E2A4A]/10 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#1E2A4A] flex items-center gap-1.5">
                  <ClipboardList className="w-4 h-4 text-[#1E2A4A]" />
                  Pending Observations
                </h2>
                <p className="text-[11px] text-[#465475] mt-0.5">
                  Missing vitals or Blood Sugar in your ward
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-[#1E2A4A]">
                {incompleteTasks.length}
              </span>
            </div>

            {incompleteTasks.length === 0 ? (
              <p className="text-xs text-[#465475]">
                All 6 required observations are complete for patients in your ward.
              </p>
            ) : (
              <div className="divide-y divide-[#1E2A4A]/8 max-h-72 overflow-y-auto">
                {incompleteTasks.map((snap) => (
                  <button
                    key={snap.patient.id}
                    type="button"
                    onClick={() => onSelectPatient(snap.patient.id)}
                    className="w-full text-left py-2.5 hover:bg-[#E9E8F8]/50 rounded-lg px-1.5 transition-colors cursor-pointer"
                  >
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-bold text-[#1E2A4A] truncate">{snap.patient.name}</span>
                      <span className="font-mono text-[10px] text-[#465475] shrink-0">
                        {snap.patient.bed}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#1E2A4A] mt-0.5">
                      Missing: <span className="font-semibold">{snap.missingObservations.join(', ')}</span>
                    </div>
                    <div className="text-[10px] font-mono text-[#64718F] mt-0.5">
                      Completeness {snap.completenessPct}%
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="curecue-card p-5 space-y-4">
            <div className="pb-2.5 border-b border-[#1E2A4A]/10">
              <h2 className="text-sm font-bold text-[#1E2A4A]">Recent Updates</h2>
              <p className="text-[11px] text-[#465475] mt-0.5">Ward alerts, support & actions</p>
            </div>
            <div className="space-y-3.5">
              {myRecentUpdates.map((item) => (
                <div key={item.id} className="text-xs pb-3 border-b border-[#1E2A4A]/8 last:border-b-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-[#1E2A4A]">{item.category}</span>
                    <span className="font-mono text-[10px] text-[#64718F] tabular-nums">
                      {new Date(item.timestampIso).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-[#465475] mt-1 leading-relaxed">{item.message}</p>
                  <div className="text-[10px] text-[#64718F] mt-1">{item.actorName}</div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
