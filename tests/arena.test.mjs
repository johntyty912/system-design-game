import assert from 'node:assert/strict';
import test from 'node:test';
import { act } from '../arena/heuristic.mjs';
import { trafficGateRules } from '../arena/traffic-gate-rules.mjs';
import { quotaReport, quotaStep, startQuota } from '../game/core/quota.mjs';

test('Traffic gate arena hides future waves and reaches the same result as the arcade reducer', () => {
  const { env, init, actions, apply, status } = trafficGateRules;
  const state = init();
  const spec = env.task({ difficulty: 2 }, () => 0.72);
  env.setup(state, { spec });
  const shared = startQuota(spec, 'shared');
  assert.equal(actions(state).length, 24);
  assert.deepEqual(env.observe(env.counterfactual(state)[0]), env.observe(state));
  for (let i = 0; i < spec.rounds.length; i += 1) {
    const legal = actions(state);
    assert.equal(legal.length, i === 0 ? 24 : 12);
    const id = act({ observation: env.observe(state), legal });
    const move = legal.find((action) => action.id === id);
    shared.scope = move.scope;
    quotaStep(shared, move.rate, move.depth);
    apply(state, move);
    assert.deepEqual(state.gate.history, shared.history);
  }
  assert.equal(status(state), 'won');
  assert.equal(env.verify(state).success, quotaReport(shared).passed);
});
