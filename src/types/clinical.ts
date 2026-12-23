export type AcvpuLevel = 'A' | 'C' | 'V' | 'P' | 'U';

export type Spo2Scale = 1 | 2;

export type MissingDataPolicy = 'locf' | 'strict' | 'median';

export type RiskTier = 'Low' | 'Low-Medium' | 'Medium' | 'High';

export type ReviewStatus =
  | 'Unreviewed'
  | 'Acknowledged'
  | 'Bedside Review Active'
  | 'Escalated'
  | 'Resolved'
  | 'False Alarm';

export type FalseAlarmReason =
  | 'Motion artifact'
  | 'Sensor detachment'
  | 'Post-procedure expected'
  | 'Chronic baseline'
  | 'Transient pain or anxiety'
  | 'Documentation error'
  | 'Other';

export type StaffRole = 'Charge Nurse (RN)' | 'Attending Physician (MD)' | 'Rapid Response (RRT)' | 'Quality Auditor';

export interface StaffSession {
  name: string;
  role: StaffRole;
  staffId: string;
  canReviewAlerts: boolean;
  canLogObservations: boolean;
}

export interface VitalObservation {
  id: string;
  timestampHours: number; // Hours from admission window start (e.g., 0.0 .. 24.0)
  clockLabel: string; // Display HH:MM
  rr: number | null; // Respiratory rate (/min)
  spo2: number | null; // Oxygen saturation (%)
  onOxygen: boolean | null; // Supplemental oxygen
  sbp: number | null; // Systolic blood pressure (mmHg)
  hr: number | null; // Heart rate (bpm)
  temp: number | null; // Temperature (°C)
  acvpu: AcvpuLevel | null; // Consciousness
  lactate?: number | null; // Optional contextual lab (mmol/L)
  note?: string;
  enteredBy?: string;
  isManualEntry?: boolean;
}

export type CoreVitalKey = 'rr' | 'spo2' | 'onOxygen' | 'sbp' | 'hr' | 'temp' | 'acvpu';

export interface ParameterResolution<T> {
  value: T | null;
  source: 'observed' | 'carried' | 'median' | 'missing';
  ageHours: number; // 0 when observed
  isStale: boolean; // carried > 4h
}

export interface ResolvedObservation {
  raw: VitalObservation;
  rr: ParameterResolution<number>;
  spo2: ParameterResolution<number>;
  onOxygen: ParameterResolution<boolean>;
  sbp: ParameterResolution<number>;
  hr: ParameterResolution<number>;
  temp: ParameterResolution<number>;
  acvpu: ParameterResolution<AcvpuLevel>;
  observedCount: number; // out of 7 core NEWS2 parameters
  carriedCount: number;
  medianCount: number;
  missingCount: number;
  missingKeys: CoreVitalKey[];
  staleKeys: CoreVitalKey[];
}

export interface ParameterContribution {
  key: CoreVitalKey;
  label: string;
  unit: string;
  valueDisplay: string;
  normalBand: string;
  score: number | null; // null if strictly missing
  maxPossibleIfMissing: number;
  source: 'observed' | 'carried' | 'median' | 'missing';
  ageHours: number;
  isStale: boolean;
  reason: string;
}

export interface News2Assessment {
  aggregateScore: number; // Sum of known/imputed parameter scores
  minPossibleScore: number; // Conservative lower bound (missing = 0)
  maxPossibleScore: number; // Worst-case upper bound (missing = 3)
  hasSingleParamRedFlag: boolean; // Any single parameter scores 3
  redFlagParameters: string[];
  riskTier: RiskTier;
  contributions: ParameterContribution[];
  completenessPct: number; // % of 7 core parameters observed directly
  effectiveCompletenessPct: number; // % observed or safely carried within window
  reviewCue: string; // Scope-limited clinical review guidance (never treatment orders)
}

export interface VitalTrend {
  key: 'rr' | 'spo2' | 'sbp' | 'hr' | 'temp';
  label: string;
  unit: string;
  slopePerHour: number | null;
  delta4h: number | null;
  direction: 'rising' | 'falling' | 'stable' | 'insufficient';
  concerning: boolean;
  summary: string;
}

export interface PatientTrendProfile {
  trends: VitalTrend[];
  shockIndexLatest: number | null;
  shockIndexPrev: number | null;
  shockIndexElevated: boolean;
  trendBonusPoints: number; // Transparent non-diagnostic trend cue score (0-3)
  trendFlags: string[];
  trajectoryLabel: 'Deteriorating' | 'Watching' | 'Stable' | 'Improving' | 'Sparse Data';
}

