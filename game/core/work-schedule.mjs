const job = (id, at, length, deadline, priority = false, needs = []) => ({ id, at, length, deadline, priority, needs });
export const scheduleCases = {
  delivery: { turns: 9, slots: 2, cappedWait: 4, requireIsolation: false, jobs: [
    job('A',0,4,9), job('B',0,3,8), job('C',0,2,3,true), job('D',1,2,5,true), job('E',3,1,7,true), job('F',4,2,9),
  ] },
  judge: { turns: 10, slots: 3, cappedWait: 2, requireIsolation: true, jobs: [
    job('A',0,5,10), job('B',0,5,10), job('C',0,3,10), job('D',1,1,3,true), job('E',2,1,4,true), job('F',4,1,6,true),
  ] },
  pipeline: { turns: 11, slots: 3, cappedWait: 3, requireIsolation: true, capacity: [3,3,2,2,3,3,3,3,3,3,3], jobs: [
    job('A',0,2,5,true), job('B',0,2,7,true,['A']), job('C',0,2,10,true,['B','D']), job('D',0,3,9,false,['A']),
    job('E',0,3,9), job('F',1,2,10),
  ] },
  queue: { turns: 10, slots: 3, cappedWait: 2, requireIsolation: true, jobs: [
    job('A',0,4,10), job('B',0,3,10), job('C',0,4,10), job('D',1,1,4,true), job('E',1,1,4,true),
    job('F',3,1,6,true), job('G',4,1,6,true),
  ] },
};

export function startSchedule(scenario, settings) {
  return { scenario, settings, turn: 0, workers: Array(settings.slots).fill(null), known: new Set(), jobs: {}, history: [], oldest: 0 };
}

export function scheduleStep(state) {
  const { turn, scenario, settings } = state;
  if (turn === scenario.turns) return false;
  const online = Math.min(settings.slots, scenario.capacity?.[turn] ?? settings.slots);
  const candidates = scenario.jobs.filter((task) => task.at <= turn && !state.known.has(task.id) && task.needs.every((id) => state.jobs[id]?.done <= turn));
  if (settings.policy === 'deadline') candidates.sort((a, b) => a.deadline - b.deadline);
  state.oldest = Math.max(state.oldest, ...candidates.filter(({ priority }) => priority).map(({ at, needs }) =>
    turn - Math.max(at, ...needs.map((parent) => state.jobs[parent].done))));
  const used = [];
  for (let index = 0; index < online; index += 1) {
    if (!state.workers[index]) {
      const next = candidates.findIndex(({ priority }) => !settings.isolated || priority === (index === 0));
      if (next !== -1) {
        const [selected] = candidates.splice(next, 1);
        state.workers[index] = { id: selected.id, length: selected.length };
        state.jobs[selected.id] = { start: turn, worker: index };
        state.known.add(selected.id);
      }
    }
    const running = state.workers[index];
    if (!running) continue;
    used[index] = running.id;
    running.length -= 1;
    if (!running.length) {
      state.jobs[running.id].done = turn + 1;
      state.workers[index] = null;
    }
  }
  state.history.push({ online, used });
  state.turn += 1;
  return true;
}

export function scheduleReport(state) {
  const finished = state.turn === state.scenario.turns;
  const done = state.scenario.jobs.filter(({ id }) => state.jobs[id]?.done).length;
  const late = state.scenario.jobs.filter(({ id, deadline }) => (state.jobs[id]?.done ?? state.turn) > deadline).length;
  return { finished, done, late, oldest: state.oldest, total: state.scenario.jobs.length, passed: finished &&
    done === state.scenario.jobs.length && !late && state.oldest <= state.scenario.cappedWait &&
    state.settings.slots <= state.scenario.slots && (!state.scenario.requireIsolation || state.settings.isolated) };
}
