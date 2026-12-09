export const webCases = ['crawl','poll','notify'];
export const webDefaults = { seen: 'off', perOrigin: 3, interval: 1, stagger: 'same', preference: 'ignore', retries: 1, stable: 'no' };
export const webOptions = { crawl: { seen: ['off','on'], perOrigin: [1,2,3] }, poll: { interval: [1,2,3], stagger: ['same','staggered'] },
  notify: { preference: ['ignore','honor'], retries: [0,1,2], stable: ['no','yes'] } };

function crawl({ seen, perOrigin }) {
  const graph = { A: ['B','C','F','D','E','E'], B: ['A','F'], C: ['B','F'], D: ['G'], E: ['D','G'], F: ['A'], G: ['F'] };
  const visited = new Set();
  let frontier = ['A'];
  let repeats = 0;
  let pressure = 0;
  const trace = [];
  const origin = (key) => 'ABCF'.includes(key) ? 'one' : 'two';
  for (let turn = 0; turn < 4; turn += 1) {
    const counts = { one: 0, two: 0 };
    const remaining = [];
    const additions = [];
    for (const key of frontier) {
      const server = origin(key);
      if (seen === 'on' && visited.has(key)) continue;
      if (counts[server] === perOrigin) remaining.push(key);
      else {
        counts[server] += 1;
        if (visited.has(key)) repeats += 1;
        visited.add(key);
        additions.push(...graph[key]);
      }
    }
    frontier = remaining.concat(additions);
    pressure = Math.max(pressure, ...Object.values(counts));
    trace.push({ key: turn + 1, value: counts.one + counts.two });
  }
  return { trace, unique: visited.size, repeats, pressure, passed: visited.size === Object.keys(graph).length && !repeats && pressure <= 2 };
}

function poll({ interval, stagger }) {
  const changes = { A: [1,5,9], B: [2,6,8] };
  const captured = new Set();
  let requests = 0;
  let dropped = 0;
  let maxDelay = 0;
  const trace = [];
  for (let turn = 0; turn < 12; turn += 1) {
    const targets = ['A', 'B'].filter((_, index) => turn % interval === (stagger === 'same' ? 0 : index % interval));
    requests += targets.length;
    dropped += Math.max(0, targets.length - 1);
    const key = targets[0];
    const latest = changes[key]?.filter((time) => time <= turn).at(-1);
    if (latest !== undefined && !captured.has(`${key}${latest}`)) {
      captured.add(`${key}${latest}`);
      maxDelay = Math.max(maxDelay, turn - latest);
    }
    trace.push({ key: turn + 1, value: key ?? '·' });
  }
  return { trace, unique: captured.size, requests, dropped, maxDelay, passed: captured.size === 6 && !dropped && maxDelay <= 1 && requests <= 12 };
}

function notify({ preference, retries, stable }) {
  const jobs = [{ id: 'A', enabled: true, fault: 'after' }, { id: 'B', enabled: false }, { id: 'C', enabled: true, fault: 'before' },
    { id: 'D', enabled: true }];
  const sent = new Set();
  let blocked = 0;
  let repeats = 0;
  let unauthorized = 0;
  let attempts = 0;
  const trace = jobs.map(({ id, enabled, fault }) => {
    if (!enabled && preference === 'honor') {
      blocked += 1;
      return { key: id, value: 0 };
    }
    const maximum = fault ? 1 + Math.min(1, retries) : 1;
    for (let n = 0; n < maximum; n += 1) {
      attempts += 1;
      if (!n && fault === 'before') continue;
      if (sent.has(id)) {
        if (stable === 'no') repeats += 1;
        continue;
      }
      sent.add(id);
      if (!enabled) unauthorized += 1;
    }
    return { key: id, value: maximum };
  });
  return { trace, unique: sent.size, blocked, repeats, unauthorized, attempts, passed: sent.size === 3 && !repeats && !unauthorized && attempts <= 5 };
}

export function evaluateWebSignal(id, settings) {
  return { crawl, poll, notify }[id](settings);
}
