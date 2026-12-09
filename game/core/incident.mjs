import { nodeSettings } from './mission.mjs';
import { onCallGraph } from './on-call.mjs';
import { applyAction, reset } from './game.mjs';
import { evaluate } from './simulation.mjs';

export const incidentCases = {
  coldCache: { title: 'incidentCache', seed: 700401, alert: 'incidentCacheAlert', variant: 'launch',
    cause: 'incidentCauseCache', repair: { id: 'cache-1', key: 'ttl', value: 30 } },
  staleReplica: { title: 'incidentReplica', seed: 700402, alert: 'incidentReplicaAlert', variant: 'launch',
    cause: 'incidentCauseReplica', repair: { id: 'db-1', key: 'reads', value: 'safe' } },
  unevenShard: { title: 'incidentShard', seed: 700403, alert: 'incidentShardAlert', variant: 'partner-import',
    cause: 'incidentCauseShard', repair: { id: 'shard-1', key: 'key', value: 'shortCode' } },
};

function incidentGraph(id) {
  const graph = onCallGraph();
  const removed = id === 'staleReplica' ? ['app-4', 'cache-1'] : ['app-4', 'replica-1', 'replica-2'];
  graph.nodes = graph.nodes.filter((node) => !removed.includes(node.id));
  graph.edges = graph.edges.filter((edge) => edge.every((endpoint) => !removed.includes(endpoint)));
  if (id === 'coldCache') graph.nodes.find((node) => node.type === 'cache').config.ttl = 1;
  if (id === 'staleReplica') graph.nodes.find((node) => node.type === 'db').config.reads = 'eventual';
  if (id === 'unevenShard') {
    graph.nodes.push({ id: 'shard-1', type: 'shard', x: 63, y: 57, config: { key: 'campaign' } },
      { id: 'db-2', type: 'db', x: 83, y: 75, config: nodeSettings('db') });
    graph.nodes.find((node) => node.id === 'db-1').x = 83;
    graph.nodes.find((node) => node.id === 'db-1').y = 43;
    graph.edges = graph.edges.map(([from, to]) => [from, to === 'db-1' ? 'shard-1' : to]);
    graph.edges.push(['shard-1', 'db-1'], ['shard-1', 'db-2']);
  }
  return graph;
}

export function openIncident(id) {
  if (!Object.hasOwn(incidentCases, id)) return null;
  const { seed, variant } = incidentCases[id];
  const graph = incidentGraph(id);
  return { id, graph, before: evaluate(graph, seed, variant, undefined, true) };
}

export function attemptIncident(session, cause, repairCase) {
  const { id, graph } = session;
  const { seed, variant, cause: expected } = incidentCases[id];
  const repair = Object.hasOwn(incidentCases, repairCase) ? incidentCases[repairCase].repair : null;
  if (!repair) return null;
  const state = reset(seed, graph, variant);
  applyAction(state, { type: 'start' });
  const applied = applyAction(state, { type: 'configure', ...repair }).ok;
  const after = evaluate(state.graph, seed, variant);
  const diagnosed = cause === expected;
  return { after, diagnosed, applied, passed: diagnosed && after.passed };
}
