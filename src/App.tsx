/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Building2,
  Clock,
  HandHelping,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ActivityLogEntry,
  AlertRecord,
  AlertSource,
  AssistanceRequest,
  AttendanceRecord,
  CureCueSettings,
  CureCueView,
  Patient,
  StaffUser,
  UserRole,
  WardName,
} from './types/curecue';
import {
  buildPatientSnapshot,
  generateCriticalSpikeReading,
  generateNextSimulatedReading,
} from './lib/detectionEngine';
import { storage } from './lib/curecueStorage';
import {
  startEmergencyAlarm,
  stopEmergencyAlarm,
  unlockAudioContext,
} from './lib/alarmAudio';
import { LandingPage } from './components/curecue/LandingPage';
import { LoginScreen } from './components/curecue/LoginScreen';
import { NurseDashboard } from './components/curecue/NurseDashboard';
import { DoctorDashboard } from './components/curecue/DoctorDashboard';
import { AdminDashboard } from './components/curecue/AdminDashboard';
import { PatientProfileView } from './components/curecue/PatientProfileView';
import { AlertsHistoryView } from './components/curecue/AlertsHistoryView';
import { AttendanceView } from './components/curecue/AttendanceView';
import { WardManagementView } from './components/curecue/WardManagementView';
import { AssistanceEscalationView } from './components/curecue/AssistanceEscalationView';
import {
  AcknowledgeAlertModal,
  DoctorResponseModal,
  EditPatientModal,
  RegisterPatientModal,
} from './components/curecue/AlertModals';
import { AlertPopupModal } from './components/curecue/AlertPopupModal';
import { AddStaffModal } from './components/curecue/AddStaffModal';
import { RequestAssistanceModal } from './components/curecue/RequestAssistanceModal';

