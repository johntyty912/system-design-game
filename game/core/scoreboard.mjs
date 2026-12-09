const ids = [...'ABCDEFGHIJKL'];
const top = (scores, k = 3) => [...scores].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en')).slice(0, k);
const rankErrors = (truth, actual) => truth.filter(([key], index) => key !== actual[index]?.[0]).length;

export const trendCases = {
  clips: { budget: 8, rankTolerance: 2, error: 5, window: 2, stream: ['ABCDEFABCA', 'ABGHIJABA', 'CDKLCDEDE', 'CDABICDCD', 'ABGHIJBBB'] },
  tournament: { budget: 24, rankTolerance: 0, error: 0, window: 3, stream: ['ABCDEFABCA', 'ABGHIJABA', 'CDKLCDEDE', 'CDABICDCD', 'ABGHIJBBB'] },
};

export const trendChoices = { windows: [1, 2, 3, 5], widths: [0, 4, 6, 9] };

function count(events) {
  const counts = new Map();
  for (const id of events) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
}

function cell(id, row, width) {
  let seed = Math.imul(id.charCodeAt(0) ^ (row + 1) * 117, 0x5bd1e995);
  seed = Math.imul(seed ^ (seed >>> 13), 0x5bd1e995);
  return ((seed ^ (seed >>> 15)) >>> 0) % width;
}

export function trendScore(scenario, window, width) {
  const samples = scenario.stream.slice(-window).join('');
  const truth = top(count(scenario.stream.slice(-scenario.window).join('')));
  const exact = count(samples);
  let memory = exact.size * 2;
  let estimate = exact;
  let buckets = [];
  if (width) {
    buckets = [Array(width).fill(0), Array(width).fill(0)];
    for (const id of samples) buckets.forEach((row, i) => { row[cell(id, i, width)] += 1; });
    memory = width * buckets.length;
    estimate = new Map(ids.map((id) => [id, Math.min(...buckets.map((row, index) => row[cell(id, index, width)]))]));
  }
  const shown = top(estimate);
  const set = new Set([...truth, ...shown].map(([id]) => id));
  const expected = count(scenario.stream.slice(-scenario.window).join(''));
  const error = Math.max(...[...set].map((id) => Math.abs((expected.get(id) ?? 0) - (estimate.get(id) ?? 0))));
  const rank = rankErrors(truth, shown);
  return { truth, shown, rank, error, memory, buckets, passed: window === scenario.window && memory <= scenario.budget &&
    rank <= scenario.rankTolerance && error <= scenario.error };
}

const starting = [[['A', 8], ['B', 6], ['C', 4]], [['D', 7], ['E', 3], ['F', 2]], [['G', 5], ['H', 2], ['I', 1]]];
export const rankCases = {
  finals: { targets: { stale: 0, cost: 54 }, waves: [
    [['D', 1]], [['B', 5]], [['C', 10]], [['G', 2]], [['A', 6]], [['D', 10]],
  ] },
};

export function rankReplay(scenario, interval, page) {
  const shards = starting.map((region) => new Map(region));
  let cache = top(shards.flatMap((region) => top(region, page)));
  let cost = 0;
  let stale = 0;
  const history = scenario.waves.map((updates, index) => {
    for (const [id, delta] of updates) {
      const shard = shards.find((region) => region.has(id));
      shard.set(id, shard.get(id) + delta);
    }
    if ((index + 1) % interval === 0) {
      const candidates = shards.flatMap((region) => top(region, page));
      cache = top(candidates);
      cost += candidates.length;
    }
    const truth = top(shards.flatMap((region) => [...region]));
    stale += rankErrors(truth, cache) + truth.filter(([id, score], position) => cache[position]?.[0] === id && cache[position][1] !== score).length;
    return { shown: cache, truth, cost, stale, shards: shards.map((region) => top(region)) };
  });
  return { history, passed: cost <= scenario.targets.cost && stale <= scenario.targets.stale };
}
