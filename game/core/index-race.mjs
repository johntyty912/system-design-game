const read = (field, key) => ({ field, key });
const insert = (order, customer) => ({ insert: { order, customer } });

export const indexFields = ['order', 'customer'];
export const indexScenarios = {
  receipts: { limits: { reads: 24, writes: 4, storage: 48 }, jobs: [
    read('order', 177), read('order', 118), insert(280, 3), read('order', 280), read('order', 999),
  ] },
  pickup: { limits: { reads: 39, writes: 8, storage: 48 }, jobs: [
    read('customer', 3), read('customer', 5), insert(280, 3), read('customer', 3), insert(289, 3), read('customer', 7),
  ] },
  counter: { limits: { reads: 42, writes: 12, storage: 66 }, jobs: [
    read('customer', 3), read('order', 177), insert(280, 5), read('order', 280),
    read('customer', 5), insert(289, 2), read('order', 289), read('customer', 2),
  ] },
};

const startingRows = () => [177, 118, 226, 101, 208, 169, 261, 127, 251, 134, 190, 160, 216, 149, 197, 242, 110, 233, 142, 270]
  .map((order, index) => ({ order, customer: (index * 5 + order) % 8 + 1 }));

export function startIndexRace(scenario, indexes) {
  const fields = indexFields.filter((field) => indexes.includes(field));
  return { scenario, indexes: fields, rows: startingRows(), history: [] };
}

function findRows(rows, field, key, indexed) {
  const scanned = [];
  const matches = [];
  if (!indexed) {
    for (const row of rows) {
      scanned.push(row.order);
      if (row[field] === key) matches.push(row.order);
    }
    return { scanned, matches };
  }
  const sorted = rows.slice().sort((a, b) => a[field] - b[field] || a.order - b.order);
  let left = 0;
  let right = sorted.length;
  while (left < right) {
    const mid = (left + right) >>> 1;
    scanned.push(sorted[mid].order);
    if (sorted[mid][field] < key) left = mid + 1;
    else right = mid;
  }
  for (let index = left; index < sorted.length; index += 1) {
    const row = sorted[index];
    scanned.push(row.order);
    if (row[field] !== key) break;
    matches.push(row.order);
  }
  return { scanned, matches };
}

export function indexStep(state) {
  const job = state.scenario.jobs[state.history.length];
  if (!job) return null;
  let event;
  if (job.insert) {
    state.rows.push(job.insert);
    event = { ...job, writes: 1 + state.indexes.length, reads: 0, scanned: [], matches: [job.insert.order] };
  } else {
    const indexed = state.indexes.includes(job.field);
    const { scanned, matches } = findRows(state.rows, job.field, job.key, indexed);
    event = { ...job, indexed, scanned, matches, reads: scanned.length, writes: 0 };
  }
  state.history.push(event);
  return event;
}

export function indexReport(state) {
  const reads = state.history.reduce((total, event) => total + event.reads, 0);
  const writes = state.history.reduce((total, event) => total + event.writes, 0);
  const storage = state.rows.length * (1 + state.indexes.length);
  const done = state.history.length === state.scenario.jobs.length;
  const cost = { reads, writes, storage };
  const checks = Object.fromEntries(Object.entries(cost).map(([key, used]) => [key, used <= state.scenario.limits[key]]));
  return { done, ...cost, checks, passed: done && Object.values(checks).every(Boolean) };
}
