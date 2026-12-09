import { campaignEntry, costOf, groups, mission, models, storageSizing, validateGraph, writeBatch } from './mission.mjs';
import { createShift, onCall, reserveGroup, stepShift } from './on-call.mjs';

const counters = () => ({ attempted: 0, admitted: 0, completed: 0, failed: 0, rejected: 0, timedOut: 0,
  stale: 0, duplicate: 0, createAttempts: 0, creates: 0, redirects: 0, hits: 0, lookups: 0, histogram: {} });
const byStage = (a, b) => groups[a.type] - groups[b.type] || a.id.localeCompare(b.id, 'en');
const inflight = (runtime) => runtime?.queue.reduce((total, cohort) => total + cohort.count, 0) ?? 0;

export function createRun(graph, seed, variant = 'launch', settings) {
  return {
    rng: (seed >>> 0) || 1, tick: 0, variant, settings, incident: null,
    shift: variant === onCall.variant ? createShift(seed) : null, totals: counters(), graded: counters(),
    series: [], logs: [], health: {}, cost: costOf(graph), committed: 0, localHigh: 0, peak: 0,
    runtime: Object.fromEntries(graph.nodes.map((node) => [node.id, {
      queue: [], cache: {}, used: 0, dropped: 0, peakQueue: 0, cursor: 0, localId: 0, carried: 0, lastLag: node.config.lag,
    }])),
  };
}

function random(run) {
  let value = run.rng;
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  run.rng = value >>> 0;
  return run.rng / 4294967296;
}

function count(run, cohort, key, value = cohort.count) {
  run.totals[key] += value;
  if (cohort.born >= mission.warmup) run.graded[key] += value;
}

function traceCohort(run, cohort, count, outcome) {
  if (!cohort.path || run.traces.length >= 640) return;
  run.traces.push({ count, outcome, path: cohort.path, kind: cohort.kind, tick: cohort.born,
    latency: (run.tick - cohort.born) * mission.tickMs + cohort.delay });
}

function complete(run, cohort, failure) {
  if (failure) {
    traceCohort(run, cohort, cohort.count, failure);
    count(run, cohort, failure);
    return;
  }
  const latency = Math.ceil(((run.tick - cohort.born) * mission.tickMs + cohort.delay) / 5) * 5;
  if (latency > mission.deadline) {
    traceCohort(run, cohort, cohort.count, 'timedOut');
    count(run, cohort, 'timedOut');
    return;
  }
  traceCohort(run, cohort, cohort.count, 'completed');
  count(run, cohort, 'completed');
  count(run, cohort, cohort.kind === 'create' ? 'creates' : 'redirects');
  run.totals.histogram[latency] = (run.totals.histogram[latency] || 0) + cohort.count;
  if (cohort.born >= mission.warmup) run.graded.histogram[latency] = (run.graded.histogram[latency] || 0) + cohort.count;
}

function activeFault(run, id) {
  const matches = (event) => event?.id === id && run.tick >= event.from && run.tick < event.to;
  if (matches(run.incident)) return run.incident;
  return run.shift?.faults.find(matches);
}

const standby = (run, id) => Boolean(run.shift && reserveGroup[id] && run.shift.active !== reserveGroup[id]);
const unavailable = (run, id) => Boolean(activeFault(run, id)) || standby(run, id);

function add(run, node, cohort, entry = false) {
  if (!cohort.count) return;
  if (!node) {
    complete(run, cohort, 'failed');
    return;
  }
  if (cohort.path) cohort = { ...cohort, path: [...cohort.path, node.id] };
  if (unavailable(run, node.id)) {
    complete(run, cohort, 'failed');
    return;
  }
  const runtime = run.runtime[node.id];
  const model = models[node.type];
  const available = Math.max(0, model.rate / 10 * model.buffer - inflight(runtime));
  const accepted = Math.min(available, cohort.count);
  if (accepted) runtime.queue.push({ ...cohort, count: accepted });
  if (entry) count(run, cohort, 'admitted', accepted);
  if (accepted < cohort.count) {
    const dropped = cohort.count - accepted;
    runtime.dropped += dropped;
    count(run, cohort, 'rejected', dropped);
    traceCohort(run, cohort, dropped, 'rejected');
  }
}

