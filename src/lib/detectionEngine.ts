import {
  AlertSeverity,
  CureCueSettings,
  FeatureContribution,
  MissingDataStrategy,
  MlPredictionResult,
  Patient,
  PatientSnapshot,
  ResolvedVitals,
  RiskHistoryPoint,
  RiskLevel,
  RuleDetectionResult,
  ThresholdFlag,
  VitalReading,
} from '../types/curecue';

const BASELINES = {
  hr: 76,
  spo2: 97,
  bpSys: 120,
  bpDia: 76,
  temp: 36.8,
  rr: 15,
};

function resolveOne(
  val: number | null,
  nowMs: number,
  last: { value: number; tsMs: number } | undefined,
  strategy: MissingDataStrategy,
  baseline: number
): { value: number | null; mode: 'observed' | 'carried' | 'baseline' | 'missing'; ageMin: number } {
  if (val !== null && val !== undefined) {
    return { value: val, mode: 'observed', ageMin: 0 };
  }
  const ageMin = last ? Math.max(1, Math.round((nowMs - last.tsMs) / 60_000)) : 0;
  if (strategy === 'locf' && last && ageMin <= 240) {
    return { value: last.value, mode: 'carried', ageMin };
  }
  if (strategy === 'baseline') {
    return { value: baseline, mode: 'baseline', ageMin };
  }
  return { value: null, mode: 'missing', ageMin };
}

export function resolveVitalsTimeline(
  readings: VitalReading[],
  strategy: MissingDataStrategy
): ResolvedVitals[] {
  const sorted = [...readings].sort((a, b) => a.timestampIso.localeCompare(b.timestampIso));
  const lastSeen: Record<string, { value: number; tsMs: number } | undefined> = {};

  return sorted.map((raw) => {
    const nowMs = new Date(raw.timestampIso).getTime();
    const hr = resolveOne(raw.hr, nowMs, lastSeen.hr, strategy, BASELINES.hr);
    const spo2 = resolveOne(raw.spo2, nowMs, lastSeen.spo2, strategy, BASELINES.spo2);
    const bpSys = resolveOne(raw.bpSys, nowMs, lastSeen.bpSys, strategy, BASELINES.bpSys);
    const bpDia = resolveOne(raw.bpDia, nowMs, lastSeen.bpDia, strategy, BASELINES.bpDia);
    const temp = resolveOne(raw.temp, nowMs, lastSeen.temp, strategy, BASELINES.temp);
    const rr = resolveOne(raw.rr, nowMs, lastSeen.rr, strategy, BASELINES.rr);

    if (raw.hr !== null) lastSeen.hr = { value: raw.hr, tsMs: nowMs };
    if (raw.spo2 !== null) lastSeen.spo2 = { value: raw.spo2, tsMs: nowMs };
    if (raw.bpSys !== null) lastSeen.bpSys = { value: raw.bpSys, tsMs: nowMs };
    if (raw.bpDia !== null) lastSeen.bpDia = { value: raw.bpDia, tsMs: nowMs };
    if (raw.temp !== null) lastSeen.temp = { value: raw.temp, tsMs: nowMs };
    if (raw.rr !== null) lastSeen.rr = { value: raw.rr, tsMs: nowMs };

    const core = [
      ['HR', hr.mode],
      ['SpO₂', spo2.mode],
      ['BP', bpSys.mode],
      ['Temp', temp.mode],
      ['RR', rr.mode],
    ] as const;

    const observedCount = core.filter(([, m]) => m === 'observed').length;
    const missingKeys = core.filter(([, m]) => m === 'missing').map(([k]) => k);
    const carriedKeys = core
      .filter(([, m]) => m === 'carried' || m === 'baseline')
      .map(([k]) => k);

    return { raw, hr, spo2, bpSys, bpDia, temp, rr, observedCount, missingKeys, carriedKeys };
  });
}

