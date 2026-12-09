export const streamLagChoices = [0, 2, 4];
export const streamWindow = 4;
export const streamScenarios = {
  clicks: { lag: 2, trace: [
    ['A', 0, 'amber'], ['B', 1, 'teal'], ['C', 4, 'amber'], ['D', 2, 'amber'], ['E', 5, 'teal'], ['E', 5, 'teal'],
    [null, 6], ['F', 8, 'amber'], ['G', 6, 'teal'], ['H', 7, 'teal'], [null, 10], ['J', 12, 'amber'], ['I', 9, 'teal'], [null, 14], [null, 18], [null, 20],
  ] },
  backlog: { lag: 4, trace: [
    ['A', 0, 'amber'], ['B', 1, 'teal'], ['C', 4, 'amber'], [null, 6], [null, 7], ['D', 3, 'amber'], ['C', 4, 'amber'],
    ['E', 8, 'teal'], [null, 10], [null, 11], ['F', 7, 'teal'], ['G', 12, 'amber'], [null, 14], [null, 16], [null, 20],
  ] },
};

export const startStream = (scenario, lag, dedupe) => ({ scenario, lag, dedupe, high: 0, watermark: -lag,
  history: [], windows: {}, seen: new Set(), late: 0, duplicate: 0, countedAgain: 0, delay: 0 });

const windowEnd = (when) => Math.floor(when / streamWindow) * streamWindow + streamWindow;

export function streamTimingStep(state) {
  const item = state.scenario.trace[state.history.length];
  if (!item) return null;
  const [id, time, kind] = item;
  const end = windowEnd(time);
  let status = 'clock';
  if (id) {
    const seen = state.seen.has(id);
    if (seen && state.dedupe) {
      state.duplicate += 1;
      status = 'duplicate';
    } else if (end <= state.watermark) {
      state.late += 1;
      status = 'late';
    } else {
      state.seen.add(id);
      const bucket = state.windows[end] ??= { amber: 0, teal: 0, closed: false };
      bucket[kind] += 1;
      if (seen) state.countedAgain += 1;
      status = 'counted';
    }
  }
  state.high = Math.max(state.high, time);
  state.watermark = state.high - state.lag;
  for (const [boundary, bucket] of Object.entries(state.windows)) {
    if (bucket.closed || Number(boundary) > state.watermark) continue;
    bucket.closed = true;
    state.delay = Math.max(state.delay, state.high - Number(boundary));
  }
  const result = { id, time, kind, status };
  state.history.push(result);
  return result;
}

export function streamTimingReport(state) {
  const done = state.history.length === state.scenario.trace.length;
  const expected = new Set(state.scenario.trace.map(([id]) => id).filter(Boolean)).size;
  return { done, expected, seen: state.seen.size, late: state.late, duplicate: state.duplicate,
    countedAgain: state.countedAgain, delay: state.delay, passed: done && state.seen.size === expected &&
      !state.countedAgain && state.delay <= state.scenario.lag && Object.values(state.windows).every((bucket) => bucket.closed) };
}