function split(cohort, targets, runtime, send) {
  if (!targets.length) {
    send(undefined, cohort);
    return;
  }
  const base = Math.floor(cohort.count / targets.length);
  const extra = cohort.count % targets.length;
  targets.forEach((node, index) => {
    const offset = (index - runtime.cursor + targets.length) % targets.length;
    const count = base + Number(offset < extra);
    if (count) send(node, { ...cohort, count });
  });
  runtime.cursor = (runtime.cursor + extra) % targets.length;
}

export function workloadAt(tick, variant, settings) {
  if (variant === onCall.variant) {
    const high = tick >= onCall.peakStart && tick < onCall.peakEnd;
    return {
      label: tick < onCall.peakStart ? 'warmup' : high ? 'burst' : 'recovery',
      rate: high ? onCall.peakRate : mission.workload.baseline,
      writeFraction: mission.workload.writeFraction,
    };
  }
  const burst = tick >= mission.burstStart && tick < mission.burstEnd;
  const peak = campaignEntry(variant).definition;
  return {
    label: tick < mission.warmup ? 'warmup' : burst ? 'burst' : tick >= mission.burstEnd ? 'recovery' : 'steady',
    rate: burst ? settings?.burst ?? peak.burst ?? mission.workload.burst : settings?.baseline ?? mission.workload.baseline,
    writeFraction: settings?.writeFraction ?? (burst && variant === 'write-surge' ? 0.19 :
      (burst ? peak.burstWriteFraction : undefined) ?? mission.workload.writeFraction),
  };
}

function arrivals(run, workload, offer) {
  const jitter = 0.95 + random(run) * 0.1;
  const attempted = Math.round(workload.rate * jitter / 10);
  const write = Math.round(attempted * workload.writeFraction);
  const fresh = Math.round((attempted - write) * mission.workload.freshFraction);
  const hot = Math.round((attempted - write - fresh) * mission.workload.hotFraction);
  const cohort = { born: run.tick, delay: 0, kind: 'read', age: 10000 };
  offer({ ...cohort, kind: 'create', count: write });
  offer({ ...cohort, age: Math.floor(random(run) * 500), count: fresh });
  const offset = Math.floor(random(run) * 24);
  for (let key = 0; key < 24; key += 1) {
    const amount = Math.floor(hot / 24) + Number(key < hot % 24);
    offer({ ...cohort, key: (key + offset) % 24, count: amount });
  }
  offer({ ...cohort, count: attempted - write - fresh - hot });
}

function fillCache(run, graphIndex, cohort) {
  if (cohort.warm === undefined || cohort.key === undefined) return;
  const node = graphIndex.get(cohort.warm);
  const store = run.runtime[node.id].cache;
  const keys = Object.keys(store);
  if (!store[cohort.key] && keys.length >= node.config.entries) {
    const oldest = keys.reduce((a, b) => store[a].used <= store[b].used ? a : b);
    delete store[oldest];
  }
  store[cohort.key] = { expires: run.tick + node.config.ttl * 10, used: run.tick };
}

function toStorage(run, next, node, cohort) {
  if (node?.type === 'db' && cohort.kind === 'read' && node.config.reads !== 'primary') {
    const replicas = next.get(node.id).filter((replica) => !unavailable(run, replica.id));
    if (replicas.length && (node.config.reads === 'eventual' ||
      cohort.age >= Math.max(...replicas.map((replica) => replica.config.lag)) + 250)) {
      split(cohort, replicas, run.runtime[node.id], (target, group) => add(run, target, { ...group, primary: node.id }));
      return;
    }
  }
  add(run, node, cohort);
}

