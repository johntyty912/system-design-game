import { quotaDepths, quotaRates, quotaReport, quotaShifts, quotaStep, startQuota } from '../game/core/quota.mjs';

export const scopes = ['shared', 'tenant'];
export const gateActions = scopes.flatMap((scope) => quotaRates.flatMap((rate) =>
  quotaDepths.map((depth) => ({ id: `${scope}-${rate}-${depth}`, scope, rate, depth }))));

function task({ difficulty }, random) {
  const rounds = Array.from({ length: 6 }, () => {
    const customers = 3 + Math.floor(random() * 6);
    const headroom = quotaRates[Math.floor(random() * (difficulty + 1))];
    const partner = headroom + Math.floor(random() * (2 + 3 * difficulty));
    return [customers, partner, customers + headroom];
  });
  const spare = rounds.reduce((sum, [customers, , capacity]) => sum + capacity - customers, 0);
  return { rounds, target: spare - (2 - difficulty) * 2 };
}

function observe({ gate }) {
  const [customers, partner, capacity] = gate.shift.rounds[gate.history.length] ?? [0, 0, 0];
  const report = quotaReport(gate);
  return {
    wave: gate.history.length, customers, partner, capacity,
    partnerCredits: gate.credits.partner ?? 0, customerCredits: gate.credits.customers ?? 0,
    sharedCredits: gate.credits.shared ?? 0, target: gate.shift.target,
    customersServed: report.customersServed, partnerServed: report.partnerServed, overload: report.overload,
  };
}

function status({ gate }) {
  const result = quotaReport(gate);
  return result.done ? result.passed ? 'won' : 'lost' : 'playing';
}

export const trafficGateRules = {
  init: () => ({ gate: startQuota(quotaShifts.rush, 'shared') }),
  actions: ({ gate }) => gate.history.length ? gateActions.filter(({ scope }) => scope === gate.scope) : gateActions,
  apply({ gate }, { scope, rate, depth }) {
    gate.scope = scope;
    quotaStep(gate, rate, depth);
  },
  status,
  progress: ({ gate }) => gate.history.length / gate.shift.rounds.length,
  env: {
    task,
    setup(state, { spec }) {
      state.gate = startQuota(spec, 'shared');
    },
    observe,
    verify(state) {
      const { passed, customers, customersServed, partnerServed, overload } = quotaReport(state.gate);
      return { success: passed, outcome: status(state), score: Number(passed), metrics: { customers, customersServed, partnerServed, overload } };
    },
    counterfactual(state) {
      const alternate = JSON.parse(JSON.stringify(state));
      const hidden = alternate.gate.shift.rounds[alternate.gate.history.length + 1];
      if (hidden) hidden[1] += 2;
      else alternate._rng ^= 1;
      return [alternate];
    },
  },
};
