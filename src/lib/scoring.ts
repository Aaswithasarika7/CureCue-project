import {
  AcvpuLevel,
  AlertEvent,
  AlertPolicy,
  CohortEvaluationSummary,
  CoreVitalKey,
  News2Assessment,
  ObservationQuality,
  ParameterContribution,
  ParameterResolution,
  PatientEvaluationResult,
  PatientRecord,
  PatientTrendProfile,
  ResolvedObservation,
  RiskTier,
  Spo2Scale,
  ThresholdCurvePoint,
  VitalObservation,
  VitalTrend,
} from '../types/clinical';

// Physiological normal reference medians for optional median imputation mode
export const PHYSIOLOGICAL_MEDIANS = {
  rr: 16,
  spo2: 97,
  onOxygen: false,
  sbp: 122,
  hr: 76,
  temp: 36.8,
  acvpu: 'A' as AcvpuLevel,
};

export const CORE_VITAL_KEYS: CoreVitalKey[] = [
  'rr',
  'spo2',
  'onOxygen',
  'sbp',
  'hr',
  'temp',
  'acvpu',
];

function scoreRR(v: number): { score: number; reason: string } {
  if (v <= 8) return { score: 3, reason: 'Severe bradypnea (≤8 /min)' };
  if (v <= 11) return { score: 1, reason: 'Mildly reduced (9–11 /min)' };
  if (v <= 20) return { score: 0, reason: 'Within normal range (12–20 /min)' };
  if (v <= 24) return { score: 2, reason: 'Elevated tachypnea (21–24 /min)' };
  return { score: 3, reason: 'Marked tachypnea (≥25 /min)' };
}

function scoreSpo2(
  v: number,
  scale: Spo2Scale,
  onOxygen: boolean
): { score: number; reason: string } {
  if (scale === 2) {
    if (v <= 83) return { score: 3, reason: 'Scale 2 critical hypoxemia (≤83%)' };
    if (v <= 85) return { score: 2, reason: 'Scale 2 low saturation (84–85%)' };
    if (v <= 87) return { score: 1, reason: 'Scale 2 borderline low (86–87%)' };
    if (v <= 92) return { score: 0, reason: 'Scale 2 target range (88–92%)' };
    if (onOxygen) {
      if (v <= 94) return { score: 1, reason: 'Scale 2 above target on O₂ (93–94%)' };
      if (v <= 96) return { score: 2, reason: 'Scale 2 high saturation on O₂ (95–96%)' };
      return { score: 3, reason: 'Scale 2 hyperoxia risk on O₂ (≥97%)' };
    }
    return { score: 0, reason: 'Scale 2 on room air (≥93%)' };
  }
  if (v <= 91) return { score: 3, reason: 'Severe hypoxemia (≤91%)' };
  if (v <= 93) return { score: 2, reason: 'Reduced saturation (92–93%)' };
  if (v <= 95) return { score: 1, reason: 'Mildly reduced (94–95%)' };
  return { score: 0, reason: 'Within normal range (≥96%)' };
}

function scoreOxygen(onO2: boolean): { score: number; reason: string } {
  return onO2
    ? { score: 2, reason: 'Supplemental oxygen recorded (+2)' }
    : { score: 0, reason: 'Room air' };
}

function scoreSBP(v: number): { score: number; reason: string } {
  if (v <= 90) return { score: 3, reason: 'Marked hypotension (≤90 mmHg)' };
  if (v <= 100) return { score: 2, reason: 'Low systolic BP (91–100 mmHg)' };
  if (v <= 110) return { score: 1, reason: 'Borderline low BP (101–110 mmHg)' };
  if (v <= 219) return { score: 0, reason: 'Within normal range (111–219 mmHg)' };
  return { score: 3, reason: 'Severe hypertension (≥220 mmHg)' };
}

function scoreHR(v: number): { score: number; reason: string } {
  if (v <= 40) return { score: 3, reason: 'Severe bradycardia (≤40 bpm)' };
  if (v <= 50) return { score: 1, reason: 'Mild bradycardia (41–50 bpm)' };
  if (v <= 90) return { score: 0, reason: 'Within normal range (51–90 bpm)' };
  if (v <= 110) return { score: 1, reason: 'Mild tachycardia (91–110 bpm)' };
  if (v <= 130) return { score: 2, reason: 'Moderate tachycardia (111–130 bpm)' };
  return { score: 3, reason: 'Severe tachycardia (≥131 bpm)' };
}

