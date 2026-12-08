import assert from 'node:assert/strict';

export function summarizeFrames(samples) {
  const sorted = key => samples.map(sample => sample[key]).filter(Number.isFinite).sort((a, b) => a - b);
  const percentile = (values, fraction) => values[Math.ceil(values.length * fraction) - 1] ?? null;
  const median = key => percentile(sorted(key), .5);
  const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
  const times = sorted('frameMs');
  assert(times.length > 0, 'Expected at least one submitted frame interval');
  return {
    frames: times.length,
    fps: 1000 / mean(times),
    low1: 1000 / mean(times.slice(-Math.ceil(times.length * .01))),
    p50: percentile(times, .5),
    p95: percentile(times, .95),
    p99: percentile(times, .99),
    cpu: median('renderCpuMs'),
    gpu: median('gpuMs'),
    calls: median('calls'),
    triangles: median('triangles'),
    textures: median('textures'),
    geometries: median('geometries'),
  };
}