export interface ObservationQuality {
  totalObservations: number;
  windowHours: number;
  completenessPct: number; // Across all 7 parameters x total rows
  medianIntervalHours: number;
  maxGapHours: number;
  currentAgeHours: number;
  irregularityBand: 'Low' | 'Moderate' | 'High';
  gapSpans: Array<{ startHours: number; endHours: number; durationHours: number }>;
  missingByParam: Record<CoreVitalKey, number>;
}

export interface PatientRecord {
  id: string;
  caseCode: string; // De-identified PhysioNet-style ID
  name: string; // Clearly fictional initials/bed identifier
  bed: string;
  ward: string;
  age: number;
  sex: 'F' | 'M';
  spo2Scale: Spo2Scale;
  admissionReason: string;
  patternArchetype: string;
  sourceReference: string;
  hasGroundTruthEvent: boolean;
  eventTimestampHours: number | null; // Ground-truth clinical deterioration onset (hours)
  eventLabel: string | null; // Outcome category for evaluation
  baselineNote: string;
  observations: VitalObservation[];
}

export interface AlertPolicy {
  aggregateThreshold: number; // Default 5 (RCP NEWS2 Medium)
  singleParamRedTrigger: boolean; // Default true (any single parameter = 3)
  persistenceCount: 1 | 2 | 3; // Consecutive qualifying readings required
  cooldownMinutes: number; // Suppress duplicate alerts within window
  missingDataPolicy: MissingDataPolicy;
  maxCarryHours: number; // LOCF expiry window (default 6h)
  includeTrendEscalation: boolean; // Optional cue when NEWS2 = threshold-1 AND >= 2 concerning trends
}

export interface AlertEvent {
  id: string;
  patientId: string;
  obsId: string;
  timestampHours: number;
  clockLabel: string;
  news2Score: number;
  maxPossibleScore: number;
  riskTier: RiskTier;
  triggerType: 'Aggregate Threshold' | 'Single Parameter = 3' | 'Trend + Borderline Score';
  triggerSummary: string;
  topFactors: string[];
  hasMissingDataAtAlert: boolean;
  completenessPct: number;
}

export interface PatientReviewState {
  status: ReviewStatus;
  lastUpdatedIso: string;
  reviewerName: string;
  reviewerRole: StaffRole;
  falseAlarmReason?: FalseAlarmReason;
  latestNote: string;
  snoozedUntilLabel?: string;
}

export interface AuditLogEntry {
  id: string;
  timestampIso: string;
  patientId: string;
  caseCode: string;
  bed: string;
  staffName: string;
  staffRole: StaffRole;
  actionType:
    | 'Alert Acknowledged'
    | 'Bedside Review Started'
    | 'Escalated'
    | 'Marked False Alarm'
    | 'Marked Resolved'
    | 'Observation Logged'
    | 'Policy Updated';
  statusAfter?: ReviewStatus;
  reason?: string;
  note: string;
  scoreSnapshot?: number;
  policySnapshot?: string;
}

export interface PatientEvaluationResult {
  patient: PatientRecord;
  resolvedTimeline: ResolvedObservation[];
  assessments: News2Assessment[];
  latestResolved: ResolvedObservation;
  latestAssessment: News2Assessment;
  trendProfile: PatientTrendProfile;
  quality: ObservationQuality;
  firedAlerts: AlertEvent[];
  suppressedByCooldown: number;
  suppressedByPersistence: number;
  outcomeClassification: 'TP' | 'FP' | 'FN' | 'TN';
  firstRelevantAlertHours: number | null;
  leadTimeHours: number | null; // Positive means caught BEFORE eventTimestampHours
  caughtEarly: boolean; // >= 2h lead time
  rawMaxRiskTier: RiskTier;
}

export interface ThresholdCurvePoint {
  threshold: number;
  sensitivity: number;
  specificity: number;
  falsePositiveRate: number;
  ppv: number;
  falseAlarmsPer100PtDays: number;
  medianLeadTimeHours: number | null;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}

export interface CohortEvaluationSummary {
  patientResults: PatientEvaluationResult[];
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  sensitivity: number;
  specificity: number;
  ppv: number;
  npv: number;
  nne: number | null; // Number needed to evaluate (1/PPV)
  totalAlerts: number;
  falseAlertEvents: number;
  alertsPerBed24h: number;
  falseAlarmsPer100PtDays: number;
  suppressedByCooldownTotal: number;
  suppressedByPersistenceTotal: number;
  medianLeadTimeHours: number | null;
  earlyDetectionRate: number; // % of true events detected >= 2h prior
  thresholdCurve: ThresholdCurvePoint[];
  missingnessBreakdown: Array<{
    band: 'Low' | 'Moderate' | 'High';
    patientCount: number;
    avgCompletenessPct: number;
    avgMaxGapHours: number;
    alertCount: number;
    tp: number;
    fp: number;
    fn: number;
  }>;
}

export type AppView = 'queue' | 'patient' | 'evaluation' | 'audit';