function scoreTemp(v: number): { score: number; reason: string } {
  if (v <= 35.0) return { score: 3, reason: 'Hypothermia (≤35.0 °C)' };
  if (v <= 36.0) return { score: 1, reason: 'Low-normal / cool (35.1–36.0 °C)' };
  if (v <= 38.0) return { score: 0, reason: 'Within normal range (36.1–38.0 °C)' };
  if (v <= 39.0) return { score: 1, reason: 'Elevated fever (38.1–39.0 °C)' };
  return { score: 2, reason: 'High fever (≥39.1 °C)' };
}

function scoreAcvpu(v: AcvpuLevel): { score: number; reason: string } {
  if (v === 'A') return { score: 0, reason: 'Alert (baseline)' };
  const map: Record<Exclude<AcvpuLevel, 'A'>, string> = {
    C: 'New confusion / delirium (+3)',
    V: 'Responds to voice (+3)',
    P: 'Responds to pain (+3)',
    U: 'Unresponsive (+3)',
  };
  return { score: 3, reason: map[v] };
}

function resolveField<T>(
  rawVal: T | null,
  currentTime: number,
  lastObserved: { value: T; timestamp: number } | undefined,
  policy: AlertPolicy['missingDataPolicy'],
  maxCarryHours: number,
  medianFallback: T
): ParameterResolution<T> {
  if (rawVal !== null && rawVal !== undefined) {
    return { value: rawVal, source: 'observed', ageHours: 0, isStale: false };
  }
  if (policy === 'locf' && lastObserved) {
    const age = +(currentTime - lastObserved.timestamp).toFixed(1);
    if (age <= maxCarryHours) {
      return {
        value: lastObserved.value,
        source: 'carried',
        ageHours: age,
        isStale: age >= 4.0,
      };
    }
    return { value: null, source: 'missing', ageHours: age, isStale: true };
  }
  if (policy === 'median') {
    const age = lastObserved ? +(currentTime - lastObserved.timestamp).toFixed(1) : -1;
    return { value: medianFallback, source: 'median', ageHours: age, isStale: true };
  }
  const age = lastObserved ? +(currentTime - lastObserved.timestamp).toFixed(1) : -1;
  return { value: null, source: 'missing', ageHours: age, isStale: false };
}

