export const archivePuzzles = {
  pilot: { days: 30, budget: 75, daily: [500000, 300000, 200000] },
  regions: { days: 90, budget: 130, daily: [250000, 125000, 125000], separate: [0, 1] },
  audit: { days: 60, budget: 130, daily: [420000, 270000, 190000, 110000], separate: [0, 1] },
};
export const arcadeLessons = [
  { id: 'design-desk', objectives: ['classify-brief-requirements', 'sequence-practice', 'match-evidence-to-pattern-and-exercise'] },
  { id: 'traffic-gate', objectives: ['scope-a-token-bucket', 'protect-customers-during-a-burst'] },
  { id: 'cache-carousel', objectives: ['measure-ring-load', 'compare-key-movement-with-modulo', 'replay-cold-cache-misses'] },
  { id: 'index-sprint', objectives: ['match-index-to-query', 'measure-read-write-storage-tradeoffs'] },
  { id: 'job-rescue', objectives: ['bound-a-waiting-queue', 'requeue-unacknowledged-jobs', 'suppress-duplicate-effects', 'bound-claim-lag'] },
  { id: 'signal-bridge', objectives: ['choose-during-a-partition', 'measure-stale-and-unavailable-results'] },
  { id: 'seat-rush', objectives: ['hold-expiring-reservations', 'compare-lock-scope', 'bound-admission'] },
  { id: 'media-freight', objectives: ['bypass-api-data-transfer', 'balance-upload-slack-and-credits'] },
  { id: 'chunk-relay', objectives: ['reuse-content-chunks', 'reject-publish-against-old-revision'] },
  { id: 'search-spotlights', objectives: ['compare-posting-lookup-and-scan', 'tune-index-refresh-and-query-freshness'] },
  { id: 'link-ticket-desk', objectives: ['use-safe-read-semantics', 'replay-create-by-request-key', 'match-primary-key-to-lookup'] },
  { id: 'city-dispatch', objectives: ['bound-a-proximity-query', 'filter-nearby-results', 'check-location-age-and-reserve-drivers'] },
  { id: 'scoreboard-relay', objectives: ['aggregate-top-k-over-a-window', 'bound-approximation-error', 'merge-sharded-ranking'] },
  { id: 'stream-clock', objectives: ['deduplicate-event-time-data', 'balance-completeness-and-watermark-delay'] },
  { id: 'order-recovery', objectives: ['replay-durable-order-history', 'make-external-effects-idempotent'] },
  { id: 'log-relay', objectives: ['recover-from-partition-lag', 'retain-offsets-and-replay-idempotently'] },
  { id: 'alarm-station', objectives: ['detect-while-bounding-cardinality', 'bucket-retain-and-compact-ingest'] },
  { id: 'hot-shelf', objectives: ['tune-ttl-and-eviction', 'measure-hit-rate-and-latency'] },
  { id: 'gateway-switchyard', objectives: ['trace-a-hop-timeout', 'balance-routing-and-admission'] },
  { id: 'message-station', objectives: ['resume-an-ordered-message-stream', 'bound-hot-comment-fanout', 'compare-push-and-poll-lag'] },
  { id: 'shared-workbench', objectives: ['merge-offline-document-edits', 'converge-despite-delayed-canvas-updates'] },
  { id: 'data-cluster', objectives: ['spread-a-hot-partition', 'route-reads-under-lag', 'keep-available-quorum-and-isolate-clients'] },
  { id: 'dispatch-board', objectives: ['schedule-work-with-deadlines', 'isolate-worker-pools', 'respect-job-dependencies'] },
  { id: 'media-edge-yard', objectives: ['keep-playback-startup-low', 'isolate-media-uploads', 'reduce-point-query-fetches', 'retain-newest-activity-revisions'] },
  { id: 'discovery-studio', objectives: ['sustain-feed-fanout', 'deduplicate-ranked-stories', 'match-nearby-pairs', 'moderate-and-refresh-local-rankings'] },
  { id: 'web-signal-desk', objectives: ['deduplicate-a-bounded-crawl', 'schedule-quota-limited-polls', 'honor-preferences-and-retry-sends'] },
  { id: 'ledger-hall', objectives: ['order-bids-and-settle', 'keep-trade-balances-valid', 'reserve-inventory-and-expire-holds', 'reconcile-donation-callbacks', 'fence-expired-lease-holders'] },
];
export const bytesPerRecord = 2000;
export const diskShop = { 0: 0, 32: 35, 64: 65, 128: 115 };