function process(run, graph, graphIndex, next, node, cohort) {
  const runtime = run.runtime[node.id];
  const targets = next.get(node.id);
  if (node.type === 'lb') {
    // One tick of health detection before excluding an unhealthy app.
    const healthy = targets.filter((target) => {
      const fault = activeFault(run, target.id);
      return !standby(run, target.id) && (!fault || run.tick === fault.from);
    });
    if (node.config.routing === 'sticky' && healthy.length) {
      const index = cohort.key === undefined ? 0 : cohort.key % healthy.length;
      add(run, healthy[index], cohort);
    } else {
      split(cohort, healthy, runtime, (target, group) => add(run, target, group));
    }
  }
  if (node.type === 'app') {
    const storage = targets.find((target) => target.type !== 'cache');
    const cache = targets.find((target) => target.type === 'cache' && !unavailable(run, target.id));
    if (cache && cohort.kind === 'read' && cohort.age >= 1000) add(run, cache, { ...cohort, fallback: storage?.id });
    else toStorage(run, next, storage, { ...cohort, app: node.id });
  }
  if (node.type === 'cache') {
    count(run, cohort, 'lookups');
    const hit = runtime.cache[cohort.key];
    if (hit && hit.expires > run.tick) {
      hit.used = run.tick;
      count(run, cohort, 'hits');
      complete(run, cohort);
    } else {
      if (hit) delete runtime.cache[cohort.key];
      toStorage(run, next, graphIndex.get(cohort.fallback), { ...cohort, warm: node.id });
    }
  }
  if (node.type === 'shard') {
    const send = (target, group) => toStorage(run, next, target, group);
    if (node.config.key === 'campaign' && targets.length > 1) {
      const heavy = Math.floor(cohort.count * 0.85);
      if (heavy) send(targets[0], { ...cohort, count: heavy });
      split({ ...cohort, count: cohort.count - heavy }, targets, runtime, send);
    } else if (cohort.key !== undefined && targets.length) {
      send(targets[cohort.key % targets.length], cohort);
    } else {
      split(cohort, targets, runtime, send);
    }
  }
  if (node.type === 'db' || node.type === 'replica') {
    if ((run.tick - cohort.born) * mission.tickMs + cohort.delay > mission.deadline) {
      complete(run, cohort, 'timedOut');
      return;
    }
    if (node.type === 'replica') {
      const primary = run.runtime[cohort.primary];
      runtime.lastLag = node.config.lag + Math.min(250, inflight(primary) * 2);
      if (cohort.age + (run.tick - cohort.born) * mission.tickMs < runtime.lastLag) {
        count(run, cohort, 'stale');
        complete(run, cohort, 'failed');
        return;
      }
    }
    if (cohort.kind === 'create') {
      const app = run.runtime[cohort.app];
      if (graph.idScheme === 'local') {
        const duplicates = Math.max(0, Math.min(cohort.count, run.localHigh - app.localId));
        app.localId += cohort.count;
        run.localHigh = Math.max(run.localHigh, app.localId);
        count(run, cohort, 'duplicate', duplicates);
        count(run, cohort, 'failed', duplicates);
        cohort = { ...cohort, count: cohort.count - duplicates };
      }
      run.committed += cohort.count;
    } else {
      fillCache(run, graphIndex, cohort);
    }
    if (cohort.count) complete(run, cohort);
  }
}

