export const ringPositions = 360;

export const ringScenarios = {
  expansion: { seed: 217001, nodes: [20, 98, 187], docks: [63, 138, 236, 278, 321], maxMoves: 9, maxLoad: 14 },
  hotspot: { seed: 217019, nodes: [25, 138, 223], docks: [70, 95, 181, 270, 318], maxMoves: 5, maxLoad: 13 },
  night: { seed: 217023, nodes: [39, 118, 247], docks: [70, 165, 199, 296, 338], maxMoves: 6, maxLoad: 14 },
};

export function ringKeys(seed, count = 36) {
  let value = seed >>> 0;
  const positions = Array.from({ length: ringPositions }, (_, index) => index);
  return Array.from({ length: count }, (_, id) => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    const [position] = positions.splice(value % positions.length, 1);
    return { id, position };
  });
}

function ringOwners(keys, nodes) {
  const byPosition = nodes.map((position, id) => ({ position, id })).sort((a, b) => a.position - b.position);
  return keys.map(({ position }) => (byPosition.find((node) => node.position >= position) ?? byPosition[0]).id);
}

function movement(before, owners, count) {
  const loads = Array(count).fill(0);
  const moved = [];
  owners.forEach((owner, key) => {
    loads[owner] += 1;
    if (before[key] !== owner) moved.push(key);
  });
  return { owners, loads, moved, peak: Math.max(...loads) };
}

function replayReads(before, after, count) {
  const caches = Array.from({ length: count }, () => new Set());
  before.forEach((cache, key) => caches[cache].add(key));
  let misses = 0;
  for (let pass = 0; pass < 2; pass += 1) {
    after.forEach((cache, key) => {
      if (caches[cache].has(key)) return;
      misses += 1;
      caches[cache].add(key);
    });
  }
  return { misses, attempts: after.length * 2 };
}

export function comparePlacement(scenario, dock) {
  if (!scenario.docks.includes(dock)) return null;
  const keys = ringKeys(scenario.seed);
  const nodes = [...scenario.nodes, dock];
  const before = ringOwners(keys, scenario.nodes);
  const initial = movement(before, before, scenario.nodes.length);
  const ring = movement(before, ringOwners(keys, nodes), nodes.length);
  const moduloBefore = keys.map(({ position }) => position % scenario.nodes.length);
  const modulo = movement(moduloBefore,
    keys.map(({ position }) => position % nodes.length), nodes.length);
  ring.replay = replayReads(before, ring.owners, nodes.length);
  modulo.replay = replayReads(moduloBefore, modulo.owners, nodes.length);
  return { keys, initial, ring, modulo, passed: ring.moved.length <= scenario.maxMoves && ring.peak <= scenario.maxLoad };
}
