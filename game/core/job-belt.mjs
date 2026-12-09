export const beltShifts = {
  relay: { turns: 12, limit: 4, lagLimit: 4, faults: [{ worker: 0, turn: 3, length: 2 }], jobs: [
    ['A', 0, 2, 7], ['B', 0, 3, 6], ['C', 1, 1, 5], ['D', 2, 2, 8], ['E', 3, 2, 10], ['F', 5, 1, 10],
  ] },
  crunch: { turns: 14, limit: 4, lagLimit: 5, faults: [{ worker: 1, turn: 4, length: 2 }, { worker: 0, turn: 8, length: 2 }], jobs: [
    ['A', 0, 3, 5], ['B', 0, 3, 7], ['C', 1, 1, 6], ['D', 2, 1, 8], ['E', 3, 2, 10], ['F', 5, 3, 13], ['G', 8, 2, 13],
  ] },
};

function enqueue(state, job, first = false) {
  if (state.waiting.length === state.shift.limit) state.overflow.push(job.id);
  else if (first) state.waiting.unshift(job);
  else state.waiting.push(job);
}

export function startBelt(shift, ack = 'early', dedupe = false) {
  const jobs = shift.jobs.map(([id, arrival, length, due]) => ({ id, arrival, length, due }));
  const state = { shift, ack, dedupe, jobs, turn: 0, waiting: [], workers: [null, null], offline: [0, 0],
    doneAt: {}, firstClaim: {}, overflow: [], lost: [], duplicates: 0, deduped: 0, requeued: 0 };
  jobs.filter(({ arrival }) => arrival === 0).forEach((job) => enqueue(state, job));
  return state;
}

export function assignBelt(state, worker, id) {
  const index = state.waiting.findIndex((job) => job.id === id);
  if (![0, 1].includes(worker) || index === -1 || state.turn === state.shift.turns || state.workers[worker] || state.offline[worker] > state.turn) return false;
  const [job] = state.waiting.splice(index, 1);
  state.firstClaim[job.id] ??= state.turn;
  state.workers[worker] = { job, remaining: job.length };
  return true;
}

export function beltStep(state) {
  if (state.turn === state.shift.turns) return false;
  state.turn += 1;
  const { turn } = state;
  for (const event of state.shift.faults.filter((fault) => fault.turn === turn)) {
    const active = state.workers[event.worker];
    state.offline[event.worker] = turn + event.length;
    state.workers[event.worker] = null;
    if (!active) continue;
    if (state.ack === 'late') {
      state.requeued += 1;
      enqueue(state, active.job, true);
    } else state.lost.push(active.job.id);
  }
  state.workers.forEach((active, index) => {
    if (!active) return;
    if (active.remaining === 0) {
      state.workers[index] = null;
      return;
    }
    const { id } = active.job;
    if (state.dedupe && Object.hasOwn(state.doneAt, id)) {
      state.deduped += 1;
      state.workers[index] = null;
      return;
    }
    active.remaining -= 1;
    if (active.remaining) return;
    if (!Object.hasOwn(state.doneAt, id)) state.doneAt[id] = turn;
    else if (!state.dedupe) state.duplicates += 1;
    if (state.ack === 'early') state.workers[index] = null;
  });
  state.jobs.filter(({ arrival }) => arrival === turn).forEach((job) => enqueue(state, job));
  return true;
}

export function beltReport(state) {
  const finished = state.turn === state.shift.turns;
  const done = Object.keys(state.doneAt).length;
  const late = state.jobs.filter(({ id, due }) => (state.doneAt[id] ?? state.turn) > due).length;
  const lag = Math.max(0, ...state.jobs.map(({ id, arrival }) => (state.firstClaim[id] ?? state.turn) - arrival));
  const { limit: maxQueue, lagLimit } = state.shift;
  return { finished, done, late, lag, lagLimit, maxQueue, total: state.jobs.length, duplicates: state.duplicates, deduped: state.deduped, requeued: state.requeued,
    dropped: state.lost.length + state.overflow.length, passed: finished && done === state.jobs.length &&
      !late && lag <= lagLimit && !state.duplicates && !state.lost.length && !state.overflow.length && !state.workers.some(Boolean) };
}
