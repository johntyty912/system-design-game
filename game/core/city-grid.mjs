export const cityWidth = 8;
export const cityHeight = 5;
export const streetDistance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

const point = (x, y) => ({ x, y });
const venue = (id, kind, x, y) => ({ id, kind, x, y });
export const venues = [venue('A', 'coffee', 3, 1), venue('B', 'coffee', 5, 2), venue('C', 'coffee', 2, 2),
  venue('D', 'coffee', 4, 4), venue('E', 'coffee', 0, 4), venue('F', 'shop', 6, 1), venue('G', 'shop', 7, 3),
  venue('H', 'shop', 3, 2), venue('I', 'shop', 3, 3), venue('J', 'shop', 0, 0), venue('K', 'shop', 1, 4),
  venue('L', 'coffee', 1, 0), venue('M', 'shop', 7, 0), venue('N', 'coffee', 0, 2)];
export const venueCases = {
  cafe: { origin: point(3, 2), kind: 'coffee', reach: 2, scanLimit: 11, lookupLimit: 12 },
  market: { origin: point(6, 2), kind: 'shop', reach: 3, scanLimit: 10, lookupLimit: 8 },
};

export function searchCity(scenario, radius, cellSize, filter) {
  const { origin, reach, kind } = scenario;
  const min = (value) => Math.floor((value - radius) / cellSize);
  const max = (value) => Math.floor((value + radius) / cellSize);
  const candidates = cellSize ? venues.filter(({ x, y }) => {
    const cx = Math.floor(x / cellSize);
    const cy = Math.floor(y / cellSize);
    return cx >= min(origin.x) && cx <= max(origin.x) && cy >= min(origin.y) && cy <= max(origin.y);
  }) : venues;
  const results = candidates.filter((item) => streetDistance(item, origin) <= radius && (!filter || item.kind === kind));
  const expected = venues.filter((item) => streetDistance(item, origin) <= reach && item.kind === kind);
  const correct = results.filter((item) => expected.includes(item)).length;
  const span = (position, size) => Math.min(max(position), Math.floor((size - 1) / cellSize)) - Math.max(0, min(position)) + 1;
  const lookups = cellSize ? span(origin.x, cityWidth) * span(origin.y, cityHeight) : 0;
  return { candidates, results, correct, lookups, expected: expected.length, passed: correct === expected.length && correct === results.length &&
    candidates.length <= scenario.scanLimit && lookups <= scenario.lookupLimit };
}

const car = (id, x, y, age, targetX = x, targetY = y) => ({ id, x, y, age, live: point(targetX, targetY) });
export const rideBatches = [
  { riders: [point(1, 1), point(4, 2)], cars: [car('A', 1, 2, 0), car('B', 4, 1, 0), car('C', 6, 3, 0)] },
  { riders: [point(2, 1), point(5, 2)], cars: [car('A', 2, 2, 3, 7, 3), car('B', 1, 0, 2, 2, 2), car('C', 6, 3, 2, 5, 1)] },
  { riders: [point(3, 2), point(4, 2)], cars: [car('A', 3, 3, 0), car('B', 2, 1, 0), car('C', 5, 3, 0)] },
];

export const rideMaxDistance = 2;

export function ridePositions(batch, refreshed) {
  return batch.cars.map((entry) => refreshed ? { ...entry, ...entry.live, age: 0 } : entry);
}

export function dispatchCity(batch, assignments, refreshed, atomic) {
  const offered = ridePositions(batch, refreshed);
  const seen = new Set();
  const result = { stale: 0, duplicate: 0, missed: 0, distance: 0 };
  for (const [index, rider] of batch.riders.entries()) {
    const car = offered.find(({ id }) => id === assignments[index]);
    if (!car || seen.has(car.id) && atomic) {
      result.missed += 1;
      continue;
    }
    if (seen.has(car.id)) result.duplicate += 1;
    seen.add(car.id);
    if (car.age > 1) result.stale += 1;
    if (streetDistance(car.live, rider) > rideMaxDistance) result.distance += 1;
  }
  return { ...result, passed: Object.values(result).every((value) => value === 0) };
}
