export const orderStages = ['reserve', 'charge', 'dispatch', 'receipt'];
export const orderCases = {
  checkout: { fault: 'charge', failure: 'after', attempts: 5 },
  packing: { fault: 'dispatch', failure: 'before', attempts: 5 },
};

export function startOrder(scenario, durable, stable) {
  return { scenario, durable, stable, cursor: 0, paused: false, faultUsed: false, attempts: 0,
    journal: [], effects: Object.fromEntries(orderStages.map((stage) => [stage, new Set()])), log: [] };
}

export function replayOrder(journal) {
  let next = 0;
  for (const stage of journal) {
    if (stage !== orderStages[next]) break;
    next += 1;
  }
  return next;
}

export function runOrderStage(state) {
  const stage = orderStages[state.cursor];
  if (!stage || state.paused) return null;
  state.attempts += 1;
  const fault = stage === state.scenario.fault && !state.faultUsed;
  const requestId = state.stable ? `order:${stage}` : `order:${stage}:${state.attempts}`;
  if (!fault || state.scenario.failure === 'after') state.effects[stage].add(requestId);
  if (fault) {
    state.faultUsed = true;
    state.paused = true;
  } else {
    if (state.durable) state.journal.push(stage);
    state.cursor += 1;
  }
  const result = { stage, status: fault ? state.scenario.failure : 'done' };
  state.log.push(result);
  return result;
}

export function resumeOrder(state) {
  if (!state.paused) return false;
  state.cursor = replayOrder(state.journal);
  state.paused = false;
  return true;
}

export function orderReport(state) {
  const done = state.cursor === orderStages.length;
  const charges = state.effects.charge.size;
  const duplicates = Object.values(state.effects).reduce((total, keys) => total + Math.max(0, keys.size - 1), 0);
  return { done, charges, duplicates, attempts: state.attempts,
    passed: done && state.attempts <= state.scenario.attempts && !duplicates && orderStages.every((stage) => state.effects[stage].size === 1) };
}