export function resolveTimeline(
  observations: VitalObservation[],
  policy: AlertPolicy['missingDataPolicy'],
  maxCarryHours = 6
): ResolvedObservation[] {
  const sorted = [...observations].sort((a, b) => a.timestampHours - b.timestampHours);
  const lastSeen: Partial<Record<CoreVitalKey, { value: unknown; timestamp: number }>> = {};

  return sorted.map((obs) => {
    const rr = resolveField(
      obs.rr,
      obs.timestampHours,
      lastSeen.rr as { value: number; timestamp: number } | undefined,
      policy,
      maxCarryHours,
      PHYSIOLOGICAL_MEDIANS.rr
    );
    const spo2 = resolveField(
      obs.spo2,
      obs.timestampHours,
      lastSeen.spo2 as { value: number; timestamp: number } | undefined,
      policy,
      maxCarryHours,
      PHYSIOLOGICAL_MEDIANS.spo2
    );
    const onOxygen = resolveField(
      obs.onOxygen,
      obs.timestampHours,
      lastSeen.onOxygen as { value: boolean; timestamp: number } | undefined,
      policy,
      maxCarryHours,
      PHYSIOLOGICAL_MEDIANS.onOxygen
    );
    const sbp = resolveField(
      obs.sbp,
      obs.timestampHours,
      lastSeen.sbp as { value: number; timestamp: number } | undefined,
      policy,
      maxCarryHours,
      PHYSIOLOGICAL_MEDIANS.sbp
    );
    const hr = resolveField(
      obs.hr,
      obs.timestampHours,
      lastSeen.hr as { value: number; timestamp: number } | undefined,
      policy,
      maxCarryHours,
      PHYSIOLOGICAL_MEDIANS.hr
    );
    const temp = resolveField(
      obs.temp,
      obs.timestampHours,
      lastSeen.temp as { value: number; timestamp: number } | undefined,
      policy,
      maxCarryHours,
      PHYSIOLOGICAL_MEDIANS.temp
    );
    const acvpu = resolveField(
      obs.acvpu,
      obs.timestampHours,
      lastSeen.acvpu as { value: AcvpuLevel; timestamp: number } | undefined,
      policy,
      maxCarryHours,
      PHYSIOLOGICAL_MEDIANS.acvpu
    );

    if (obs.rr !== null) lastSeen.rr = { value: obs.rr, timestamp: obs.timestampHours };
    if (obs.spo2 !== null) lastSeen.spo2 = { value: obs.spo2, timestamp: obs.timestampHours };
    if (obs.onOxygen !== null) lastSeen.onOxygen = { value: obs.onOxygen, timestamp: obs.timestampHours };
    if (obs.sbp !== null) lastSeen.sbp = { value: obs.sbp, timestamp: obs.timestampHours };
    if (obs.hr !== null) lastSeen.hr = { value: obs.hr, timestamp: obs.timestampHours };
    if (obs.temp !== null) lastSeen.temp = { value: obs.temp, timestamp: obs.timestampHours };
    if (obs.acvpu !== null) lastSeen.acvpu = { value: obs.acvpu, timestamp: obs.timestampHours };

    const fields: Array<[CoreVitalKey, ParameterResolution<unknown>]> = [
      ['rr', rr],
      ['spo2', spo2],
      ['onOxygen', onOxygen],
      ['sbp', sbp],
      ['hr', hr],
      ['temp', temp],
      ['acvpu', acvpu],
    ];

    let observedCount = 0;
    let carriedCount = 0;
    let medianCount = 0;
    let missingCount = 0;
    const missingKeys: CoreVitalKey[] = [];
    const staleKeys: CoreVitalKey[] = [];

    for (const [k, f] of fields) {
      if (f.source === 'observed') observedCount++;
      else if (f.source === 'carried') carriedCount++;
      else if (f.source === 'median') medianCount++;
      else {
        missingCount++;
        missingKeys.push(k);
      }
      if (f.isStale) staleKeys.push(k);
    }

    return {
      raw: obs,
      rr,
      spo2,
      onOxygen,
      sbp,
      hr,
      temp,
      acvpu,
      observedCount,
      carriedCount,
      medianCount,
      missingCount,
      missingKeys,
      staleKeys,
    };
  });
}

function classifyRiskTier(aggregate: number, hasSingle3: boolean): RiskTier {
  if (aggregate >= 7) return 'High';
  if (aggregate >= 5) return 'Medium';
  if (hasSingle3) return 'Low-Medium';
  return 'Low';
}

function scopeLimitedCue(tier: RiskTier, missingCount: number, hasSingle3: boolean): string {
  const missingSuffix =
    missingCount > 0
      ? ` ${missingCount} missing parameter${missingCount > 1 ? 's' : ''} — score is a lower bound; repeat missing observations.`
      : '';
  if (tier === 'High') {
    return `Urgent bedside clinical review cue (aggregate ≥7). Escalate promptly for human assessment by an authorised clinician and repeat observations per local protocol.${missingSuffix}`;
  }
  if (tier === 'Medium') {
    return `Timely clinical review cue (aggregate 5–6). Verify sensor integrity, reassess observations, and notify the reviewing clinician.${missingSuffix}`;
  }
  if (tier === 'Low-Medium' && hasSingle3) {
    return `Single-parameter escalation cue (score of 3 in one parameter). Confirm reading quality and arrange focused clinician review.${missingSuffix}`;
  }
  return `Routine monitoring cue. Continue scheduled observations and document any clinical change.${missingSuffix}`;
}

