import { campaignEntry, connectionPlan, costOf, mission, models, nodeSettings, options, startGraph, storageSizing, validateGraph } from './mission.mjs';
import { createRun, evaluate, findBottleneck, log, reconfigure, scoreShift, stepRun, summarize, workloadAt } from './simulation.mjs';
import { onCall, onCallGraph, orderReserve } from './on-call.mjs';

export const editableTypes = ['lb', 'app', 'cache', 'db', 'replica', 'shard'];
const maxNodes = 16;
const positions = { traffic: [14, 44], lb: [29, 44], app: [47, 44], cache: [67, 19],
  db: [80, 44], replica: [84, 76], shard: [64, 72] };

export function reset(seed = mission.seed, graph = startGraph(), variant = 'launch', settings) {
  seed = (seed >>> 0) || mission.seed;
  if (variant === onCall.variant) graph = onCallGraph();
  return { seed, variant, graph: structuredClone(graph), mode: 'ready', run: createRun(graph, seed, variant, settings),
    result: null, actions: [] };
}

function record(state, action) {
  state.actions.push({ tick: state.run.tick, action: structuredClone(action) });
  return { ok: true };
}

export function tick(state, amount = 1) {
  if (state.mode !== 'running' || !Number.isSafeInteger(amount) || amount < 0) return;
  for (let index = 0; index < amount && state.run.tick < mission.ticks; index += 1) stepRun(state.run, state.graph);
  if (state.run.tick === mission.ticks) {
    for (let index = 0; index <= mission.deadline / mission.tickMs; index += 1) stepRun(state.run, state.graph, false);
    if (state.run.shift) {
      state.result = scoreShift(state.run, state.seed);
      state.mode = 'result';
    } else state.mode = 'paused';
    log(state.run, 'drillEnded');
  }
}

export const coordinate = (value, min = 8, max = 92) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value * 10) / 10)) : null;

function placeNode(graph, type, id) {
  const [initialX, initialY] = positions[type];
  const rows = [initialY, initialY + 33, initialY - 33, 49, 18, 81].map((y) => coordinate(y, 17, 83));
  const columns = [initialX, initialX - 18, initialX + 18, initialX - 9, initialX + 9].map((x) => coordinate(x, 9, 91));
  let best = { x: initialX, y: initialY, cost: Infinity };
  for (const x of columns) {
    for (const y of rows) {
      const overlap = graph.nodes.reduce((sum, node) => sum +
        Math.max(0, 15 - Math.abs(node.x - x)) * Math.max(0, 30 - Math.abs(node.y - y)), 0);
      const distance = 2 * Math.abs(x - initialX) + Math.abs(y - initialY);
      const cost = 10 * overlap + distance;
      if (cost < best.cost) best = { x, y, cost };
    }
  }
  return { id, type, x: best.x, y: best.y, config: nodeSettings(type) };
}

function editGraph(graph, action) {
  const node = graph.nodes.find(({ id }) => id === action.id);
  switch (action.type) {
    case 'add': {
      if (!editableTypes.includes(action.component) || graph.nodes.length >= maxNodes) return 'cannotAdd';
      let sequence = 1;
      while (graph.nodes.some((item) => item.id === `${action.component}-${sequence}`)) sequence += 1;
      const added = placeNode(graph, action.component, `${action.component}-${sequence}`);
      graph.nodes.push(added);
      return { id: added.id };
    }
    case 'move': {
      const x = coordinate(action.x);
      const y = coordinate(action.y, 12, 88);
      if (!node || x === null || y === null) return 'badPosition';
      Object.assign(node, { x, y });
      break;
    }
    case 'remove':
      if (!node || node.type === 'traffic') return 'cannotRemove';
      graph.nodes = graph.nodes.filter(({ id }) => id !== node.id);
      graph.edges = graph.edges.filter((edge) => !edge.includes(node.id));
      break;
    case 'connect': {
      const { error, replaces } = connectionPlan(graph, action.from, action.to);
      if (error && (!replaces || action.replace !== true)) return error;
      if (replaces) graph.edges = graph.edges.filter((edge) => edge !== replaces);
      graph.edges.push([action.from, action.to]);
      return { replaced: replaces?.[1] };
    }
    case 'disconnect':
      if (!graph.edges.some(([from, to]) => from === action.from && to === action.to)) return 'missingEdge';
      graph.edges = graph.edges.filter(([from, to]) => from !== action.from || to !== action.to);
      break;
    case 'configure':
      if (!node || !Object.hasOwn(options[node.type], action.key) ||
        !options[node.type][action.key].includes(action.value)) return 'badSetting';
      node.config[action.key] = action.value;
      break;
    case 'idScheme':
      if (!['ranged', 'local'].includes(action.value)) return 'badSetting';
      graph.idScheme = action.value;
      break;
    default:
      return 'badAction';
  }
  return {};
}

