import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const categories = ['benchmark', 'blink.user_timing', 'cc', 'devtools.timeline', 'gpu', 'input', 'latencyInfo',
  'renderer.scheduler', 'toplevel', 'viz', 'graphics.pipeline', 'disabled-by-default-devtools.timeline.frame',
  'disabled-by-default-cc.debug.scheduler.frames'];
const stageName = /RunTask|BeginFrame|BeginMainFrame|AnimationFrame|PipelineReporter|Graphics\.Pipeline|Swap|WaitFor|SyncToken|VSync|VBlank|Present|DrawAnd|DrawFrame|Commit|Flush|EventLatency|EventDispatch|InputHandler|InputEvent|LatencyInfo|VisualState|Activate|Skipped|Schedule|DirectComposition/i;

function stages(events, begin, end) {
  const active = new Map();
  const slices = [];
  for (const event of events) {
    if (!Number.isFinite(event.ts)) continue;
    if (event.ph === 'X' || event.ph === 'I' || event.ph === 'i' || event.ph === 'n' || event.ph === 'R') {
      if (event.ts >= begin && event.ts <= end && stageName.test(event.name)) slices.push(event);
    } else if (event.ph === 'B' || event.ph === 'E' || event.ph === 'b' || event.ph === 'e') {
      const sync = event.ph === 'B' || event.ph === 'E';
      const key = sync ? `${event.pid}:${event.tid}` : `${event.pid}:${event.name}:${event.id ?? JSON.stringify(event.id2)}`;
      if (event.ph === 'B' || event.ph === 'b') {
        if (!active.has(key)) active.set(key, []);
        active.get(key).push(event);
      } else {
        const start = active.get(key)?.pop();
        if (start && start.ts >= begin && start.ts <= end && stageName.test(start.name)) {
          slices.push({ ...start, dur: event.ts - start.ts });
        }
      }
    }
  }
  return slices;
}

function percentiles(values) {
  const ordered = values.toSorted((a, b) => a - b);
  const percentile = p => ordered.length ? ordered[Math.floor((ordered.length - 1) * p)] : null;
  return { p50: percentile(.5), p95: percentile(.95), p99: percentile(.99) };
}

export function summarizeTrace(trace, label) {
  const events = trace.traceEvents;
  const start = events.find(event => event.name === `pacing:${label}:begin`);
  const end = events.find(event => event.name === `pacing:${label}:end`);
  assert.ok(start && end && end.ts > start.ts, `Chrome trace did not record bounds for ${label}`);
  const processes = new Map();
  const threads = new Map();
  for (const event of events) {
    if (event.name === 'process_name') processes.set(event.pid, event.args.name);
    if (event.name === 'thread_name') threads.set(`${event.pid}:${event.tid}`, event.args.name);
  }
  const groups = new Map();
  const track = (pid, tid) => ({ pid, tid, process: processes.get(pid), thread: threads.get(`${pid}:${tid}`) });
  for (const event of stages(events, start.ts, end.ts)) {
    const key = `${event.pid}:${event.tid}:${event.name}`;
    if (!groups.has(key)) groups.set(key, { ...track(event.pid, event.tid), name: event.name, times: [], durations: [], threadDurations: [] });
    const group = groups.get(key);
    group.times.push((event.ts - start.ts) / 1000);
    if (event.name === 'Swap throttled') {
      group.pendingSwaps = event.args?.pending_swaps;
      group.maxPendingSwaps = event.args?.max_pending_swaps;
    }
    if (Number.isFinite(event.dur)) {
      const duration = event.dur / 1000;
      group.durations.push(duration);
      if (duration > (group.durationMax ?? 0)) {
        group.durationMax = duration;
        group.cpuAtMax = Number.isFinite(event.tdur) ? event.tdur / 1000 : null;
      }
    }
    if (Number.isFinite(event.tdur)) group.threadDurations.push(event.tdur / 1000);
  }
  const results = [...groups.values()].map(({ times, durations, threadDurations, ...group }) => {
    times.sort((a, b) => a - b);
    const intervals = times.slice(1).map((time, index) => time - times[index]);
    return { ...group, hits: times.length, intervals: percentiles(intervals), duration: percentiles(durations), threadCpu: percentiles(threadDurations),
      durationTotal: durations.reduce((sum, ms) => sum + ms, 0) };
  });
  return { windowMs: (end.ts - start.ts) / 1000, rendererMain: track(start.pid, start.tid),
    events: results.sort((a, b) => b.durationTotal - a.durationTotal || b.hits - a.hits) };
}

export async function capture(cdp, directory, label, action) {
  let stream;
  const completed = new Promise(resolve => cdp.once('Tracing.tracingComplete', resolve));
  await cdp.send('Tracing.start', { transferMode: 'ReturnAsStream', streamFormat: 'json',
    traceConfig: { recordMode: 'recordUntilFull', includedCategories: categories } });
  try {
    let measured;
    try { measured = await action(); }
    finally {
      await cdp.send('Tracing.end');
      const result = await completed;
      stream = result.stream;
      assert.ok(stream && !result.dataLossOccurred, `Chrome trace incomplete for ${label}`);
    }
    const chunks = [];
    let eof = false;
    while (!eof) {
      const result = await cdp.send('IO.read', { handle: stream, size: 1048576 });
      chunks.push(Buffer.from(result.data, result.base64Encoded ? 'base64' : 'utf8'));
      eof = result.eof;
    }
    const data = Buffer.concat(chunks);
    await writeFile(join(directory, `${label}.trace.json.gz`), gzipSync(data));
    measured.chromeTrace = summarizeTrace(JSON.parse(data), label);
    return measured;
  } finally {
    if (stream) await cdp.send('IO.close', { handle: stream });
  }
}
