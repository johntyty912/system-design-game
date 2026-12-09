import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyAction, observe, reset, tick, restoreGraph } from '../game/core/game.mjs';
import { mission, partnerImport, startGraph, validateGraph } from '../game/core/mission.mjs';
import { createRun, evaluate, stepRun, summarize, workloadAt } from '../game/core/simulation.mjs';
import { missionUnlocked, newSave, parseSave } from '../game/core/save.mjs';
import { build } from './designs.mjs';

test('baseline overload and request conservation', () => {
  const graph = startGraph();
  const run = createRun(graph, mission.seed);
  for (let i = 0; i < mission.ticks; i += 1) {
    stepRun(run, graph);
    const value = summarize(run);
    assert.equal(value.attempted, value.completed + value.errors + value.inFlight);
    assert.ok(value.admitted <= value.attempted);
  }
  const baseline = evaluate(graph, mission.seed);
  assert.equal(baseline.passed, false);
  assert.equal(baseline.metrics.successRate < 0.5, true);
  assert.equal(baseline.checks.accounting, true);
  assert.equal(baseline.pressure[0][0], 'app-1');
});

test('two valid strategies', () => {
  for (const seed of [700001, 700002, 700003, 100001, 100002, 400001, 400002]) {
    const cache = evaluate(build('cache', seed).graph, seed);
    const replicas = evaluate(build('replicas', seed).graph, seed);
    assert.ok(cache.passed, JSON.stringify(cache.metrics));
    assert.ok(replicas.passed, JSON.stringify(replicas.metrics));
    assert.equal(cache.metrics.attempted, replicas.metrics.attempted);
    assert.equal(cache.metrics.monthlyCost, 350);
    assert.equal(replicas.metrics.monthlyCost, 490);
    assert.ok(cache.metrics.hitRate > 0.85);
    assert.equal(replicas.metrics.lookups, 0);
  }
});

test('cache warm-up and expiry', () => {
  const state = build('cache');
  tick(state, 1);
  assert.equal(observe(state).metrics.hits, 0);
  tick(state, 79);
  assert.ok(observe(state).metrics.hitRate > 0.8);
  applyAction(state, { type: 'configure', id: 'cache-1', key: 'ttl', value: 1 });
  const short = evaluate(state.graph, state.seed);
  applyAction(state, { type: 'configure', id: 'cache-1', key: 'ttl', value: 30 });
  const long = evaluate(state.graph, state.seed);
  assert.ok(short.metrics.hitRate < long.metrics.hitRate);
  applyAction(state, { type: 'configure', id: 'cache-1', key: 'entries', value: 12 });
  const limited = evaluate(state.graph, state.seed);
  assert.ok(limited.metrics.hitRate < long.metrics.hitRate);
  assert.ok(limited.metrics.errors > long.metrics.errors);
});

test('replica lag and write isolation', () => {
  const state = build('replicas');
  const lagging = structuredClone(state.graph);
  lagging.nodes.find(({ id }) => id === 'db-1').config.reads = 'eventual';
  assert.ok(evaluate(lagging, state.seed).staleReads > 0);
  assert.equal(evaluate(lagging, state.seed).checks.fresh, false);
  const run = createRun(state.graph, state.seed, 'write-surge');
  for (let i = 0; i < mission.ticks; i += 1) stepRun(run, state.graph);
  const primary = run.runtime['db-1'];
  const replicas = run.runtime['replica-1'].used + run.runtime['replica-2'].used;
  assert.ok(replicas > primary.used);
  assert.equal(run.committed, run.totals.creates);
  assert.ok(primary.used >= run.committed);
  assert.ok(primary.used <= mission.ticks * 100);
});

test('ID allocator and collisions', () => {
  const state = build('cache');
  assert.equal(evaluate(state.graph, state.seed).collisions, 0);
  applyAction(state, { type: 'idScheme', value: 'local' });
  const result = evaluate(state.graph, state.seed);
  assert.ok(result.collisions > 0);
  assert.equal(result.checks.unique, false);
  assert.equal(result.passed, false);
});

test('partition key sensitivity', () => {
  const state = build('shards', mission.seed, 'write-surge');
  const even = evaluate(state.graph, state.seed, state.variant);
  applyAction(state, { type: 'configure', id: 'shard-1', key: 'key', value: 'campaign' });
  const skewed = evaluate(state.graph, state.seed, state.variant);
  assert.ok(even.passed);
  assert.ok(even.metrics.errors < skewed.metrics.errors);
  assert.equal(skewed.pressure[0][0], 'db-1');
});

test('fixed demand, cost and invalid ports are enforced', () => {
  const state = build('cache');
  const snapshot = structuredClone(state);
  assert.equal(applyAction(state, { type: 'connect', from: 'cache-1', to: 'traffic-1' }).ok, false);
  assert.deepEqual(state, snapshot);
  const demand = evaluate(state.graph, state.seed).metrics.attempted;
  applyAction(state, { type: 'disconnect', from: 'traffic-1', to: 'lb-1' });
  const cut = evaluate(state.graph, state.seed);
  assert.equal(cut.metrics.attempted, demand);
  assert.equal(cut.metrics.errors, demand);
  assert.equal(cut.checks.topology, false);
  applyAction(state, { type: 'connect', from: 'traffic-1', to: 'lb-1' });
  for (let i = 0; i < 3; i += 1) applyAction(state, { type: 'add', component: 'db' });
  assert.equal(evaluate(state.graph, state.seed).checks.budget, false);
  assert.equal(validateGraph(state.graph).unused.length, 3);
});