export function computeNEWS2(resolved: ResolvedObservation, scale: Spo2Scale): News2Assessment {
  const effectiveO2 = resolved.onOxygen.value ?? false;

  const build = <T>(
    key: CoreVitalKey,
    label: string,
    unit: string,
    normalBand: string,
    res: ParameterResolution<T>,
    fmt: (v: T) => string,
    scorer: (v: T) => { score: number; reason: string },
    maxPossible: number
  ): ParameterContribution => {
    if (res.value === null) {
      return {
        key,
        label,
        unit,
        valueDisplay: '—',
        normalBand,
        score: null,
        maxPossibleIfMissing: maxPossible,
        source: 'missing',
        ageHours: res.ageHours,
        isStale: res.isStale,
        reason:
          res.ageHours >= 0
            ? `Unavailable (last observed ${res.ageHours.toFixed(1)}h ago)`
            : 'No prior observation in window',
      };
    }
    const { score, reason } = scorer(res.value);
    const suffix =
      res.source === 'carried'
        ? ` · carried ${res.ageHours.toFixed(1)}h`
        : res.source === 'median'
        ? ' · cohort baseline imputed'
        : '';
    return {
      key,
      label,
      unit,
      valueDisplay: fmt(res.value),
      normalBand,
      score,
      maxPossibleIfMissing: score,
      source: res.source,
      ageHours: res.ageHours,
      isStale: res.isStale,
      reason: `${reason}${suffix}`,
    };
  };

  const contributions: ParameterContribution[] = [
    build('rr', 'Respiratory Rate', '/min', '12–20', resolved.rr, (v) => String(v), scoreRR, 3),
    build(
      'spo2',
      scale === 2 ? 'SpO₂ (Scale 2)' : 'SpO₂ (Scale 1)',
      '%',
      scale === 2 ? '88–92' : '≥96',
      resolved.spo2,
      (v) => `${v}`,
      (v) => scoreSpo2(v, scale, effectiveO2),
      3
    ),
    build(
      'onOxygen',
      'Supplemental O₂',
      '',
      'Room air',
      resolved.onOxygen,
      (v) => (v ? 'On O₂' : 'Air'),
      scoreOxygen,
      2
    ),
    build('sbp', 'Systolic BP', 'mmHg', '111–219', resolved.sbp, (v) => String(v), scoreSBP, 3),
    build('hr', 'Heart Rate', 'bpm', '51–90', resolved.hr, (v) => String(v), scoreHR, 3),
    build(
      'temp',
      'Temperature',
      '°C',
      '36.1–38.0',
      resolved.temp,
      (v) => v.toFixed(1),
      scoreTemp,
      3
    ),
    build('acvpu', 'Consciousness', 'ACVPU', 'A', resolved.acvpu, (v) => v, scoreAcvpu, 3),
  ];

  let aggregateScore = 0;
  let maxPossibleScore = 0;
  const redFlagParameters: string[] = [];

  for (const c of contributions) {
    if (c.score !== null) {
      aggregateScore += c.score;
      maxPossibleScore += c.score;
      if (c.score === 3) redFlagParameters.push(c.label);
    } else {
      maxPossibleScore += c.maxPossibleIfMissing;
    }
  }

  const hasSingleParamRedFlag = redFlagParameters.length > 0;
  const riskTier = classifyRiskTier(aggregateScore, hasSingleParamRedFlag);

  return {
    aggregateScore,
    minPossibleScore: aggregateScore,
    maxPossibleScore,
    hasSingleParamRedFlag,
    redFlagParameters,
    riskTier,
    contributions,
    completenessPct: Math.round((resolved.observedCount / 7) * 100),
    effectiveCompletenessPct: Math.round(((resolved.observedCount + resolved.carriedCount) / 7) * 100),
    reviewCue: scopeLimitedCue(riskTier, resolved.missingCount, hasSingleParamRedFlag),
  };
}

function linearSlope(points: Array<{ x: number; y: number }>): number | null {
  if (points.length < 2) return null;
  const n = points.length;
  const meanX = points.reduce((s, p) => s + p.x, 0) / n;
  const meanY = points.reduce((s, p) => s + p.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of points) {
    const dx = p.x - meanX;
    num += dx * (p.y - meanY);
    den += dx * dx;
  }
  if (den < 0.001) return null;
  return num / den;
}

