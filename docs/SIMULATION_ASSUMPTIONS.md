# Simulation assumptions

## Clock and accounting

The scenario models 30 seconds. Each 100 ms tick produces whole-request cohorts. Arrivals experience seeded ±5% jitter around 3,200 req/s and 4,600 req/s during the 14–22 s surge. The ordinary mix is 90% redirects and 10% creates. The write-surge variant uses 19% creates during the surge. The scored cohort consists of arrivals during seconds 8–30. Post-window ticks drain pending work using the same 500 ms deadline. A drill-only outage can take a selected component offline for two seconds. The load balancer can take one tick to detect an app outage.

Service order is ingress, load balancer, app, cache, shard router, primary and replica. Nodes within a stage use ascending IDs, with queue order determined by insertion. Nodes accept up to a fixed multiple of per-tick capacity and reject overflow. Attempts equal completed plus rejected, failed, timed-out and in-flight requests. Admitted is the portion accepted at the first node. Percentiles use nearest rank across 5 ms buckets for successful responses. Success rate counts all logical attempts in the scored arrival window. The workbench graphs current drill metrics. The report uses the fresh validation run.

## Routing and state

| Component | Nominal capacity per second | Stage latency | Monthly USD |
| --- | ---: | ---: | ---: |
| Load balancer | 8,000 | 8 ms | 40 |
| App server | 2,000 | 25 ms | 50 |
| Cache | 6,000 | 8 ms | 60 |
| SQL primary | 1,000 shared | 45 ms | 100 |
| Read replica | 2,300 reads | 33 ms | 100 |
| Shard router | 7,000 | 12 ms | 35 |

Prices are fixed fictional monthly USD. Capacity values expose the relationship between write demand, cache misses and primary saturation. Transfers, storage, encryption, network jitter and per-request usage charges are outside this slice.

- **Cache.** Established redirects include a 24-bucket hot set and cold aggregate. Entries populate on successful downstream reads. The cache enforces a selected slot count and expires entries from insertion time. Hits update recency. The short-link dataset is immutable. Fresh redirects and creates bypass the cache.
- **Replication.** Replicas are read-only. The lag approximation uses a configurable base plus pressure from primary backlog, capped at an additional 250 ms. The safe routing setting keeps recent reads on the primary. A stale link read counts as a hard failure.
- **Sharding.** Routing by short code distributes keyed cohorts among primaries. The campaign-key variant routes approximately 85% to one shard before distributing the remainder. This idealisation excludes rebalancing and distributed transactions.
- **IDs.** The default assumes disjoint counters allocated per app. When using local counters, each app starts at the same value, so the simulator can count overlapping sequential IDs without storing every row. Counted collisions reject the affected creates. Storage rows and real HTTP endpoints are represented in the brief and simulation.

Pass requires valid reachable routes, cost ≤ $500 per month, p95 ≤ 200 ms and ≥99.9% successful requests. Any stale read, ID collision or unreconciled request fails the run. Uniqueness and freshness include the warm-up window. Reflection is stored as a player note. The score measures the architecture and measured results.

## Partner import

The second campaign mission uses 4,800 req/s at the nominal peak, with 30% creates during the same 14–22 s window. Estimated write demand is 1,440 req/s before jitter, beyond one primary’s 1,000 operations/s capacity. It applies the same cost and latency limits and grades create and redirect success separately at ≥99.9%. The Writes chart compares attempted and completed creates over the drill.

All reachable apps must use one consistent short-code keyspace. A direct primary represents one keyspace. Shard routers are equivalent when they use the same partition key and the same sorted list of primaries. This topology check represents consistent lookup and write placement in the cohort model. The mission keeps the player’s design from Short-link launch so they can compare the same architecture under the changed request mix.

## On-call rush

This optional 30-second shift uses a fixed, prewired network. The two faults each last four seconds. The seed changes their timing and order, with some schedules overlapping. Alerts reveal each failure 2.5 seconds before it happens. A failed cache is bypassed to storage. A failed app reduces reachable app capacity after the same health-check delay as the campaign.

The emergency reserve can power either a fourth app or two read replicas. Both groups share 110 ticks of reserve time. An activation takes six ticks and consumes reserve time during startup. Switching drops the previous group immediately. Releasing the reserve stops consumption and unused time remains. There is no recharge during a shift.

The shift grades the traffic handled in that run during seconds 8–30 and requires at least 98.5% success, p95 ≤ 200 ms and reconciled requests without stale redirects. A surviving run earns one star, with one extra for at least 99.5% success and one for keeping at least 1.5 seconds of reserve time. Losses displayed per incident count all failed requests while that component was offline. Overlapping windows can include the same requests in both incident totals.
