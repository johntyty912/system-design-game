import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { gateActions } from '../arena/traffic-gate-rules.mjs';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const [quota, adapter, kernel, heuristic] = await Promise.all([
  read('../game/core/quota.mjs'), read('../arena/traffic-gate-rules.mjs'),
  read('../game/ga-kernel.js'), read('../arena/heuristic.mjs'),
]);
const output = new URL('../qa/traffic-arena/', import.meta.url);
const clean = (source) => source.replace(/^import .*;\r?\n/m, '').replace(/^export (?=const |function )/gm, '');
const fields = ['wave', 'customers', 'partner', 'capacity', 'partnerCredits', 'customerCredits', 'sharedCredits', 'target',
  'customersServed', 'partnerServed', 'overload'];
const manifest = {
  id: 'tycoon-traffic-arena',
  version: '0.1.0',
  env: {
    version: 2,
    maxSteps: 6,
    observationSpace: { type: 'object', properties: Object.fromEntries(fields.map((name) => [name, { type: 'integer', minimum: 0 }])) },
    actionSpace: Object.fromEntries(gateActions.map(({ id }) => [id, {}])),
    tasks: {
      difficulties: [0, 1, 2], defaultDifficulty: 1,
      splits: {
        train: { from: 10001, to: 10128 },
        validation: { from: 20001, to: 20064 },
        heldout: { from: 30001, to: 30064 },
      },
    },
    capabilities: [{ id: 'quota-allocation', description: 'Protect customer capacity while admitting partner traffic.',
      eval: { split: 'heldout', metrics: ['success', 'partnerServed', 'overload'] },
      leakCheck: 'Change the hidden next wave while keeping the current wave and credit balances fixed.' }],
  },
  baselines: { informed: 'heuristic.mjs' },
};
const files = { 'game/rules.js': `// Generated from the browser quota rules and the headless adapter.\n${clean(quota)}\n${clean(adapter)}\nwindow.GAME_RULES = trafficGateRules;\n`,
  'game/ga-kernel.js': kernel, 'ga.json': JSON.stringify(manifest, null, 2) + '\n', 'heuristic.mjs': heuristic };

if (process.argv.includes('--check')) {
  await Promise.all(Object.entries(files).map(async ([file, data]) => {
    if (await readFile(new URL(file, output), 'utf8') !== data) throw new Error(`Arena file out of date: ${file}`);
  }));
  console.log('Arena package matches its sources.');
} else {
  await mkdir(new URL('game/', output), { recursive: true });
  await Promise.all(Object.entries(files).map(([file, data]) => writeFile(new URL(file, output), data)));
  console.log('Game-Anything Traffic gate environment built in qa/traffic-arena.');
}
