import { partnerImport } from './core/mission.mjs';

const routeSteps = {
  missingRoute: ['hintRouteNext', 'lb'],
  missingStorage: ['hintStorageNext', 'db'],
  singleShard: ['hintShardNext', 'shard'],
  splitKeyspace: ['hintKeyspaceNext', 'keyspace'],
};

const capacitySteps = {
  app: ['hintApp', 'hintAppNext', 'lb'],
  lb: ['hintBalancer', 'hintBalancerNext', 'throughput'],
  db: ['hintPrimary', 'hintPrimaryNext', 'cache'],
  cache: ['hintCache', 'hintCacheNext', 'hits'],
  shard: ['hintShardPressure', 'hintShardPressureNext', 'shardKey'],
  replica: ['hintReplica', 'hintReplicaNext', 'replica'],
};

export function chooseHint(state, observation) {
  const { graph, mode, result, variant } = state;
  if (state.run.shift) return { cue: 'shiftHint', next: 'shiftHintNext', term: 'bottleneck' };
  const { issues, unused } = result?.graphCheck ?? observation.graphCheck;
  const metrics = result?.metrics ?? observation.metrics;
  const id = result ? result.pressure[0]?.[0] : observation.bottleneck;
  const type = graph.nodes.find((node) => node.id === id)?.type;
  if (result?.passed) return { cue: 'hintPassed', next: 'hintPassedNext', term: 'slo' };
  if (result?.collisions || metrics.duplicate) return { cue: 'hintIds', next: 'debriefIds', term: 'shortCode' };
  if (result?.staleReads || metrics.stale) return { cue: 'hintLag', next: 'debriefLag', term: 'lag' };
  if (issues.length) {
    const issue = issues[0];
    const [next, term] = routeSteps[issue.code];
    return { cue: issue.code, next, term, nodeId: issue.id };
  }
  if (observation.cost > observation.budget) return {
    cue: 'hintBudget', next: unused.length ? 'hintUnusedNext' : 'hintBudgetNext', term: 'slo',
    values: { cost: observation.cost, budget: observation.budget, unused: unused.length },
  };
  if (observation.storage && !observation.storage.fits) return {
    cue: 'hintDisk', next: 'hintDiskNext', term: 'retention',
    nodeId: observation.storage.disks.find(({ required, size }) => required > size)?.id,
  };
  if (variant === 'batch-window' && (mode === 'ready' || !metrics.attempted || type === 'db' || result?.checks.creates === false)) {
    return { cue: 'hintBatch', next: 'hintBatchNext', term: 'batch', nodeId: type === 'db' ? id : undefined };
  }
  if (variant === 'partner-import' && (mode === 'ready' || !metrics.attempted ||
    ['db', 'shard', 'replica'].includes(type) || (!type && result?.checks.creates === false))) {
    return { cue: 'hintWrites', next: 'hintWritesNext', term: 'shardKey',
      values: { rate: partnerImport.burst, percent: partnerImport.burstWriteFraction * 100 } };
  }
  if (mode === 'ready' || !metrics.attempted) return { cue: 'hintStart', next: 'hintStartNext', term: 'throughput' };
  if (type && capacitySteps[type]) {
    const [cue, next, term] = capacitySteps[type];
    return { cue, next, term, nodeId: id };
  }
  return { cue: 'hintNoQueue', next: 'hintNoQueueNext', term: 'p95' };
}