export function gradePacking(puzzle, assignment, disks) {
  const sizes = puzzle.daily.map((daily) => daily * bytesPerRecord * puzzle.days / 1e9);
  const loads = [0, 0];
  const assigned = sizes.every((_, index) => assignment[index] === 0 || assignment[index] === 1);
  sizes.forEach((size, index) => {
    if (assignment[index] === 0 || assignment[index] === 1) loads[assignment[index]] += size;
  });
  const cost = disks.reduce((sum, capacity) => sum + diskShop[capacity], 0);
  const checks = {
    packingAssigned: assigned,
    packingFit: loads.every((load, lane) => load <= disks[lane]),
    packingBudget: cost <= puzzle.budget,
    packingSeparate: !puzzle.separate || assigned && assignment[puzzle.separate[0]] !== assignment[puzzle.separate[1]],
  };
  return { sizes, loads, cost, checks, passed: Object.values(checks).every(Boolean) };
}

// Each row is [customer arrivals, partner arrivals, service capacity] for one second.
export const quotaShifts = {
  rush: { target: 19, rounds: [[4, 2, 10], [7, 12, 11], [5, 6, 11], [8, 10, 10], [5, 5, 12], [10, 9, 12]] },
  backfill: { target: 23, rounds: [[6, 0, 11], [3, 13, 11], [9, 7, 11], [4, 6, 10], [8, 2, 10], [5, 8, 11]] },
};
export const quotaRates = [2, 4, 6];
export const quotaDepths = [2, 4, 8, 12];

export const startQuota = (shift, scope) => ({ shift, scope, credits: {}, history: [] });

function spend(credits, key, refill, cap, offered) {
  const available = Math.min(cap, (credits[key] ?? 0) + refill);
  const allowed = Math.min(offered, available);
  credits[key] = available - allowed;
  return allowed;
}

export function quotaStep(state, rate, depth) {
  const incoming = state.shift.rounds[state.history.length];
  if (!incoming || !quotaRates.includes(rate) || !quotaDepths.includes(depth)) return null;
  const [customers, partner, capacity] = incoming;
  let partnerAllowed;
  let customersAllowed;
  if (state.scope === 'shared') {
    partnerAllowed = spend(state.credits, 'shared', rate + 8, depth + 12, partner);
    customersAllowed = spend(state.credits, 'shared', 0, depth + 12, customers);
  } else {
    partnerAllowed = spend(state.credits, 'partner', rate, depth, partner);
    customersAllowed = spend(state.credits, 'customers', 8, 12, customers);
  }
  const partnerServed = Math.min(partnerAllowed, capacity);
  const customersServed = Math.min(customersAllowed, capacity - partnerServed);
  const outcome = { customers, partner, capacity, customersServed, partnerServed,
    limited: partner + customers - partnerAllowed - customersAllowed,
    overload: partnerAllowed + customersAllowed - partnerServed - customersServed };
  state.history.push(outcome);
  return outcome;
}

export function quotaReport(state) {
  const total = (key) => state.history.reduce((sum, outcome) => sum + outcome[key], 0);
  const customers = total('customers');
  const customersServed = total('customersServed');
  const partnerServed = total('partnerServed');
  const limited = total('limited');
  const overload = total('overload');
  const done = state.history.length === state.shift.rounds.length;
  return { done, customers, customersServed, partnerServed, limited, overload,
    passed: done && customers === customersServed && partnerServed >= state.shift.target && overload === 0 };
}