export function computeTrends(observations: VitalObservation[]): PatientTrendProfile {
  const sorted = [...observations].sort((a, b) => a.timestampHours - b.timestampHours);
  const latestTime = sorted.length > 0 ? sorted[sorted.length - 1].timestampHours : 0;
  const windowStart = latestTime - 8.5;
  const recent = sorted.filter((o) => o.timestampHours >= windowStart);

  const specs: Array<{
    key: 'rr' | 'spo2' | 'sbp' | 'hr' | 'temp';
    label: string;
    unit: string;
    concerningSlope: (slope: number) => boolean;
    stableBand: number;
  }> = [
    { key: 'rr', label: 'Respiratory Rate', unit: '/min', concerningSlope: (s) => s >= 0.45, stableBand: 0.18 },
    { key: 'spo2', label: 'SpO₂', unit: '%', concerningSlope: (s) => s <= -0.25, stableBand: 0.12 },
    { key: 'sbp', label: 'Systolic BP', unit: 'mmHg', concerningSlope: (s) => s <= -1.8, stableBand: 0.7 },
    { key: 'hr', label: 'Heart Rate', unit: 'bpm', concerningSlope: (s) => s >= 1.6, stableBand: 0.7 },
    { key: 'temp', label: 'Temperature', unit: '°C', concerningSlope: (s) => s >= 0.09, stableBand: 0.04 },
  ];

  const trends: VitalTrend[] = specs.map((spec) => {
    const pts = recent
      .map((o) => ({ x: o.timestampHours, y: o[spec.key] }))
      .filter((p): p is { x: number; y: number } => p.y !== null && p.y !== undefined);

    const slope = linearSlope(pts);
    if (slope === null || pts.length < 2) {
      return {
        key: spec.key,
        label: spec.label,
        unit: spec.unit,
        slopePerHour: null,
        delta4h: null,
        direction: 'insufficient',
        concerning: false,
        summary: 'Insufficient recent observations',
      };
    }

    const delta4h = +(slope * 4).toFixed(1);
    const concerning = spec.concerningSlope(slope);
    const direction: VitalTrend['direction'] =
      Math.abs(slope) < spec.stableBand ? 'stable' : slope > 0 ? 'rising' : 'falling';

    const sign = delta4h > 0 ? '+' : '';
    const summary =
      direction === 'stable'
        ? `Stable (${sign}${delta4h} ${spec.unit} / 4h)`
        : `${direction === 'rising' ? 'Rising' : 'Falling'} (${sign}${delta4h} ${spec.unit} / 4h)`;

    return {
      key: spec.key,
      label: spec.label,
      unit: spec.unit,
      slopePerHour: +slope.toFixed(2),
      delta4h,
      direction,
      concerning,
      summary,
    };
  });

  // Compute Shock Index (HR / SBP) trend from observed paired points
  const pairedSI = sorted
    .filter((o) => o.hr !== null && o.sbp !== null && o.sbp! > 0)
    .map((o) => ({ t: o.timestampHours, si: +(o.hr! / o.sbp!).toFixed(2) }));

  const shockIndexLatest = pairedSI.length > 0 ? pairedSI[pairedSI.length - 1].si : null;
  const shockIndexPrev = pairedSI.length > 1 ? pairedSI[0].si : null;
  const shockIndexElevated = shockIndexLatest !== null && shockIndexLatest >= 0.9;

  const trendFlags: string[] = [];
  for (const tr of trends) {
    if (tr.concerning) {
      const sign = (tr.delta4h ?? 0) > 0 ? '+' : '';
      trendFlags.push(`${tr.label} ${sign}${tr.delta4h} ${tr.unit} / 4h`);
    }
  }
  if (shockIndexElevated && shockIndexLatest !== null) {
    trendFlags.push(
      `Shock index elevated (${shockIndexPrev !== null ? `${shockIndexPrev.toFixed(2)} → ` : ''}${shockIndexLatest.toFixed(2)})`
    );
  }

  const trendBonusPoints = Math.min(3, trendFlags.length);
  const sparseCount = trends.filter((t) => t.direction === 'insufficient').length;

  let trajectoryLabel: PatientTrendProfile['trajectoryLabel'] = 'Stable';
  if (sparseCount >= 3) {
    trajectoryLabel = 'Sparse Data';
  } else if (trendFlags.length >= 2) {
    trajectoryLabel = 'Deteriorating';
  } else if (trendFlags.length === 1) {
    trajectoryLabel = 'Watching';
  } else {
    // Check if improving from earlier high values
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    if (first && last && first.hr !== null && last.hr !== null && first.hr - last.hr >= 15) {
      trajectoryLabel = 'Improving';
    }
  }

  return {
    trends,
    shockIndexLatest,
    shockIndexPrev,
    shockIndexElevated,
    trendBonusPoints,
    trendFlags,
    trajectoryLabel,
  };
}