export function stepRun(run, graph, generate = true) {
  if (run.shift && generate) stepShift(run.shift, run.tick);
  const beforeFaultErrors = run.shift ? lost(run.totals) : 0;
  const graphIndex = new Map(graph.nodes.map((node) => [node.id, node]));
  const next = new Map(graph.nodes.map((node) => [node.id, []]));
  for (const [from, to] of graph.edges) next.get(from).push(graphIndex.get(to));
  for (const targets of next.values()) targets.sort(byStage);
  const workload = workloadAt(run.tick, run.variant, run.settings);
  const sampleStart = run.tick % 10 === 0;
  const before = sampleStart ? { ...run.totals, histogram: { ...run.totals.histogram } } : null;
  const traffic = graph.nodes.find((node) => node.type === 'traffic');
  if (generate) arrivals(run, workload, (cohort) => {
    if (!cohort.count) return;
    count(run, cohort, 'attempted');
    if (cohort.kind === 'create') count(run, cohort, 'createAttempts');
    const sampled = run.traces && run.tick >= mission.burstStart && run.tick < mission.burstStart + 40 && run.tick % 10 === 0;
    add(run, next.get(traffic.id)[0], sampled ? { ...cohort, path: [traffic.id] } : cohort, true);
  });
  const health = {};
  for (const node of graph.nodes.slice().sort(byStage)) {
    if (node.type === 'traffic') continue;
    const runtime = run.runtime[node.id];
    const model = models[node.type];
    const capacity = model.rate / 10;
    let allowance = capacity;
    let served = 0;
    let dropped = 0;
    const pending = [];
    for (const cohort of runtime.queue) {
      const expired = (run.tick - cohort.born) * mission.tickMs + cohort.delay >= mission.deadline;
      if (expired || unavailable(run, node.id)) {
        complete(run, cohort, expired ? 'timedOut' : 'failed');
        dropped += cohort.count;
        continue;
      }
      const grouped = node.type === 'db' && node.config.batch === 'grouped' && cohort.kind === 'create';
      const writes = grouped ? writeBatch.writesPerOperation : 1;
      const amount = Math.min(cohort.count, allowance * writes);
      if (amount) {
        served += amount;
        allowance -= Math.ceil(amount / writes);
        process(run, graph, graphIndex, next, node, { ...cohort, count: amount,
          delay: cohort.delay + model.delay + (grouped ? writeBatch.delayMs : 0) });
      }
      if (amount < cohort.count) pending.push({ ...cohort, count: cohort.count - amount });
    }
    runtime.queue = pending;
    const queue = inflight(runtime);
    runtime.used += served;
    runtime.peakQueue = Math.max(runtime.peakQueue, queue);
    health[node.id] = { queue, used: served, utilization: (capacity - allowance) / capacity,
      dropped: runtime.dropped + dropped, down: Boolean(activeFault(run, node.id)),
      standby: standby(run, node.id), lag: runtime.lastLag };
    runtime.dropped = 0;
  }
  run.health = health;
  if (run.shift && generate) {
    const addedErrors = lost(run.totals) - beforeFaultErrors;
    for (const fault of run.shift.faults) {
      if (run.tick >= fault.from && run.tick < fault.to) fault.errors += addedErrors;
    }
  }
  const bottleneck = findBottleneck(run);
  if (generate && sampleStart) {
    run.series.push({ tick: run.tick, phase: workload.label, demand: 0, completed: 0, errors: 0, queue: 0,
      hits: 0, lookups: 0, baseline: before });
    if (run.series.length > 32) run.series.shift();
  }
  if (generate) {
    const current = run.series.at(-1);
    const origin = current.baseline;
    current.demand = run.totals.attempted - origin.attempted;
    current.completed = run.totals.completed - origin.completed;
    current.createAttempts = run.totals.createAttempts - origin.createAttempts;
    current.creates = run.totals.creates - origin.creates;
    current.errors = lost(run.totals) - lost(origin);
    current.queue = Object.values(health).reduce((sum, data) => sum + data.queue, 0);
    current.hits = run.totals.hits - origin.hits;
    current.lookups = run.totals.lookups - origin.lookups;
    current.seconds = (run.tick - current.tick + 1) / 10;
    current.p95 = percentile(Object.fromEntries(Object.entries(run.totals.histogram).map(([key, value]) => [
      key, value - (origin.histogram[key] || 0),
    ])), current.completed, 0.95);
    run.peak = Math.max(run.peak, current.queue);
    if (run.tick % 10 === 0 && (bottleneck || run.tick % 50 === 0 || run.tick === mission.burstStart)) {
      log(run, bottleneck ? 'saturation' : 'trafficSteady', bottleneck);
    }
  }
  run.tick += 1;
}

export function log(run, code, id) {
  run.logs.push({ tick: run.tick, code, id });
  if (run.logs.length > 30) run.logs.shift();
}

export function reconfigure(run, graph) {
  for (const runtime of Object.values(run.runtime)) {
    for (const cohort of runtime.queue) complete(run, cohort, 'failed');
  }
  run.runtime = createRun(graph, 1).runtime;
  run.health = {};
  run.cost = costOf(graph);
  run.committed = 0;
  run.localHigh = 0;
  log(run, 'reconfigured');
}

export function findBottleneck(run) {
  const pressure = (value) => Number(value.down) * 100000 + value.dropped * 10 + value.queue + value.utilization;
  return Object.entries(run.health).filter(([, value]) => value.queue > 0 || value.dropped > 0 || value.down)
    .sort((a, b) => pressure(b[1]) - pressure(a[1]))[0]?.[0] ?? null;
}

const lost = (totals) => totals.failed + totals.rejected + totals.timedOut;

