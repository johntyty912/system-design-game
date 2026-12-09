const event = (side, action, connected = false) => ({ side, action, connected });

export const bridgeShifts = {
  inventory: { stale: 0, rejected: 3, events: [
    event('west', 'write', true), event('west', 'write'), event('east', 'read'), event('east', 'write'),
    event('east', 'read'), event('west', 'read'), event('east', 'read', true),
  ] },
  updates: { stale: 3, rejected: 0, events: [
    event('east', 'write', true), event('west', 'write'), event('east', 'read'), event('east', 'write'),
    event('west', 'read'), event('west', 'write'), event('east', 'read'), event('west', 'read', true),
  ] },
  signal: { stale: 0, rejected: 2, events: [
    event('west', 'write', true), event('east', 'read'), event('west', 'write'), event('east', 'read'),
    event('west', 'read'), event('east', 'read', true), event('east', 'read'), event('west', 'write'),
    event('east', 'read'), event('east', 'read', true),
  ] },
};

export const startBridge = (shift) => ({ shift, replicas: { west: 0, east: 0 }, history: [] });

export function bridgeStep(state, policy) {
  const step = state.history.length;
  const request = state.shift.events[step];
  if (!request || !['quorum', 'local'].includes(policy)) return null;
  const { side, action, connected } = request;
  const latest = Math.max(...Object.values(state.replicas));
  if (connected) state.replicas = { west: latest, east: latest };
  let outcome;
  if (!connected && side === 'east' && policy === 'quorum') outcome = 'rejected';
  else if (action === 'write') {
    state.replicas[side] = step + 1;
    if (connected) state.replicas = { west: step + 1, east: step + 1 };
    outcome = 'ok';
  } else outcome = state.replicas[side] === latest ? 'ok' : 'stale';
  const result = { ...request, policy, outcome, value: state.replicas[side], latest: Math.max(...Object.values(state.replicas)) };
  state.history.push(result);
  return result;
}

export function bridgeReport(state) {
  const stale = state.history.filter(({ outcome }) => outcome === 'stale').length;
  const rejected = state.history.filter(({ outcome }) => outcome === 'rejected').length;
  const finished = state.history.length === state.shift.events.length;
  return { stale, rejected, finished, passed: finished && stale <= state.shift.stale && rejected <= state.shift.rejected };
}
