import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  HandHelping,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AlertRecord, PatientSnapshot, UserRole } from '../../types/curecue';
import { testEmergencyAlarm } from '../../lib/alarmAudio';

interface AlertPopupModalProps {
  alert: AlertRecord | null;
  recipientRole: UserRole;
  snapshot: PatientSnapshot | undefined;
  escalationTimeoutSeconds: number;
  alarmSoundEnabled: boolean;
  onToggleAlarmSound: () => void;
  onAcknowledge: (alert: AlertRecord) => void;
  onRequestAssistance?: (alert: AlertRecord) => void;
  onEscalate: (alert: AlertRecord) => void;
  onReviewPatient: (patientId: string) => void;
  onMinimize: (alertId: string) => void;
}

export function AlertPopupModal({
  alert,
  recipientRole,
  snapshot,
  escalationTimeoutSeconds,
  alarmSoundEnabled,
  onToggleAlarmSound,
  onAcknowledge,
  onRequestAssistance,
  onEscalate,
  onReviewPatient,
  onMinimize,
}: AlertPopupModalProps) {
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    if (!alert) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [alert]);

  if (!alert) return null;

  const isCritical = alert.severity === 'Critical';
  const elapsedSec = Math.max(
    0,
    Math.floor((nowMs - new Date(alert.detectedAtIso).getTime()) / 1000)
  );
  const remainingSec = Math.max(0, escalationTimeoutSeconds - elapsedSec);
  const priorityLabel = isCritical ? 'High Priority · Critical' : 'Medium Priority · Warning';
  const isDoctorPopup = recipientRole === 'doctor';

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#1E2A4A]/65 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="urgent-alert-title"
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl border-2 border-[#C62828] overflow-hidden animate-pop-in animate-emergency-ring"
      >
        {/* High-contrast Emergency Red Header (Emergency indicators only) */}
        <div className="px-6 py-4 bg-[#C62828] text-white flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" />
            <div>
              <div className="text-[11px] font-mono font-semibold tracking-wide text-white/90">
                {priorityLabel} · {isDoctorPopup ? 'Escalated Emergency' : 'Immediate Ward Alert'}
              </div>
              <h2 id="urgent-alert-title" className="text-lg font-bold text-white leading-tight mt-0.5">
                {alert.severity} Patient Deterioration Detected
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleAlarmSound}
            title={alarmSoundEnabled ? 'Silence buzzing alarm' : 'Unmute buzzing alarm'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {alarmSoundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {alarmSoundEnabled ? 'Buzzing' : 'Muted'}
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#1E2A4A]/10">
            <div>
              <div className="text-lg font-bold text-[#1E2A4A]">{alert.patientName}</div>
              <div className="text-xs font-mono text-[#465475] mt-0.5">
                {alert.patientId} · {alert.ward} · Bed {alert.bed}
              </div>
              {snapshot && (
                <div className="text-xs text-[#64718F] mt-0.5">
                  {snapshot.patient.age}y {snapshot.patient.sex} · {snapshot.patient.diagnosis}
                </div>
              )}
            </div>
            <div className="text-right">
              <div className="text-[11px] text-[#465475]">ML Risk Score</div>
              <div className="text-2xl font-mono font-bold tabular-nums text-[#C62828]">
                {alert.riskScore}%
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#1E2A4A]">
              Abnormal Vital Signs & Detection Factors
            </div>
            <div className="p-3 rounded-xl bg-[#FDECEC] font-mono text-xs font-medium text-[#C62828]">
              {alert.abnormalVitals.join(' · ')}
            </div>
            <div className="text-xs text-[#465475]">
              {isDoctorPopup && alert.escalationReason
                ? alert.escalationReason
                : alert.summary}{' '}
              <span className="text-[#64718F]">({alert.source})</span>
            </div>
          </div>

          {/* Countdown & Alarm Sound Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#E9E8F8] text-xs font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-[#1E2A4A]">
              <Clock className="w-3.5 h-3.5 text-[#C62828]" />
              {new Date(alert.detectedAtIso).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
            {!isDoctorPopup && alert.status === 'Active' ? (
              <span className="text-[#C62828] font-bold">
                Auto-escalates in {remainingSec}s
              </span>
            ) : (
              <button
                type="button"
                onClick={testEmergencyAlarm}
                className="font-sans text-[11px] font-semibold text-[#1E2A4A] underline cursor-pointer"
              >
                Test Alarm Buzz
              </button>
            )}
          </div>

          <div className="flex items-start gap-2 text-[11px] text-[#465475]">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#1E2A4A]" />
            <span>
              The buzzing alarm repeats until acknowledged (subject to safety limit). In production, browser alarms must be paired with hospital device-level notifications.
            </span>
          </div>

          {/* Primary Actions */}
          <div className="pt-1 flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => onAcknowledge(alert)}
              className="flex-1 py-2.5 px-4 bg-[#1E2A4A] hover:bg-[#141D35] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {isDoctorPopup ? 'Record Clinical Response' : 'Acknowledge & Silence Alarm'}
            </button>
            <button
              type="button"
              onClick={() => onReviewPatient(alert.patientId)}
              className="py-2.5 px-4 bg-[#8DB9F0] hover:bg-[#77A8E8] text-[#1E2A4A] text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Review Patient
            </button>
          </div>

          {/* Secondary Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              {!isDoctorPopup && onRequestAssistance && (
                <button
                  type="button"
                  onClick={() => onRequestAssistance(alert)}
                  className="inline-flex items-center gap-1.5 py-2 px-3 bg-[#F5B69E] hover:bg-[#EFA284] text-[#1E2A4A] text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  <HandHelping className="w-3.5 h-3.5" /> Request Assistance
                </button>
              )}
              {!isDoctorPopup && (
                <button
                  type="button"
                  onClick={() => onEscalate(alert)}
                  className="py-2 px-3 bg-[#FDECEC] hover:bg-[#FBD7D7] text-[#C62828] text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Escalate to Doctor
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => onMinimize(alert.id)}
              className="text-[11px] font-medium text-[#465475] hover:text-[#1E2A4A] cursor-pointer"
            >
              Minimize (silence temporarily)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
