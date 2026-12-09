export const seats = ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4'];
export const gates = [1, 2, 3];
export const seatModes = ['split', 'venue', 'seat'];

// Each request describes its arrival, desired seat and payment delay. A zero delay means abandon the hold.
export const seatEvents = {
  doors: { rounds: 9, target: 6, buffer: 3, wait: 2, hold: 2, requests: [
    [1, 'A1', 1], [1, 'A1', 1], [1, 'A2', 0], [2, 'A3', 1], [2, 'B1', 1],
    [3, 'A2', 1], [3, 'B2', 1], [4, 'B3', 1], [5, 'A4', 1],
  ] },
  headline: { rounds: 11, target: 7, buffer: 3, wait: 3, hold: 3, requests: [
    [1, 'A1', 2], [1, 'A1', 1], [1, 'A2', 0], [1, 'B1', 1], [2, 'B2', 1], [2, 'B3', 2],
    [3, 'B3', 1], [3, 'A3', 1], [3, 'A4', 0], [5, 'A2', 1], [6, 'A4', 1], [7, 'B4', 1],
  ] },
};

export function startSeatRush(event, mode = 'split') {
  return { event, mode, round: 0, lobby: [], queue: [], holds: [], sold: {}, declined: 0, overflow: 0, expired: 0, maxWait: 0 };
}

export function seatStep(state, admit) {
  if (state.round >= state.event.rounds || !gates.includes(admit)) return false;
  const round = ++state.round;
  state.holds = state.holds.filter(({ expires, payAt, seat }) => {
    if (expires <= round) {
      state.expired += 1;
      return false;
    }
    if (payAt !== round) return true;
    state.sold[seat] = (state.sold[seat] ?? 0) + 1;
    return false;
  });
  state.lobby.push(...state.event.requests.filter(([at]) => at === round));
  const admitted = state.lobby.splice(0, admit);
  const free = state.event.buffer - state.queue.length;
  state.queue.push(...admitted.slice(0, free));
  state.overflow += Math.max(0, admitted.length - free);
  const attempts = state.queue.splice(0, state.mode === 'venue' ? 1 : 2);
  const occupied = () => new Set([...Object.keys(state.sold), ...state.holds.map(({ seat }) => seat)]);
  const snapshot = occupied();
  for (const [arrival, seat, delay] of attempts) {
    state.maxWait = Math.max(state.maxWait, round - arrival);
    const unavailable = state.mode === 'split' ? snapshot : occupied();
    if (unavailable.has(seat)) {
      state.declined += 1;
      continue;
    }
    state.holds.push({ seat, expires: round + state.event.hold, payAt: delay ? round + delay : null });
  }
  return true;
}

export function seatReport(state) {
  const tickets = Object.values(state.sold).reduce((total, count) => total + count, 0);
  const sold = Object.keys(state.sold).length;
  const oversold = tickets - sold;
  const { maxWait, overflow, expired, declined, event } = state;
  const done = state.round === event.rounds;
  return { done, sold, oversold, maxWait, overflow, expired, declined, waiting: state.lobby.length + state.queue.length,
    passed: done && sold >= event.target && oversold === 0 && !overflow && maxWait <= event.wait &&
      !state.lobby.length && !state.queue.length };
}