export function computeObservationQuality(observations: VitalObservation[]): ObservationQuality {
  const sorted = [...observations].sort((a, b) => a.timestampHours - b.timestampHours);
  const missingByParam: Record<CoreVitalKey, number> = {
    rr: 0,
    spo2: 0,
    onOxygen: 0,
    sbp: 0,
    hr: 0,
    temp: 0,
    acvpu: 0,
  };

  let observedCells = 0;
  const totalCells = sorted.length * 7;

  for (const obs of sorted) {
    for (const k of CORE_VITAL_KEYS) {
      if (obs[k] === null || obs[k] === undefined) {
        missingByParam[k]++;
      } else {
        observedCells++;
      }
    }
  }

  const intervals: number[] = [];
  const gapSpans: Array<{ startHours: number; endHours: number; durationHours: number }> = [];
  for (let i = 1; i < sorted.length; i++) {
    const dt = +(sorted[i].timestampHours - sorted[i - 1].timestampHours).toFixed(1);
    intervals.push(dt);
    if (dt >= 4.0) {
      gapSpans.push({
        startHours: sorted[i - 1].timestampHours,
        endHours: sorted[i].timestampHours,
        durationHours: dt,
      });
    }
  }

  const sortedIntervals = [...intervals].sort((a, b) => a - b);
  const medianIntervalHours =
    sortedIntervals.length === 0
      ? 0
      : sortedIntervals.length % 2 === 1
      ? sortedIntervals[Math.floor(sortedIntervals.length / 2)]
      : +(
          (sortedIntervals[sortedIntervals.length / 2 - 1] +
            sortedIntervals[sortedIntervals.length / 2]) /
          2
        ).toFixed(1);

  const maxGapHours = intervals.length > 0 ? Math.max(...intervals) : 0;
  const windowHours =
    sorted.length > 1
      ? +(sorted[sorted.length - 1].timestampHours - sorted[0].timestampHours).toFixed(1)
      : 0;
  const completenessPct = totalCells > 0 ? Math.round((observedCells / totalCells) * 100) : 0;

  let irregularityBand: ObservationQuality['irregularityBand'] = 'Low';
  if (maxGapHours >= 5 || completenessPct < 80) {
    irregularityBand = 'High';
  } else if (maxGapHours >= 3.5 || completenessPct < 93) {
    irregularityBand = 'Moderate';
  }

  return {
    totalObservations: sorted.length,
    windowHours,
    completenessPct,
    medianIntervalHours,
    maxGapHours,
    currentAgeHours: intervals.length > 0 ? intervals[intervals.length - 1] : 0,
    irregularityBand,
    gapSpans,
    missingByParam,
  };
}

function qualifiesForAlert(
  assessment: News2Assessment,
  trendFlagsCount: number,
  policy: AlertPolicy
): { qualifies: boolean; triggerType: AlertEvent['triggerType']; summary: string } {
  if (assessment.aggregateScore >= policy.aggregateThreshold) {
    return {
      qualifies: true,
      triggerType: 'Aggregate Threshold',
      summary: `NEWS2 aggregate ${assessment.aggregateScore} ≥ threshold ${policy.aggregateThreshold}`,
    };
  }
  if (policy.singleParamRedTrigger && assessment.hasSingleParamRedFlag) {
    return {
      qualifies: true,
      triggerType: 'Single Parameter = 3',
      summary: `Single parameter red flag: ${assessment.redFlagParameters.join(', ')}`,
    };
  }
  if (
    policy.includeTrendEscalation &&
    assessment.aggregateScore === Math.max(1, policy.aggregateThreshold - 1) &&
    trendFlagsCount >= 2
  ) {
    return {
      qualifies: true,
      triggerType: 'Trend + Borderline Score',
      summary: `Borderline NEWS2 ${assessment.aggregateScore} with ${trendFlagsCount} worsening vital trends`,
    };
  }
  return {
    qualifies: false,
    triggerType: 'Aggregate Threshold',
    summary: '',
  };
}

