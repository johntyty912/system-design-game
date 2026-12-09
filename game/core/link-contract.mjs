const existing = Array.from({ length: 8 }, (_, i) => ({ code: `L${i + 1}`, url: `site-${i + 1}` }));
const create = (key, url, lost = false) => ({ type: 'create', key, url, lost });
const lookup = (code) => ({ type: 'lookup', code });

export const contractCases = {
  launch: [ { type: 'prefetch' }, create('A', 'gallery', true), create('A', 'gallery'), lookup('L9'), lookup('L9'), lookup('XX') ],
  partners: [ { type: 'prefetch' }, create('A', 'tour', true), create('B', 'tour'), create('A', 'tour'), lookup('L9'), lookup('L10'), lookup('L10') ],
};
export const contractDefaults = { createMethod: 'GET', lookupMethod: 'POST', retry: 'none', keyBy: 'url' };
export const contractOptions = { createMethod: ['GET', 'POST'], lookupMethod: ['GET', 'POST'], retry: ['none', 'url', 'token'], keyBy: ['url', 'code'] };

export function startContract(events, settings) {
  return { events, settings, records: [...existing], byCode: new Map(existing.map((row) => [row.code, row])),
    requests: new Map(), first: new Map(), readCache: new Map(), history: [], unwanted: 0, duplicates: 0, shared: 0, probes: 0 };
}

function insert(state, url) {
  const code = `L${state.records.length + 1}`;
  const row = { code, url };
  state.records.push(row);
  if (state.settings.keyBy === 'code') state.byCode.set(code, row);
  return row;
}

export function contractStep(state) {
  const event = state.events[state.history.length];
  if (!event) return null;
  let response;
  if (event.type === 'prefetch') {
    if (state.settings.createMethod === 'GET') {
      const { code } = insert(state, 'accidental');
      state.unwanted += 1;
      response = { status: 'unexpected', code };
    } else response = { status: 'safe' };
  } else if (event.type === 'create') {
    const { key, url, lost } = event;
    const requestKey = state.settings.retry === 'token' ? key : url;
    const remembered = state.settings.retry === 'none' ? null : state.requests.get(requestKey);
    const { code } = remembered ?? insert(state, url);
    if (state.first.has(key)) {
      if (state.first.get(key) !== code) state.duplicates += 1;
    } else {
      if ([...state.first.values()].includes(code)) state.shared += 1;
      state.first.set(key, code);
    }
    if (state.settings.retry !== 'none') state.requests.set(requestKey, { code });
    response = { status: lost ? 'lost' : remembered ? 'replay' : 'created', code };
  } else {
    const { code } = event;
    const canCache = state.settings.lookupMethod === 'GET';
    let row = canCache && state.readCache.get(code);
    let probes = 0;
    if (!row && state.settings.keyBy === 'code') {
      row = state.byCode.get(code);
      probes = 1;
    } else if (!row) {
      const index = state.records.findIndex((entry) => entry.code === code);
      row = state.records[index];
      probes = index < 0 ? state.records.length : index + 1;
    }
    if (canCache && row) state.readCache.set(code, row);
    state.probes += probes;
    response = { status: row ? probes ? 'found' : 'cached' : 'notFound', code, probes };
  }
  state.history.push(response);
  return response;
}

export function contractReport(state) {
  const done = state.history.length === state.events.length;
  const { unwanted, duplicates, shared, probes } = state;
  return { done, unwanted, duplicates, shared, probes, passed: done && unwanted === 0 &&
    duplicates === 0 && shared === 0 && probes <= 2 };
}
