export const mediaCases = ['video', 'photo', 'lake', 'activity'];
export const mediaDefaults = { encoders: 1, cache: 0, separate: 'shared', index: 'walk', retention: 3, revisions: 'arrival' };
export const mediaOptions = {
  video: { encoders: [1, 2, 3], cache: [0, 2, 3] },
  photo: { cache: [0, 2, 3], separate: ['shared', 'split'] },
  lake: { index: ['walk', 'catalogue'] },
  activity: { retention: [3, 6, 9], revisions: ['arrival', 'version'] },
};

function access(cache, key, slots) {
  const hit = cache.delete(key);
  if (slots) {
    cache.add(key);
    if (cache.size > slots) cache.delete(cache.values().next().value);
  }
  return hit;
}

function video(settings) {
  const jobs = [['A', 4], ['B', 3], ['C', 2]];
  const lanes = Array(settings.encoders).fill(0);
  const ready = {};
  for (const [key, work] of jobs) {
    const lane = lanes.indexOf(Math.min(...lanes));
    lanes[lane] += work;
    ready[key] = lanes[lane];
  }
  const views = [[4,'A'],[4,'B'],[5,'C'],[5,'B'],[6,'A'],[6,'C'],[6,'B']];
  const cache = new Set();
  const trace = views.map(([time,key]) => ({ key, value: Math.max(0, ready[key] - time) + (ready[key] <= time && access(cache, key, settings.cache) ? 1 : 3) }));
  const startup = Math.max(...trace.map(({ value }) => value));
  const cost = settings.encoders * 3 + settings.cache;
  return { trace, startup, cost, passed: startup <= 3 && cost <= 9 && trace.filter(({ value }) => value <= 1).length >= 3 };
}

function photo(settings) {
  const cache = new Set();
  let missed = 0;
  let hits = 0;
  let uploaded = 0;
  const trace = [['ABAB',3],['ABCA',4],['CABC',4],['ABC',1]].map(([keys,writes], index) => {
    let origin = 4 - (settings.separate === 'shared' ? writes : 0);
    for (const key of keys) {
      if (access(cache, key, settings.cache)) {
        hits += 1;
        continue;
      }
      if (origin > 0) origin -= 1;
      else {
        cache.delete(key);
        missed += 1;
      }
    }
    uploaded += writes;
    return { key: index + 1, value: missed };
  });
  return { trace, missed, hits, uploaded, cost: settings.cache + Number(settings.separate === 'split'), passed: !missed && uploaded === 12 && hits >= 9 };
}

function lake(settings) {
  const groups = Array.from({ length: 9 }, (_, index) => [index + 1, index + 10, index + 19]);
  const index = new Map(groups.flatMap((group) => group.map((key) => [key, group])));
  const trace = [13,26,3,19].map((key) => {
    const read = settings.index === 'catalogue' ? [index.get(key)] : groups.slice(0, groups.findIndex((group) => group.includes(key)) + 1);
    return { key, value: read.flat().length };
  });
  const fetched = trace.reduce((total, { value }) => total + value, 0);
  const amplification = fetched / trace.length;
  return { trace, fetched, amplification, passed: amplification <= 4 };
}

function activity(settings) {
  const updates = [['A',1,1],['B',3,2],['A',1,2],['B',3,1],['C',8,2],['C',8,1],['D',10,1]];
  const current = new Map();
  let ignored = 0;
  const trace = updates.map(([key, time, rev]) => {
    if (settings.revisions === 'version' && (current.get(key)?.rev ?? 0) > rev) ignored += 1;
    else current.set(key, { time, rev });
    return { key, value: current.get(key).rev };
  });
  const history = [...current].filter(([, { time }]) => time >= 10 - settings.retention);
  const versions = history.reduce((total, [, { rev }]) => total + rev, 0);
  return { trace, ignored, retained: history.length, versions, passed: history.length === 4 && versions === 7 };
}

export function evaluateMedia(id, settings) {
  return { video, photo, lake, activity }[id](settings);
}