export function evaluatePatient(
  patient: PatientRecord,
  policy: AlertPolicy
): PatientEvaluationResult {
  const resolvedTimeline = resolveTimeline(
    patient.observations,
    policy.missingDataPolicy,
    policy.maxCarryHours
  );
  const assessments = resolvedTimeline.map((r) => computeNEWS2(r, patient.spo2Scale));
  const quality = computeObservationQuality(patient.observations);
  const trendProfile = computeTrends(patient.observations);

  const firedAlerts: AlertEvent[] = [];
  let consecutiveQualifying = 0;
  let lastAlertTimeHours = -999;
  let suppressedByCooldown = 0;
  let suppressedByPersistence = 0;

  const cooldownHours = policy.cooldownMinutes / 60;

  const riskOrder: Record<RiskTier, number> = {
    Low: 0,
    'Low-Medium': 1,
    Medium: 2,
    High: 3,
  };
  let rawMaxRiskTier: RiskTier = 'Low';

  for (let i = 0; i < resolvedTimeline.length; i++) {
    const res = resolvedTimeline[i];
    const ass = assessments[i];
    if (riskOrder[ass.riskTier] > riskOrder[rawMaxRiskTier]) {
      rawMaxRiskTier = ass.riskTier;
    }

    // Running prefix trend for realistic online evaluation
    const prefixObs = resolvedTimeline.slice(0, i + 1).map((x) => x.raw);
    const prefixTrends = computeTrends(prefixObs);
    const check = qualifiesForAlert(ass, prefixTrends.trendFlags.length, policy);

    if (check.qualifies) {
      consecutiveQualifying++;
      if (consecutiveQualifying < policy.persistenceCount) {
        suppressedByPersistence++;
        continue;
      }
      if (res.raw.timestampHours - lastAlertTimeHours < cooldownHours) {
        suppressedByCooldown++;
        continue;
      }
      const topFactors = ass.contributions
        .filter((c) => (c.score ?? 0) > 0)
        .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
        .slice(0, 3)
        .map((c) => `${c.label} ${c.valueDisplay}${c.unit ? ` ${c.unit}` : ''} (+${c.score})`);

      firedAlerts.push({
        id: `${patient.id}-alert-${i + 1}`,
        patientId: patient.id,
        obsId: res.raw.id,
        timestampHours: res.raw.timestampHours,
        clockLabel: res.raw.clockLabel,
        news2Score: ass.aggregateScore,
        maxPossibleScore: ass.maxPossibleScore,
        riskTier: ass.riskTier,
        triggerType: check.triggerType,
        triggerSummary: check.summary,
        topFactors,
        hasMissingDataAtAlert: res.missingCount > 0 || res.carriedCount > 0,
        completenessPct: ass.completenessPct,
      });
      lastAlertTimeHours = res.raw.timestampHours;
    } else {
      consecutiveQualifying = 0;
    }
  }

  // Classify outcome against ground-truth deterioration event (if any)
  let outcomeClassification: PatientEvaluationResult['outcomeClassification'] = 'TN';
  let firstRelevantAlertHours: number | null = null;
  let leadTimeHours: number | null = null;
  let caughtEarly = false;

  if (patient.hasGroundTruthEvent && patient.eventTimestampHours !== null) {
    // Allow alerts fired before or within +0.5h of onset window to count as detection
    const timelyAlerts = firedAlerts.filter(
      (a) => a.timestampHours <= patient.eventTimestampHours! + 0.5
    );
    if (timelyAlerts.length > 0) {
      outcomeClassification = 'TP';
      firstRelevantAlertHours = timelyAlerts[0].timestampHours;
      leadTimeHours = +(patient.eventTimestampHours - firstRelevantAlertHours).toFixed(1);
      caughtEarly = leadTimeHours >= 2.0;
    } else {
      outcomeClassification = 'FN';
    }
  } else {
    outcomeClassification = firedAlerts.length > 0 ? 'FP' : 'TN';
    if (firedAlerts.length > 0) {
      firstRelevantAlertHours = firedAlerts[0].timestampHours;
    }
  }

  return {
    patient,
    resolvedTimeline,
    assessments,
    latestResolved: resolvedTimeline[resolvedTimeline.length - 1],
    latestAssessment: assessments[assessments.length - 1],
    trendProfile,
    quality,
    firedAlerts,
    suppressedByCooldown,
    suppressedByPersistence,
    outcomeClassification,
    firstRelevantAlertHours,
    leadTimeHours,
    caughtEarly,
    rawMaxRiskTier,
  };
}

function medianOf(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : +((s[mid - 1] + s[mid]) / 2).toFixed(1);
}