export default function App() {
  const [staff, setStaff] = useState<StaffUser[]>(() => storage.loadStaff());
  const [patients, setPatients] = useState<Patient[]>(() => storage.loadPatients());
  const [alerts, setAlerts] = useState<AlertRecord[]>(() => storage.loadAlerts());
  const [assistanceRequests, setAssistanceRequests] = useState<AssistanceRequest[]>(() =>
    storage.loadAssistance()
  );
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(() => storage.loadAttendance());
  const [activity, setActivity] = useState<ActivityLogEntry[]>(() => storage.loadActivity());
  const [settings, setSettings] = useState<CureCueSettings>(() => storage.loadSettings());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    storage.loadCurrentUserId()
  );
  const [activeAttendanceId, setActiveAttendanceId] = useState<string | null>(() =>
    storage.loadActiveAttendanceId()
  );

  // Logged-out experience starts cleanly on the CureCue Landing Page
  const [authScreen, setAuthScreen] = useState<'landing' | 'login'>('landing');
  const [loginInitialRole, setLoginInitialRole] = useState<UserRole>('nurse');

  const [view, setView] = useState<CureCueView>('dashboard');
  const [selectedPatientId, setSelectedPatientId] = useState<string>('CC-1001');

  const [ackTarget, setAckTarget] = useState<AlertRecord | null>(null);
  const [docTarget, setDocTarget] = useState<AlertRecord | null>(null);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [registerDefaultWard, setRegisterDefaultWard] = useState<WardName>('General Ward A');
  const [pendingTransferPatientId, setPendingTransferPatientId] = useState<string | null>(null);
  const [addStaffOpen, setAddStaffOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Patient | null>(null);
  const [assistTarget, setAssistTarget] = useState<{
    patient: Patient;
    alert?: AlertRecord;
  } | null>(null);
  const [minimizedAlertIds, setMinimizedAlertIds] = useState<string[]>([]);
  const [minimizedAssistIds, setMinimizedAssistIds] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const simTickRef = useRef(0);
  const patientsRef = useRef(patients);
  useEffect(() => {
    patientsRef.current = patients;
  }, [patients]);

  // Persist changes to localStorage
  useEffect(() => storage.saveStaff(staff), [staff]);
  useEffect(() => storage.savePatients(patients), [patients]);
  useEffect(() => storage.saveAlerts(alerts), [alerts]);
  useEffect(() => storage.saveAssistance(assistanceRequests), [assistanceRequests]);
  useEffect(() => storage.saveAttendance(attendance), [attendance]);
  useEffect(() => storage.saveActivity(activity), [activity]);
  useEffect(() => storage.saveSettings(settings), [settings]);
  useEffect(() => storage.saveCurrentUserId(currentUserId), [currentUserId]);
  useEffect(() => storage.saveActiveAttendanceId(activeAttendanceId), [activeAttendanceId]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const currentUser = useMemo(
    () => staff.find((s) => s.id === currentUserId) ?? null,
    [staff, currentUserId]
  );

  const snapshots = useMemo(
    () => patients.map((p) => buildPatientSnapshot(p, settings)),
    [patients, settings]
  );

  const selectedSnapshot = useMemo(
    () => snapshots.find((s) => s.patient.id === selectedPatientId) ?? snapshots[0],
    [snapshots, selectedPatientId]
  );

  const appendActivity = useCallback(
    (entry: Omit<ActivityLogEntry, 'id' | 'timestampIso'>) => {
      setActivity((prev) => [
        {
          id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestampIso: new Date().toISOString(),
          ...entry,
        },
        ...prev.slice(0, 149),
      ]);
    },
    []
  );

  // Pick on-duty nurse for the patient's ward; avoid assigning new alerts to off-duty nurses
  const resolveOnDutyNurse = useCallback(
    (patient: Patient): StaffUser | undefined => {
      const assigned = staff.find((s) => s.id === patient.assignedNurseId);
      if (assigned && assigned.isOnDuty) return assigned;
      const wardOnDuty = staff.find(
        (s) => s.role === 'nurse' && s.ward === patient.ward && s.isOnDuty
      );
      if (wardOnDuty) return wardOnDuty;
      const anyOnDuty = staff.find((s) => s.role === 'nurse' && s.isOnDuty);
      return anyOnDuty ?? assigned;
    },
    [staff]
  );

  const evaluateAndMaybeAlert = useCallback(
    (updatedPatient: Patient, allowDuplicateForSpike = false, notifyToast = true) => {
      const snap = buildPatientSnapshot(updatedPatient, settings);
      const ruleHit = snap.ruleResult.triggered;
      const mlHit = snap.mlResult.riskProbability >= settings.mlAlertThreshold;
      if (!ruleHit && !mlHit) return;

      const source: AlertSource =
        ruleHit && mlHit
          ? 'Both Parallel Paths'
          : ruleHit
          ? 'Rule-Based Emergency'
          : 'ML Risk Model';

      const severity =
        snap.ruleResult.highestSeverity === 'Critical' || snap.mlResult.riskProbability >= 75
          ? 'Critical'
          : 'Warning';

      const routedNurse = resolveOnDutyNurse(updatedPatient);
      const abnormalVitals = snap.ruleResult.flags.map(
        (f) => `${f.parameter} ${f.valueDisplay}`
      );
      if (abnormalVitals.length === 0) {
        abnormalVitals.push(`ML trend risk ${snap.mlResult.riskProbability}%`);
      }

      let created = false;
      setAlerts((prev) => {
        if (!allowDuplicateForSpike) {
          const alreadyOpen = prev.some(
            (a) =>
              a.patientId === updatedPatient.id &&
              (a.status === 'Active' || a.status === 'Escalated' || a.status === 'Acknowledged')
          );
          if (alreadyOpen) return prev;
        }
        created = true;
        const newAlert: AlertRecord = {
          id: `alt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          patientId: updatedPatient.id,
          patientName: updatedPatient.name,
          ward: updatedPatient.ward,
          bed: updatedPatient.bed,
          assignedNurseId: routedNurse?.id ?? updatedPatient.assignedNurseId,
          assignedNurseName: routedNurse?.name ?? 'Ward On-Duty Nurse',
          assignedDoctorId: updatedPatient.assignedDoctorId,
          severity,
          source,
          abnormalVitals,
          summary:
            source === 'Both Parallel Paths'
              ? 'Threshold rule and ML risk model flagged patient simultaneously.'
              : source === 'Rule-Based Emergency'
              ? 'Immediate clinical threshold breached.'
              : `Multi-vital trend pushed ML risk score to ${snap.mlResult.riskProbability}%.`,
          riskScore: snap.mlResult.riskProbability,
          detectedAtIso: new Date().toISOString(),
          status: 'Active',
        };
        return [newAlert, ...prev];
      });

      if (created || allowDuplicateForSpike) {
        appendActivity({
          actorName: 'CureCue Detection Engine',
          actorRole: 'system',
          category: 'Alert',
          message: `${severity} alert routed to ${routedNurse?.name ?? 'on-duty nurse'} for ${updatedPatient.id} (${updatedPatient.name}, ${updatedPatient.ward}) via ${source}.`,
          patientId: updatedPatient.id,
        });
        if (notifyToast) {
          setToast(
            severity === 'Critical'
              ? `CRITICAL ALARM → ${routedNurse?.name ?? 'ward nurse'}: ${updatedPatient.name} (${updatedPatient.bed})`
              : `Quiet warning logged → ${routedNurse?.name ?? 'ward nurse'}: ${updatedPatient.name} (${updatedPatient.bed})`
          );
        }
      }
    },
    [settings, resolveOnDutyNurse, appendActivity]
  );

  // Auto-escalation timer for unacknowledged alerts
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      const timeoutMs = settings.escalationTimeoutSeconds * 1000;
      const escalatedNames: string[] = [];

      setAlerts((prev) => {
        let changed = false;
        const next = prev.map((a) => {
          if (a.status !== 'Active') return a;
          const elapsed = now - new Date(a.detectedAtIso).getTime();
          if (elapsed >= timeoutMs) {
            changed = true;
            const doc = staff.find((s) => s.id === a.assignedDoctorId);
            const docName = doc?.name ?? 'Duty Doctor';
            escalatedNames.push(`${a.patientName} → ${docName}`);
            return {
              ...a,
              status: 'Escalated' as const,
              escalatedAtIso: new Date().toISOString(),
              escalatedToDoctor: docName,
              escalationReason: `Auto-escalated after ${settings.escalationTimeoutSeconds}s without nurse acknowledgement.`,
            };
          }
          return a;
        });
        return changed ? next : prev;
      });

      if (escalatedNames.length > 0) {
        escalatedNames.forEach((label) => {
          appendActivity({
            actorName: 'CureCue Escalation Engine',
            actorRole: 'system',
            category: 'Escalation',
            message: `Unacknowledged alert auto-escalated: ${label}.`,
          });
        });
        setToast(`Escalated to doctor: ${escalatedNames[0]}`);
      }
    }, 2000);

    return () => window.clearInterval(timer);
  }, [settings.escalationTimeoutSeconds, staff, appendActivity]);

  // Live streaming of simulated patient vitals (ICU patients only, skips General Ward & Discharged)
  useEffect(() => {
    if (!settings.liveFeedEnabled) return;
    const interval = window.setInterval(() => {
      const activeIcuList = patientsRef.current.filter(
        (p) => p.ward === 'ICU' && p.admissionStatus !== 'Discharged'
      );
      if (activeIcuList.length === 0) return;

      simTickRef.current += 1;
      const tick = simTickRef.current;
      const target = activeIcuList[tick % activeIcuList.length];
      const nextReading = generateNextSimulatedReading(target, tick);
      const updatedPatient: Patient = {
        ...target,
        vitalsHistory: [...target.vitalsHistory.slice(-19), nextReading],
      };

      setPatients((prev) => prev.map((p) => (p.id === target.id ? updatedPatient : p)));
      evaluateAndMaybeAlert(updatedPatient, false, true);
    }, settings.liveFeedIntervalSeconds * 1000);

    return () => window.clearInterval(interval);
  }, [settings.liveFeedEnabled, settings.liveFeedIntervalSeconds, evaluateAndMaybeAlert]);

  // Auth handlers
  const handleLogin = (user: StaffUser) => {
    unlockAudioContext();
    const nowIso = new Date().toISOString();
    setCurrentUserId(user.id);
    setView('dashboard');
    setMinimizedAlertIds([]);
    setMinimizedAssistIds([]);

    if (user.role === 'nurse' || user.role === 'doctor') {
      const attId = `att-${Date.now()}`;
      setActiveAttendanceId(attId);
      setStaff((prev) => prev.map((s) => (s.id === user.id ? { ...s, isOnDuty: true } : s)));
      setAttendance((prev) => [
        {
          id: attId,
          staffId: user.id,
          staffName: user.name,
          role: user.role,
          ward: user.ward ?? 'General Ward A',
          loginTimeIso: nowIso,
          logoutTimeIso: null,
          status: 'On Duty',
        },
        ...prev,
      ]);
      appendActivity({
        actorName: user.name,
        actorRole: user.role,
        category: 'Attendance',
        message: `Clocked in on duty for ${user.ward ?? 'hospital shift'}.`,
      });
    } else {
      setActiveAttendanceId(null);
    }

    setToast(`Welcome, ${user.name}`);
  };

  const handleLogout = () => {
    stopEmergencyAlarm();
    if (currentUser && (currentUser.role === 'nurse' || currentUser.role === 'doctor')) {
      const nowIso = new Date().toISOString();
      setStaff((prev) => prev.map((s) => (s.id === currentUser.id ? { ...s, isOnDuty: false } : s)));
      setAttendance((prev) =>
        prev.map((rec) =>
          rec.id === activeAttendanceId || (rec.staffId === currentUser.id && rec.status === 'On Duty')
            ? { ...rec, logoutTimeIso: nowIso, status: 'Completed' }
            : rec
        )
      );
      appendActivity({
        actorName: currentUser.name,
        actorRole: currentUser.role,
        category: 'Attendance',
        message: `Clocked out from ${currentUser.ward ?? 'hospital'} shift.`,
      });
    }
    setActiveAttendanceId(null);
    setCurrentUserId(null);
    setMinimizedAlertIds([]);
    setMinimizedAssistIds([]);
    setAuthScreen('landing');
  };

  // Alert workflow handlers
  const handleConfirmAck = (alertId: string, note: string) => {
    if (!currentUser) return;
    stopEmergencyAlarm();
    const nowIso = new Date().toISOString();
    const target = alerts.find((a) => a.id === alertId);
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? {
              ...a,
              status: 'Acknowledged',
              acknowledgedAtIso: nowIso,
              acknowledgedBy: currentUser.name,
              nurseActionNote: note,
            }
          : a
      )
    );
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Alert',
      message: `Acknowledged alert for ${target?.patientName ?? alertId} (alarm silenced; kept open pending closure).`,
      patientId: target?.patientId,
    });
    setToast('Alert acknowledged — alarm silenced & escalation paused');
  };

  const handleManualEscalate = (alert: AlertRecord) => {
    stopEmergencyAlarm();
    const doc = staff.find((s) => s.id === alert.assignedDoctorId);
    const docName = doc?.name ?? 'Duty Doctor';
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alert.id
          ? {
              ...a,
              status: 'Escalated',
              escalatedAtIso: new Date().toISOString(),
              escalatedToDoctor: docName,
              escalationReason: `Manually escalated by ${currentUser?.name ?? 'staff'}.`,
            }
          : a
      )
    );
    appendActivity({
      actorName: currentUser?.name ?? 'Staff',
      actorRole: currentUser?.role ?? 'nurse',
      category: 'Escalation',
      message: `Manually escalated ${alert.patientName} (${alert.patientId}) to ${docName}.`,
      patientId: alert.patientId,
    });
    setToast(`Escalated to ${docName}`);
  };

  const handleConfirmDoctorResponse = (
    alertId: string,
    note: string,
    markResolved: boolean,
    falseAlarmCategory?: string
  ) => {
    if (!currentUser) return;
    stopEmergencyAlarm();
    const nowIso = new Date().toISOString();
    const target = alerts.find((a) => a.id === alertId);
    const nextStatus = markResolved ? (falseAlarmCategory ? 'False Alarm' : 'Resolved') : undefined;
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? {
              ...a,
              status: nextStatus ?? a.status,
              doctorResponseAtIso: nowIso,
              doctorName: currentUser.name,
              doctorClinicalAction: note,
              resolvedAtIso: markResolved ? nowIso : a.resolvedAtIso,
              resolvedBy: markResolved ? currentUser.name : a.resolvedBy,
              falseAlarmCategory: falseAlarmCategory ?? a.falseAlarmCategory,
            }
          : a
      )
    );
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Clinical Action',
      message: `Recorded clinical response for ${target?.patientName ?? alertId}${
        nextStatus ? ` and closed as ${nextStatus}.` : '.'
      }`,
      patientId: target?.patientId,
    });
    setToast(nextStatus ? `Alert closed as ${nextStatus}` : 'Clinical response recorded');
  };

  // Nurse Assistance Request workflow
  const handleSubmitAssistanceRequest = (payload: {
    patient: Patient;
    alertId?: string;
    urgency: 'Urgent' | 'Routine';
    reason: string;
  }) => {
    if (!currentUser) return;
    const req: AssistanceRequest = {
      id: `asst-${Date.now()}`,
      alertId: payload.alertId,
      patientId: payload.patient.id,
      patientName: payload.patient.name,
      ward: payload.patient.ward,
      bed: payload.patient.bed,
      requestedByNurseId: currentUser.id,
      requestedByNurseName: currentUser.name,
      reason: payload.reason,
      urgency: payload.urgency,
      status: 'Pending',
      assignedHelperIds: [],
      assignedHelperNames: [],
      createdAtIso: new Date().toISOString(),
    };
    setAssistanceRequests((prev) => [req, ...prev]);
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Assistance',
      message: `Requested ${payload.urgency.toLowerCase()} additional staff support for ${payload.patient.name} (${payload.patient.ward} · Bed ${payload.patient.bed}).`,
      patientId: payload.patient.id,
    });
    setToast('Assistance request sent to Admin');
  };

  const handleAssignSupportStaff = (requestId: string, helperIds: string[], adminNote: string) => {
    if (currentUser?.role !== 'admin') return;
    const helperNames = helperIds
      .map((id) => staff.find((s) => s.id === id)?.name)
      .filter((n): n is string => Boolean(n));
    const req = assistanceRequests.find((r) => r.id === requestId);
    setAssistanceRequests((prev) =>
      prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: 'Staff Assigned',
              assignedHelperIds: helperIds,
              assignedHelperNames: helperNames,
              adminNote: adminNote || undefined,
            }
          : r
      )
    );
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Assistance',
      message: `Assigned ${helperNames.join(', ')} to assist ${req?.patientName ?? requestId}.`,
      patientId: req?.patientId,
    });
    setToast(`Assigned ${helperNames.join(', ')}`);
  };

  const handleResolveAssistance = (requestId: string) => {
    const nowIso = new Date().toISOString();
    setAssistanceRequests((prev) =>
      prev.map((r) =>
        r.id === requestId ? { ...r, status: 'Resolved', resolvedAtIso: nowIso } : r
      )
    );
    setToast('Assistance request marked completed');
  };

  const handleInjectSpike = (patientId: string) => {
    if (currentUser?.role !== 'admin') return;
    const target = patients.find((p) => p.id === patientId);
    if (!target || target.ward !== 'ICU') return;
    const spike = generateCriticalSpikeReading(target);
    const updated: Patient = { ...target, vitalsHistory: [...target.vitalsHistory, spike] };
    setPatients((prev) => prev.map((p) => (p.id === patientId ? updated : p)));
    evaluateAndMaybeAlert(updated, true, true);
  };

  const handleAddObservation = (patientId: string, note: string) => {
    if (!currentUser) return;
    setPatients((prev) =>
      prev.map((p) =>
        p.id === patientId
          ? {
              ...p,
              observations: [
                ...p.observations,
                {
                  id: `obs-${Date.now()}`,
                  patientId,
                  authorId: currentUser.id,
                  authorName: currentUser.name,
                  authorRole: currentUser.role,
                  timestampIso: new Date().toISOString(),
                  note,
                },
              ],
            }
          : p
      )
    );
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Clinical Action',
      message: `Added observation note on ${patientId}.`,
      patientId,
    });
    setToast('Observation note added');
  };

  const handleAssignNurse = (patientId: string, nurseId: string) => {
    if (currentUser?.role !== 'admin') return;
    const nurse = staff.find((s) => s.id === nurseId);
    const patient = patients.find((p) => p.id === patientId);
    setPatients((prev) =>
      prev.map((p) => (p.id === patientId ? { ...p, assignedNurseId: nurseId } : p))
    );
    setAlerts((prev) =>
      prev.map((a) =>
        a.patientId === patientId && a.status !== 'Resolved' && a.status !== 'False Alarm'
          ? {
              ...a,
              assignedNurseId: nurseId,
              assignedNurseName: nurse?.name ?? a.assignedNurseName,
            }
          : a
      )
    );
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Administration',
      message: `Assigned ${patient?.name ?? patientId} to ${nurse?.name ?? nurseId}.`,
      patientId,
    });
    setToast(`Assigned to ${nurse?.name ?? 'nurse'}`);
  };

  const handleSavePatientDetails = (
    patientId: string,
    updates: Pick<
      Patient,
      'name' | 'age' | 'sex' | 'ward' | 'bed' | 'diagnosis' | 'assignedNurseId' | 'assignedDoctorId'
    >
  ) => {
    if (currentUser?.role !== 'admin') return;
    const nurse = staff.find((s) => s.id === updates.assignedNurseId);
    setPatients((prev) => prev.map((p) => (p.id === patientId ? { ...p, ...updates } : p)));
    setAlerts((prev) =>
      prev.map((a) =>
        a.patientId === patientId && a.status !== 'Resolved' && a.status !== 'False Alarm'
          ? {
              ...a,
              patientName: updates.name,
              ward: updates.ward,
              bed: updates.bed,
              assignedNurseId: updates.assignedNurseId,
              assignedNurseName: nurse?.name ?? a.assignedNurseName,
              assignedDoctorId: updates.assignedDoctorId,
            }
          : a
      )
    );
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Administration',
      message: `Updated patient details for ${patientId} (${updates.name}, ${updates.ward} Bed ${updates.bed}).`,
      patientId,
    });
    setToast(`Saved details for ${updates.name}`);
  };

  const handleTransferPatient = (
    patientId: string,
    targetWard: WardName,
    targetBed: string,
    nurseId: string,
    doctorId: string,
    reason: string
  ) => {
    if (currentUser?.role !== 'admin') return;
    const patient = patients.find((p) => p.id === patientId);
    if (!patient) return;
    const nurse = staff.find((s) => s.id === nurseId);
    const doctor = staff.find((s) => s.id === doctorId);
    const transferEntry = {
      id: `trf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fromWard: patient.ward,
      fromBed: patient.bed,
      toWard: targetWard,
      toBed: targetBed,
      reason: reason.trim() || `Transferred from ${patient.ward} to ${targetWard}`,
      transferredBy: currentUser.name,
      transferredAtIso: new Date().toISOString(),
      newNurseName: nurse?.name ?? 'Assigned Nurse',
      newDoctorName: doctor?.name ?? 'Assigned Doctor',
    };
    setPatients((prev) =>
      prev.map((p) =>
        p.id === patientId
          ? {
              ...p,
              ward: targetWard,
              bed: targetBed,
              assignedNurseId: nurseId,
              assignedDoctorId: doctorId,
              transferHistory: [...(p.transferHistory ?? []), transferEntry],
            }
          : p
      )
    );
    setAlerts((prev) =>
      prev.map((a) =>
        a.patientId === patientId && a.status !== 'Resolved' && a.status !== 'False Alarm'
          ? {
              ...a,
              ward: targetWard,
              bed: targetBed,
              assignedNurseId: nurseId,
              assignedNurseName: nurse?.name ?? a.assignedNurseName,
              assignedDoctorId: doctorId,
            }
          : a
      )
    );
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Administration',
      message: `Transferred ${patient.name} from ${patient.ward} (${patient.bed}) to ${targetWard} (${targetBed}). Reason: ${transferEntry.reason}. Active alerts rerouted.`,
      patientId,
    });
    setToast(`Transferred to ${targetWard} · Bed ${targetBed}`);
  };

  const handleToggleReadyForDischarge = (patientId: string) => {
    if (!currentUser || (currentUser.role !== 'doctor' && currentUser.role !== 'admin')) return;
    const patient = patients.find((p) => p.id === patientId);
    if (!patient || patient.admissionStatus === 'Discharged') return;
    const nextReady = patient.admissionStatus !== 'Ready for Discharge';
    const nowIso = new Date().toISOString();
    setPatients((prev) =>
      prev.map((p) =>
        p.id === patientId
          ? {
              ...p,
              admissionStatus: nextReady ? 'Ready for Discharge' : 'Admitted',
              readyForDischargeBy: nextReady ? currentUser.name : undefined,
              readyForDischargeAtIso: nextReady ? nowIso : undefined,
            }
          : p
      )
    );
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Clinical Action',
      message: nextReady
        ? `Marked ${patient.name} (${patient.id}) Ready for Discharge pending Admin completion.`
        : `Reverted ${patient.name} (${patient.id}) back to Admitted status.`,
      patientId,
    });
    setToast(
      nextReady
        ? `${patient.name} marked Ready for Discharge`
        : `${patient.name} returned to Admitted`
    );
  };

  const handleCompleteDischarge = (patientId: string, note: string) => {
    if (currentUser?.role !== 'admin') return;
    const patient = patients.find((p) => p.id === patientId);
    if (!patient) return;
    const nowIso = new Date().toISOString();
    setPatients((prev) =>
      prev.map((p) =>
        p.id === patientId
          ? {
              ...p,
              admissionStatus: 'Discharged',
              dischargedAtIso: nowIso,
              dischargedBy: currentUser.name,
              dischargeNote: note || undefined,
            }
          : p
      )
    );
    setAlerts((prev) =>
      prev.map((a) =>
        a.patientId === patientId && a.status !== 'Resolved' && a.status !== 'False Alarm'
          ? {
              ...a,
              status: 'Resolved',
              resolvedAtIso: nowIso,
              resolvedBy: currentUser.name,
              doctorClinicalAction: a.doctorClinicalAction ?? 'Closed upon patient discharge.',
            }
          : a
      )
    );
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Administration',
      message: `Discharged ${patient.name} (${patient.id}) from ${patient.ward}, Bed ${patient.bed}. Bed released.`,
      patientId,
    });
    setToast(`Discharged ${patient.name} — Bed ${patient.bed} released`);
  };

  const handleReadmitPatient = (patientId: string) => {
    if (currentUser?.role !== 'admin') return;
    const patient = patients.find((p) => p.id === patientId);
    if (!patient) return;
    const nowIso = new Date().toISOString();
    setPatients((prev) =>
      prev.map((p) =>
        p.id === patientId
          ? {
              ...p,
              admissionStatus: 'Admitted',
              admittedAtIso: nowIso,
              readyForDischargeBy: undefined,
              readyForDischargeAtIso: undefined,
              dischargedAtIso: undefined,
              dischargedBy: undefined,
              dischargeNote: undefined,
            }
          : p
      )
    );
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Administration',
      message: `Re-admitted ${patient.name} (${patient.id}) to ${patient.ward}, Bed ${patient.bed}.`,
      patientId,
    });
    setToast(`Re-admitted ${patient.name}`);
  };

  const handleToggleOnDuty = (staffId: string) => {
    if (currentUser?.role !== 'admin' && currentUser?.id !== staffId) return;
    const member = staff.find((s) => s.id === staffId);
    if (!member) return;
    const nextDuty = !member.isOnDuty;
    setStaff((prev) => prev.map((s) => (s.id === staffId ? { ...s, isOnDuty: nextDuty } : s)));
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Attendance',
      message: `Set ${member.name} to ${nextDuty ? 'On Duty' : 'Off Duty'}.`,
    });
    setToast(`${member.name} marked ${nextDuty ? 'On Duty' : 'Off Duty'}`);
  };

  const handleRegisterPatient = (patient: Patient) => {
    if (currentUser?.role !== 'admin') return;
    setPatients((prev) => [patient, ...prev]);
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Administration',
      message: `Registered new patient ${patient.id} (${patient.name}) in ${patient.ward}, Bed ${patient.bed}.`,
      patientId: patient.id,
    });
    evaluateAndMaybeAlert(patient, false, true);
    setToast(
      patient.ward === 'ICU'
        ? `Admitted ${patient.name} to ICU · Bed ${patient.bed} — live monitoring active`
        : `Registered ${patient.name} (${patient.id})`
    );
  };

  const handleAddStaff = (member: StaffUser) => {
    if (currentUser?.role !== 'admin') return;
    setStaff((prev) => [...prev, member]);
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Administration',
      message: `Added ${member.role} ${member.name} (${member.staffCode}) to ${member.ward ?? 'hospital staff'}.`,
    });
    setToast(`Added ${member.name}`);
  };

  const handleUpdateStaffWard = (staffId: string, ward: WardName) => {
    if (currentUser?.role !== 'admin') return;
    const member = staff.find((s) => s.id === staffId);
    if (!member) return;
    setStaff((prev) => prev.map((s) => (s.id === staffId ? { ...s, ward } : s)));
    appendActivity({
      actorName: currentUser.name,
      actorRole: currentUser.role,
      category: 'Administration',
      message: `Updated assigned ward for ${member.name} to ${ward}.`,
    });
    setToast(`${member.name} assigned to ${ward}`);
  };

  const handleUpdateSettings = (patch: Partial<CureCueSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const isAlertForNurse = useCallback(
    (a: AlertRecord, user: StaffUser) =>
      user.ward ? a.ward === user.ward || a.assignedNurseId === user.id : a.assignedNurseId === user.id,
    []
  );

  const visibleAlertBadgeCount = useMemo(() => {
    if (!currentUser) return 0;
    return alerts.filter((a) => {
      const isOpen = a.status === 'Active' || a.status === 'Escalated';
      if (!isOpen) return false;
      if (currentUser.role === 'nurse') return isAlertForNurse(a, currentUser);
      return true;
    }).length;
  }, [alerts, currentUser, isAlertForNurse]);

  const pendingAssistBadge = useMemo(
    () => assistanceRequests.filter((r) => r.status === 'Pending').length,
    [assistanceRequests]
  );

  const scopedAlertsForHistory = useMemo(() => {
    if (!currentUser || currentUser.role !== 'nurse') return alerts;
    return alerts.filter((a) => isAlertForNurse(a, currentUser));
  }, [alerts, currentUser, isAlertForNurse]);

  // Immediate emergency pop-up ONLY for Critical alerts (ordinary warnings stay quiet on the dashboard)
  const urgentPopupAlert = useMemo(() => {
    if (!currentUser || ackTarget || docTarget || assistTarget) return null;
    if (currentUser.role === 'nurse') {
      const candidates = alerts
        .filter(
          (a) =>
            a.status === 'Active' &&
            a.severity === 'Critical' &&
            !minimizedAlertIds.includes(a.id) &&
            isAlertForNurse(a, currentUser)
        )
        .sort((a, b) => b.detectedAtIso.localeCompare(a.detectedAtIso));
      return candidates[0] ?? null;
    }
    if (currentUser.role === 'doctor') {
      const candidates = alerts
        .filter(
          (a) =>
            a.status === 'Escalated' &&
            a.severity === 'Critical' &&
            !minimizedAlertIds.includes(a.id) &&
            a.assignedDoctorId === currentUser.id
        )
        .sort((a, b) => b.detectedAtIso.localeCompare(a.detectedAtIso));
      return candidates[0] ?? null;
    }
    return null;
  }, [alerts, currentUser, ackTarget, docTarget, assistTarget, minimizedAlertIds, isAlertForNurse]);

  // Immediate pop-up & alarm for Pending Assistance Requests (nurses & admin)
  const urgentAssistancePopup = useMemo(() => {
    if (!currentUser || urgentPopupAlert || ackTarget || docTarget || assistTarget) return null;
    if (currentUser.role !== 'nurse' && currentUser.role !== 'admin') return null;
    const candidates = assistanceRequests
      .filter((r) => {
        if (r.status !== 'Pending') return false;
        if (minimizedAssistIds.includes(r.id)) return false;
        if (currentUser.role === 'admin') return true;
        if (r.requestedByNurseId === currentUser.id) return false;
        return currentUser.ward ? r.ward === currentUser.ward : true;
      })
      .sort((a, b) => {
        if (a.urgency !== b.urgency) return a.urgency === 'Urgent' ? -1 : 1;
        return b.createdAtIso.localeCompare(a.createdAtIso);
      });
    return candidates[0] ?? null;
  }, [
    assistanceRequests,
    currentUser,
    urgentPopupAlert,
    ackTarget,
    docTarget,
    assistTarget,
    minimizedAssistIds,
  ]);

  // Automatically start/stop buzzing Web Audio alarm ONLY for Critical alerts or pending Assistance Requests
  useEffect(() => {
    const shouldSoundAlarm =
      settings.alarmSoundEnabled &&
      (urgentPopupAlert?.severity === 'Critical' || urgentAssistancePopup !== null);
    if (shouldSoundAlarm) {
      const isUrgentTone =
        urgentPopupAlert?.severity === 'Critical' || urgentAssistancePopup?.urgency === 'Urgent';
      startEmergencyAlarm(isUrgentTone, settings.alarmMaxSeconds);
    } else {
      stopEmergencyAlarm();
    }
    return () => {
      stopEmergencyAlarm();
    };
  }, [urgentPopupAlert, urgentAssistancePopup, settings.alarmSoundEnabled, settings.alarmMaxSeconds]);

  const openPatientProfile = (patientId: string) => {
    setSelectedPatientId(patientId);
    setView('patient');
  };

  const currentLoginTimeIso = useMemo(() => {
    if (!currentUser) return null;
    const active = attendance.find((a) => a.id === activeAttendanceId);
    return active?.loginTimeIso ?? null;
  }, [attendance, activeAttendanceId, currentUser]);

  // Signed-out flow: Landing Page -> Role Login Screen
  if (!currentUser) {
    if (authScreen === 'landing') {
      return (
        <LandingPage
          onSelectRoleLogin={(role) => {
            unlockAudioContext();
            setLoginInitialRole(role);
            setAuthScreen('login');
          }}
        />
      );
    }
    return (
      <LoginScreen
        staff={staff}
        initialRole={loginInitialRole}
        onLogin={handleLogin}
        onBackToLanding={() => setAuthScreen('landing')}
      />
    );
  }

  const navItems: Array<{ id: CureCueView; label: string; icon: typeof Activity; badge?: number; emergencyBadge?: boolean }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'alerts', label: 'Live Alert Centre', icon: Bell, badge: visibleAlertBadgeCount, emergencyBadge: true },
    { id: 'wards', label: 'Wards & Beds', icon: Building2 },
    { id: 'assistance', label: 'Assistance & Escalation', icon: HandHelping, badge: currentUser.role === 'admin' ? pendingAssistBadge : undefined },
    ...(currentUser.role === 'admin'
      ? [{ id: 'attendance' as CureCueView, label: 'Staff & Shifts', icon: Clock }]
      : []),
  ];

  const roleLabel =
    currentUser.role === 'nurse'
      ? 'Nurse'
      : currentUser.role === 'doctor'
      ? 'Doctor'
      : 'Administrator';

  return (
    <div className="min-h-screen flex bg-[#E9E8F8] text-[#1E2A4A]">
      {/* Sidebar */}
      <aside className="hidden lg:flex w-[256px] shrink-0 flex-col bg-white border-r border-[#1E2A4A]/10 sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-[#1E2A4A]/8">
          <div className="w-9 h-9 rounded-xl bg-[#1E2A4A] flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold tracking-tight text-[#1E2A4A] leading-none">
              CureCue
            </div>
            <div className="text-[10px] text-[#465475] mt-1 truncate">
              Detect Early. Alert Instantly.
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = view === item.id || (view === 'patient' && item.id === 'dashboard');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#8DB9F0] text-[#1E2A4A]'
                    : 'text-[#465475] hover:bg-[#E9E8F8] hover:text-[#1E2A4A]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums shrink-0 ${
                      item.emergencyBadge ? 'text-[#C62828]' : 'text-[#1E2A4A]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#1E2A4A]/8 space-y-2.5 text-[11px] text-[#465475]">
          <div className="flex items-start gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[#1E2A4A] shrink-0 mt-0.5" />
            <p className="leading-snug">
              Prototype using simulated vital signs. Not clinically validated for diagnosis or treatment.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-[#1E2A4A] hover:bg-[#FDECEC] hover:text-[#C62828] bg-[#E9E8F8] rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-[#1E2A4A]/10 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setView('dashboard')}
              className="lg:hidden inline-flex items-center gap-1.5 text-sm font-bold text-[#1E2A4A] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Activity className="w-4 h-4" /> CureCue
            </button>
            <span className="hidden sm:inline text-xs font-medium text-[#465475] truncate">
              {roleLabel} Workspace
              {view === 'patient' && ` / ${selectedSnapshot.patient.id}`}
              {view === 'alerts' && ' / Live Alert Centre'}
              {view === 'wards' && ' / Wards & Beds'}
              {view === 'assistance' && ' / Assistance & Escalation'}
              {view === 'attendance' && ' / Staff & Shifts'}
            </span>
          </div>

          <nav className="flex lg:hidden items-center gap-3 text-xs font-semibold text-[#465475] overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`whitespace-nowrap shrink-0 cursor-pointer ${
                  view === item.id ? 'text-[#1E2A4A] underline' : ''
                }`}
              >
                {item.label.split(' ')[0]}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                unlockAudioContext();
                handleUpdateSettings({ alarmSoundEnabled: !settings.alarmSoundEnabled });
              }}
              aria-label={settings.alarmSoundEnabled ? 'Mute alarm sound' : 'Unmute alarm sound'}
              className="p-2 rounded-xl bg-[#E9E8F8] hover:bg-[#DCE8FA] text-[#1E2A4A] cursor-pointer"
              title={settings.alarmSoundEnabled ? 'Alarm sound enabled' : 'Alarm sound muted'}
            >
              {settings.alarmSoundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <div className="hidden md:block text-right text-xs leading-tight">
              <div className="font-bold text-[#1E2A4A]">{currentUser.name}</div>
              <div className="text-[11px] text-[#465475] font-mono">
                {roleLabel} · {currentUser.staffCode}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="lg:hidden p-2 text-[#1E2A4A] bg-[#E9E8F8] rounded-xl cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 lg:px-8 py-6">
          {view === 'dashboard' && currentUser.role === 'nurse' && (
            <NurseDashboard
              currentUser={currentUser}
              snapshots={snapshots}
              alerts={alerts}
              assistanceRequests={assistanceRequests}
              activity={activity}
              settings={settings}
              loginTimeIso={currentLoginTimeIso}
              onSelectPatient={openPatientProfile}
              onAcknowledgeAlert={(a) => setAckTarget(a)}
              onEscalateAlert={handleManualEscalate}
              onRequestAssistance={(patient, alert) => setAssistTarget({ patient, alert })}
            />
          )}

          {view === 'dashboard' && currentUser.role === 'doctor' && (
            <DoctorDashboard
              currentUser={currentUser}
              snapshots={snapshots}
              alerts={alerts}
              onSelectPatient={openPatientProfile}
              onRespondToAlert={(a) => setDocTarget(a)}
              onToggleSelfDuty={() => handleToggleOnDuty(currentUser.id)}
              onToggleReadyForDischarge={handleToggleReadyForDischarge}
            />
          )}

          {view === 'dashboard' && currentUser.role === 'admin' && (
            <AdminDashboard
              staff={staff}
              patients={patients}
              snapshots={snapshots}
              alerts={alerts}
              assistanceRequests={assistanceRequests}
              attendance={attendance}
              activity={activity}
              settings={settings}
              onAssignNurse={handleAssignNurse}
              onToggleOnDuty={handleToggleOnDuty}
              onUpdateSettings={handleUpdateSettings}
              onOpenRegisterPatient={(w = 'General Ward A') => {
                setRegisterDefaultWard(w);
                setRegisterOpen(true);
              }}
              onOpenAddStaff={() => setAddStaffOpen(true)}
              onUpdateStaffWard={handleUpdateStaffWard}
              onEditPatient={(p) => setEditTarget(p)}
              onInjectSpike={handleInjectSpike}
              onToggleLiveFeed={() =>
                handleUpdateSettings({ liveFeedEnabled: !settings.liveFeedEnabled })
              }
              onSelectPatient={openPatientProfile}
              onOpenAssistancePage={() => setView('assistance')}
              onCompleteDischarge={handleCompleteDischarge}
              onReadmitPatient={handleReadmitPatient}
              onOpenWardTransfer={(pid) => {
                setPendingTransferPatientId(pid ?? null);
                setView('wards');
              }}
            />
          )}

          {view === 'patient' && (
            <PatientProfileView
              snapshot={selectedSnapshot}
              alerts={alerts}
              staff={staff}
              currentUser={currentUser}
              settings={settings}
              onBack={() => setView('dashboard')}
              onInjectSpike={handleInjectSpike}
              onAddObservation={handleAddObservation}
              onAcknowledgeAlert={(a) => setAckTarget(a)}
              onRespondToAlert={(a) => setDocTarget(a)}
              onRequestAssistance={(patient, alert) => setAssistTarget({ patient, alert })}
              onToggleReadyForDischarge={handleToggleReadyForDischarge}
              onCompleteDischarge={handleCompleteDischarge}
              onReadmitPatient={handleReadmitPatient}
              onOpenWards={() => setView('wards')}
            />
          )}

          {view === 'alerts' && (
            <AlertsHistoryView
              alerts={scopedAlertsForHistory}
              currentUser={currentUser}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onSelectPatient={openPatientProfile}
              onAcknowledgeAlert={(a) => setAckTarget(a)}
              onEscalateAlert={handleManualEscalate}
              onRespondToAlert={(a) => setDocTarget(a)}
            />
          )}

          {view === 'wards' && (
            <WardManagementView
              snapshots={snapshots}
              staff={staff}
              currentUser={currentUser}
              onSelectPatient={openPatientProfile}
              onTransferPatient={handleTransferPatient}
              initialTransferPatientId={pendingTransferPatientId}
              onClearInitialTransfer={() => setPendingTransferPatientId(null)}
              onOpenRegisterIcu={() => {
                setRegisterDefaultWard('ICU');
                setRegisterOpen(true);
              }}
              onCompleteDischarge={handleCompleteDischarge}
            />
          )}

          {view === 'assistance' && (
            <AssistanceEscalationView
              currentUser={currentUser}
              staff={staff}
              assistanceRequests={assistanceRequests}
              alerts={alerts}
              onAssignSupportStaff={handleAssignSupportStaff}
              onResolveAssistance={handleResolveAssistance}
              onSelectPatient={openPatientProfile}
              onRespondToAlert={(a) => setDocTarget(a)}
            />
          )}

          {view === 'attendance' && currentUser.role === 'admin' && (
            <AttendanceView staff={staff} attendance={attendance} />
          )}
        </main>
      </div>

      {/* Modals */}
      <AcknowledgeAlertModal
        alert={ackTarget}
        onClose={() => setAckTarget(null)}
        onConfirm={handleConfirmAck}
      />

      <DoctorResponseModal
        alert={docTarget}
        onClose={() => setDocTarget(null)}
        onConfirm={handleConfirmDoctorResponse}
      />

      <RegisterPatientModal
        open={registerOpen && currentUser.role === 'admin'}
        staff={staff}
        patients={patients}
        defaultWard={registerDefaultWard}
        onClose={() => setRegisterOpen(false)}
        onRegister={handleRegisterPatient}
      />

      <EditPatientModal
        patient={currentUser.role === 'admin' ? editTarget : null}
        staff={staff}
        patients={patients}
        onClose={() => setEditTarget(null)}
        onSave={handleSavePatientDetails}
      />

      <AddStaffModal
        open={addStaffOpen && currentUser.role === 'admin'}
        existingStaff={staff}
        onClose={() => setAddStaffOpen(false)}
        onAddStaff={handleAddStaff}
      />

      <RequestAssistanceModal
        open={assistTarget !== null}
        patient={assistTarget?.patient ?? null}
        alert={assistTarget?.alert}
        onClose={() => setAssistTarget(null)}
        onSubmit={handleSubmitAssistanceRequest}
      />

      <AlertPopupModal
        alert={urgentPopupAlert}
        recipientRole={currentUser.role}
        snapshot={snapshots.find((s) => s.patient.id === urgentPopupAlert?.patientId)}
        escalationTimeoutSeconds={settings.escalationTimeoutSeconds}
        alarmSoundEnabled={settings.alarmSoundEnabled}
        onToggleAlarmSound={() => {
          unlockAudioContext();
          handleUpdateSettings({ alarmSoundEnabled: !settings.alarmSoundEnabled });
        }}
        onAcknowledge={(a) => {
          stopEmergencyAlarm();
          setMinimizedAlertIds((prev) => (prev.includes(a.id) ? prev : [...prev, a.id]));
          if (currentUser.role === 'doctor') {
            setDocTarget(a);
          } else {
            setAckTarget(a);
          }
        }}
        onRequestAssistance={(a) => {
          const patient = patients.find((p) => p.id === a.patientId);
          if (patient) {
            setMinimizedAlertIds((prev) => (prev.includes(a.id) ? prev : [...prev, a.id]));
            setAssistTarget({ patient, alert: a });
          }
        }}
        onEscalate={(a) => {
          setMinimizedAlertIds((prev) => (prev.includes(a.id) ? prev : [...prev, a.id]));
          handleManualEscalate(a);
        }}
        onReviewPatient={(pid) => {
          stopEmergencyAlarm();
          if (urgentPopupAlert) {
            setMinimizedAlertIds((prev) =>
              prev.includes(urgentPopupAlert.id) ? prev : [...prev, urgentPopupAlert.id]
            );
          }
          openPatientProfile(pid);
        }}
        onMinimize={(alertId) => {
          stopEmergencyAlarm();
          setMinimizedAlertIds((prev) => (prev.includes(alertId) ? prev : [...prev, alertId]));
        }}
      />

      {urgentAssistancePopup && (
        <div
          className="fixed inset-0 z-[68] bg-[#1E2A4A]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="urgent-assist-title"
        >
          <div className="w-full max-w-md bg-white rounded-2xl border-2 border-[#F5B69E] overflow-hidden animate-pop-in animate-assist-ring">
            <div className="px-6 py-4 bg-[#F5B69E] text-[#1E2A4A] flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <HandHelping className="w-6 h-6 shrink-0 mt-0.5 text-[#1E2A4A]" />
                <div>
                  <div className="text-[11px] font-mono font-semibold text-[#1E2A4A]/85">
                    {urgentAssistancePopup.urgency} Assistance Request · Alarm Active
                  </div>
                  <h2 id="urgent-assist-title" className="text-lg font-bold text-[#1E2A4A] leading-tight mt-0.5">
                    Support Requested in {urgentAssistancePopup.ward}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  unlockAudioContext();
                  handleUpdateSettings({ alarmSoundEnabled: !settings.alarmSoundEnabled });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/75 hover:bg-white text-[#1E2A4A] text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                {settings.alarmSoundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                {settings.alarmSoundEnabled ? 'Buzzing' : 'Muted'}
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs text-[#1E2A4A]">
              <div className="pb-3 border-b border-[#1E2A4A]/10">
                <div className="text-base font-bold">{urgentAssistancePopup.patientName}</div>
                <div className="font-mono text-[#465475] mt-0.5">
                  {urgentAssistancePopup.patientId} · {urgentAssistancePopup.ward} · Bed {urgentAssistancePopup.bed}
                </div>
                <div className="text-[#465475] mt-1">
                  Requested by <strong className="text-[#1E2A4A]">{urgentAssistancePopup.requestedByNurseName}</strong>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#FCE5DC]/80 text-[#1E2A4A] leading-relaxed">
                {urgentAssistancePopup.reason}
              </div>
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    stopEmergencyAlarm();
                    setMinimizedAssistIds((prev) =>
                      prev.includes(urgentAssistancePopup.id) ? prev : [...prev, urgentAssistancePopup.id]
                    );
                    setView('assistance');
                  }}
                  className="flex-1 py-2.5 px-4 bg-[#1E2A4A] hover:bg-[#141D35] text-white font-semibold rounded-xl cursor-pointer"
                >
                  Open Assistance & Respond
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopEmergencyAlarm();
                    setMinimizedAssistIds((prev) =>
                      prev.includes(urgentAssistancePopup.id) ? prev : [...prev, urgentAssistancePopup.id]
                    );
                  }}
                  className="py-2.5 px-4 bg-[#E9E8F8] hover:bg-[#DCE8FA] text-[#1E2A4A] font-semibold rounded-xl cursor-pointer"
                >
                  Acknowledge & Silence
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#1E2A4A] text-white text-xs font-semibold rounded-xl shadow-lg animate-pop-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
