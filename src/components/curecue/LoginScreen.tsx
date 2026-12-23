import { useState } from 'react';
import { Activity, ArrowLeft, ShieldCheck } from 'lucide-react';
import { StaffUser, UserRole } from '../../types/curecue';
import { unlockAudioContext } from '../../lib/alarmAudio';

interface LoginScreenProps {
  staff: StaffUser[];
  initialRole?: UserRole;
  onLogin: (user: StaffUser) => void;
  onBackToLanding?: () => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  nurse: 'Nurse',
  doctor: 'Doctor',
  admin: 'Admin',
};

export function LoginScreen({
  staff,
  initialRole = 'nurse',
  onLogin,
  onBackToLanding,
}: LoginScreenProps) {
  const [roleTab, setRoleTab] = useState<UserRole>(initialRole);
  const [username, setUsername] = useState(() => {
    const first = staff.find((s) => s.role === initialRole);
    return first?.username ?? '';
  });
  const [password, setPassword] = useState('password');
  const [error, setError] = useState<string | null>(null);

  const roleAccounts = staff.filter((s) => s.role === roleTab);

  const switchRole = (r: UserRole) => {
    setRoleTab(r);
    setError(null);
    const first = staff.find((s) => s.role === r);
    if (first) {
      setUsername(first.username);
      setPassword('password');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudioContext();
    const matched = staff.find(
      (s) =>
        s.username.toLowerCase() === username.trim().toLowerCase() &&
        s.password === password
    );
    if (!matched) {
      setError('Invalid username or password. Select a quick-fill demo account below.');
      return;
    }
    onLogin(matched);
  };

  return (
    <div className="min-h-screen bg-[#E9E8F8] flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-[980px] mb-4">
        {onBackToLanding && (
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E2A4A] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to CureCue Home
          </button>
        )}
      </div>

      <div className="w-full max-w-[980px] curecue-card overflow-hidden grid grid-cols-1 md:grid-cols-[1.08fr_1fr] animate-fade-up">
        {/* Left Brand Panel (Powder Blue / Dark Navy text rule) */}
        <div className="bg-[#DCE8FA] text-[#1E2A4A] p-8 md:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#1E2A4A] flex items-center justify-center shrink-0">
                <Activity className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-xl font-bold tracking-tight text-[#1E2A4A] leading-none">
                  CureCue
                </div>
                <div className="text-xs text-[#1E2A4A]/75 mt-1">
                  Detect Early. Alert Instantly. Care Better.
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[#1E2A4A] leading-snug">
                Patient Early-Warning & Shift Coordination
              </h1>
              <p className="text-sm text-[#1E2A4A]/80 leading-relaxed">
                Continuous monitoring of five core vital signs with parallel threshold checks, ML deterioration risk analysis, buzzing emergency pop-ups, and automated escalation.
              </p>
            </div>

            <div className="space-y-2.5 text-xs text-[#1E2A4A] pt-2">
              <div className="py-2.5 px-3.5 rounded-xl bg-white/75 flex items-center justify-between gap-2">
                <span className="font-semibold">Nurse Login</span>
                <span className="text-[#465475]">Marks shift attendance & routes ward alerts</span>
              </div>
              <div className="py-2.5 px-3.5 rounded-xl bg-white/75 flex items-center justify-between gap-2">
                <span className="font-semibold">Doctor Login</span>
                <span className="text-[#465475]">Escalated pop-ups & clinical review</span>
              </div>
              <div className="py-2.5 px-3.5 rounded-xl bg-white/75 flex items-center justify-between gap-2">
                <span className="font-semibold">Admin Login</span>
                <span className="text-[#465475]">Patients, wards, staff & assistance dispatch</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#1E2A4A]/10 flex items-start gap-2.5 text-[11px] text-[#1E2A4A]/75">
            <ShieldCheck className="w-4 h-4 text-[#1E2A4A] shrink-0 mt-0.5" />
            <span>
              Browser demonstration using synthetic vital signs. Signing in enables Web Audio emergency alarm delivery for your shift.
            </span>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="p-8 md:p-10 flex flex-col justify-center bg-white">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-[#1E2A4A]">
              {ROLE_LABELS[roleTab]} Sign In
            </h2>
            <p className="text-xs text-[#465475] mt-1">
              Select your role to open your dashboard. Demo password:{' '}
              <span className="font-mono font-semibold text-[#1E2A4A]">password</span>
            </p>
          </div>

          {/* Role Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#E9E8F8] rounded-xl mb-5">
            {(['nurse', 'doctor', 'admin'] as UserRole[]).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => switchRole(role)}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  roleTab === role
                    ? 'bg-[#1E2A4A] text-white shadow-xs'
                    : 'text-[#1E2A4A] hover:bg-white/60'
                }`}
              >
                {ROLE_LABELS[role]}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-username" className="block text-xs font-semibold text-[#1E2A4A] mb-1.5">
                Username
              </label>
              <input
                id="login-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full h-10 px-3 text-sm bg-white border border-[#1E2A4A]/20 rounded-xl text-[#1E2A4A] focus:border-[#1E2A4A] focus:outline-none"
                placeholder="e.g., nurse.maya"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-[#1E2A4A] mb-1.5">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full h-10 px-3 text-sm bg-white border border-[#1E2A4A]/20 rounded-xl text-[#1E2A4A] focus:border-[#1E2A4A] focus:outline-none"
                placeholder="Enter password"
              />
            </div>

            {error && (
              <p className="text-xs text-[#C62828] bg-[#FDECEC] rounded-xl px-3 py-2 font-medium">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full h-11 bg-[#1E2A4A] hover:bg-[#141D35] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Sign In as {ROLE_LABELS[roleTab]}
            </button>
          </form>

          {roleTab === 'nurse' && (
            <p className="text-[11px] text-[#465475] mt-3">
              Signing in as a nurse automatically records your login time as duty attendance and activates ward alert routing.
            </p>
          )}

          {/* Quick-fill accounts */}
          <div className="mt-6 pt-5 border-t border-[#1E2A4A]/10">
            <div className="text-[11px] font-semibold text-[#465475] mb-2">
              Quick-fill {ROLE_LABELS[roleTab]} accounts
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {roleAccounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    setUsername(acc.username);
                    setPassword('password');
                    setError(null);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl bg-[#E9E8F8]/60 hover:bg-[#DCE8FA] transition-colors flex items-center justify-between gap-2 text-xs cursor-pointer"
                >
                  <span className="font-semibold text-[#1E2A4A] truncate">{acc.name}</span>
                  <span className="font-mono text-[11px] text-[#465475] shrink-0">
                    {acc.ward ? acc.ward.replace('General ', '') : acc.staffCode}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
