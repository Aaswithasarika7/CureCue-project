import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  HandHelping,
  LogOut,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  UserPlus,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  ActivityLogEntry,
  AlertRecord,
  AssistanceRequest,
  AttendanceRecord,
  CureCueSettings,
  Patient,
  PatientSnapshot,
  RiskLevel,
  StaffUser,
  WardName,
} from '../../types/curecue';
import { WARDS } from '../../data/curecueData';
import { isAbnormalVital, riskPriorityTier } from '../../lib/detectionEngine';

function riskPriorityLabel(risk: RiskLevel): string {
  const tier = riskPriorityTier(risk);
  return `${tier} Priority`;
}

type LifecycleFilter = 'active' | 'ready' | 'discharged' | 'all';

interface AdminDashboardProps {
  staff: StaffUser[];
  patients: Patient[];
  snapshots: PatientSnapshot[];
  alerts: AlertRecord[];
  assistanceRequests: AssistanceRequest[];
  attendance: AttendanceRecord[];
  activity: ActivityLogEntry[];
  settings: CureCueSettings;
  onAssignNurse: (patientId: string, nurseId: string) => void;
  onToggleOnDuty: (staffId: string) => void;
  onUpdateSettings: (patch: Partial<CureCueSettings>) => void;
  onOpenRegisterPatient: (defaultWard?: WardName) => void;
  onOpenAddStaff: () => void;
  onUpdateStaffWard: (staffId: string, ward: WardName) => void;
  onEditPatient: (patient: Patient) => void;
  onInjectSpike: (patientId: string) => void;
  onToggleLiveFeed: () => void;
  onSelectPatient: (patientId: string) => void;
  onOpenAssistancePage: () => void;
  onCompleteDischarge: (patientId: string, note: string) => void;
  onReadmitPatient: (patientId: string) => void;
  onOpenWardTransfer?: (patientId?: string) => void;
}

