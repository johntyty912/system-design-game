export const inboxCases = {
  travel: { waves: ['C','C','C','CC','C','C','C',''], offline: [2,3], cap: 8, lag: 4, minHot: 0 },
  comments: { waves: ['HC','HHHC','HHHHC','HHHHC','HHC','HC','C','',''], offline: [3], cap: 10, lag: 4, minHot: 5 },
};

export const inboxDefaults = { transport: 'poll', capacity: 2, hotCap: 3, replay: false, ordered: false };

export function startInbox(scenario, settings) {
  return { scenario, settings, turn: 0, feed: [], sent: 0, visible: [], cursor: 0, buffered: new Map(),
    requests: 0, lostConnection: false, maxLag: 0, replayed: 0, thinned: 0 };
}

function show(state, entry) {
  state.visible.push(entry);
  state.maxLag = Math.max(state.maxLag, state.turn - entry.turn);
  if (entry.id > state.cursor) state.cursor = entry.id;
}

export function inboxStep(state) {
  const incoming = state.scenario.waves[state.turn];
  if (incoming === undefined) return false;
  const turn = state.turn++;
  let hot = 0;
  for (const channel of incoming) {
    if (channel === 'H' && ++hot > state.settings.hotCap) {
      state.thinned += 1;
      continue;
    }
    state.feed.push({ id: state.feed.length + 1, channel, turn: state.turn });
  }
  if (state.scenario.offline.includes(turn)) {
    state.lostConnection = true;
    return true;
  }
  const rejoin = state.lostConnection;
  const push = state.settings.transport === 'push';
  if (rejoin || !push && turn % 2 === 0 || push && turn === 0) state.requests += 1;
  if (rejoin) {
    const position = state.settings.replay ? Math.max(0, state.cursor - 1) : state.feed.length;
    state.sent = position;
    state.lostConnection = false;
  }
  if (!push && turn % 2 && !rejoin) return true;
  const packet = state.feed.slice(state.sent, state.sent + state.settings.capacity);
  state.sent += packet.length;
  if (rejoin) {
    state.replayed += packet.length;
    packet.reverse();
  }
  for (const entry of packet) {
    if (!state.settings.ordered) show(state, entry);
    else if (entry.id > state.cursor) {
      state.buffered.set(entry.id, entry);
      while (state.buffered.has(state.cursor + 1)) {
        const next = state.buffered.get(state.cursor + 1);
        state.buffered.delete(next.id);
        show(state, next);
      }
    }
  }
  return true;
}

export function inboxReport(state) {
  const done = state.turn === state.scenario.waves.length;
  const unique = new Set(state.visible.map(({ id }) => id));
  const duplicate = state.visible.length - unique.size;
  const order = state.visible.filter(({ id }, position) => position > 0 && id < state.visible[position - 1].id).length;
  const missing = state.feed.length - unique.size;
  const hot = state.feed.filter(({ channel }) => channel === 'H').length;
  const { maxLag, requests, thinned, scenario, replayed } = state;
  return { done, duplicate, missing, order, hot, maxLag, requests, thinned, replayed, passed: done && !missing && !duplicate &&
    !order && hot >= scenario.minHot && maxLag <= scenario.lag && requests + state.replayed <= scenario.cap };
}
