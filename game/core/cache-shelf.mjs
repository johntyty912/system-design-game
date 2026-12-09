export const shelfCases = {
  catalogue: { slots: 3, hits: 7, delay: 305, keys: 'ABACDABAEABAFABA' },
  scans: { slots: 4, hits: 6, delay: 330, keys: 'ABCABDEABCABFGAB' },
};

export function startShelf(scenario, settings) {
  return { scenario, settings, items: new Map(), history: [], hits: 0, latency: 0, evictions: 0, expirations: 0 };
}

export function shelfStep(state) {
  const tick = state.history.length;
  const key = state.scenario.keys[tick];
  if (!key) return null;
  const { slots, ttl, policy } = state.settings;
  for (const [id, item] of state.items) {
    if (item.expires > tick) continue;
    state.items.delete(id);
    state.expirations += 1;
  }
  const item = state.items.get(key);
  let victim;
  if (item) {
    state.hits += 1;
    item.used = tick;
  } else {
    if (state.items.size === slots) {
      victim = policy === 'fifo' ? state.items.keys().next().value : [...state.items].sort(([, a], [, b]) => a.used - b.used)[0][0];
      state.items.delete(victim);
      state.evictions += 1;
    }
    state.items.set(key, { expires: tick + ttl, used: tick });
  }
  const latency = item ? 5 : 30;
  state.latency += latency;
  const result = { key, hit: !!item, victim, latency };
  state.history.push(result);
  return result;
}

export function shelfReport(state) {
  const { scenario, settings, history, latency, hits, evictions, expirations } = state;
  const done = history.length === scenario.keys.length;
  return { done, latency, hits, count: history.length, evictions, expirations, passed: done &&
    settings.slots <= scenario.slots && latency <= scenario.delay && hits >= scenario.hits };
}