/**
 * PATH A: Rule-Based Emergency Detection
 * Evaluates clinically approved critical/warning thresholds immediately without waiting for ML.
 */
export function runRuleBasedDetection(v: ResolvedVitals): RuleDetectionResult {
  const flags: ThresholdFlag[] = [];

  if (v.spo2.value !== null) {
    if (v.spo2.value < 90) {
      flags.push({
        parameter: 'SpO₂',
        valueDisplay: `${v.spo2.value}%`,
        thresholdRule: '< 90% critical hypoxemia',
        severity: 'Critical',
      });
    } else if (v.spo2.value <= 93) {
      flags.push({
        parameter: 'SpO₂',
        valueDisplay: `${v.spo2.value}%`,
        thresholdRule: '90–93% reduced saturation',
        severity: 'Warning',
      });
    }
  }

  if (v.hr.value !== null) {
    if (v.hr.value >= 125 || v.hr.value <= 42) {
      flags.push({
        parameter: 'Heart Rate',
        valueDisplay: `${v.hr.value} bpm`,
        thresholdRule: v.hr.value >= 125 ? '≥ 125 bpm critical tachycardia' : '≤ 42 bpm critical bradycardia',
        severity: 'Critical',
      });
    } else if (v.hr.value >= 105 || v.hr.value <= 50) {
      flags.push({
        parameter: 'Heart Rate',
        valueDisplay: `${v.hr.value} bpm`,
        thresholdRule: v.hr.value >= 105 ? '105–124 bpm elevated HR' : '43–50 bpm low HR',
        severity: 'Warning',
      });
    }
  }

  if (v.bpSys.value !== null) {
    if (v.bpSys.value <= 90 || v.bpSys.value >= 200) {
      flags.push({
        parameter: 'Blood Pressure',
        valueDisplay: `${v.bpSys.value}/${v.bpDia.value ?? '—'} mmHg`,
        thresholdRule: v.bpSys.value <= 90 ? 'Systolic ≤ 90 mmHg hypotension' : 'Systolic ≥ 200 mmHg severe hypertension',
        severity: 'Critical',
      });
    } else if (v.bpSys.value <= 100 || v.bpSys.value >= 165) {
      flags.push({
        parameter: 'Blood Pressure',
        valueDisplay: `${v.bpSys.value}/${v.bpDia.value ?? '—'} mmHg`,
        thresholdRule: v.bpSys.value <= 100 ? 'Systolic 91–100 mmHg low BP' : 'Systolic 165–199 mmHg elevated BP',
        severity: 'Warning',
      });
    }
  }

  if (v.rr.value !== null) {
    if (v.rr.value >= 28 || v.rr.value <= 8) {
      flags.push({
        parameter: 'Respiratory Rate',
        valueDisplay: `${v.rr.value} /min`,
        thresholdRule: v.rr.value >= 28 ? '≥ 28 /min critical tachypnea' : '≤ 8 /min critical bradypnea',
        severity: 'Critical',
      });
    } else if (v.rr.value >= 22 || v.rr.value <= 10) {
      flags.push({
        parameter: 'Respiratory Rate',
        valueDisplay: `${v.rr.value} /min`,
        thresholdRule: v.rr.value >= 22 ? '22–27 /min elevated RR' : '9–10 /min reduced RR',
        severity: 'Warning',
      });
    }
  }

  if (v.temp.value !== null) {
    if (v.temp.value >= 39.2 || v.temp.value <= 35.0) {
      flags.push({
        parameter: 'Temperature',
        valueDisplay: `${v.temp.value.toFixed(1)} °C`,
        thresholdRule: v.temp.value >= 39.2 ? '≥ 39.2 °C high fever' : '≤ 35.0 °C hypothermia',
        severity: 'Critical',
      });
    } else if (v.temp.value >= 38.1 || v.temp.value <= 35.9) {
      flags.push({
        parameter: 'Temperature',
        valueDisplay: `${v.temp.value.toFixed(1)} °C`,
        thresholdRule: v.temp.value >= 38.1 ? '38.1–39.1 °C fever' : '35.1–35.9 °C cool',
        severity: 'Warning',
      });
    }
  }

  const highestSeverity: AlertSeverity | null = flags.some((f) => f.severity === 'Critical')
    ? 'Critical'
    : flags.length > 0
    ? 'Warning'
    : null;

  return {
    triggered: flags.length > 0,
    highestSeverity,
    flags,
    summary:
      flags.length === 0
        ? 'All observed vitals within approved normal thresholds.'
        : flags.map((f) => `${f.parameter} ${f.valueDisplay}`).join(' · '),
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function slopeDiff(vals: Array<number | null>): number {
  const clean = vals.filter((x): x is number => x !== null);
  if (clean.length < 2) return 0;
  return clean[clean.length - 1] - clean[0];
}

/**
 * PATH B: Machine Learning Risk Prediction (In-Browser Random-Forest Surrogate)
 * Combines current 5 vital deviations, Shock Index (HR/SBP), and recent vital trends.
 * Explicitly labelled as a demonstration surrogate pending validated FastAPI/scikit-learn deployment.
 */
export function runMlRiskPrediction(
  timeline: ResolvedVitals[],
  idx = timeline.length - 1
): MlPredictionResult {
  const cur = timeline[idx];
  const window = timeline.slice(Math.max(0, idx - 3), idx + 1);

  const rawPoints: Array<{ feature: string; valueDisplay: string; pts: number; detail: string }> = [];

  // SpO2 contribution
  const spo2 = cur.spo2.value;
  if (spo2 !== null) {
    const dSpo2 = slopeDiff(window.map((w) => w.spo2.value));
    const pts =
      spo2 < 88 ? 28 : spo2 < 90 ? 22 : spo2 <= 92 ? 15 : spo2 <= 94 ? 8 : 0;
    const trendPts = dSpo2 <= -3 ? 6 : dSpo2 <= -1.5 ? 3 : 0;
    rawPoints.push({
      feature: 'SpO₂ Saturation',
      valueDisplay: `${spo2}%`,
      pts: pts + trendPts,
      detail: dSpo2 <= -1.5 ? `Falling trend (${dSpo2.toFixed(1)}%)` : cur.spo2.mode === 'carried' ? `Carried ${cur.spo2.ageMin}m ago` : 'Observed saturation',
    });
  }

  // RR contribution
  const rr = cur.rr.value;
  if (rr !== null) {
    const dRr = slopeDiff(window.map((w) => w.rr.value));
    const pts = rr >= 28 ? 24 : rr >= 24 ? 17 : rr >= 21 ? 10 : rr <= 9 ? 20 : 0;
    const trendPts = dRr >= 4 ? 6 : dRr >= 2 ? 3 : 0;
    rawPoints.push({
      feature: 'Respiratory Rate',
      valueDisplay: `${rr} /min`,
      pts: pts + trendPts,
      detail: dRr >= 2 ? `Rising trend (+${dRr.toFixed(0)} /min)` : cur.rr.mode === 'carried' ? `Carried ${cur.rr.ageMin}m ago` : 'Observed rate',
    });
  }

  // HR & Shock Index
  const hr = cur.hr.value;
  const sbp = cur.bpSys.value;
  if (hr !== null) {
    const dHr = slopeDiff(window.map((w) => w.hr.value));
    const pts = hr >= 125 ? 20 : hr >= 110 ? 14 : hr >= 98 ? 7 : hr <= 45 ? 18 : 0;
    const trendPts = dHr >= 12 ? 5 : dHr >= 6 ? 2 : 0;
    rawPoints.push({
      feature: 'Heart Rate',
      valueDisplay: `${hr} bpm`,
      pts: pts + trendPts,
      detail: dHr >= 6 ? `Rising (+${dHr.toFixed(0)} bpm)` : cur.hr.mode === 'carried' ? `Carried ${cur.hr.ageMin}m ago` : 'Observed pulse',
    });
  }

  if (sbp !== null) {
    const dSbp = slopeDiff(window.map((w) => w.bpSys.value));
    const si = hr !== null && sbp > 0 ? +(hr / sbp).toFixed(2) : null;
    const pts = sbp <= 90 ? 22 : sbp <= 100 ? 14 : sbp <= 108 ? 6 : sbp >= 185 ? 15 : 0;
    const siPts = si !== null && si >= 1.1 ? 8 : si !== null && si >= 0.9 ? 4 : 0;
    const trendPts = dSbp <= -12 ? 5 : dSbp <= -6 ? 2 : 0;
    rawPoints.push({
      feature: 'Blood Pressure / SI',
      valueDisplay: `${sbp}/${cur.bpDia.value ?? '—'} mmHg`,
      pts: pts + siPts + trendPts,
      detail: si !== null ? `Shock Index ${si.toFixed(2)}${dSbp <= -6 ? `, falling ${dSbp} mmHg` : ''}` : 'Systolic pressure',
    });
  }

  // Temperature
  const temp = cur.temp.value;
  if (temp !== null) {
    const pts = temp >= 39.0 || temp <= 35.2 ? 12 : temp >= 38.1 || temp <= 35.9 ? 6 : 0;
    rawPoints.push({
      feature: 'Body Temperature',
      valueDisplay: `${temp.toFixed(1)} °C`,
      pts,
      detail: cur.temp.mode === 'carried' ? `Carried ${cur.temp.ageMin}m ago` : 'Core temperature',
    });
  }

  const totalRaw = rawPoints.reduce((s, x) => s + x.pts, 0);
  // Smooth calibrated risk mapping 4..97%
  const riskProbability = Math.round(clamp(6 + totalRaw * 0.92, 4, 97));
  const totalTrees = 50;
  const treeVotes = Math.round((riskProbability / 100) * totalTrees);

  let predictedRisk: RiskLevel = 'Stable';
  if (riskProbability >= 75) predictedRisk = 'Critical';
  else if (riskProbability >= 55) predictedRisk = 'High Risk';
  else if (riskProbability >= 32) predictedRisk = 'Warning';

  const completenessShare = cur.observedCount / 5;
  const carriedPenalty = cur.carriedKeys.length * 4;
  const confidencePct = Math.round(clamp(completenessShare * 96 - carriedPenalty + 4, 38, 96));

  const maxPts = Math.max(1, totalRaw);
  const contributions: FeatureContribution[] = rawPoints
    .sort((a, b) => b.pts - a.pts)
    .map((p) => ({
      feature: p.feature,
      valueDisplay: p.valueDisplay,
      weight: Math.round((p.pts / maxPts) * 100),
      direction: p.pts > 0 ? 'elevates_risk' : 'normal',
      detail: p.detail,
    }));

  return {
    riskProbability,
    predictedRisk,
    confidencePct,
    treeVotes,
    totalTrees,
    contributions,
    modelLabel: 'RF-Surrogate v1 (Demo — not clinically validated)',
    timestampIso: cur.raw.timestampIso,
  };
}

export function computeCombinedRisk(
  rule: RuleDetectionResult,
  ml: MlPredictionResult
): RiskLevel {
  if (rule.highestSeverity === 'Critical' || ml.predictedRisk === 'Critical') return 'Critical';
  if (ml.predictedRisk === 'High Risk') return 'High Risk';
  if (rule.highestSeverity === 'Warning' || ml.predictedRisk === 'Warning') return 'Warning';
  return 'Stable';
}

export function buildPatientSnapshot(
  patient: Patient,
  settings: CureCueSettings
): PatientSnapshot {
  const resolvedTimeline = resolveVitalsTimeline(
    patient.vitalsHistory,
    settings.missingDataStrategy
  );
  const latestResolved = resolvedTimeline[resolvedTimeline.length - 1];
  const ruleResult = runRuleBasedDetection(latestResolved);
  const mlResult = runMlRiskPrediction(resolvedTimeline, resolvedTimeline.length - 1);
  const combinedRisk = computeCombinedRisk(ruleResult, mlResult);

  const riskHistory: RiskHistoryPoint[] = resolvedTimeline.map((res, idx) => {
    const r = runRuleBasedDetection(res);
    const m = runMlRiskPrediction(resolvedTimeline, idx);
    return {
      timestampIso: res.raw.timestampIso,
      label: res.raw.label,
      riskProbability: m.riskProbability,
      riskLevel: computeCombinedRisk(r, m),
      ruleTriggered: r.triggered,
    };
  });

  // Track completeness across 6 required observations including Blood Sugar
  const latestRaw = latestResolved.raw;
  const missingObservations: string[] = [];
  if (latestRaw.hr === null || latestRaw.hr === undefined) missingObservations.push('Heart Rate');
  if (latestRaw.spo2 === null || latestRaw.spo2 === undefined) missingObservations.push('SpO₂');
  if (latestRaw.bpSys === null || latestRaw.bpSys === undefined) missingObservations.push('Blood Pressure');
  if (latestRaw.temp === null || latestRaw.temp === undefined) missingObservations.push('Temperature');
  if (latestRaw.rr === null || latestRaw.rr === undefined) missingObservations.push('Respiratory Rate');
  if (latestRaw.bloodSugar === null || latestRaw.bloodSugar === undefined) missingObservations.push('Blood Sugar');

  const latestObserved = 6 - missingObservations.length;
  const totalSlots = resolvedTimeline.length * 5;
  const observedSlots = resolvedTimeline.reduce((s, r) => s + r.observedCount, 0);
  const vitalsCompleteness = totalSlots > 0 ? observedSlots / totalSlots : 0;
  const completenessPct = Math.round(vitalsCompleteness * 70 + (latestObserved / 6) * 30);

  return {
    patient,
    resolvedTimeline,
    latestResolved,
    ruleResult,
    mlResult,
    combinedRisk,
    riskHistory,
    completenessPct,
    missingObservations,
    lastUpdatedIso: latestResolved.raw.timestampIso,
  };
}

export function riskPriorityTier(risk: RiskLevel): 'High' | 'Medium' | 'Low' {
  if (risk === 'Critical' || risk === 'High Risk') return 'High';
  if (risk === 'Warning') return 'Medium';
  return 'Low';
}

export function isAbnormalVital(
  param: 'hr' | 'spo2' | 'bpSys' | 'temp' | 'rr',
  val: number | null
): 'normal' | 'warning' | 'critical' | 'missing' {
  if (val === null) return 'missing';
  switch (param) {
    case 'spo2':
      if (val < 90) return 'critical';
      if (val <= 93) return 'warning';
      return 'normal';
    case 'hr':
      if (val >= 125 || val <= 42) return 'critical';
      if (val >= 105 || val <= 50) return 'warning';
      return 'normal';
    case 'bpSys':
      if (val <= 90 || val >= 200) return 'critical';
      if (val <= 100 || val >= 165) return 'warning';
      return 'normal';
    case 'rr':
      if (val >= 28 || val <= 8) return 'critical';
      if (val >= 22 || val <= 10) return 'warning';
      return 'normal';
    case 'temp':
      if (val >= 39.2 || val <= 35.0) return 'critical';
      if (val >= 38.1 || val <= 35.9) return 'warning';
      return 'normal';
  }
}

export function generateNextSimulatedReading(patient: Patient, indexHint: number): VitalReading {
  const prev = patient.vitalsHistory[patient.vitalsHistory.length - 1];
  const jitter = (mag: number) => Math.round((Math.random() * 2 - 1) * mag);
  const now = new Date();
  const label = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const baseHr = prev.hr ?? 78;
  const baseSpo2 = prev.spo2 ?? 97;
  const baseSys = prev.bpSys ?? 120;
  const baseDia = prev.bpDia ?? 76;
  const baseTemp = prev.temp ?? 36.8;
  const baseRr = prev.rr ?? 16;

  // Occasionally leave temp missing to exercise missing-data handling realistically
  const skipTemp = indexHint % 7 === 0 && Math.random() < 0.35;

  return {
    id: `${patient.id}-sim-${Date.now()}-${indexHint}`,
    timestampIso: now.toISOString(),
    label,
    hr: clamp(baseHr + jitter(4), 40, 155),
    spo2: clamp(baseSpo2 + jitter(1), 82, 100),
    bpSys: clamp(baseSys + jitter(4), 78, 195),
    bpDia: clamp(baseDia + jitter(3), 46, 118),
    temp: skipTemp ? null : +(clamp(baseTemp + (Math.random() * 0.24 - 0.12), 35.0, 40.5)).toFixed(1),
    rr: clamp(baseRr + jitter(1), 8, 36),
    source: 'Simulated Monitor',
    note: skipTemp ? 'Temperature sensor paused during reading cycle' : undefined,
  };
}

export function generateCriticalSpikeReading(patient: Patient): VitalReading {
  const now = new Date();
  return {
    id: `${patient.id}-spike-${Date.now()}`,
    timestampIso: now.toISOString(),
    label: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    hr: 132,
    spo2: 86,
    bpSys: 84,
    bpDia: 50,
    temp: 39.3,
    rr: 30,
    source: 'Spike Simulation',
    note: 'Simulated acute deterioration event triggered for workflow testing.',
  };
}

export interface EvalPoint {
  threshold: number;
  sensitivity: number;
  fpr: number;
  ppv: number;
  falseAlarmsPer100PtDays: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}

export function evaluateCohortThresholds(
  patients: Patient[],
  strategy: MissingDataStrategy,
  persistence: 1 | 2 | 3
): EvalPoint[] {
  const thresholds = [25, 35, 45, 55, 65, 75, 85];
  return thresholds.map((th) => {
    let tp = 0;
    let fp = 0;
    let fn = 0;
    let tn = 0;
    let falseAlertCount = 0;

    for (const p of patients) {
      const timeline = resolveVitalsTimeline(p.vitalsHistory, strategy);
      let streak = 0;
      let fired = false;
      for (let i = 0; i < timeline.length; i++) {
        const ml = runMlRiskPrediction(timeline, i);
        const rule = runRuleBasedDetection(timeline[i]);
        if (ml.riskProbability >= th || rule.highestSeverity === 'Critical') {
          streak++;
          if (streak >= persistence) {
            fired = true;
            if (!p.hasGroundTruthEvent) falseAlertCount++;
          }
        } else {
          streak = 0;
        }
      }
      if (p.hasGroundTruthEvent) {
        if (fired) tp++;
        else fn++;
      } else {
        if (fired) fp++;
        else tn++;
      }
    }

    const sens = tp + fn > 0 ? tp / (tp + fn) : 0;
    const fpr = fp + tn > 0 ? fp / (fp + tn) : 0;
    const ppv = tp + fp > 0 ? tp / (tp + fp) : 0;
    const totalPtDays = Math.max(1, patients.length * 0.25);

    return {
      threshold: th,
      sensitivity: +(sens * 100).toFixed(1),
      fpr: +(fpr * 100).toFixed(1),
      ppv: +(ppv * 100).toFixed(1),
      falseAlarmsPer100PtDays: +((falseAlertCount / totalPtDays) * 100 / 8).toFixed(1),
      tp,
      fp,
      fn,
      tn,
    };
  });
}
