import { useState } from 'react';
import { HandHelping, X } from 'lucide-react';
import { AlertRecord, Patient } from '../../types/curecue';

interface RequestAssistanceModalProps {
  open: boolean;
  patient: Patient | null;
  alert?: AlertRecord | null;
  onClose: () => void;
  onSubmit: (payload: {
    patient: Patient;
    alertId?: string;
    urgency: 'Urgent' | 'Routine';
    reason: string;
  }) => void;
}

export function RequestAssistanceModal({
  open,
  patient,
  alert,
  onClose,
  onSubmit,
}: RequestAssistanceModalProps) {
  const [urgency, setUrgency] = useState<'Urgent' | 'Routine'>('Urgent');
  const [reason, setReason] = useState(
    'Need an additional on-duty nurse at the bedside for repeat vital verification and continuous monitoring.'
  );

  if (!open || !patient) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    onSubmit({
      patient,
      alertId: alert?.id,
      urgency,
      reason: reason.trim(),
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
        className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#FCE5DC] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <HandHelping className="w-5 h-5 text-[#1E2A4A]" />
            <div>
              <h2 className="text-base font-bold text-[#1E2A4A]">Request Additional Assistance</h2>
              <p className="text-xs text-[#1E2A4A]/75">
                Sent immediately to Admin to assign available staff
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#1E2A4A] hover:bg-white/50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3 rounded-xl bg-[#E9E8F8] text-xs">
            <div className="font-bold text-[#1E2A4A]">
              {patient.name} ({patient.id})
            </div>
            <div className="text-[#465475] font-mono mt-0.5">
              {patient.ward} · Bed {patient.bed}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E2A4A] mb-1.5">Urgency</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setUrgency('Urgent')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  urgency === 'Urgent'
                    ? 'bg-[#C62828] text-white'
                    : 'bg-[#E9E8F8] text-[#1E2A4A]'
                }`}
              >
                Urgent Support
              </button>
              <button
                type="button"
                onClick={() => setUrgency('Routine')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  urgency === 'Routine'
                    ? 'bg-[#8DB9F0] text-[#1E2A4A]'
                    : 'bg-[#E9E8F8] text-[#1E2A4A]'
                }`}
              >
                Routine Help
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="asst-reason" className="block text-xs font-semibold text-[#1E2A4A] mb-1.5">
              What assistance is needed?
            </label>
            <textarea
              id="asst-reason"
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full p-3 text-xs border border-[#1E2A4A]/20 rounded-xl text-[#1E2A4A] focus:border-[#1E2A4A] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#465475] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl cursor-pointer"
            >
              Send Request to Admin
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
