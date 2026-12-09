// Fictional monthly USD and service rates. See docs/SIMULATION_ASSUMPTIONS.md.
export const models = {
  traffic: { cost: 0, rate: 0, delay: 0, buffer: 0 },
  lb: { cost: 40, rate: 8000, delay: 8, buffer: 2 },
  app: { cost: 50, rate: 2000, delay: 25, buffer: 3 },
  cache: { cost: 60, rate: 6000, delay: 8, buffer: 2 },
  db: { cost: 100, rate: 1000, delay: 45, buffer: 4 },
  replica: { cost: 100, rate: 2300, delay: 33, buffer: 3 },
  shard: { cost: 35, rate: 7000, delay: 12, buffer: 2 },
};

export const mission = {
  id: 'short-link-launch',
  seed: 700001,
  ticks: 300,
  tickMs: 100,
  warmup: 80,
  burstStart: 140,
  burstEnd: 220,
  budget: 500,
  maxP95: 200,
  minSuccess: 0.999,
  deadline: 500,
  workload: { baseline: 3200, burst: 4600, writeFraction: 0.1, hotFraction: 0.93, freshFraction: 0.04 },
  objectives: ['bottleneck', 'read-offload', 'unique-ids', 'fixed-slo'],
};

export const partnerImport = {
  id: 'partner-import',
  seed: 700101,
  burst: 4800,
  burstWriteFraction: 0.3,
  objectives: ['estimate-peak-writes', 'single-keyspace', 'partition-writes', 'per-operation-slo'],
};

export const campaign = [
  { variant: 'launch', definition: mission },
  { variant: 'partner-import', definition: partnerImport, prerequisite: 'launch' },
];

export const variants = ['launch', 'write-surge', 'partner-import'];

export const options = {
  traffic: {},
  lb: { routing: ['balanced', 'sticky'] },
  app: {},
  cache: { ttl: [1, 5, 15, 30], entries: [12, 24, 48] },
  db: { reads: ['safe', 'primary', 'eventual'] },
  replica: { lag: [300, 600, 1000] },
  shard: { key: ['shortCode', 'campaign'] },
};

export const groups = { traffic: 0, lb: 1, app: 2, cache: 3, shard: 4, db: 5, replica: 6 };
const ports = { traffic: ['app', 'lb'], lb: ['app'], app: ['cache', 'db', 'shard'], cache: [], db: ['replica'], replica: [], shard: ['db'] };
export const compatible = (from, to) => ports[from]?.includes(to) ?? false;
export const isReadPath = (from, to) => (from === 'app' && to === 'cache') || (from === 'db' && to === 'replica');
export const nodeSettings = (type) => Object.fromEntries(
  Object.entries(options[type]).map(([key, values]) => [key, key === 'ttl' ? 15 : key === 'entries' ? 24 : values[0]]),
);

export function startGraph() {
  return {
    nodes: [
      { id: 'traffic-1', type: 'traffic', x: 14, y: 44, config: {} },
      { id: 'app-1', type: 'app', x: 47, y: 44, config: {} },
      { id: 'db-1', type: 'db', x: 80, y: 44, config: nodeSettings('db') },
    ],
    edges: [['traffic-1', 'app-1'], ['app-1', 'db-1']],
    idScheme: 'ranged',
  };
}

export function costOf(graph) {
  return graph.nodes.reduce((total, node) => total + models[node.type].cost, 0);
}

export function validateGraph(graph, sharedKeyspace = false) {
  const issues = [];
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const traffic = graph.nodes.find((node) => node.type === 'traffic');
  const visited = new Set();
  let keyspace;
  function visit(id) {
    if (visited.has(id)) return;
    visited.add(id);
    const node = byId.get(id);
    const targets = graph.edges.filter(([from]) => from === id).map(([, to]) => byId.get(to));
    if (['traffic', 'lb', 'shard'].includes(node.type) && !targets.length) issues.push({ code: 'missingRoute', id });
    if (node.type === 'shard' && targets.length === 1) issues.push({ code: 'singleShard', id });
    if (node.type === 'app') {
      const storage = targets.find((target) => target.type !== 'cache');
      if (!storage) issues.push({ code: 'missingStorage', id });
      else if (sharedKeyspace) {
        const backing = storage.type === 'shard'
          ? JSON.stringify([storage.config.key, graph.edges.filter(([from]) => from === storage.id).map(([, to]) => to).sort()])
          : storage.id;
        keyspace ??= backing;
        if (backing !== keyspace) issues.push({ code: 'splitKeyspace', id });
      }
    }
    targets.forEach((child) => visit(child.id));
  }
  visit(traffic.id);
  return { issues, unused: graph.nodes.filter((node) => !visited.has(node.id)).map((node) => node.id) };
}

export function connectionPlan(graph, fromId, toId) {
  const from = graph.nodes.find((node) => node.id === fromId);
  const to = graph.nodes.find((node) => node.id === toId);
  if (!from || !to || !compatible(from.type, to.type)) return { error: 'badPort' };
  if (graph.edges.some(([source, target]) => source === fromId && target === toId)) return { error: 'alreadyConnected' };
  if (from.type === 'traffic') {
    const replaces = graph.edges.find(([source]) => source === fromId);
    if (replaces) return { error: 'trafficOnePort', replaces };
  }
  if (from.type === 'app') {
    const cache = to.type === 'cache';
    const replaces = graph.edges.find(([source, target]) => source === fromId && target.startsWith('cache-') === cache);
    if (replaces) return { error: cache ? 'oneCache' : 'oneStorage', replaces };
  }
  if (to.type === 'replica' && graph.edges.some(([, target]) => target === toId)) return { error: 'onePrimary' };
  return { error: null };
}