function percentile(histogram, completed, quantile) {
  if (!completed) return null;
  const rank = Math.ceil(completed * quantile);
  let count = 0;
  for (const [milliseconds, amount] of Object.entries(histogram)) {
    count += amount;
    if (count >= rank) return Number(milliseconds);
  }
  return null;
}

export function summarize(run, graded = false) {
  const value = graded ? run.graded : run.totals;
  const { histogram, ...totals } = value;
  const inFlight = Object.values(run.runtime)
    .reduce((sum, runtime) => sum + (graded ? runtime.queue.filter((group) => group.born >= mission.warmup) : runtime.queue)
      .reduce((count, group) => count + group.count, 0), 0);
  return { ...totals, inFlight, errors: lost(value),
    successRate: value.attempted ? value.completed / value.attempted : null,
    createSuccess: value.createAttempts ? value.creates / value.createAttempts : null,
    redirectSuccess: value.attempted > value.createAttempts ? value.redirects / (value.attempted - value.createAttempts) : null,
    p50: percentile(histogram, value.completed, 0.50),
    p95: percentile(histogram, value.completed, 0.95),
    p99: percentile(histogram, value.completed, 0.99),
    hitRate: value.lookups ? value.hits / value.lookups : null,
    monthlyCost: run.cost,
  };
}

export function scoreShift(run, seed) {
  const metrics = summarize(run, true);
  const checks = {
    success: metrics.successRate >= onCall.minSuccess,
    latency: metrics.p95 !== null && metrics.p95 <= onCall.maxP95,
    fresh: run.totals.stale === 0,
    accounting: !metrics.inFlight && metrics.attempted === metrics.completed + metrics.errors,
  };
  const passed = Object.values(checks).every(Boolean);
  const bonuses = { success: metrics.successRate >= onCall.bonusSuccess, fuel: run.shift.fuel >= onCall.bonusFuel };
  const score = passed ? 1 + Number(bonuses.success) + Number(bonuses.fuel) : 0;
  return { variant: onCall.variant, seed, checks, metrics, passed, score, bonuses, fuelLeft: run.shift.fuel,
    faults: run.shift.faults.map(({ id, errors }) => ({ id, errors })) };
}

export function evaluate(graph, seed, variant = 'launch', settings, trace = false) {
  const { splitTargets, sharedKeyspace, storage: retention, budget = mission.budget } = settings ?? campaignEntry(variant).definition;
  const graphCheck = validateGraph(graph, sharedKeyspace || splitTargets);
  const storage = retention && storageSizing(graph, graphCheck, retention);
  const run = createRun(graph, seed, variant, settings);
  if (trace) run.traces = [];
  const pressure = {};
  for (let index = 0; index < mission.ticks; index += 1) {
    stepRun(run, graph);
    const id = findBottleneck(run);
    if (id && index >= mission.warmup) pressure[id] = (pressure[id] || 0) + 1;
  }
  for (let index = 0; index <= mission.deadline / mission.tickMs; index += 1) stepRun(run, graph, false);
  const metrics = summarize(run, true);
  const checks = {
    topology: !graphCheck.issues.length,
    budget: metrics.monthlyCost <= budget,
    latency: metrics.p95 !== null && metrics.p95 <= mission.maxP95,
    success: metrics.successRate >= mission.minSuccess,
    ...(splitTargets ? {
      creates: metrics.createSuccess >= mission.minSuccess,
      redirects: metrics.redirectSuccess >= mission.minSuccess,
    } : {}),
    ...(storage ? { storage: storage.fits } : {}),
    unique: run.totals.duplicate === 0,
    fresh: run.totals.stale === 0,
    accounting: metrics.attempted === metrics.completed + metrics.errors && !metrics.inFlight,
  };
  const passed = Object.values(checks).every(Boolean);
  const headroom = (budget - metrics.monthlyCost) / budget;
  return { passed, score: passed ? Math.round(80 + 10 * headroom + 10 * (1 - metrics.p95 / mission.maxP95)) : 0,
    metrics, checks, pressure: Object.entries(pressure).sort((a, b) => b[1] - a[1]),
    graphCheck, series: run.series, peakQueue: run.peak, collisions: run.totals.duplicate, staleReads: run.totals.stale,
    variant, seed, storage, budget, ...(trace ? { traces: run.traces, logs: run.logs } : {}) };
}
