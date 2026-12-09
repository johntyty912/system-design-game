import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyAction, reset, tick } from '../game/core/game.mjs';
import { onCall } from '../game/core/on-call.mjs';

function play(seed, strategy, priority = 'cache-1') {
  const state = reset(seed, undefined, onCall.variant);
  const { faults } = state.run.shift;
  applyAction(state, { type: 'start' });
  while (state.mode === 'running') {
    const clock = state.run.tick;
    const candidates = faults.filter(({ from, to }) => clock >= from - onCall.startup && clock < to);
    const fault = candidates.find(({ id }) => id === priority) ?? candidates[0];
    const target = strategy === 'always-apps' && state.run.shift.fuel ? 'apps' :
      strategy === 'forecast' && fault ? (fault.id === 'app-1' ? 'apps' : 'reads') : 'off';
    if (state.run.shift.requested !== target) applyAction(state, { type: 'reserve', target });
    tick(state);
  }
  return state;
}

test('the on-call shift needs both reserve groups and cannot be submitted early', () => {
  const baseline = reset(onCall.seed, undefined, onCall.variant);
  applyAction(baseline, { type: 'start' });
  assert.equal(applyAction(baseline, { type: 'submit' }).ok, false);
  assert.equal(applyAction(baseline, { type: 'add', component: 'app' }).ok, false);
  const missed = play(onCall.seed, 'off').result;
  assert.equal(missed.passed, false);
  assert.ok(missed.faults.find(({ id }) => id === 'cache-1').errors > missed.faults.find(({ id }) => id === 'app-1').errors);
  assert.equal(play(onCall.seed, 'always-apps').result.passed, false);
  const passed = play(onCall.seed, 'forecast').result;
  assert.equal(passed.passed, true);
  assert.equal(passed.score, 3);
  assert.equal(passed.fuelLeft, 18);
  assert.equal(passed.checks.accounting, true);
});

test('overlapping faults reward choosing the reserve that protects the downstream bottleneck', () => {
  const seed = onCall.seed + 2;
  const { faults } = reset(seed, undefined, onCall.variant).run.shift;
  assert.ok(faults[1].from < faults[0].to);
  assert.notDeepEqual(faults, reset(seed - 1, undefined, onCall.variant).run.shift.faults);
  const readsFirst = play(seed, 'forecast', 'cache-1');
  const appsFirst = play(seed, 'forecast', 'app-1');
  assert.equal(readsFirst.result.passed, true);
  assert.equal(appsFirst.result.passed, false);
  assert.deepEqual(play(seed, 'forecast', 'cache-1').result, readsFirst.result);
});

test('dispatch takes time, shares one reserve, and respects pause', () => {
  const state = reset(onCall.seed, undefined, onCall.variant);
  assert.equal(applyAction(state, { type: 'reserve', target: 'apps' }).ok, false);
  applyAction(state, { type: 'start' });
  applyAction(state, { type: 'pause' });
  assert.equal(applyAction(state, { type: 'reserve', target: 'apps' }).ok, true);
  tick(state, 20);
  assert.equal(state.run.shift.fuel, onCall.fuel);
  assert.equal(state.run.shift.active, 'off');
  applyAction(state, { type: 'resume' });
  tick(state, onCall.startup);
  assert.equal(state.run.shift.active, 'off');
  tick(state);
  assert.equal(state.run.shift.active, 'apps');
  applyAction(state, { type: 'reserve', target: 'reads' });
  assert.equal(state.run.shift.active, 'off');
  tick(state, onCall.startup + 1);
  assert.equal(state.run.shift.active, 'reads');
});
