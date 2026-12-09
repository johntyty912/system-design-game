import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyAction, observe, reset, tick } from '../game/core/game.mjs';
import { localizedTerm, searchTerms } from '../game/glossary.mjs';
import { chooseHint } from '../game/hints.mjs';
import { build } from './designs.mjs';

test('glossary search matches English terms, acronyms, and Chinese aliases', () => {
  assert.deepEqual(searchTerms('  Ｐ９５  '), ['p95']);
  assert.deepEqual(searchTerms('cache ttl'), ['ttl']);
  assert.ok(searchTerms('複寫延遲').includes('lag'));
  assert.ok(searchTerms('緩存').includes('cache'));
  assert.deepEqual(searchTerms('<unknown>'), []);
  for (const id of searchTerms('')) {
    for (const locale of ['en', 'zh-HK']) {
      const { title, meaning, example } = localizedTerm(id, locale);
      assert.ok(title && meaning && example, `${id}: ${locale}`);
    }
  }
});

test('hints respond to the current bottleneck and repairable topology', () => {
  const state = reset();
  assert.equal(chooseHint(state, observe(state)).cue, 'hintStart');
  applyAction(state, { type: 'start' });
  tick(state, 12);
  const before = structuredClone(state);
  assert.deepEqual(chooseHint(state, observe(state)),
    { cue: 'hintApp', next: 'hintAppNext', term: 'lb', nodeId: 'app-1' });
  assert.deepEqual(state, before);
  applyAction(state, { type: 'disconnect', from: 'app-1', to: 'db-1' });
  assert.deepEqual(chooseHint(state, observe(state)),
    { cue: 'missingStorage', next: 'hintStorageNext', term: 'db', nodeId: 'app-1' });
});

test('partner import hints distinguish saturated writes from the launch objective', () => {
  const state = build('cache', 700101, 'partner-import');
  applyAction(state, { type: 'submit' });
  assert.equal(state.result.checks.creates, false);
  assert.deepEqual(chooseHint(state, observe(state)), {
    cue: 'hintWrites', next: 'hintWritesNext', term: 'shardKey', values: { rate: 4800, percent: 30 },
  });
});
