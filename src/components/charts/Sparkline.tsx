interface SparklineProps {
  values: Array<number | null>;
  color?: string;
  threshold?: number;
  width?: number;
  height?: number;
  ariaLabel?: string;
}

export function Sparkline({
  values,
  color = '#1D4ED8',
  threshold,
  width = 88,
  height = 26,
  ariaLabel = 'Trend sparkline',
}: SparklineProps) {
  const valid = values.filter((v): v is number => v !== null && !Number.isNaN(v));
  if (valid.length === 0) {
    return (
      <span className="inline-block text-[11px] font-mono text-[#64748B] tabular-nums">
        No data
      </span>
    );
  }

  const padX = 3;
  const padY = 4;
  const minVal = Math.min(...valid, threshold ?? Infinity, 0);
  const maxVal = Math.max(...valid, threshold ?? -Infinity, 7);
  const range = Math.max(1, maxVal - minVal);

  const toX = (i: number) =>
    values.length === 1
      ? width / 2
      : padX + (i / (values.length - 1)) * (width - padX * 2);
  const toY = (v: number) => padY + (1 - (v - minVal) / range) * (height - padY * 2);

  // Build segments; render dashed bridges over nulls
  const segments: Array<{ x1: number; y1: number; x2: number; y2: number; dashed: boolean }> = [];
  let prevIdx: number | null = null;
  for (let i = 0; i < values.length; i++) {
    if (values[i] === null) continue;
    if (prevIdx !== null) {
      segments.push({
        x1: toX(prevIdx),
        y1: toY(values[prevIdx]!),
        x2: toX(i),
        y2: toY(values[i]!),
        dashed: i - prevIdx > 1,
      });
    }
    prevIdx = i;
  }

  const lastIdx = prevIdx!;
  const lastVal = values[lastIdx]!;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible shrink-0"
      role="img"
      aria-label={ariaLabel}
    >
      {threshold !== undefined && (
        <line
          x1={padX}
          x2={width - padX}
          y1={toY(threshold)}
          y2={toY(threshold)}
          stroke="#CBD5E1"
          strokeWidth={1}
          strokeDasharray="2 2"
        />
      )}
      {segments.map((seg, idx) => (
        <line
          key={idx}
          x1={seg.x1}
          y1={seg.y1}
          x2={seg.x2}
          y2={seg.y2}
          stroke={seg.dashed ? '#94A3B8' : color}
          strokeWidth={seg.dashed ? 1.1 : 1.6}
          strokeDasharray={seg.dashed ? '2.5 2' : undefined}
          strokeLinecap="round"
        />
      ))}
      <circle cx={toX(lastIdx)} cy={toY(lastVal)} r={2.5} fill={color} />
    </svg>
  );
}
