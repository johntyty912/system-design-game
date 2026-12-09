const deliveries = [[['a1'], ['b1']], [['a2'], ['b2']], [['b2'], ['a2']], [['b1','b2'], ['a1','a2']]];
export const sharedCases = {
  document: { base: 'AB', deliveries, ops: {
    a1: { add: 'X', after: 'base-a' }, a2: { remove: 'z-base-b' },
    b1: { add: 'Y', after: 'base-a' }, b2: { add: 'Z', after: 'b1' },
  } },
  canvas: { base: { x: 1, width: 2, tint: 'blue' }, deliveries, ops: {
    a1: { field: 'x', value: 3 }, a2: { field: 'width', value: 4 },
    b1: { field: 'tint', value: 'amber' }, b2: { field: 'x', value: 5 },
  } },
};

export function materializeBoard(scenario, ids) {
  if (typeof scenario.base !== 'string') {
    const object = { ...scenario.base };
    const byVersion = [...ids].sort((a, b) => Number(a[1]) - Number(b[1]) || a.localeCompare(b, 'en'));
    for (const id of byVersion) {
      const { field, value } = scenario.ops[id];
      object[field] = value;
    }
    return object;
  }
  const nodes = [{ id: 'base-a', value: 'A', after: '' }, { id: 'z-base-b', value: 'B', after: 'base-a' }];
  const tombstones = new Set();
  for (const id of ids) {
    const { add, after, remove } = scenario.ops[id];
    if (remove) tombstones.add(remove);
    if (add) nodes.push({ id, after, value: add });
  }
  function visit(parent) {
    return nodes.filter(({ after }) => after === parent).sort((a, b) => a.id.localeCompare(b.id, 'en')).map(({ id, value }) =>
      (tombstones.has(id) ? '' : value) + visit(id)).join('');
  }
  return visit('');
}

export function startSharedBoard(scenario, mode) {
  return { scenario, mode, tick: 0, logs: [new Set(), new Set()] };
}

export function sharedStep(state) {
  const round = state.scenario.deliveries[state.tick];
  if (!round) return false;
  round.forEach((ids, side) => {
    for (const id of ids) {
      if (state.mode === 'snapshot') state.logs[side] = new Set(Object.keys(state.scenario.ops).filter((op) => op[0] === id[0] && op[1] <= id[1]));
      else state.logs[side].add(id);
    }
  });
  state.tick += 1;
  return true;
}

export function sharedReport(state) {
  const view = state.logs.map((ids) => materializeBoard(state.scenario, ids));
  const truth = materializeBoard(state.scenario, Object.keys(state.scenario.ops));
  const done = state.tick === state.scenario.deliveries.length;
  const converged = JSON.stringify(view[0]) === JSON.stringify(view[1]);
  const preserved = converged && JSON.stringify(view[0]) === JSON.stringify(truth);
  return { view, truth, done, converged, preserved, passed: done && preserved };
}