test('ready and paused state, seeded replay and drill outage', () => {
  const ready = reset();
  tick(ready, 15);
  assert.equal(ready.run.tick, 0);
  assert.equal(applyAction(ready, { type: 'submit' }).ok, false);
  function play() {
    const state = build('cache');
    tick(state, 40);
    applyAction(state, { type: 'pause' });
    const paused = structuredClone(state);
    tick(state, 60);
    assert.deepEqual(state, paused);
    applyAction(state, { type: 'resume' });
    applyAction(state, { type: 'inject', id: 'app-1' });
    tick(state, 1);
    assert.equal(observe(state).health['app-1'].down, true);
    tick(state, 22);
    assert.equal(observe(state).health['app-1'].down, false);
    applyAction(state, { type: 'submit' });
    assert.ok(state.result.passed);
    return state;
  }
  assert.deepEqual(play(), play());
});

test('revise keeps the graph editable and route replacement preserves validation', () => {
  const state = reset();
  applyAction(state, { type: 'start' });
  applyAction(state, { type: 'submit' });
  const suggestedNode = state.result.pressure[0][0];
  const graphBefore = structuredClone(state.graph);
  assert.deepEqual(applyAction(state, { type: 'revise' }), { ok: true, id: suggestedNode });
  assert.deepEqual(state.graph, graphBefore);
  assert.equal(state.result, null);
  tick(state, 20);
  assert.equal(state.run.tick, 0);
  assert.equal(applyAction(state, { type: 'add', component: 'lb' }).ok, true);
  assert.equal(applyAction(state, { type: 'connect', from: 'lb-1', to: 'app-1' }).ok, true);
  const reroute = { type: 'connect', from: 'traffic-1', to: 'lb-1' };
  assert.deepEqual(applyAction(state, reroute), { ok: false, error: 'trafficOnePort' });
  const beforeInvalid = structuredClone(state);
  assert.deepEqual(applyAction(state, { ...reroute, to: 'db-1', replace: true }), { ok: false, error: 'badPort' });
  assert.deepEqual(state, beforeInvalid);
  assert.deepEqual(applyAction(state, { ...reroute, replace: true }), { ok: true, replaced: 'app-1' });
  assert.deepEqual(state.graph.edges.filter(([from]) => from === 'traffic-1'), [['traffic-1', 'lb-1']]);
  assert.deepEqual(validateGraph(state.graph).issues, []);
});

test('versioned saves reject malformed and unsupported input', () => {
  const original = newSave();
  assert.deepEqual(parseSave(JSON.stringify(original)), original);
  assert.equal(parseSave(JSON.stringify({ ...original, version: 2 })), null);
  assert.equal(parseSave('{'), null);
  assert.equal(restoreGraph({ ...original.graph, nodes: [null] }), null);
  assert.equal(restoreGraph({ ...original.graph, edges: [['traffic-1', 'db-1']] }), null);
});

test('partner import grades write capacity independently on fixed demand', () => {
  const peak = workloadAt(mission.burstStart, 'partner-import');
  assert.equal(peak.rate * peak.writeFraction, 1440);
  for (const seed of [partnerImport.seed, partnerImport.seed + 1, partnerImport.seed + 2]) {
    const cache = evaluate(build('cache', seed).graph, seed, 'partner-import');
    const replicas = evaluate(build('replicas', seed).graph, seed, 'partner-import');
    const state = build('shards', seed);
    const balanced = evaluate(state.graph, seed, 'partner-import');
    applyAction(state, { type: 'configure', id: 'shard-1', key: 'key', value: 'campaign' });
    const hot = evaluate(state.graph, seed, 'partner-import');
    assert.equal(cache.checks.creates, false);
    assert.equal(replicas.checks.creates, false);
    assert.equal(hot.checks.creates, false);
    assert.equal(cache.metrics.createAttempts, balanced.metrics.createAttempts);
    assert.equal(balanced.metrics.attempted, balanced.metrics.creates + balanced.metrics.redirects);
    assert.equal(balanced.metrics.monthlyCost, 485);
    assert.equal(balanced.passed, true);
  }
});

test('partner import rejects split short-code keyspaces', () => {
  const state = build('shards', partnerImport.seed);
  assert.equal(applyAction(state, { type: 'connect', from: 'app-3', to: 'db-2', replace: true }).ok, true);
  const result = evaluate(state.graph, state.seed, 'partner-import');
  assert.equal(result.checks.topology, false);
  assert.deepEqual(result.graphCheck.issues, [{ code: 'splitKeyspace', id: 'app-3' }]);
});

test('campaign unlocks migrate older wins and survive save round trips', () => {
  const save = newSave();
  assert.equal(missionUnlocked('partner-import', save.history.cleared), false);
  assert.equal(parseSave(JSON.stringify({ ...save, variant: 'partner-import' })), null);
  const old = { ...save, history: { attempts: 2, wins: 1, best: 87, reflection: 'Keep the graph' } };
  const migrated = parseSave(JSON.stringify(old));
  assert.deepEqual(migrated.history.cleared, ['launch']);
  assert.equal(missionUnlocked('partner-import', migrated.history.cleared), true);
  const cleared = { ...migrated, variant: 'partner-import', history: { ...migrated.history, wins: 2, cleared: ['launch', 'partner-import'] } };
  assert.deepEqual(parseSave(JSON.stringify(cleared)), cleared);
});
