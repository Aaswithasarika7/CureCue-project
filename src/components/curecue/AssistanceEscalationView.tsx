import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, HandHelping, Users } from 'lucide-react';
import {
  AlertRecord,
  AssistanceRequest,
  StaffUser,
} from '../../types/curecue';

interface AssistanceEscalationViewProps {
  currentUser: StaffUser;
  staff: StaffUser[];
  assistanceRequests: AssistanceRequest[];
  alerts: AlertRecord[];
  onAssignSupportStaff: (requestId: string, helperIds: string[], adminNote: string) => void;
  onResolveAssistance: (requestId: string) => void;
  onSelectPatient: (patientId: string) => void;
  onRespondToAlert: (alert: AlertRecord) => void;
}

export function AssistanceEscalationView({
  currentUser,
  staff,
  assistanceRequests,
  alerts,
  onAssignSupportStaff,
  onResolveAssistance,
  onSelectPatient,
  onRespondToAlert,
}: AssistanceEscalationViewProps) {
  const [selectedRequest, setSelectedRequest] = useState<AssistanceRequest | null>(null);
  const [pickedHelpers, setPickedHelpers] = useState<string[]>([]);
  const [adminNote, setAdminNote] = useState('');

  const availableStaff = useMemo(
    () => staff.filter((s) => (s.role === 'nurse' || s.role === 'doctor') && s.isOnDuty),
    [staff]
  );

  const escalatedAlerts = useMemo(
    () =>
      alerts
        .filter((a) => a.status === 'Escalated')
        .sort((a, b) => b.detectedAtIso.localeCompare(a.detectedAtIso)),
    [alerts]
  );

  const visibleRequests = useMemo(() => {
    if (currentUser.role === 'nurse') {
      return assistanceRequests.filter(
        (r) =>
          r.requestedByNurseId === currentUser.id ||
          (currentUser.ward && r.ward === currentUser.ward)
      );
    }
    return assistanceRequests;
  }, [assistanceRequests, currentUser]);

  const toggleHelper = (id: string) => {
    setPickedHelpers((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="pb-4 border-b border-[#1E2A4A]/10">
        <h1 className="text-2xl font-bold tracking-tight text-[#1E2A4A]">
          Assistance & Escalation Management
        </h1>
        <p className="text-sm text-[#465475] mt-1">
          Track nurse assistance requests, assign additional on-duty staff, and manage doctor escalations.
        </p>
      </div>

      {/* Nurse Assistance Requests */}
      <section className="curecue-card overflow-hidden">
        <div className="px-6 py-4 bg-[#FCE5DC] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1E2A4A] flex items-center gap-2">
            <HandHelping className="w-4 h-4 text-[#1E2A4A]" />
            Nurse Assistance Requests ({visibleRequests.length})
          </h2>
          <span className="text-xs text-[#1E2A4A]/80">
            {visibleRequests.filter((r) => r.status === 'Pending').length} awaiting Admin assignment
          </span>
        </div>

        {visibleRequests.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#465475]">
            No nurse assistance requests have been submitted yet.
          </div>
        ) : (
          <div className="divide-y divide-[#1E2A4A]/10">
            {visibleRequests.map((req) => (
              <div
                key={req.id}
                className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    <span
                      className={`font-bold ${
                        req.urgency === 'Urgent' ? 'text-[#C62828]' : 'text-[#1E2A4A]'
                      }`}
                    >
                      {req.urgency}
                    </span>
                    <span className="text-[#1E2A4A]/30">·</span>
                    <button
                      type="button"
                      onClick={() => onSelectPatient(req.patientId)}
                      className="font-bold text-[#1E2A4A] hover:underline cursor-pointer"
                    >
                      {req.patientName} ({req.patientId})
                    </button>
                    <span className="font-mono text-[#465475]">
                      {req.ward} · Bed {req.bed}
                    </span>
                    <span className="text-[#1E2A4A]/30">·</span>
                    <span className="font-semibold text-[#1E2A4A]">{req.status}</span>
                  </div>
                  <p className="text-xs text-[#465475]">{req.reason}</p>
                  <div className="text-[11px] text-[#64718F] font-mono tabular-nums">
                    Requested by {req.requestedByNurseName} at{' '}
                    {new Date(req.createdAtIso).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                  {req.assignedHelperNames.length > 0 && (
                    <div className="inline-flex items-center gap-1.5 text-xs text-[#1E2A4A] bg-[#DCE8FA] px-3 py-1.5 rounded-xl mt-1">
                      <Users className="w-3.5 h-3.5" />
                      Assigned support: <span className="font-semibold">{req.assignedHelperNames.join(', ')}</span>
                      {req.adminNote && <span className="text-[#1E2A4A]/75">— {req.adminNote}</span>}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {currentUser.role === 'admin' && req.status === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRequest(req);
                        setPickedHelpers([]);
                        setAdminNote('');
                      }}
                      className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl cursor-pointer"
                    >
                      Assign Additional Staff
                    </button>
                  )}
                  {(currentUser.role === 'admin' || currentUser.role === 'nurse') &&
                    req.status === 'Staff Assigned' && (
                      <button
                        type="button"
                        onClick={() => onResolveAssistance(req.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#8DB9F0] hover:bg-[#77A8E8] text-[#1E2A4A] rounded-xl cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Mark Completed
                      </button>
                    )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Escalated Doctor Alerts */}
      <section className="curecue-card overflow-hidden">
        <div className="px-6 py-4 bg-[#FDECEC] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#C62828] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#C62828]" />
            Escalated Emergency Alerts ({escalatedAlerts.length})
          </h2>
          <span className="text-xs text-[#C62828]/80">
            Routed to assigned physician for clinical review
          </span>
        </div>

        {escalatedAlerts.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#465475]">
            No escalated emergency alerts are currently open.
          </div>
        ) : (
          <div className="divide-y divide-[#1E2A4A]/10">
            {escalatedAlerts.map((alert) => (
              <div
                key={alert.id}
                className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#C62828]">Escalated</span>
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
                  <div className="text-xs font-mono text-[#C62828]">
                    {alert.abnormalVitals.join(' · ')}
                  </div>
                  <div className="text-xs text-[#465475]">
                    {alert.escalationReason} · Escalated to{' '}
                    <span className="font-semibold text-[#1E2A4A]">
                      {alert.escalatedToDoctor ?? 'Duty Doctor'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {currentUser.role === 'doctor' && (
                    <button
                      type="button"
                      onClick={() => onRespondToAlert(alert)}
                      className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl cursor-pointer"
                    >
                      Record Clinical Response
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectPatient(alert.patientId)}
                    className="px-3.5 py-2 text-xs font-semibold bg-[#8DB9F0] hover:bg-[#77A8E8] text-[#1E2A4A] rounded-xl cursor-pointer"
                  >
                    Review Patient
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Admin Assign Additional Staff Modal */}
      {selectedRequest && (
        <div
          className="fixed inset-0 z-50 bg-[#1E2A4A]/50 flex items-center justify-center p-4"
          onClick={() => setSelectedRequest(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#DCE8FA]">
              <h2 className="text-base font-bold text-[#1E2A4A]">Assign Available Support Staff</h2>
              <p className="text-xs text-[#1E2A4A]/75 mt-0.5">
                {selectedRequest.patientName} · {selectedRequest.ward} · Bed {selectedRequest.bed}
              </p>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {availableStaff.map((member) => {
                  const isRequester = member.id === selectedRequest.requestedByNurseId;
                  const checked = pickedHelpers.includes(member.id);
                  return (
                    <label
                      key={member.id}
                      className={`flex items-center justify-between gap-3 p-3 rounded-xl cursor-pointer transition-colors ${
                        checked ? 'bg-[#DCE8FA]' : 'bg-[#E9E8F8]/60 hover:bg-[#E9E8F8]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 text-xs">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleHelper(member.id)}
                          className="rounded border-[#1E2A4A]/30"
                        />
                        <div>
                          <div className="font-semibold text-[#1E2A4A]">
                            {member.name} {isRequester ? '(Requesting)' : ''}
                          </div>
                          <div className="text-[11px] text-[#465475] capitalize">
                            {member.role} · {member.ward ?? 'Hospital-wide'}
                          </div>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E2A4A] mb-1">
                  Admin Dispatch Note
                </label>
                <input
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="e.g., Assist with repeat SpO₂ monitoring for 30 mins"
                  className="w-full h-9 px-3 text-xs border border-[#1E2A4A]/20 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  className="px-4 py-2 text-xs font-medium text-[#465475] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={pickedHelpers.length === 0}
                  onClick={() => {
                    onAssignSupportStaff(selectedRequest.id, pickedHelpers, adminNote.trim());
                    setSelectedRequest(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] disabled:opacity-40 text-white rounded-xl cursor-pointer"
                >
                  Assign Selected ({pickedHelpers.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
