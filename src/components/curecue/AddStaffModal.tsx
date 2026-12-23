import { useState } from 'react';
import { X } from 'lucide-react';
import { StaffUser, UserRole, WardName } from '../../types/curecue';
import { WARDS } from '../../data/curecueData';

interface AddStaffModalProps {
  open: boolean;
  existingStaff: StaffUser[];
  onClose: () => void;
  onAddStaff: (member: StaffUser) => void;
}

export function AddStaffModal({ open, existingStaff, onClose, onAddStaff }: AddStaffModalProps) {
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('nurse');
  const [title, setTitle] = useState('Ward Nurse');
  const [username, setUsername] = useState('');
  const [ward, setWard] = useState<WardName>('General Ward A');
  const [isOnDuty, setIsOnDuty] = useState(true);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !username.trim()) {
      setError('Full name and username are required.');
      return;
    }
    const cleanUser = username.trim().toLowerCase();
    if (existingStaff.some((s) => s.username.toLowerCase() === cleanUser)) {
      setError('That username is already registered.');
      return;
    }
    const count = existingStaff.filter((s) => s.role === role).length + 1;
    const prefix = role === 'nurse' ? 'RN' : role === 'doctor' ? 'MD' : 'ADM';
    const member: StaffUser = {
      id: `${role}-${Date.now()}`,
      username: cleanUser,
      password: 'password',
      name: name.trim(),
      role,
      title: title.trim() || (role === 'nurse' ? 'Ward Nurse' : role === 'doctor' ? 'Attending Physician' : 'Admin'),
      staffCode: `${prefix}-${2200 + count}`,
      ward: role === 'admin' ? undefined : ward,
      isOnDuty,
    };
    onAddStaff(member);
    setName('');
    setUsername('');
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
        className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#DCE8FA] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#1E2A4A]">Add Nurse or Doctor</h2>
            <p className="text-xs text-[#1E2A4A]/75 mt-0.5">
              Demo password defaults to <span className="font-mono font-semibold">password</span>.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-[#1E2A4A] hover:bg-white/50 rounded-lg cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Role</label>
              <select
                value={role}
                onChange={(e) => {
                  const r = e.target.value as UserRole;
                  setRole(r);
                  setTitle(r === 'nurse' ? 'Ward Nurse' : r === 'doctor' ? 'Attending Physician' : 'Hospital Admin');
                }}
                className="mt-1 w-full h-9 px-3 text-xs bg-white border border-[#1E2A4A]/20 rounded-xl"
              >
                <option value="nurse">Nurse</option>
                <option value="doctor">Doctor</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Assigned Ward</label>
              <select
                value={ward}
                onChange={(e) => setWard(e.target.value as WardName)}
                className="mt-1 w-full h-9 px-3 text-xs bg-white border border-[#1E2A4A]/20 rounded-xl"
              >
                {WARDS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#1E2A4A]">Full Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={role === 'nurse' ? 'e.g., Priya Sharma, RN' : 'e.g., Dr. Rohan Verma'}
              className="mt-1 w-full h-9 px-3 text-xs border border-[#1E2A4A]/20 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Login Username</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={role === 'nurse' ? 'nurse.priya' : 'dr.verma'}
                className="mt-1 w-full h-9 px-3 text-xs font-mono border border-[#1E2A4A]/20 rounded-xl"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#1E2A4A]">Title</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full h-9 px-3 text-xs border border-[#1E2A4A]/20 rounded-xl"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-[#465475] cursor-pointer">
            <input
              type="checkbox"
              checked={isOnDuty}
              onChange={(e) => setIsOnDuty(e.target.checked)}
              className="rounded border-[#1E2A4A]/30"
            />
            Mark immediately On Duty for assigned ward
          </label>

          {error && <p className="text-xs text-[#C62828] font-medium">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-medium text-[#465475] cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl cursor-pointer"
            >
              Add Staff Member
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
