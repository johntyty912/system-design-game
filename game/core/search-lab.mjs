export const searchModes = ['scan', 'index'];
export const refreshTurns = [1, 2, 3];
export const icons = { rail: '▥', spark: 'ϟ', wave: '≈' };
const initial = ['rail', 'wave', 'spark', 'rail', 'wave', 'spark', 'wave', 'rail', 'rail', 'wave', 'spark', 'rail'];

// Every input is [edits as [document ID, term] pairs, query term].
export const searchCases = {
  depot: { latency: 36, writes: 7, stale: 0, waves: [
    [[], 'rail'], [[[0, 'spark']], 'rail'], [[[5, 'wave']], 'rail'], [[[4, 'spark']], 'wave'], [[], 'rail'], [[], 'spark'],
  ] },
  alerts: { latency: 30, writes: 12, stale: 0, waves: [
    [[[1, 'rail']], 'wave'], [[], 'spark'], [[[6, 'spark']], 'spark'], [[[2, 'wave']], 'spark'], [[], 'rail'], [[[11, 'wave']], 'wave'],
  ] },
};

export function startSearch(scenario, mode = 'scan', interval = 2) {
  const documents = initial.slice();
  const index = Object.fromEntries(Object.keys(icons).map((term) => [term, new Set(documents.flatMap((value, id) => value === term ? [id] : []))]));
  return { scenario, mode, interval, documents, index, pending: new Map(), history: [] };
}

export function searchStep(state) {
  const turn = state.history.length + 1;
  const spec = state.scenario.waves[turn - 1];
  if (!spec) return null;
  const [updates, term] = spec;
  for (const [id, value] of updates) {
    if (state.mode === 'index') state.pending.set(id, { before: state.pending.get(id)?.before ?? state.documents[id], value });
    state.documents[id] = value;
  }
  let upkeep = 0;
  if (state.mode === 'index' && turn % state.interval === 0 && state.pending.size) {
    upkeep = 2 + state.pending.size;
    for (const [id, { before, value }] of state.pending) {
      state.index[before].delete(id);
      state.index[value].add(id);
    }
    state.pending.clear();
  }
  const expected = state.documents.flatMap((value, id) => value === term ? [id] : []);
  const matches = state.mode === 'index' ? [...state.index[term]] : expected;
  const stale = new Set([...expected.filter((id) => !matches.includes(id)), ...matches.filter((id) => !expected.includes(id))]);
  const latency = state.mode === 'index' ? 1 + matches.length : state.documents.length;
  const event = { matches, stale, term, latency, upkeep };
  state.history.push(event);
  return event;
}

export function searchReport(state) {
  const latency = state.history.reduce((total, event) => total + event.latency, 0);
  const writes = state.history.reduce((total, event) => total + event.upkeep, 0);
  const stale = state.history.reduce((total, event) => total + event.stale.size, 0);
  const done = state.history.length === state.scenario.waves.length;
  return { latency, writes, stale, done, passed: done && latency <= state.scenario.latency && writes <= state.scenario.writes && stale <= state.scenario.stale };
}
