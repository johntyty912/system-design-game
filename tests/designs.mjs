import { applyAction, reset } from '../game/core/game.mjs';

export function build(strategy, seed = 700001, variant = 'launch') {
  const state = reset(seed, undefined, variant);
  function edit(type, fields = {}) {
    const result = applyAction(state, { type, ...fields });
    if (!result.ok) throw Error(result.error + ' [' + type + ']');
  }
  const link = (from, to) => edit('connect', { from, to });
  edit('start');
  for (const component of ['lb', 'app', 'app', ...strategy === 'replicas' ? ['replica', 'replica'] :
    strategy === 'shards' ? ['cache', 'shard', 'db'] : ['cache']]) edit('add', { component });
  edit('disconnect', { from: 'traffic-1', to: 'app-1' });
  link('traffic-1', 'lb-1');
  if (strategy === 'shards') {
    edit('disconnect', { from: 'app-1', to: 'db-1' });
    link('shard-1', 'db-1');
    link('shard-1', 'db-2');
  }
  for (const id of ['app-1', 'app-2', 'app-3']) {
    link('lb-1', id);
    if (strategy !== 'replicas') link(id, 'cache-1');
    if (strategy === 'shards') link(id, 'shard-1');
    else if (id !== 'app-1') link(id, 'db-1');
  }
  if (strategy === 'replicas') {
    link('db-1', 'replica-1');
    link('db-1', 'replica-2');
  }
  if (strategy === 'cache') edit('configure', { id: 'cache-1', key: 'ttl', value: 30 });
  return state;
}
