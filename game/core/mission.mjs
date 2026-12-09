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
  splitTargets: true,
  objectives: ['estimate-peak-writes', 'single-keyspace', 'partition-writes', 'per-operation-slo'],
};

export const archiveShelf = {
  id: 'archive-shelf',
  seed: 700201,
  budget: 580,
  burst: 4400,
  sharedKeyspace: true,
  storage: { recordsPerDay: 500000, bytesPerRecord: 2000, retentionDays: 90 },
  objectives: ['estimate-retained-bytes', 'size-disks-by-shard', 'retain-all-records'],
};

export const batchWindow = {
  id: 'batch-window',
  seed: 700251,
  burst: 4800,
  burstWriteFraction: 0.34,
  splitTargets: true,
  objectives: ['compare-batching-and-partitioning', 'control-write-latency'],
};

export const campaign = [
  { variant: 'launch', definition: mission, title: 'missionTitle', goal: 'goal', brief: ['intro', 'step1', 'step2'] },
  { variant: 'partner-import', definition: partnerImport, prerequisite: 'launch',
    title: 'partnerTitle', goal: 'partnerGoal', brief: ['partnerIntro', 'partnerStep1', 'partnerStep2'] },
  { variant: 'archive-shelf', definition: archiveShelf, prerequisite: 'partner-import',
    title: 'archiveTitle', goal: 'archiveGoal', brief: ['archiveIntro', 'archiveStep1', 'archiveStep2'] },
  { variant: 'batch-window', definition: batchWindow, prerequisite: 'archive-shelf',
    title: 'batchTitle', goal: 'batchGoal', brief: ['batchIntro', 'batchStep1', 'batchStep2'] },
];

export const campaignEntry = (variant) => campaign.find((entry) => entry.variant === variant) ?? campaign[0];
export const variants = [...campaign.map(({ variant }) => variant), 'write-surge'];

export const diskPrice = { 32: 0, 64: 45, 128: 115 };
export const writeBatch = { cost: 35, writesPerOperation: 3, delayMs: 65 };

export const options = {
  traffic: {},
  lb: { routing: ['balanced', 'sticky'] },
  app: {},
  cache: { ttl: [1, 5, 15, 30], entries: [12, 24, 48] },
  db: { reads: ['safe', 'primary', 'eventual'], disk: [32, 64, 128], batch: ['individual', 'grouped'] },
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

export const nodeCost = (node) => models[node.type].cost + (node.type === 'db'
  ? (diskPrice[node.config.disk] ?? 0) + (node.config.batch === 'grouped' ? writeBatch.cost : 0) : 0);

export const costOf = (graph) => graph.nodes.reduce((total, node) => total + nodeCost(node), 0);

export function storageSizing(graph, graphCheck, storage) {
  const retainedGB = storage.recordsPerDay * storage.bytesPerRecord * storage.retentionDays / 1e9;
  const reachable = graph.nodes.filter(({ id }) => !graphCheck.unused.includes(id));
  const primaries = reachable.filter(({ type }) => type === 'db').sort((a, b) => a.id.localeCompare(b.id, 'en'));
  const router = reachable.find(({ type }) => type === 'shard');
  const hot = router?.config.key === 'campaign' && primaries.length > 1 ? 0.85 : 0;
  const disks = primaries.map((node, index) => ({
    id: node.id, size: node.config.disk ?? 32,
    required: retainedGB * ((1 - hot) / primaries.length + (index === 0 ? hot : 0)),
  }));
  return { retainedGB, disks, fits: disks.length > 0 && disks.every(({ size, required }) => size >= required) };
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