export function runCohortEvaluation(
  patients: PatientRecord[],
  policy: AlertPolicy
): CohortEvaluationSummary {
  const patientResults = patients.map((p) => evaluatePatient(p, policy));

  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  let totalAlerts = 0;
  let falseAlertEvents = 0;
  let totalPatientHours = 0;
  let suppressedByCooldownTotal = 0;
  let suppressedByPersistenceTotal = 0;
  const leadTimes: number[] = [];
  let earlyCaught = 0;

  for (const r of patientResults) {
    if (r.outcomeClassification === 'TP') tp++;
    else if (r.outcomeClassification === 'FP') fp++;
    else if (r.outcomeClassification === 'FN') fn++;
    else tn++;

    totalAlerts += r.firedAlerts.length;
    if (!r.patient.hasGroundTruthEvent) {
      falseAlertEvents += r.firedAlerts.length;
    }
    totalPatientHours += Math.max(12, r.quality.windowHours);
    suppressedByCooldownTotal += r.suppressedByCooldown;
    suppressedByPersistenceTotal += r.suppressedByPersistence;

    if (r.leadTimeHours !== null) {
      leadTimes.push(r.leadTimeHours);
    }
    if (r.caughtEarly) earlyCaught++;
  }

  const totalPatientDays = Math.max(0.5, totalPatientHours / 24);
  const sensitivity = tp + fn > 0 ? tp / (tp + fn) : 0;
  const specificity = tn + fp > 0 ? tn / (tn + fp) : 0;
  const ppv = tp + fp > 0 ? tp / (tp + fp) : 0;
  const npv = tn + fn > 0 ? tn / (tn + fn) : 0;
  const nne = ppv > 0 ? +(1 / ppv).toFixed(2) : null;
  const alertsPerBed24h = +(totalAlerts / totalPatientDays).toFixed(2);
  const falseAlarmsPer100PtDays = +((falseAlertEvents / totalPatientDays) * 100).toFixed(1);
  const medianLeadTimeHours = medianOf(leadTimes);
  const earlyDetectionRate = tp + fn > 0 ? earlyCaught / (tp + fn) : 0;

  // Sweep aggregate threshold 1..10 keeping other policy settings fixed
  const thresholdCurve: ThresholdCurvePoint[] = [];
  for (let th = 1; th <= 10; th++) {
    const swept = patients.map((p) =>
      evaluatePatient(p, { ...policy, aggregateThreshold: th })
    );
    let stp = 0;
    let sfp = 0;
    let sfn = 0;
    let stn = 0;
    let sFalseEvents = 0;
    const sLeads: number[] = [];
    for (const r of swept) {
      if (r.outcomeClassification === 'TP') stp++;
      else if (r.outcomeClassification === 'FP') sfp++;
      else if (r.outcomeClassification === 'FN') sfn++;
      else stn++;
      if (!r.patient.hasGroundTruthEvent) sFalseEvents += r.firedAlerts.length;
      if (r.leadTimeHours !== null) sLeads.push(r.leadTimeHours);
    }
    thresholdCurve.push({
      threshold: th,
      sensitivity: stp + sfn > 0 ? stp / (stp + sfn) : 0,
      specificity: stn + sfp > 0 ? stn / (stn + sfp) : 0,
      falsePositiveRate: stn + sfp > 0 ? sfp / (stn + sfp) : 0,
      ppv: stp + sfp > 0 ? stp / (stp + sfp) : 0,
      falseAlarmsPer100PtDays: +((sFalseEvents / totalPatientDays) * 100).toFixed(1),
      medianLeadTimeHours: medianOf(sLeads),
      tp: stp,
      fp: sfp,
      fn: sfn,
      tn: stn,
    });
  }

  // Missingness / Irregularity robustness breakdown
  const bands: Array<'Low' | 'Moderate' | 'High'> = ['Low', 'Moderate', 'High'];
  const missingnessBreakdown = bands.map((band) => {
    const subset = patientResults.filter((r) => r.quality.irregularityBand === band);
    const n = subset.length;
    return {
      band,
      patientCount: n,
      avgCompletenessPct:
        n > 0 ? Math.round(subset.reduce((s, r) => s + r.quality.completenessPct, 0) / n) : 0,
      avgMaxGapHours:
        n > 0 ? +(subset.reduce((s, r) => s + r.quality.maxGapHours, 0) / n).toFixed(1) : 0,
      alertCount: subset.reduce((s, r) => s + r.firedAlerts.length, 0),
      tp: subset.filter((r) => r.outcomeClassification === 'TP').length,
      fp: subset.filter((r) => r.outcomeClassification === 'FP').length,
      fn: subset.filter((r) => r.outcomeClassification === 'FN').length,
    };
  });

  return {
    patientResults,
    tp,
    fp,
    fn,
    tn,
    sensitivity,
    specificity,
    ppv,
    npv,
    nne,
    totalAlerts,
    falseAlertEvents,
    alertsPerBed24h,
    falseAlarmsPer100PtDays,
    suppressedByCooldownTotal,
    suppressedByPersistenceTotal,
    medianLeadTimeHours,
    earlyDetectionRate,
    thresholdCurve,
    missingnessBreakdown,
  };
}
