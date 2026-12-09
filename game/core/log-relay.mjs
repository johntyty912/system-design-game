const rows = (keys) => [...keys].map((key, index) => [Number(key), index + 1]);
export const logCases = {
  restart: { waves: ['01', '01', '01', '01', '01', '', '', '', '', ''].map(rows), startup: 2, fault: 4, budget: 10 },
  backlog: { waves: ['012', '012', '012', '', '012', '', '', '', '', ''].map(rows), startup: 3, fault: 6, budget: 16 },
};

export function startLog(scenario, settings) {
  return { scenario, settings, turn: 0, lanes: Array.from({ length: settings.partitions }, () => ({ entries: [], next: 0, cursor: 0, saved: 0 })),
    seen: new Set(), applied: 0, repeats: 0, expired: 0, total: 0, failover: 0 };
}

export function logStep(state) {
  const incoming = state.scenario.waves[state.turn];
  if (!incoming) return false;
  const turn = ++state.turn;
  for (const [key, delta] of incoming) {
    const lane = state.lanes[key % state.lanes.length];
    lane.entries.push({ offset: lane.next++, id: ++state.total, turn, delta });
  }
  const fault = turn === state.scenario.fault;
  for (const lane of state.lanes) {
    lane.entries = lane.entries.filter((entry) => turn - entry.turn < state.settings.retention);
    const earliest = lane.entries[0]?.offset ?? lane.next;
    if (lane.cursor < earliest) {
      state.expired += earliest - lane.cursor;
      lane.cursor = earliest;
    }
    if (turn <= state.scenario.startup) continue;
    const entry = lane.entries.find(({ offset }) => offset === lane.cursor);
    if (entry) {
      const duplicate = state.seen.has(entry.id);
      if (!duplicate || !state.settings.dedupe) {
        state.applied += entry.delta;
        if (duplicate) state.repeats += 1;
        state.seen.add(entry.id);
      }
      lane.cursor += 1;
    }
    if (fault) {
      const restart = state.settings.restart === 'latest' ? lane.next : lane.saved;
      state.failover += Math.max(0, lane.cursor - restart);
      lane.cursor = restart;
    } else lane.saved = lane.cursor;
  }
  return true;
}

export function logReport(state) {
  const done = state.turn === state.scenario.waves.length;
  const cost = state.settings.retention * state.settings.partitions;
  const missing = state.total - state.seen.size;
  const lag = state.lanes.reduce((total, lane) => total + lane.next - lane.cursor, 0);
  return { done, cost, missing, lag, repeats: state.repeats, expired: state.expired, applied: state.applied,
    passed: done && !lag && !missing && !state.repeats && cost <= state.scenario.budget };
}
