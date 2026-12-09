export const chunkSize = 4;
export const syncCases = {
  delta: { base: 'ABCDEF', local: 'AXCYEF', remote: 'ABCDEF', budget: 8, conflicts: {} },
  merge: { base: 'ABCDEF', local: 'AXCUEF', remote: 'ABCVET', budget: 4, conflicts: { 3: 'remote' } },
  race: { base: 'ABCDEF', local: 'ABXDYF', remote: 'ABCDEF', budget: 8, conflicts: { 2: 'local' }, surprise: 'ABZDEQ' },
};

export function startSync(scenario) {
  return { scenario, remote: scenario.remote, fetched: scenario.remote, rev: 1, seen: 1, raced: false, published: null };
}

export function refreshSync(state) {
  state.fetched = state.remote;
  state.seen = state.rev;
}

export function planSync(state, resolution) {
  return [...state.scenario.base].map((base, index) => {
    const local = state.scenario.local[index];
    const remote = state.fetched[index];
    const conflict = local !== base && remote !== base && local !== remote;
    const option = resolution[index];
    const result = conflict ? (option === 'local' ? local : option === 'remote' ? remote : null) : local === base ? remote : local;
    return { local, remote, result, conflict, missing: result && !state.fetched.includes(result) };
  });
}

export function publishSync(state, resolution, uploads) {
  if (state.published) return { status: 'published' };
  if (state.scenario.surprise && !state.raced) {
    state.remote = state.scenario.surprise;
    state.rev += 1;
    state.raced = true;
  }
  if (state.seen !== state.rev) return { status: 'stale' };
  const plan = planSync(state, resolution);
  if (plan.some(({ conflict, result }) => conflict && !result)) return { status: 'resolve' };
  if (Object.entries(state.scenario.conflicts).some(([index, source]) => resolution[index] !== source)) return { status: 'policy' };
  const selected = [...new Set(uploads)];
  if (selected.some((index) => !Number.isInteger(index) || !plan[index])) return { status: 'missing' };
  const hashes = new Set(selected.map((index) => plan[index].result));
  if (plan.some(({ missing, result }) => missing && !hashes.has(result))) return { status: 'missing' };
  if (selected.length * chunkSize > state.scenario.budget) return { status: 'budget' };
  state.remote = plan.map(({ result }) => result).join('');
  state.rev += 1;
  state.published = state.remote;
  refreshSync(state);
  return { status: 'passed', bytes: selected.length * chunkSize, revision: state.rev };
}
