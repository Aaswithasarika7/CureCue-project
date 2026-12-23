import { X } from 'lucide-react';
import { STAFF_PRESETS } from '../lib/storage';
import { StaffSession } from '../types/clinical';

interface StaffSessionModalProps {
  open: boolean;
  currentSession: StaffSession;
  onSelectSession: (session: StaffSession) => void;
  onClose: () => void;
}

export function StaffSessionModal({
  open,
  currentSession,
  onSelectSession,
  onClose,
}: StaffSessionModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-[#DDE2EA] rounded-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E6EAF0] flex items-center justify-between gap-4">
          <div>
            <h2 id="staff-modal-title" className="text-base font-semibold text-[#0F172A]">
              Staff Session & Role Permissions
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Local prototype session controlling review and entry permissions.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close staff modal"
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded hover:bg-[#F1F4F8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2">
          {STAFF_PRESETS.map((preset) => {
            const active = preset.staffId === currentSession.staffId;
            return (
              <button
                key={preset.staffId}
                type="button"
                onClick={() => {
                  onSelectSession(preset);
                  onClose();
                }}
                className={`w-full text-left px-4 py-3 rounded-md border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1D4ED8] bg-blue-50/50'
                    : 'border-[#DDE2EA] hover:border-[#94A3B8] hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-[#0F172A]">{preset.name}</span>
                  <span className="font-mono text-[11px] text-[#64748B]">{preset.staffId}</span>
                </div>
                <div className="mt-0.5 text-xs text-[#475569]">
                  {preset.role}
                  <span className="mx-1.5 text-[#CBD5E1]">·</span>
                  {preset.canReviewAlerts ? 'Can review alerts & log vitals' : 'Read-only evaluation & audit'}
                </div>
              </button>
            );
          })}
        </div>

        <div className="px-5 py-3 bg-[#F8FAFC] border-t border-[#E6EAF0] text-[11px] text-[#64748B]">
          Role switching is simulated locally for prototype demonstration and stored in this browser only.
        </div>
      </div>
    </div>
  );
}
