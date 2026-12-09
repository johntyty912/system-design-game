export const gatewayCases = {
  catalog: { waves: [[3,5],[4,8],[3,7],[4,2]], target: 14, deadline: 20 },
  opening: { waves: [[5,4],[6,6],[6,9],[4,3]], target: 15, deadline: 20 },
};

const times = { edge: { customer: 2, partner: 6 }, core: { customer: 4, partner: 4 } };
export const gatewayDefaults = { customer: 'core', partner: 'core', cap: 6 };

export function evaluateGateway(scenario, settings) {
  const ready = { edge: 0, core: 0 };
  const traces = [];
  let throttled = 0;
  const offered = { customer: 0, partner: 0 };
  const served = { customer: 0, partner: 0 };
  for (const [wave, [customers, partners]] of scenario.waves.entries()) {
    offered.customer += customers;
    offered.partner += partners;
    throttled += Math.max(0, partners - settings.cap);
    for (const [kind, count] of [['partner', Math.min(partners, settings.cap)], ['customer', customers]]) {
      for (let id = 0; id < count; id += 1) {
        const start = wave * scenario.deadline;
        const route = settings[kind];
        const gate = 2;
        const queue = Math.max(0, ready[route] - start - gate);
        const work = times[route][kind];
        const latency = gate + queue + work;
        const timeout = latency > scenario.deadline;
        if (!timeout) served[kind] += 1;
        if (gate + queue < scenario.deadline) ready[route] = start + latency;
        traces.push({ wave, kind, route, gate, queue, work, latency, timeout,
          timedAt: timeout ? gate + queue >= scenario.deadline ? `${route}Queue` : route : null });
      }
    }
  }
  const timeouts = traces.filter(({ timeout }) => timeout).length;
  return { traces, throttled, offered, served, timeouts, passed: served.customer === offered.customer &&
    served.partner >= scenario.target && !timeouts };
}
