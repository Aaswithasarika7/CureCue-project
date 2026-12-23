import { Download } from 'lucide-react';
import { AttendanceRecord, StaffUser } from '../../types/curecue';
import { WARDS } from '../../data/curecueData';
import { exportCsvFile } from '../../lib/curecueStorage';

interface AttendanceViewProps {
  staff: StaffUser[];
  attendance: AttendanceRecord[];
}

function formatDuration(loginIso: string, logoutIso: string | null): string {
  const start = new Date(loginIso).getTime();
  const end = logoutIso ? new Date(logoutIso).getTime() : Date.now();
  const mins = Math.max(1, Math.round((end - start) / 60_000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function AttendanceView({ staff, attendance }: AttendanceViewProps) {
  const nurses = staff.filter((s) => s.role === 'nurse');
  const doctors = staff.filter((s) => s.role === 'doctor');

  const handleExport = () => {
    exportCsvFile(
      'curecue-staff-attendance.csv',
      ['staff_id', 'name', 'role', 'ward', 'login_time', 'logout_time', 'status', 'duration'],
      attendance.map((a) => [
        a.staffId,
        a.staffName,
        a.role,
        a.ward,
        a.loginTimeIso,
        a.logoutTimeIso ?? '',
        a.status,
        formatDuration(a.loginTimeIso, a.logoutTimeIso),
      ])
    );
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#1E2A4A]/10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1E2A4A]">
            Staff, Shifts & Attendance
          </h1>
          <p className="text-sm text-[#465475] mt-1">
            Tracks nurse and doctor login/logout timestamps and shift availability so alerts never route to off-duty staff.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1E2A4A] hover:bg-[#141D35] text-white rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> Export Attendance CSV
        </button>
      </div>

      {/* Ward-by-Ward On-Duty Coverage */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {WARDS.map((ward) => {
          const onDutyNurses = nurses.filter((n) => n.ward === ward && n.isOnDuty);
          const onDutyDocs = doctors.filter((d) => d.ward === ward && d.isOnDuty);
          return (
            <div
              key={ward}
              className={`curecue-card p-5 space-y-2.5 ${
                onDutyNurses.length === 0 ? 'bg-[#FCE5DC]' : 'bg-white'
              }`}
            >
              <div className="text-sm font-bold text-[#1E2A4A]">{ward}</div>
              {onDutyNurses.length > 0 ? (
                onDutyNurses.map((n) => (
                  <div key={n.id} className="text-xs">
                    <div className="font-semibold text-[#1E2A4A]">{n.name}</div>
                    <div className="text-[11px] text-[#465475] font-mono">
                      Nurse On Duty · {n.staffCode}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-xs text-[#C62828] font-semibold">
                  No nurse clocked in — alerts escalate to doctor
                </div>
              )}
              {onDutyDocs.length > 0 && (
                <div className="pt-2 border-t border-[#1E2A4A]/10 text-[11px] text-[#465475]">
                  Doctor: <span className="font-semibold text-[#1E2A4A]">{onDutyDocs.map((d) => d.name).join(', ')}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Attendance Log Table */}
      <section className="curecue-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1E2A4A]/10">
          <h2 className="text-sm font-bold text-[#1E2A4A]">
            Shift Login & Logout Records ({attendance.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[700px]">
            <thead>
              <tr className="bg-[#E9E8F8]/55 border-b border-[#1E2A4A]/10 text-[11px] font-semibold text-[#465475]">
                <th className="py-3 px-6">Staff Member</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Ward</th>
                <th className="py-3 px-3">Login Time</th>
                <th className="py-3 px-3">Logout Time</th>
                <th className="py-3 px-3 text-right">Duration</th>
                <th className="py-3 px-6 text-right">Shift Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2A4A]/8">
              {[...attendance]
                .sort((a, b) => b.loginTimeIso.localeCompare(a.loginTimeIso))
                .map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#E9E8F8]/35">
                    <td className="py-3 px-6 font-bold text-[#1E2A4A]">{rec.staffName}</td>
                    <td className="py-3 px-3 capitalize text-[#465475]">{rec.role}</td>
                    <td className="py-3 px-3 text-[#465475]">{rec.ward}</td>
                    <td className="py-3 px-3 font-mono tabular-nums text-[#465475]">
                      {new Date(rec.loginTimeIso).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-[#465475]">
                      {rec.logoutTimeIso
                        ? new Date(rec.logoutTimeIso).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#1E2A4A]">
                      {formatDuration(rec.loginTimeIso, rec.logoutTimeIso)}
                    </td>
                    <td className="py-3 px-6 text-right">
                      <span
                        className={
                          rec.status === 'On Duty'
                            ? 'text-[#1E2A4A] font-bold'
                            : 'text-[#64718F]'
                        }
                      >
                        {rec.status}
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