export function applyAction(state, action) {
  const reject = (error) => ({ ok: false, error });
  if (!action || typeof action.type !== 'string') return reject('badAction');
  if (action.type === 'retry') {
    Object.assign(state, reset(state.seed, action.keep ? state.graph : startGraph(), state.variant, state.run.settings));
    return { ok: true };
  }
  if (action.type === 'reserve' && state.run.shift) {
    if (state.mode !== 'running' && state.mode !== 'paused') return reject('startFirst');
    if (!orderReserve(state.run.shift, action.target, state.run.tick)) return reject('shiftReserveUnavailable');
    return record(state, action);
  }
  if (state.run.shift && !['start', 'resume', 'pause'].includes(action.type)) return reject('shiftDispatchOnly');
  if (action.type === 'revise' && state.mode === 'result') {
    const { graphCheck, pressure } = state.result;
    const id = graphCheck.issues[0]?.id ?? pressure[0]?.[0];
    Object.assign(state, reset(state.seed, state.graph, state.variant, state.run.settings), { mode: 'paused' });
    return { ok: true, id };
  }
  if (state.mode === 'result') return reject('retryFirst');
  if (action.type === 'start' || action.type === 'resume') {
    if (state.mode === 'running') return reject('alreadyRunning');
    if (state.run.tick >= mission.ticks) state.run = createRun(state.graph, state.seed, state.variant, state.run.settings);
    state.mode = 'running';
    return record(state, action);
  }
  if (action.type === 'pause') {
    if (state.mode !== 'running') return reject('notRunning');
    state.mode = 'paused';
    return record(state, action);
  }
  if (action.type === 'submit') {
    if (state.mode === 'ready') return reject('startFirst');
    state.result = evaluate(state.graph, state.seed, state.variant, state.run.settings);
    state.mode = 'result';
    return record(state, action);
  }
  if (action.type === 'inject') {
    if (state.mode !== 'running') return reject('notRunning');
    const node = state.graph.nodes.find(({ id, type }) => id === action.id && type !== 'traffic');
    if (!node || state.run.tick + 20 >= mission.ticks) return reject('incidentUnavailable');
    if (state.run.incident?.to > state.run.tick) return reject('activeIncident');
    state.run.incident = { id: node.id, from: state.run.tick, to: state.run.tick + 20 };
    log(state.run, 'outage', node.id);
    return record(state, action);
  }
  if (state.mode === 'ready') return reject('startFirst');
  const graph = structuredClone(state.graph);
  const result = editGraph(graph, action);
  if (typeof result === 'string') return reject(result);
  state.graph = graph;
  if (action.type !== 'move') reconfigure(state.run, graph);
  return { ...record(state, action), ...result };
}

export function observe(state) {
  const profile = state.run.settings ?? campaignEntry(state.variant).definition;
  const graphCheck = validateGraph(state.graph, profile.sharedKeyspace || profile.splitTargets);
  const peak = workloadAt(mission.burstStart, state.variant, state.run.settings);
  return { clock: Math.min(mission.ticks, state.run.tick) / 10, cost: costOf(state.graph), metrics: summarize(state.run, Boolean(state.run.shift)),
    budget: profile.budget ?? mission.budget, peakWrites: peak.rate * peak.writeFraction,
    storage: profile.storage && storageSizing(state.graph, graphCheck, profile.storage),
    bottleneck: findBottleneck(state.run), graphCheck, health: state.run.health,
    series: state.run.series, logs: state.run.logs };
}

export function restoreGraph(input) {
  const graph = { nodes: [], edges: [], idScheme: input?.idScheme };
  if (!Array.isArray(input?.nodes) || !Array.isArray(input.edges) || input.nodes.length > maxNodes ||
    input.edges.length > maxNodes ** 2 || !['ranged', 'local'].includes(input.idScheme)) return null;
  for (const item of input.nodes) {
    if (!item || typeof item !== 'object') return null;
    const { id, type, x, y, config } = item;
    if (!Object.hasOwn(models, type) || typeof id !== 'string' ||
      !new RegExp(`^${type}-[1-9][0-9]?$`).test(id) || graph.nodes.some((node) => node.id === id) ||
      coordinate(x) !== x || coordinate(y, 12, 88) !== y || !config || typeof config !== 'object') return null;
    const settings = Object.entries(options[type]);
    const normalized = type === 'db' ? { disk: 32, batch: 'individual', ...config } : config;
    if (settings.some(([key, values]) => !values.includes(normalized[key]))) return null;
    graph.nodes.push({ id, type, x, y, config: Object.fromEntries(settings.map(([key]) => [key, normalized[key]])) });
  }
  if (graph.nodes.filter((node) => node.type === 'traffic').length !== 1) return null;
  for (const edge of input.edges) {
    if (!Array.isArray(edge) || edge.length !== 2 || connectionPlan(graph, ...edge).error) return null;
    graph.edges.push(edge.slice());
  }
  return graph;
}
