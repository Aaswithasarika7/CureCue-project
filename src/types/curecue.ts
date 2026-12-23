export type UserRole = 'nurse' | 'doctor' | 'admin';

export type RiskLevel = 'Stable' | 'Warning' | 'High Risk' | 'Critical';

export type AlertSeverity = 'Warning' | 'Critical';

export type AlertSource = 'Rule-Based Emergency' | 'ML Risk Model' | 'Both Parallel Paths';

export type AlertLifecycleStatus =
  | 'Active'
  | 'Acknowledged'
  | 'Escalated'
  | 'Resolved'
  | 'False Alarm';

export type MissingDataStrategy = 'locf' | 'strict' | 'baseline';

export type WardName =
  | 'General Ward A'
  | 'Cardiology 3B'
  | 'Pulmonary 2A'
  | 'Surgical Step-Down'
  | 'ICU';

export type AdmissionStatus = 'Admitted' | 'Ready for Discharge' | 'Discharged';

export interface TransferRecord {
  id: string;
  fromWard: WardName;
  fromBed: string;
  toWard: WardName;
  toBed: string;
  reason: string;
  transferredBy: string;
  transferredAtIso: string;
  newNurseName: string;
  newDoctorName: string;
}

export interface StaffUser {
  id: string;
  username: string;
  password: string; // Demo credential only
  name: string;
  role: UserRole;
  title: string;
  staffCode: string;
  ward?: WardName;
  isOnDuty: boolean;
}

export interface AttendanceRecord {
  id: string;
  staffId: string;
  staffName: string;
  role: UserRole;
  ward: string;
  loginTimeIso: string;
  logoutTimeIso: string | null;
  status: 'On Duty' | 'Completed';
}

export interface VitalReading {
  id: string;
  timestampIso: string;
  label: string;
  hr: number | null;
  spo2: number | null;
  bpSys: number | null;
  bpDia: number | null;
  temp: number | null;
  rr: number | null;
  bloodSugar?: number | null; // Blood Sugar (mg/dL) for observation completeness
  source: 'Simulated Monitor' | 'Manual Entry' | 'Spike Simulation';
  note?: string;
}

export interface ResolvedVitals {
  raw: VitalReading;
  hr: { value: number | null; mode: 'observed' | 'carried' | 'baseline' | 'missing'; ageMin: number };
  spo2: { value: number | null; mode: 'observed' | 'carried' | 'baseline' | 'missing'; ageMin: number };
  bpSys: { value: number | null; mode: 'observed' | 'carried' | 'baseline' | 'missing'; ageMin: number };
  bpDia: { value: number | null; mode: 'observed' | 'carried' | 'baseline' | 'missing'; ageMin: number };
  temp: { value: number | null; mode: 'observed' | 'carried' | 'baseline' | 'missing'; ageMin: number };
  rr: { value: number | null; mode: 'observed' | 'carried' | 'baseline' | 'missing'; ageMin: number };
  observedCount: number;
  missingKeys: string[];
  carriedKeys: string[];
}

export interface ThresholdFlag {
  parameter: string;
  valueDisplay: string;
  thresholdRule: string;
  severity: AlertSeverity;
}

export interface RuleDetectionResult {
  triggered: boolean;
  highestSeverity: AlertSeverity | null;
  flags: ThresholdFlag[];
  summary: string;
}

export interface FeatureContribution {
  feature: string;
  valueDisplay: string;
  weight: number;
  direction: 'elevates_risk' | 'normal';
  detail: string;
}

export interface MlPredictionResult {
  riskProbability: number;
  predictedRisk: RiskLevel;
  confidencePct: number;
  treeVotes: number;
  totalTrees: number;
  contributions: FeatureContribution[];
  modelLabel: string;
  timestampIso: string;
}

export interface RiskHistoryPoint {
  timestampIso: string;
  label: string;
  riskProbability: number;
  riskLevel: RiskLevel;
  ruleTriggered: boolean;
}

export interface ClinicalObservationNote {
  id: string;
  patientId: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  timestampIso: string;
  note: string;
}

export interface Patient {
  id: string;
  name: string;
  age: number;
  sex: 'F' | 'M';
  ward: WardName;
  bed: string;
  diagnosis: string;
  assignedNurseId: string;
  assignedDoctorId: string;
  hasGroundTruthEvent: boolean;
  eventNote?: string;
  admissionStatus?: AdmissionStatus;
  admittedAtIso?: string;
  readyForDischargeBy?: string;
  readyForDischargeAtIso?: string;
  dischargedAtIso?: string;
  dischargedBy?: string;
  dischargeNote?: string;
  transferHistory?: TransferRecord[];
  vitalsHistory: VitalReading[];
  observations: ClinicalObservationNote[];
}

export interface AlertRecord {
  id: string;
  patientId: string;
  patientName: string;
  ward: WardName;
  bed: string;
  assignedNurseId: string;
  assignedNurseName: string;
  assignedDoctorId: string;
  severity: AlertSeverity;
  source: AlertSource;
  abnormalVitals: string[];
  summary: string;
  riskScore: number;
  detectedAtIso: string;
  status: AlertLifecycleStatus;
  acknowledgedAtIso?: string;
  acknowledgedBy?: string;
  nurseActionNote?: string;
  escalatedAtIso?: string;
  escalatedToDoctor?: string;
  escalationReason?: string;
  doctorResponseAtIso?: string;
  doctorName?: string;
  doctorClinicalAction?: string;
  resolvedAtIso?: string;
  resolvedBy?: string;
  falseAlarmCategory?: string;
}

export interface AssistanceRequest {
  id: string;
  alertId?: string;
  patientId: string;
  patientName: string;
  ward: WardName;
  bed: string;
  requestedByNurseId: string;
  requestedByNurseName: string;
  reason: string;
  urgency: 'Urgent' | 'Routine';
  status: 'Pending' | 'Staff Assigned' | 'Resolved';
  assignedHelperIds: string[];
  assignedHelperNames: string[];
  adminNote?: string;
  createdAtIso: string;
  resolvedAtIso?: string;
}

export interface ActivityLogEntry {
  id: string;
  timestampIso: string;
  actorName: string;
  actorRole: UserRole | 'system';
  category:
    | 'Attendance'
    | 'Alert'
    | 'Escalation'
    | 'Assistance'
    | 'Clinical Action'
    | 'Vitals'
    | 'Administration'
    | 'Settings';
  message: string;
  patientId?: string;
}

export interface CureCueSettings {
  escalationTimeoutSeconds: number;
  missingDataStrategy: MissingDataStrategy;
  mlAlertThreshold: number;
  persistenceReadings: 1 | 2 | 3;
  liveFeedEnabled: boolean;
  liveFeedIntervalSeconds: number;
  alarmSoundEnabled: boolean;
  alarmMaxSeconds: number;
}

export interface PatientSnapshot {
  patient: Patient;
  resolvedTimeline: ResolvedVitals[];
  latestResolved: ResolvedVitals;
  ruleResult: RuleDetectionResult;
  mlResult: MlPredictionResult;
  combinedRisk: RiskLevel;
  riskHistory: RiskHistoryPoint[];
  completenessPct: number;
  missingObservations: string[]; // Latest missing required observations (HR, SpO₂, BP, Temp, RR, Blood Sugar)
  lastUpdatedIso: string;
}

export type CureCueView =
  | 'dashboard'
  | 'patient'
  | 'alerts'
  | 'wards'
  | 'assistance'
  | 'attendance';
