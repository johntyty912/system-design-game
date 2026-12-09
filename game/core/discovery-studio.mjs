export const discoveryCases = ['feed','news','matches','reviews'];
export const discoveryDefaults = { fanout: 'push', refresh: 2, dedupe: 'off', radius: 4, match: 'split', cap: 4 };
export const discoveryOptions = {
  feed: { fanout: ['push','pull','hybrid'] }, news: { refresh: [1,2,3], dedupe: ['off','on'] },
  matches: { radius: [1,2,4], match: ['split','atomic'] }, reviews: { radius: [1,2,4], refresh: [1,2,3], cap: [1,2,4] },
};

function feed({ fanout }) {
  const subscribers = { A: 2, B: 3, V: 32 };
  const waves = [[['A','V'],6],[['B'],7],[['A','B','V'],7],[['V'],7]];
  const lanes = [];
  let pending = 0;
  const trace = waves.map(([published, readers], turn) => {
    let reads = 0;
    for (const author of published) {
      const push = fanout === 'push' || fanout === 'hybrid' && subscribers[author] <= 3;
      if (push) pending += subscribers[author];
      else reads += readers;
    }
    const writes = Math.min(8, pending);
    pending -= writes;
    lanes.push({ pending, reads, writes });
    return { key: turn + 1, value: reads };
  });
  const stale = lanes.reduce((total, wave) => total + wave.pending, 0);
  const readCost = Math.max(...lanes.map(({ reads }) => reads));
  return { trace, stale, readCost, passed: !stale && readCost <= 11 };
}

function news({ refresh, dedupe }) {
  const waves = [[[1,'A',9],[2,'A',8],[3,'B',4]], [[4,'C',10]], [[5,'B',11]], [[6,'D',12]], [[7,'C',13]]];
  const stories = [];
  let shown = [];
  let stale = 0;
  let repeats = 0;
  const trace = waves.map((items, turn) => {
    stories.push(...items);
    const ordered = [...stories].sort((a, b) => b[2] - a[2]);
    if (turn % refresh === 0) {
      const unique = [...new Set(ordered.map(([,story]) => story))];
      shown = (dedupe === 'on' ? unique : ordered.map(([,story]) => story)).slice(0,3);
    }
    repeats += shown.length - new Set(shown).size;
    if (shown[0] !== ordered[0][1]) stale += 1;
    return { key: turn + 1, value: shown.join(' ') };
  });
  return { trace, stale, repeats, passed: !stale && !repeats };
}

function matches({ radius, match }) {
  const candidates = [[1,1],[2,2],[3,2],[4,4]];
  const offered = candidates.filter(([,distance]) => distance <= radius);
  const accepted = new Map();
  let duplicates = 0;
  const mutual = [[1,[true,true]],[2,[true,true]],[3,[true,false]],[4,[true,true]]];
  for (const [id, likes] of mutual) {
    if (!likes.every(Boolean) || !offered.some(([choice]) => choice === id)) continue;
    const count = match === 'atomic' ? 1 : 2;
    duplicates += count - 1;
    accepted.set(id, count);
  }
  return { trace: offered.map(([key,distance]) => ({ key, value: distance })), accepted: accepted.size,
    repeats: duplicates, passed: accepted.size === 2 && offered.length <= 3 && !duplicates };
}

function reviews({ refresh, cap, radius }) {
  const data = [[['A','visitor',2], ['B','one',4], ['F','outer',5]], [['A','spam',5],['A','spam',5],['A','spam',5],['A','spam',5]],
    [['B','two',5]], [['A','spam',5],['A','spam',5]], [['B','three',5]]];
  const visits = new Map();
  const store = { A: [], B: [], F: [] };
  const distance = { A: 1, B: 2, F: 4 };
  let indexed = [];
  let filtered = 0;
  let stale = 0;
  const rank = () => Object.entries(store).filter(([key]) => distance[key] <= radius)
    .map(([key, stars]) => [key, stars.reduce((a, b) => a + b, 0) / stars.length]).sort((a,b) => b[1] - a[1]);
  const trace = data.map((updates, turn) => {
    for (const [venue, author, score] of updates) {
      const key = `${venue}/${author}`;
      const submitted = visits.get(key) ?? 0;
      if (submitted >= cap) filtered += 1;
      else store[venue].push(score);
      visits.set(key, submitted + 1);
    }
    if (turn % refresh === 0) indexed = rank();
    if (indexed.some(([,score], index) => score !== rank()[index][1])) stale += 1;
    return { key: turn+1, value: indexed[0][0] };
  });
  return { trace, stale, filtered, passed: indexed[0][0] === 'B' && filtered >= 5 && !stale };
}

export function evaluateDiscovery(id, settings) {
  return { feed, news, matches, reviews }[id](settings);
}
