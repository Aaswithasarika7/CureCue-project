import {
  DEFAULT_SETTINGS,
  INITIAL_ACTIVITY,
  INITIAL_ALERTS,
  INITIAL_ASSISTANCE_REQUESTS,
  INITIAL_ATTENDANCE,
  INITIAL_PATIENTS,
  INITIAL_STAFF,
} from '../data/curecueData';
import {
  ActivityLogEntry,
  AlertRecord,
  AssistanceRequest,
  AttendanceRecord,
  CureCueSettings,
  Patient,
  StaffUser,
} from '../types/curecue';

const STORE_KEYS = {
  staff: 'curecue_staff_v1',
  patients: 'curecue_patients_v1',
  alerts: 'curecue_alerts_v1',
  assistance: 'curecue_assistance_v1',
  attendance: 'curecue_attendance_v1',
  activity: 'curecue_activity_v1',
  settings: 'curecue_settings_v3',
  currentUserId: 'curecue_current_user_v1',
  activeAttendanceId: 'curecue_active_att_v1',
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, val: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
}

export const storage = {
  loadStaff: (): StaffUser[] => {
    const saved = read<StaffUser[]>(STORE_KEYS.staff, INITIAL_STAFF);
    const savedIds = new Set(saved.map((s) => s.id));
    const missing = INITIAL_STAFF.filter((s) => !savedIds.has(s.id));
    if (missing.length > 0) {
      const merged = [...saved, ...missing];
      write(STORE_KEYS.staff, merged);
      return merged;
    }
    return saved;
  },
  saveStaff: (v: StaffUser[]) => write(STORE_KEYS.staff, v),

  loadPatients: (): Patient[] => read(STORE_KEYS.patients, INITIAL_PATIENTS),
  savePatients: (v: Patient[]) => write(STORE_KEYS.patients, v),

  loadAlerts: (): AlertRecord[] => read(STORE_KEYS.alerts, INITIAL_ALERTS),
  saveAlerts: (v: AlertRecord[]) => write(STORE_KEYS.alerts, v),

  loadAssistance: (): AssistanceRequest[] => read(STORE_KEYS.assistance, INITIAL_ASSISTANCE_REQUESTS),
  saveAssistance: (v: AssistanceRequest[]) => write(STORE_KEYS.assistance, v),

  loadAttendance: (): AttendanceRecord[] => read(STORE_KEYS.attendance, INITIAL_ATTENDANCE),
  saveAttendance: (v: AttendanceRecord[]) => write(STORE_KEYS.attendance, v),

  loadActivity: (): ActivityLogEntry[] => read(STORE_KEYS.activity, INITIAL_ACTIVITY),
  saveActivity: (v: ActivityLogEntry[]) => write(STORE_KEYS.activity, v),

  loadSettings: (): CureCueSettings => ({
    ...DEFAULT_SETTINGS,
    ...read<Partial<CureCueSettings>>(STORE_KEYS.settings, DEFAULT_SETTINGS),
  }),
  saveSettings: (v: CureCueSettings) => write(STORE_KEYS.settings, v),

  loadCurrentUserId: (): string | null => read(STORE_KEYS.currentUserId, null),
  saveCurrentUserId: (id: string | null) => write(STORE_KEYS.currentUserId, id),

  loadActiveAttendanceId: (): string | null => read(STORE_KEYS.activeAttendanceId, null),
  saveActiveAttendanceId: (id: string | null) => write(STORE_KEYS.activeAttendanceId, id),

  resetAll: () => {
    try {
      Object.values(STORE_KEYS).forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // ignore
    }
  },
};

export function exportCsvFile(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | undefined | null>>
): void {
  const esc = (v: string | number | undefined | null) =>
    `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
