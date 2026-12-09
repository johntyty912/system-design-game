export const alertCases = {
  ingest: { faulty: [4, 5], alarmBy: 6, history: 12, maxSeries: 3, slots: 10, maxRaw: 8 },
  pulse: { faulty: [8], alarmBy: 9, history: 12, maxSeries: 3, slots: 14, maxRaw: 10 },
};

export const alarmDefaults = { grouping: 'all', bucket: 4, retention: 12, compact: false };
export const alarmOptions = { grouping: ['all', 'route', 'client'], bucket: [1, 2, 4], retention: [4, 8, 12] };

export function startAlarm(scenario, settings) {
  return { scenario, settings, turn: 0, raw: new Map(), archive: new Map(), alarms: [], traces: [], peakSeries: 0, peakSlots: 0, peakRaw: 0 };
}

function entry(map, time, route, width, key = route) {
  const composite = `${time}/${key}`;
  if (!map.has(composite)) map.set(composite, { time, route, width, total: 0, errors: 0, key });
  return map.get(composite);
}

export function alarmStep(state) {
  if (state.turn === state.scenario.history) return false;
  const slot = state.turn++;
  const { bucket, grouping, retention, compact } = state.settings;
  const time = Math.floor(slot / bucket) * bucket;
  const burst = state.scenario.faulty.includes(slot);
  const clients = burst ? 7 : 4;
  const summary = {};
  for (const route of ['read', 'sync']) {
    summary[route] = burst && route === 'sync' ? 4 : 0;
    for (let id = 0; id < clients; id += 1) {
      const tag = grouping === 'all' ? 'all' : grouping === 'client' ? `${route}/${slot % 4}-${id}` : route;
      const point = entry(state.raw, time, grouping === 'all' ? 'all' : route, bucket, tag);
      point.total += 10;
      point.errors += summary[route];
    }
  }
  state.traces.push(summary);
  if (state.turn % bucket === 0) {
    for (const point of state.raw.values()) {
      if (point.time === time && point.total >= 20 && point.errors / point.total >= 0.25) state.alarms.push({ ...point, detected: state.turn });
    }
  }
  for (const [key, point] of state.raw) {
    if (point.time + bucket > state.turn - retention) continue;
    if (compact) {
      const archive = entry(state.archive, Math.floor(point.time / 4) * 4, point.route, 4);
      archive.total += point.total;
      archive.errors += point.errors;
    }
    state.raw.delete(key);
  }
  const series = new Set([...state.raw.values(), ...state.archive.values()].map(({ key }) => key));
  state.peakSeries = Math.max(state.peakSeries, series.size);
  state.peakSlots = Math.max(state.peakSlots, state.raw.size + state.archive.size);
  state.peakRaw = Math.max(state.peakRaw, state.raw.size);
  return true;
}

export function alarmReport(state) {
  const done = state.turn === state.scenario.history;
  const alert = state.alarms.find(({ route }) => route === 'sync');
  const oldest = Math.min(...[...state.raw.values(), ...state.archive.values()].map(({ time }) => time));
  const { peakSeries, peakSlots, peakRaw, scenario } = state;
  return { done, alert, oldest: Number.isFinite(oldest) ? oldest : null, peakSeries, peakSlots, peakRaw,
    passed: done && alert?.detected <= scenario.alarmBy && oldest === 0 && peakSeries <= scenario.maxSeries &&
      peakSlots <= scenario.slots && peakRaw <= scenario.maxRaw };
}
