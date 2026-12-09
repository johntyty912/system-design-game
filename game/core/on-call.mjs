import { nodeSettings } from './mission.mjs';

export const onCall = { variant: 'on-call', seed: 700301, fuel: 110, startup: 6, warning: 25,
  peakStart: 80, peakEnd: 270, peakRate: 4600, minSuccess: 0.985, maxP95: 200, bonusSuccess: 0.995, bonusFuel: 15 };

export const reserveGroup = { 'app-4': 'apps', 'replica-1': 'reads', 'replica-2': 'reads' };

export function onCallGraph() {
  const nodes = [
    ['traffic-1', 12, 54], ['lb-1', 29, 54], ['app-1', 47, 18], ['app-2', 47, 48],
    ['app-3', 47, 80], ['app-4', 29, 18], ['cache-1', 66, 23], ['db-1', 67, 67],
    ['replica-1', 87, 44], ['replica-2', 87, 77],
  ].map(([id, x, y]) => {
    const type = id.split('-')[0];
    return { id, type, x, y, config: { ...nodeSettings(type), ...(type === 'cache' ? { ttl: 30 } : {}) } };
  });
  const edges = [['traffic-1', 'lb-1'], ['db-1', 'replica-1'], ['db-1', 'replica-2']];
  for (const app of ['app-1', 'app-2', 'app-3', 'app-4']) edges.push(['lb-1', app], [app, 'cache-1'], [app, 'db-1']);
  return { nodes, edges, idScheme: 'ranged' };
}

export function createShift(seed) {
  const index = (seed - onCall.seed) >>> 0;
  const order = index % 2 ? ['cache-1', 'app-1'] : ['app-1', 'cache-1'];
  const first = 90 + index % 6;
  const second = index % 3 === 2 ? first + 34 : 194 + index % 12;
  const faults = order.map((id, position) => {
    const from = position ? second : first;
    return { id, from, to: from + 40, errors: 0 };
  });
  return { faults, requested: 'off', active: 'off', readyAt: 0, fuel: onCall.fuel };
}

export function orderReserve(shift, target, tick) {
  if (!['off', 'apps', 'reads'].includes(target) || target === shift.requested || (!shift.fuel && target !== 'off')) return false;
  shift.requested = target;
  shift.active = 'off';
  shift.readyAt = tick + (target === 'off' ? 0 : onCall.startup);
  return true;
}

export function stepShift(shift, tick) {
  if (!shift.fuel) {
    shift.requested = 'off';
    shift.active = 'off';
  }
  if (shift.requested === 'off') return;
  shift.fuel -= 1;
  if (tick >= shift.readyAt) shift.active = shift.requested;
}
