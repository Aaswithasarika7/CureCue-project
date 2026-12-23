import { DEFAULT_POLICY } from '../data/physionetCohort';
import {
  AlertPolicy,
  AuditLogEntry,
  PatientReviewState,
  StaffSession,
  VitalObservation,
} from '../types/clinical';

const KEYS = {
  reviews: 'wardline_ews_reviews_v1',
  audit: 'wardline_ews_audit_v1',
  extraObs: 'wardline_ews_extra_obs_v1',
  policy: 'wardline_ews_policy_v1',
  staff: 'wardline_ews_staff_v1',
};

export const DEFAULT_STAFF_SESSION: StaffSession = {
  name: 'Dr. Elena Brooks',
  role: 'Attending Physician (MD)',
  staffId: 'MD-4182',
  canReviewAlerts: true,
  canLogObservations: true,
};

export const STAFF_PRESETS: StaffSession[] = [
  DEFAULT_STAFF_SESSION,
  {
    name: 'Hannah Reid',
    role: 'Charge Nurse (RN)',
    staffId: 'RN-2094',
    canReviewAlerts: true,
    canLogObservations: true,
  },
  {
    name: 'Marcus Chen',
    role: 'Rapid Response (RRT)',
    staffId: 'RRT-1108',
    canReviewAlerts: true,
    canLogObservations: true,
  },
  {
    name: 'Priya Nair',
    role: 'Quality Auditor',
    staffId: 'QA-0327',
    canReviewAlerts: false,
    canLogObservations: false,
  },
];

// Initial seed review state so reviewers see a realistic shift handoff immediately
const SEED_REVIEWS: Record<string, PatientReviewState> = {
  'pt-06': {
    status: 'False Alarm',
    lastUpdatedIso: '2026-12-22T04:50:00.000Z',
    reviewerName: 'Hannah Reid',
    reviewerRole: 'Charge Nurse (RN)',
    falseAlarmReason: 'Sensor detachment',
    latestNote: 'Single SpO2 reading of 85% traced to displaced finger probe. Verified 97% on repositioning; patient comfortable at rest.',
  },
  'pt-11': {
    status: 'Resolved',
    lastUpdatedIso: '2026-12-22T03:20:00.000Z',
    reviewerName: 'Dr. Elena Brooks',
    reviewerRole: 'Attending Physician (MD)',
    latestNote: 'Reviewed after step-down observation period. Subsequent vital trends stabilised into low-risk range.',
  },
};

const SEED_AUDIT: AuditLogEntry[] = [
  {
    id: 'aud-seed-1',
    timestampIso: '2026-12-22T04:50:00.000Z',
    patientId: 'pt-06',
    caseCode: 'PN-S1455',
    bed: 'W4-09',
    staffName: 'Hannah Reid',
    staffRole: 'Charge Nurse (RN)',
    actionType: 'Marked False Alarm',
    statusAfter: 'False Alarm',
    reason: 'Sensor detachment',
    note: 'Single SpO2 reading of 85% traced to displaced finger probe. Verified 97% on repositioning.',
    scoreSnapshot: 3,
    policySnapshot: 'NEWS2 ≥5 · Persist 2 · LOCF 6h',
  },
  {
    id: 'aud-seed-2',
    timestampIso: '2026-12-22T03:20:00.000Z',
    patientId: 'pt-11',
    caseCode: 'PN-S1812',
    bed: 'S2-02',
    staffName: 'Dr. Elena Brooks',
    staffRole: 'Attending Physician (MD)',
    actionType: 'Marked Resolved',
    statusAfter: 'Resolved',
    note: 'Reviewed after step-down observation period. Vital trends stabilised into low-risk band.',
    scoreSnapshot: 0,
    policySnapshot: 'NEWS2 ≥5 · Persist 2 · LOCF 6h',
  },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}

export function loadReviews(): Record<string, PatientReviewState> {
  return safeRead<Record<string, PatientReviewState>>(KEYS.reviews, SEED_REVIEWS);
}

export function saveReviews(reviews: Record<string, PatientReviewState>): void {
  safeWrite(KEYS.reviews, reviews);
}

export function loadAuditLog(): AuditLogEntry[] {
  return safeRead<AuditLogEntry[]>(KEYS.audit, SEED_AUDIT);
}

export function saveAuditLog(entries: AuditLogEntry[]): void {
  safeWrite(KEYS.audit, entries);
}

export function loadExtraObservations(): Record<string, VitalObservation[]> {
  return safeRead<Record<string, VitalObservation[]>>(KEYS.extraObs, {});
}

export function saveExtraObservations(data: Record<string, VitalObservation[]>): void {
  safeWrite(KEYS.extraObs, data);
}

export function loadPolicy(): AlertPolicy {
  return { ...DEFAULT_POLICY, ...safeRead<Partial<AlertPolicy>>(KEYS.policy, DEFAULT_POLICY) };
}

export function savePolicy(policy: AlertPolicy): void {
  safeWrite(KEYS.policy, policy);
}

export function loadStaffSession(): StaffSession {
  return safeRead<StaffSession>(KEYS.staff, DEFAULT_STAFF_SESSION);
}

export function saveStaffSession(session: StaffSession): void {
  safeWrite(KEYS.staff, session);
}

export function clearLocalPrototypeData(): void {
  try {
    Object.values(KEYS).forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
