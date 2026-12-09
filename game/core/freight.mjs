export const freightShifts = {
  studio: { budget: 15, appRate: 12, storeRate: 12, waves: [
    [3, 2, 7], [11, 1, 9], [4, 2, 6], [8, 1, 9], [4, 3, 4], [0, 0, 6], [0, 0, 3],
  ] },
  newsroom: { budget: 19, appRate: 11, storeRate: 14, waves: [
    [5, 2, 5], [12, 1, 9], [2, 3, 8], [11, 2, 10], [7, 2, 8], [3, 2, 8], [0, 0, 8], [0, 0, 4],
  ] },
};

export const freightCosts = { proxy: 1, direct: 5 };

export const startFreight = (shift) => ({ shift, wave: 0, open: [], flights: [], cost: 0, late: 0, bytesOnApi: 0 });

export function freightStep(state, route) {
  const arriving = state.shift.waves[state.wave];
  if (!arriving) return null;
  const [size, window, control] = arriving;
  if (size && !Object.hasOwn(freightCosts, route)) return null;
  const wave = ++state.wave;
  if (size) {
    const job = { id: wave, size, remaining: size, deadline: wave + window - 1, route };
    state.open.push(job);
    state.cost += freightCosts[route];
  }
  let appAvailable = state.shift.appRate - control - Number(Boolean(size));
  let storeAvailable = state.shift.storeRate;
  const forwarded = { proxy: 0, direct: 0 };
  for (const job of state.open.sort((a, b) => a.deadline - b.deadline || a.id - b.id)) {
    const sent = Math.min(job.remaining, storeAvailable, job.route === 'proxy' ? appAvailable : storeAvailable);
    storeAvailable -= sent;
    if (job.route === 'proxy') appAvailable -= sent;
    forwarded[job.route] += sent;
    job.remaining -= sent;
  }
  state.open = state.open.filter((job) => {
    if (!job.remaining) return false;
    if (job.deadline > wave) return true;
    state.late += 1;
    return false;
  });
  state.bytesOnApi += forwarded.proxy;
  const result = { ...forwarded, apiUsed: state.shift.appRate - appAvailable, storeUsed: state.shift.storeRate - storeAvailable };
  state.flights.push(result);
  return result;
}

export function freightReport(state) {
  const done = state.wave === state.shift.waves.length;
  return { done, cost: state.cost, late: state.late, apiMB: state.bytesOnApi,
    passed: done && !state.late && state.cost <= state.shift.budget && !state.open.length };
}