export function AdminDashboard({
  staff,
  patients,
  snapshots,
  alerts,
  assistanceRequests,
  attendance,
  activity,
  settings,
  onAssignNurse,
  onToggleOnDuty,
  onUpdateSettings,
  onOpenRegisterPatient,
  onOpenAddStaff,
  onUpdateStaffWard,
  onEditPatient,
  onInjectSpike,
  onToggleLiveFeed,
  onSelectPatient,
  onOpenAssistancePage,
  onCompleteDischarge,
  onReadmitPatient,
  onOpenWardTransfer,
}: AdminDashboardProps) {
  const [search, setSearch] = useState('');
  const [wardFilter, setWardFilter] = useState('all');
  const [lifecycleFilter, setLifecycleFilter] = useState<LifecycleFilter>('active');
  const [dischargeTarget, setDischargeTarget] = useState<Patient | null>(null);
  const [dischargeNote, setDischargeNote] = useState('');
  const [selectedIcuChartId, setSelectedIcuChartId] = useState<string | null>(null);

  const nurses = useMemo(() => staff.filter((s) => s.role === 'nurse'), [staff]);
  const doctors = useMemo(() => staff.filter((s) => s.role === 'doctor'), [staff]);
  const clinicalStaff = useMemo(
    () => staff.filter((s) => s.role === 'nurse' || s.role === 'doctor'),
    [staff]
  );

  const pendingAssistance = useMemo(
    () => assistanceRequests.filter((r) => r.status === 'Pending'),
    [assistanceRequests]
  );

  const openAlerts = useMemo(
    () =>
      alerts
        .filter((a) => a.status !== 'Resolved' && a.status !== 'False Alarm')
        .sort((a, b) => {
          const rank = (s: AlertRecord['status']) =>
            s === 'Active' ? 0 : s === 'Escalated' ? 1 : 2;
          if (rank(a.status) !== rank(b.status)) return rank(a.status) - rank(b.status);
          return b.detectedAtIso.localeCompare(a.detectedAtIso);
        }),
    [alerts]
  );

  const openAlertMap = useMemo(() => {
    const map = new Map<string, AlertRecord>();
    for (const a of openAlerts) {
      if (!map.has(a.patientId)) map.set(a.patientId, a);
    }
    return map;
  }, [openAlerts]);

  const lifecycleCounts = useMemo(() => {
    const active = snapshots.filter((s) => s.patient.admissionStatus !== 'Discharged').length;
    const ready = snapshots.filter((s) => s.patient.admissionStatus === 'Ready for Discharge').length;
    const discharged = snapshots.filter((s) => s.patient.admissionStatus === 'Discharged').length;
    return { active, ready, discharged, all: snapshots.length };
  }, [snapshots]);

  const filteredSnapshots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshots.filter((snap) => {
      const status = snap.patient.admissionStatus ?? 'Admitted';
      if (lifecycleFilter === 'active' && status === 'Discharged') return false;
      if (lifecycleFilter === 'ready' && status !== 'Ready for Discharge') return false;
      if (lifecycleFilter === 'discharged' && status !== 'Discharged') return false;
      if (wardFilter !== 'all' && snap.patient.ward !== wardFilter) return false;
      if (!q) return true;
      return (
        snap.patient.name.toLowerCase().includes(q) ||
        snap.patient.id.toLowerCase().includes(q) ||
        snap.patient.bed.toLowerCase().includes(q) ||
        snap.patient.diagnosis.toLowerCase().includes(q)
      );
    });
  }, [snapshots, search, wardFilter, lifecycleFilter]);

  const icuSnapshots = useMemo(
    () => filteredSnapshots.filter((s) => s.patient.ward === 'ICU'),
    [filteredSnapshots]
  );

  const activeIcuSnapshots = useMemo(
    () => snapshots.filter((s) => s.patient.ward === 'ICU' && s.patient.admissionStatus !== 'Discharged'),
    [snapshots]
  );

  const chartTarget = useMemo(
    () => activeIcuSnapshots.find((s) => s.patient.id === selectedIcuChartId) ?? activeIcuSnapshots[0] ?? null,
    [activeIcuSnapshots, selectedIcuChartId]
  );

  const icuChartData = useMemo(() => {
    if (!chartTarget) return [];
    const riskByLabel = new Map(chartTarget.riskHistory.map((r) => [r.timestampIso, r.riskProbability]));
    return chartTarget.resolvedTimeline.slice(-14).map((pt) => ({
      label: pt.raw.label,
      hr: pt.hr.value,
      rr: pt.rr.value,
      spo2: pt.spo2.value,
      risk: riskByLabel.get(pt.raw.timestampIso) ?? chartTarget.mlResult.riskProbability,
    }));
  }, [chartTarget]);

  const generalWardSnapshots = useMemo(
    () => filteredSnapshots.filter((s) => s.patient.ward !== 'ICU'),
    [filteredSnapshots]
  );

  const activeSnapshots = useMemo(
    () => snapshots.filter((s) => s.patient.admissionStatus !== 'Discharged'),
    [snapshots]
  );

  const wardChartData = useMemo(
    () =>
      WARDS.map((ward) => {
        const list = activeSnapshots.filter((s) => s.patient.ward === ward);
        return {
          ward: ward.replace('General ', '').replace(' Step-Down', ''),
          Stable: list.filter((s) => s.combinedRisk === 'Stable').length,
          Warning: list.filter((s) => s.combinedRisk === 'Warning' || s.combinedRisk === 'High Risk').length,
          Critical: list.filter((s) => s.combinedRisk === 'Critical').length,
        };
      }),
    [activeSnapshots]
  );

  const alertStatsData = useMemo(
    () => [
      { label: 'Active', count: alerts.filter((a) => a.status === 'Active').length, color: '#C62828' },
      { label: 'Escalated', count: alerts.filter((a) => a.status === 'Escalated').length, color: '#F5B69E' },
      { label: 'Acknowledged', count: alerts.filter((a) => a.status === 'Acknowledged').length, color: '#8DB9F0' },
      { label: 'Resolved', count: alerts.filter((a) => a.status === 'Resolved').length, color: '#1E2A4A' },
      { label: 'False Alarm', count: alerts.filter((a) => a.status === 'False Alarm').length, color: '#9DA7BF' },
    ],
    [alerts]
  );

  const vitalCls = (status: 'normal' | 'warning' | 'critical' | 'missing') =>
    status === 'critical'
      ? 'text-[#C62828] font-bold'
      : status === 'warning'
      ? 'text-[#1E2A4A] font-semibold underline decoration-[#F5B69E] decoration-2'
      : status === 'missing'
      ? 'text-[#64718F]'
      : 'text-[#1E2A4A]';

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#1E2A4A]/10">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-[#1E2A4A]">
            Hospital Operations & Admin Dashboard
          </h1>
          <p className="text-sm text-[#465475] mt-1">
            Register patients, manage nurses & doctors, handle ward transfers, dispatch assistance, and oversee ICU live monitoring.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLiveFeed}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
              settings.liveFeedEnabled
                ? 'bg-[#8DB9F0] text-[#1E2A4A]'
                : 'bg-white text-[#1E2A4A] shadow-xs'
            }`}
          >
            {settings.liveFeedEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {settings.liveFeedEnabled ? 'ICU Stream On' : 'Start ICU Stream'}
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({ alarmSoundEnabled: !settings.alarmSoundEnabled })}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-white text-[#1E2A4A] shadow-xs rounded-xl whitespace-nowrap cursor-pointer"
          >
            {settings.alarmSoundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {settings.alarmSoundEnabled ? 'Alarm Sound On' : 'Alarm Sound Off'}
          </button>

          <button
            type="button"
            onClick={onOpenAddStaff}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#F5B69E] hover:bg-[#EFA284] text-[#1E2A4A] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Nurse / Doctor
          </button>

          <button
            type="button"
            onClick={() => onOpenRegisterPatient('General Ward A')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" /> Register Patient
          </button>
        </div>
      </div>

      {/* Pending Nurse Assistance Banner */}
      {pendingAssistance.length > 0 && (
        <div className="rounded-2xl bg-[#FCE5DC] border border-[#F5B69E] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <HandHelping className="w-5 h-5 text-[#1E2A4A] shrink-0 mt-0.5" />
            <div className="text-xs text-[#1E2A4A]">
              <div className="font-bold text-sm">
                {pendingAssistance.length} Nurse Assistance Request{pendingAssistance.length > 1 ? 's' : ''} Waiting for Staff Assignment
              </div>
              <p className="text-[#1E2A4A]/80 mt-0.5">
                {pendingAssistance[0].requestedByNurseName} requested help for{' '}
                <span className="font-semibold">
                  {pendingAssistance[0].patientName} ({pendingAssistance[0].ward} · Bed {pendingAssistance[0].bed})
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAssistancePage}
            className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
          >
            Assign Support Staff →
          </button>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="curecue-card p-5">
          <div className="text-xs text-[#465475]">Active Admitted Patients</div>
          <div className="mt-1 text-3xl font-mono font-bold text-[#1E2A4A] tabular-nums">
            {lifecycleCounts.active}
          </div>
          <div className="mt-1 text-[11px] text-[#64718F]">
            {lifecycleCounts.ready} ready discharge · {lifecycleCounts.discharged} discharged
          </div>
        </div>
        <div className="curecue-card p-5 bg-[#DCE8FA]">
          <div className="text-xs text-[#1E2A4A]">Nurses / Doctors</div>
          <div className="mt-1 text-3xl font-mono font-bold text-[#1E2A4A] tabular-nums">
            {nurses.length} <span className="text-lg text-[#465475]">/ {doctors.length}</span>
          </div>
          <div className="mt-1 text-[11px] text-[#1E2A4A]/80">
            {nurses.filter((n) => n.isOnDuty).length} nurses currently on duty
          </div>
        </div>
        <div className="curecue-card p-5 border border-[#C62828]/35">
          <div className="text-xs text-[#C62828] font-semibold">Active Emergency Alerts</div>
          <div className="mt-1 text-3xl font-mono font-bold text-[#C62828] tabular-nums">
            {alerts.filter((a) => a.status === 'Active' || a.status === 'Escalated').length}
          </div>
          <div className="mt-1 text-[11px] text-[#465475]">{alerts.length} total logged alerts</div>
        </div>
        <div className="curecue-card p-5 bg-[#FCE5DC]">
          <div className="text-xs text-[#1E2A4A]">Escalation Safety Timer</div>
          <div className="mt-1.5">
            <select
              aria-label="Escalation timeout seconds"
              value={settings.escalationTimeoutSeconds}
              onChange={(e) => onUpdateSettings({ escalationTimeoutSeconds: Number(e.target.value) })}
              className="h-8 px-2.5 text-xs font-mono border border-[#1E2A4A]/20 rounded-lg bg-white text-[#1E2A4A]"
            >
              <option value={20}>20 seconds (fast demo)</option>
              <option value={45}>45 seconds (demo)</option>
              <option value={120}>2 minutes</option>
              <option value={300}>5 minutes (ward)</option>
            </select>
          </div>
          <div className="mt-1 text-[11px] text-[#1E2A4A]/75">
            ICU stream every {settings.liveFeedIntervalSeconds}s
          </div>
        </div>
      </div>

      {/* Live Active Deterioration Alerts Panel */}
      <section className="curecue-card overflow-hidden border border-[#C62828]/30">
        <div className="px-6 py-4 bg-[#FDECEC] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#C62828] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Active Patient Deterioration Alerts ({openAlerts.length})
          </h2>
          <span className="text-[11px] text-[#C62828]/85">
            Hospital-wide monitoring · Routed immediately to on-duty ward nurses
          </span>
        </div>

        {openAlerts.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#465475]">
            No active or escalated alerts across wards right now.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs min-w-[820px]">
              <thead>
                <tr className="bg-[#E9E8F8]/45 border-b border-[#1E2A4A]/10 text-[11px] font-semibold text-[#465475]">
                  <th className="py-2.5 px-6">Patient / Ward</th>
                  <th className="py-2.5 px-3">Priority</th>
                  <th className="py-2.5 px-3">Abnormal Vitals</th>
                  <th className="py-2.5 px-3">Assigned Nurse</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E2A4A]/8">
                {openAlerts.map((alert) => {
                  const isCrit = alert.severity === 'Critical';
                  return (
                    <tr key={alert.id} className="hover:bg-[#E9E8F8]/35">
                      <td className="py-3 px-6">
                        <div className="font-bold text-[#1E2A4A]">
                          {alert.patientName}{' '}
                          <span className="font-mono font-normal text-[#465475]">({alert.patientId})</span>
                        </div>
                        <div className="text-[11px] font-mono text-[#465475]">
                          {alert.ward} · Bed {alert.bed}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`font-bold ${isCrit ? 'text-[#C62828]' : 'text-[#1E2A4A]'}`}>
                          {isCrit ? 'High Priority' : 'Medium Priority'}
                        </span>
                        <div className="text-[10px] font-mono text-[#465475]">ML {alert.riskScore}%</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[#C62828] max-w-[240px]">
                        {alert.abnormalVitals.join(' · ')}
                      </td>
                      <td className="py-3 px-3 text-[#465475]">{alert.assignedNurseName}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`font-bold ${
                            alert.status === 'Active' || alert.status === 'Escalated'
                              ? 'text-[#C62828]'
                              : 'text-[#1E2A4A]'
                          }`}
                        >
                          {alert.status}
                        </span>
                      </td>
                      <td className="py-3 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => onSelectPatient(alert.patientId)}
                          className="text-[#1E2A4A] font-semibold hover:underline cursor-pointer"
                        >
                          View Patient →
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Patient Records Split: ICU Live Monitoring vs General Ward Registry */}
      <section className="curecue-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1E2A4A]/10 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#1E2A4A] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#1E2A4A] shrink-0" />
                Patient Records & Monitoring Overview ({filteredSnapshots.length})
              </h2>
              <p className="text-xs text-[#465475] mt-0.5">
                Continuous vital-sign monitoring is active exclusively for ICU patients. General Wards maintain registration and bed details only.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={wardFilter}
                onChange={(e) => setWardFilter(e.target.value)}
                aria-label="Filter by ward"
                className="h-9 px-3 text-xs bg-white border border-[#1E2A4A]/20 rounded-xl text-[#1E2A4A]"
              >
                <option value="all">All Wards</option>
                {WARDS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#465475] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search patient, bed, diagnosis..."
                  className="h-9 w-56 pl-8 pr-3 text-xs bg-white border border-[#1E2A4A]/20 rounded-xl"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#E9E8F8]/70 rounded-xl">
              {(
                [
                  ['active', `Active (${lifecycleCounts.active})`],
                  ['ready', `Ready for Discharge (${lifecycleCounts.ready})`],
                  ['discharged', `Discharged (${lifecycleCounts.discharged})`],
                  ['all', `All (${lifecycleCounts.all})`],
                ] as Array<[LifecycleFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLifecycleFilter(key)}
                  className={`px-3 py-1.5 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    lifecycleFilter === key
                      ? 'bg-[#8DB9F0] text-[#1E2A4A]'
                      : 'text-[#465475] hover:bg-white/70'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {onOpenWardTransfer && (
              <button
                type="button"
                onClick={() => onOpenWardTransfer()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-[#DCE8FA] hover:bg-[#8DB9F0] text-[#1E2A4A] rounded-xl cursor-pointer whitespace-nowrap"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" /> Manage Ward Transfers
              </button>
            )}
          </div>
        </div>

        {/* Section 1: ICU Continuous Vital-Sign Monitoring */}
        {(wardFilter === 'all' || wardFilter === 'ICU') && (
          <div className="border-b border-[#1E2A4A]/10">
            <div className="px-6 py-3 bg-[#DCE8FA]/60 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#1E2A4A]">
                <Activity className="w-3.5 h-3.5 text-[#1E2A4A]" />
                ICU — Continuous Vital-Sign Monitoring ({icuSnapshots.length})
                <span className="font-normal text-[11px] text-[#1E2A4A]/75">
                  · {settings.liveFeedEnabled ? 'Live telemetry streaming' : 'Stream paused'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onOpenRegisterPatient('ICU')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" /> Admit Patient to ICU
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[1100px]">
                <thead>
                  <tr className="bg-[#E9E8F8]/45 border-b border-[#1E2A4A]/10 text-[11px] font-semibold text-[#465475]">
                    <th className="py-3 px-5">Patient Details</th>
                    <th className="py-3 px-3">ICU Bed</th>
                    <th className="py-3 px-2.5 text-right">HR</th>
                    <th className="py-3 px-2.5 text-right">SpO₂</th>
                    <th className="py-3 px-2.5 text-right">BP</th>
                    <th className="py-3 px-2.5 text-right">Temp</th>
                    <th className="py-3 px-2.5 text-right">RR</th>
                    <th className="py-3 px-3">Risk & Obs.</th>
                    <th className="py-3 px-3">Assigned Nurse / Doctor</th>
                    <th className="py-3 px-5 text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2A4A]/8">
                  {icuSnapshots.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 px-6 text-center">
                        <p className="text-xs font-semibold text-[#1E2A4A]">
                          No ICU patients currently match this filter.
                        </p>
                        <p className="text-[11px] text-[#465475] mt-1">
                          Admit a patient directly to an available ICU bed or transfer an existing ward patient into ICU to start continuous monitoring and live charts.
                        </p>
                        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenRegisterPatient('ICU')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" /> Register ICU Patient
                          </button>
                          {onOpenWardTransfer && (
                            <button
                              type="button"
                              onClick={() => onOpenWardTransfer()}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#DCE8FA] hover:bg-[#8DB9F0] text-[#1E2A4A] rounded-xl cursor-pointer"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" /> Transfer Existing Patient to ICU
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    icuSnapshots.map((snap) => {
                      const p = snap.patient;
                      const v = snap.latestResolved;
                      const doc = doctors.find((d) => d.id === p.assignedDoctorId);
                      const openAlert = openAlertMap.get(p.id);
                      const isCrit = snap.combinedRisk === 'Critical';
                      const admStatus = p.admissionStatus ?? 'Admitted';
                      const isDischarged = admStatus === 'Discharged';

                      return (
                        <tr key={p.id} className={`hover:bg-[#E9E8F8]/35 ${isDischarged ? 'opacity-75' : ''}`}>
                          <td className="py-3 px-5 max-w-[225px]">
                            <button
                              type="button"
                              onClick={() => onSelectPatient(p.id)}
                              className="font-bold text-[#1E2A4A] hover:underline text-left cursor-pointer"
                            >
                              {p.name}
                            </button>
                            <div className="text-[11px] font-mono text-[#465475]">
                              {p.id} · {p.age}y {p.sex}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              {admStatus === 'Ready for Discharge' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FCE5DC] border border-[#F5B69E] text-[10px] font-bold text-[#1E2A4A]">
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                  Ready for Discharge
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold text-[#465475]">{admStatus}</span>
                              )}
                              {admStatus === 'Ready for Discharge' && p.readyForDischargeBy && (
                                <span className="text-[10px] text-[#465475]">· {p.readyForDischargeBy}</span>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="text-[#1E2A4A] font-medium">Bed {p.bed}</div>
                            <div className="text-[11px] font-mono text-[#465475]">
                              {new Date(snap.lastUpdatedIso).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </td>

                          <td className={`py-3 px-2.5 text-right font-mono tabular-nums ${vitalCls(isAbnormalVital('hr', v.hr.value))}`}>
                            {v.hr.value ?? '—'}
                          </td>
                          <td className={`py-3 px-2.5 text-right font-mono tabular-nums ${vitalCls(isAbnormalVital('spo2', v.spo2.value))}`}>
                            {v.spo2.value !== null ? `${v.spo2.value}%` : '—'}
                          </td>
                          <td className={`py-3 px-2.5 text-right font-mono tabular-nums whitespace-nowrap ${vitalCls(isAbnormalVital('bpSys', v.bpSys.value))}`}>
                            {v.bpSys.value !== null ? `${v.bpSys.value}/${v.bpDia.value ?? '—'}` : '—'}
                          </td>
                          <td className={`py-3 px-2.5 text-right font-mono tabular-nums ${vitalCls(isAbnormalVital('temp', v.temp.value))}`}>
                            {v.temp.value !== null ? `${v.temp.value.toFixed(1)}°` : '—'}
                          </td>
                          <td className={`py-3 px-2.5 text-right font-mono tabular-nums ${vitalCls(isAbnormalVital('rr', v.rr.value))}`}>
                            {v.rr.value ?? '—'}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className={isCrit ? 'text-[#C62828] font-bold' : 'text-[#1E2A4A] font-semibold'}>
                              {riskPriorityLabel(snap.combinedRisk)}{' '}
                              <span className="font-mono font-normal text-[#465475]">
                                {snap.mlResult.riskProbability}%
                              </span>
                            </div>
                            <div className="text-[10px] font-mono text-[#465475]">
                              Obs {snap.completenessPct}%
                            </div>
                            {openAlert && !isDischarged && (
                              <div className="text-[10px] font-semibold text-[#C62828]">
                                Alert: {openAlert.status}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-3">
                            <select
                              aria-label={`Assigned nurse for ${p.name}`}
                              value={p.assignedNurseId}
                              onChange={(e) => onAssignNurse(p.id, e.target.value)}
                              disabled={isDischarged}
                              className="h-7 px-2 text-[11px] bg-white border border-[#1E2A4A]/20 rounded-lg text-[#1E2A4A] w-full max-w-[180px] disabled:opacity-50"
                            >
                              {nurses.map((n) => (
                                <option key={n.id} value={n.id}>
                                  {n.name} ({n.isOnDuty ? 'On Duty' : 'Off'})
                                </option>
                              ))}
                            </select>
                            <div className="text-[10px] text-[#64718F] mt-1 truncate">
                              Doctor: {doc?.name ?? 'Unassigned'}
                            </div>
                          </td>

                          <td className="py-3 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {isDischarged ? (
                                <button
                                  type="button"
                                  onClick={() => onReadmitPatient(p.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#DCE8FA] hover:bg-[#8DB9F0] rounded-lg text-[#1E2A4A] cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" /> Re-admit
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onEditPatient(p)}
                                    className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold bg-[#E9E8F8] hover:bg-[#DCE8FA] rounded-lg text-[#1E2A4A] cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" /> Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onInjectSpike(p.id)}
                                    className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold bg-[#FDECEC] hover:bg-[#FBD7D7] rounded-lg text-[#C62828] cursor-pointer"
                                  >
                                    <Zap className="w-3 h-3" /> Spike
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDischargeTarget(p);
                                      setDischargeNote('');
                                    }}
                                    className={`inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold rounded-lg cursor-pointer ${
                                      admStatus === 'Ready for Discharge'
                                        ? 'bg-[#1E2A4A] text-white hover:bg-[#141D35]'
                                        : 'bg-[#FCE5DC] text-[#1E2A4A] hover:bg-[#F5B69E]'
                                    }`}
                                    title={
                                      admStatus === 'Ready for Discharge'
                                        ? 'Complete doctor-approved discharge'
                                        : 'Admin discharge'
                                    }
                                  >
                                    <LogOut className="w-3 h-3" /> Discharge
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Live ICU Vital-Sign Monitoring Charts */}
            {activeIcuSnapshots.length > 0 && chartTarget && (
              <div className="border-t border-[#1E2A4A]/10 bg-[#F7F8FD] px-6 py-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-bold text-[#1E2A4A] flex items-center gap-2">
                      <Activity className="w-3.5 h-3.5 text-[#1E2A4A]" />
                      ICU Live Vital-Sign Monitoring Charts — {chartTarget.patient.name} ({chartTarget.patient.id} · Bed {chartTarget.patient.bed})
                    </h3>
                    <p className="text-[11px] text-[#465475] mt-0.5">
                      Real-time simulated trends for heart rate, respiratory rate, SpO₂, and ML deterioration risk.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {activeIcuSnapshots.length > 1 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {activeIcuSnapshots.map((s) => {
                          const active = s.patient.id === chartTarget.patient.id;
                          return (
                            <button
                              key={s.patient.id}
                              type="button"
                              onClick={() => setSelectedIcuChartId(s.patient.id)}
                              className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'bg-[#8DB9F0] text-[#1E2A4A]'
                                  : 'bg-white border border-[#1E2A4A]/15 text-[#465475] hover:bg-[#DCE8FA]/60'
                              }`}
                            >
                              {s.patient.bed} · {s.patient.name.split(' ')[0]}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectPatient(chartTarget.patient.id)}
                      className="text-[11px] font-semibold text-[#1E2A4A] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Open Full Profile →
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  <div className="bg-white rounded-xl border border-[#1E2A4A]/10 p-4">
                    <div className="text-[11px] font-bold text-[#1E2A4A] mb-2">Heart Rate (bpm) & RR (/min)</div>
                    <div className="h-[180px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={icuChartData} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E9E8F8" />
                          <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#465475' }} />
                          <YAxis tick={{ fontSize: 10, fill: '#465475' }} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: 10 }} />
                          <ReferenceLine y={120} stroke="#C62828" strokeDasharray="3 3" />
                          <Line type="monotone" dataKey="hr" name="HR" stroke="#1E2A4A" strokeWidth={2} dot={false} connectNulls />
                          <Line type="monotone" dataKey="rr" name="RR" stroke="#F5B69E" strokeWidth={2} dot={false} connectNulls />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-[#1E2A4A]/10 p-4">
                    <div className="text-[11px] font-bold text-[#1E2A4A] mb-2">Oxygen Saturation — SpO₂ (%)</div>
                    <div className="h-[180px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={icuChartData} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E9E8F8" />
                          <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#465475' }} />
                          <YAxis domain={[82, 100]} tick={{ fontSize: 10, fill: '#465475' }} />
                          <Tooltip />
                          <ReferenceLine y={92} stroke="#C62828" strokeDasharray="3 3" />
                          <Area type="monotone" dataKey="spo2" name="SpO₂ %" stroke="#1E2A4A" fill="#8DB9F0" fillOpacity={0.35} strokeWidth={2} connectNulls />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-[#1E2A4A]/10 p-4">
                    <div className="text-[11px] font-bold text-[#1E2A4A] mb-2">ML Deterioration Risk Trend (%)</div>
                    <div className="h-[180px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={icuChartData} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E9E8F8" />
                          <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#465475' }} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#465475' }} />
                          <Tooltip />
                          <ReferenceLine y={settings.mlAlertThreshold} stroke="#C62828" strokeDasharray="3 3" />
                          <Area type="monotone" dataKey="risk" name="Risk %" stroke="#C62828" fill="#F5B69E" fillOpacity={0.4} strokeWidth={2} connectNulls />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Section 2: General Ward Patient Registry (Registration & Bed Details Only) */}
        {wardFilter !== 'ICU' && (
          <div>
            <div className="px-6 py-3 bg-[#E9E8F8]/55 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#1E2A4A]">
                General Wards — Registered Patient Details & Bed Assignments ({generalWardSnapshots.length})
              </div>
              <span className="text-[11px] text-[#465475]">
                No continuous vital-sign stream · Transfer to ICU for live monitoring
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[900px]">
                <thead>
                  <tr className="bg-[#E9E8F8]/35 border-b border-[#1E2A4A]/10 text-[11px] font-semibold text-[#465475]">
                    <th className="py-3 px-5">Patient ID & Name</th>
                    <th className="py-3 px-3">Age / Sex</th>
                    <th className="py-3 px-3">Diagnosis & Status</th>
                    <th className="py-3 px-3">Ward / Bed</th>
                    <th className="py-3 px-3">Assigned Nurse / Doctor</th>
                    <th className="py-3 px-5 text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E2A4A]/8">
                  {generalWardSnapshots.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-xs text-[#465475]">
                        No general ward patients match the selected filter or search query.
                      </td>
                    </tr>
                  ) : (
                    generalWardSnapshots.map((snap) => {
                      const p = snap.patient;
                      const doc = doctors.find((d) => d.id === p.assignedDoctorId);
                      const admStatus = p.admissionStatus ?? 'Admitted';
                      const isDischarged = admStatus === 'Discharged';

                      return (
                        <tr key={p.id} className={`hover:bg-[#E9E8F8]/35 ${isDischarged ? 'opacity-75' : ''}`}>
                          <td className="py-3 px-5 max-w-[230px]">
                            <button
                              type="button"
                              onClick={() => onSelectPatient(p.id)}
                              className="font-bold text-[#1E2A4A] hover:underline text-left cursor-pointer"
                            >
                              {p.name}
                            </button>
                            <div className="text-[11px] font-mono text-[#465475]">{p.id}</div>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap font-mono text-[#1E2A4A]">
                            {p.age}y · {p.sex}
                          </td>

                          <td className="py-3 px-3 max-w-[240px]">
                            <div className="text-[#1E2A4A] font-medium truncate">{p.diagnosis}</div>
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              {admStatus === 'Ready for Discharge' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FCE5DC] border border-[#F5B69E] text-[10px] font-bold text-[#1E2A4A]">
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                  Ready for Discharge
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold text-[#465475]">{admStatus}</span>
                              )}
                              {admStatus === 'Ready for Discharge' && p.readyForDischargeBy && (
                                <span className="text-[10px] text-[#465475]">· {p.readyForDischargeBy}</span>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="text-[#1E2A4A] font-medium">{p.ward}</div>
                            <div className="text-[11px] font-mono text-[#465475]">Bed {p.bed}</div>
                          </td>

                          <td className="py-3 px-3">
                            <select
                              aria-label={`Assigned nurse for ${p.name}`}
                              value={p.assignedNurseId}
                              onChange={(e) => onAssignNurse(p.id, e.target.value)}
                              disabled={isDischarged}
                              className="h-7 px-2 text-[11px] bg-white border border-[#1E2A4A]/20 rounded-lg text-[#1E2A4A] w-full max-w-[180px] disabled:opacity-50"
                            >
                              {nurses.map((n) => (
                                <option key={n.id} value={n.id}>
                                  {n.name} ({n.isOnDuty ? 'On Duty' : 'Off'})
                                </option>
                              ))}
                            </select>
                            <div className="text-[10px] text-[#64718F] mt-1 truncate">
                              Doctor: {doc?.name ?? 'Unassigned'}
                            </div>
                          </td>

                          <td className="py-3 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {isDischarged ? (
                                <button
                                  type="button"
                                  onClick={() => onReadmitPatient(p.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#DCE8FA] hover:bg-[#8DB9F0] rounded-lg text-[#1E2A4A] cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" /> Re-admit
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onEditPatient(p)}
                                    className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold bg-[#E9E8F8] hover:bg-[#DCE8FA] rounded-lg text-[#1E2A4A] cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" /> Edit
                                  </button>
                                  {onOpenWardTransfer && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenWardTransfer(p.id)}
                                      className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold bg-[#DCE8FA] hover:bg-[#8DB9F0] rounded-lg text-[#1E2A4A] cursor-pointer"
                                    >
                                      <ArrowRightLeft className="w-3 h-3" /> Transfer
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDischargeTarget(p);
                                      setDischargeNote('');
                                    }}
                                    className={`inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold rounded-lg cursor-pointer ${
                                      admStatus === 'Ready for Discharge'
                                        ? 'bg-[#1E2A4A] text-white hover:bg-[#141D35]'
                                        : 'bg-[#FCE5DC] text-[#1E2A4A] hover:bg-[#F5B69E]'
                                    }`}
                                    title={
                                      admStatus === 'Ready for Discharge'
                                        ? 'Complete doctor-approved discharge'
                                        : 'Admin discharge'
                                    }
                                  >
                                    <LogOut className="w-3 h-3" /> Discharge
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Discharge Confirmation Modal */}
      {dischargeTarget && (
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
                  dischargeNote.trim() || 'Discharged by Hospital Administrator'
                );
                setDischargeTarget(null);
              }}
            >
              <div className="text-xs text-[#465475] space-y-1">
                {dischargeTarget.admissionStatus === 'Ready for Discharge' ? (
                  <p className="text-[#1E2A4A] font-semibold">
                    Doctor cleared this patient as Ready for Discharge
                    {dischargeTarget.readyForDischargeBy ? ` (${dischargeTarget.readyForDischargeBy})` : ''}.
                  </p>
                ) : (
                  <p className="text-[#C62828] font-semibold">
                    Note: A doctor has not yet marked this patient as Ready for Discharge.
                  </p>
                )}
                <p>
                  Completing discharge releases bed {dischargeTarget.bed} and stops simulated live vitals and new alerts. Records stay accessible under the Discharged filter.
                </p>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#1E2A4A]">Discharge Summary / Note (optional)</label>
                <textarea
                  rows={2}
                  value={dischargeNote}
                  onChange={(e) => setDischargeNote(e.target.value)}
                  placeholder="e.g. Stable vitals, discharged home with follow-up appointment"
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
                  Confirm Discharge
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="curecue-card p-6">
          <h2 className="text-sm font-bold text-[#1E2A4A] mb-1">Ward-Wise Patient Distribution</h2>
          <p className="text-xs text-[#465475] mb-4">Current risk mix across hospital wards</p>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={wardChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E9E8F8" />
                <XAxis dataKey="ward" tick={{ fontSize: 11, fill: '#1E2A4A' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#465475' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Stable" stackId="a" fill="#8DB9F0" />
                <Bar dataKey="Warning" stackId="a" fill="#F5B69E" />
                <Bar dataKey="Critical" stackId="a" fill="#C62828" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="curecue-card p-6">
          <h2 className="text-sm font-bold text-[#1E2A4A] mb-1">Alert Workflow Breakdown</h2>
          <p className="text-xs text-[#465475] mb-4">Alerts grouped by current response state</p>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={alertStatsData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E9E8F8" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#1E2A4A' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#465475' }} />
                <Tooltip />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {alertStatsData.map((entry) => (
                    <Cell key={entry.label} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Staff Management Directory */}
      <section className="curecue-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1E2A4A]/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#1E2A4A]">
              Staff Management Directory — Nurses & Doctors ({clinicalStaff.length})
            </h2>
            <p className="text-xs text-[#465475]">
              Update ward assignments and shift duty status. Off-duty staff stop receiving new alerts automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAddStaff}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Nurse / Doctor
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[760px]">
            <thead>
              <tr className="bg-[#E9E8F8]/55 border-b border-[#1E2A4A]/10 text-[11px] font-semibold text-[#465475]">
                <th className="py-3 px-6">Staff Member</th>
                <th className="py-3 px-3">Role / ID</th>
                <th className="py-3 px-3">Assigned Ward</th>
                <th className="py-3 px-3 text-right">Patients Assigned</th>
                <th className="py-3 px-3">Duty Status</th>
                <th className="py-3 px-6 text-right">Toggle Shift</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2A4A]/8">
              {clinicalStaff.map((member) => {
                const count =
                  member.role === 'nurse'
                    ? patients.filter((p) => p.assignedNurseId === member.id).length
                    : patients.filter((p) => p.assignedDoctorId === member.id).length;
                const latestAtt = attendance.find((a) => a.staffId === member.id);
                return (
                  <tr key={member.id} className="hover:bg-[#E9E8F8]/35">
                    <td className="py-3 px-6">
                      <div className="font-bold text-[#1E2A4A]">{member.name}</div>
                      <div className="text-[11px] text-[#465475]">{member.title}</div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-semibold text-[#1E2A4A] capitalize">{member.role}</div>
                      <div className="text-[11px] font-mono text-[#465475]">{member.staffCode}</div>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        aria-label={`Assigned ward for ${member.name}`}
                        value={member.ward ?? WARDS[0]}
                        onChange={(e) => onUpdateStaffWard(member.id, e.target.value as WardName)}
                        className="h-8 px-2.5 text-xs bg-white border border-[#1E2A4A]/20 rounded-lg text-[#1E2A4A]"
                      >
                        {WARDS.map((w) => (
                          <option key={w} value={w}>{w}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#1E2A4A]">
                      {count}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={member.isOnDuty ? 'text-[#1E2A4A] font-bold' : 'text-[#64718F]'}>
                        {member.isOnDuty ? 'On Duty' : 'Off Duty'}
                      </span>
                      {latestAtt && (
                        <span className="ml-2 text-[10px] font-mono text-[#64718F]">
                          {latestAtt.status === 'On Duty'
                            ? `in ${new Date(latestAtt.loginTimeIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                            : 'completed'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onToggleOnDuty(member.id)}
                        className="px-3 py-1.5 text-[11px] font-semibold bg-[#DCE8FA] hover:bg-[#8DB9F0] rounded-lg text-[#1E2A4A] cursor-pointer"
                      >
                        Set {member.isOnDuty ? 'Off Duty' : 'On Duty'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Activity History */}
      <section className="curecue-card p-6">
        <h2 className="text-sm font-bold text-[#1E2A4A] mb-3">
          System Activity History ({activity.length})
        </h2>
        <div className="divide-y divide-[#1E2A4A]/8 max-h-64 overflow-y-auto">
          {activity.slice(0, 20).map((entry) => (
            <div key={entry.id} className="py-2.5 flex items-baseline justify-between gap-4 text-xs">
              <div className="min-w-0">
                <span className="font-bold text-[#1E2A4A]">{entry.category}</span>
                <span className="mx-1.5 text-[#1E2A4A]/30">·</span>
                <span className="text-[#465475]">{entry.message}</span>
              </div>
              <span className="font-mono text-[10px] text-[#64718F] whitespace-nowrap shrink-0 tabular-nums">
                {new Date(entry.timestampIso).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
