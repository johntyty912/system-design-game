export const clusterCases = {
  wide: { loads: [18,21,24,18], units: 9, fault: 2, admitted: 0, minBulk: 0, minReplica: 0 },
  burst: { loads: [18,24,27,21], units: 8, admitted: 0, minBulk: 0, minReplica: 0 },
  history: { loads: [21,24,27,18], units: 8, admitted: 0, minBulk: 0, minReplica: 5 },
  replicas: { loads: [18,21,24,21], units: 5, admitted: 0, minBulk: 0, minReplica: 10 },
  fleet: { loads: [18,27,33,24], units: 7, admitted: 1, minBulk: 13, minReplica: 0 },
};

export const clusterDefaults = { key: 'tenant', read: 'nearest', query: 'scan', bulk: 12, isolate: false };
export const clusterOptions = { key: ['tenant','record'], read: ['primary','nearest','safe','quorum'], query: ['scan','index'], bulk: [4,8,12] };

export function evaluateCluster(scenario, settings) {
  const totals = { served: 0, dropped: 0, stale: 0, replica: 0, bulk: 0, customer: 0, maxLag: 0, gated: 0 };
  const trace = [];
  scenario.loads.forEach((size, index) => {
    const stats = Array.from({ length: 3 }, () => ({ requested: 0, dropped: 0, primary: 0, replica: 0, writes: 0,
      bulk: { primary: 0, replica: 0 } }));
    const incoming = [];
    for (let id = 0; id < size; id += 1) {
      const bulk = scenario.admitted && id < size - 11;
      if (bulk && id >= settings.bulk) {
        totals.gated += 1;
        continue;
      }
      const lane = settings.key === 'record' ? id % 3 : id < size * .76 ? 0 : id % 3;
      const write = id % 5 === 0;
      const age = id % 4 === 0 ? 0 : 6;
      const event = { lane, write, age, bulk };
      incoming.push(event);
      stats[lane].requested += 1;
      stats[lane].writes += Number(write);
    }
    for (const { lane, write, age, bulk } of incoming) {
      const node = stats[lane];
      const lag = 2 + Math.floor(node.writes / 2);
      totals.maxLag = Math.max(totals.maxLag, lag);
      const deadPrimary = index === scenario.fault && lane === 0;
      const quorum = settings.read === 'quorum';
      const preferReplica = !write && (settings.read === 'nearest' || settings.read === 'safe' && age >= lag);
      const path = preferReplica ? 'replica' : 'primary';
      const cost = write || settings.query === 'index' ? 1 : 2;
      if (bulk && settings.isolate && node.bulk[path] + cost > 3) {
        totals.gated += 1;
        continue;
      }
      if (deadPrimary && !quorum && !preferReplica || node[path] + cost > scenario.units) {
        node.dropped += 1;
        totals.dropped += 1;
        continue;
      }
      node[path] += cost;
      if (bulk) node.bulk[path] += cost;
      totals.served += 1;
      totals.bulk += Number(bulk);
      totals.customer += Number(!bulk);
      if (preferReplica) {
        totals.replica += 1;
        if (age < lag) totals.stale += 1;
      }
    }
    trace.push(stats);
  });
  return { ...totals, trace, passed: !totals.dropped && !totals.stale && totals.bulk >= scenario.minBulk && totals.replica >= scenario.minReplica };
}
