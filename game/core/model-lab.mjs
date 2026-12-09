export const modelCases = ['inference', 'vectors'];
export const modelDefaults = { workers: 1, batch: 1, probes: 1 };
export const modelOptions = { inference: { workers: [1, 2, 3], batch: [1, 2, 4] }, vectors: { probes: [1, 2, 3] } };

const prompts = [[0, 4], [0, 6], [1, 4], [2, 2], [3, 6], [4, 5], [4, 2], [7, 3]];

function inference({ workers, batch }) {
  const lanes = Array(workers).fill(0);
  const trace = [];
  const batches = [];
  for (let i = 0; i < prompts.length;) {
    const lane = lanes.indexOf(Math.min(...lanes));
    const first = Math.max(lanes[lane], prompts[i][0]);
    const cutoff = batch > 1 ? first + 1 : first;
    const group = prompts.slice(i, i + batch).filter(([arrival]) => arrival <= cutoff);
    const start = Math.max(first, group.at(-1)[0]);
    const finish = start + 1 + Math.ceil(Math.max(...group.map(([, size]) => size)) / 2);
    lanes[lane] = finish + 2;
    for (const [arrival] of group) {
      trace.push({ key: trace.length + 1, value: finish - arrival });
    }
    batches.push({ lane, start, finish, count: group.length });
    i += group.length;
  }
  const ttft = Math.max(...trace.map(({ value }) => value));
  const credits = workers * 4;
  return { trace, diagram: { batches, workers }, ttft, credits, passed: ttft <= 7 && credits <= 8 };
}

const cells = [
  { center: [2, 5], points: [[1, 4], [2, 6], [3, 5], [4, 6]] },
  { center: [5, 5], points: [[4, 4], [5, 6], [6, 4], [6, 6]] },
  { center: [8, 5], points: [[7, 5], [8, 4], [9, 5], [9, 6]] },
];
const queries = [[4.15, 5], [6.55, 5.4], [8.8, 5.1], [2.8, 5.4]];
const distance = ([x, y], [a, b]) => (x - a) ** 2 + (y - b) ** 2;
const nearest = (points, query) => [...points].sort((a, b) => distance(a, query) - distance(b, query)).slice(0, 3);

function vectors({ probes }) {
  const all = cells.flatMap(({ points }) => points);
  const matches = queries.map((query) => {
    const visited = [...cells].sort((a, b) => distance(a.center, query) - distance(b.center, query)).slice(0, probes);
    const pool = visited.flatMap(({ points }) => points);
    const truth = new Set(nearest(all, query));
    const found = nearest(pool, query);
    return { visited, found, hits: found.filter((point) => truth.has(point)).length, work: pool.length };
  });
  const hits = matches.reduce((sum, row) => sum + row.hits, 0);
  const recall = Math.round(100 * hits / (queries.length * 3));
  const latency = 2 + Math.max(...matches.map(({ work }) => work));
  const trace = matches.map(({ hits }, index) => ({ key: index + 1, value: `${hits}/3` }));
  const diagram = { cells, query: queries[0], visited: matches[0].visited, found: matches[0].found };
  return { trace, diagram, recall, latency, passed: recall >= 90 && latency <= 10 };
}

export function evaluateModel(id, settings) {
  return id === 'inference' ? inference(settings) : vectors(settings);
}
