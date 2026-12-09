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

Prices are fixed fictional monthly USD. Capacity values expose the relationship between write demand, cache misses and primary saturation. The Archive shelf profile grades modeled disk capacity. Transfers, encryption, network jitter and per-request usage charges are outside the current model.

- **Cache.** Established redirects include a 24-bucket hot set and cold aggregate. Entries populate on successful downstream reads. The cache enforces a selected slot count and expires entries from insertion time. Hits update recency. The short-link dataset is immutable. Fresh redirects and creates bypass the cache.
- **Replication.** Replicas are read-only. The lag approximation uses a configurable base plus pressure from primary backlog, capped at an additional 250 ms. The safe routing setting keeps recent reads on the primary. A stale link read counts as a hard failure.
- **Sharding.** Routing by short code distributes keyed cohorts among primaries. The campaign-key variant routes approximately 85% to one shard before distributing the remainder. This idealisation excludes rebalancing and distributed transactions.
- **IDs.** The default assumes disjoint counters allocated per app. When using local counters, each app starts at the same value, so the simulator can count overlapping sequential IDs without storing every row. Counted collisions reject the affected creates. Storage rows and real HTTP endpoints are represented in the brief and simulation.

The launch profile requires valid reachable routes, cost ≤ $500 per month, p95 ≤ 200 ms and ≥99.9% successful requests. Any stale read, ID collision or unreconciled request fails the run. Uniqueness and freshness include the warm-up window. Reflection is stored as a player note. The score measures the architecture and measured results.

## Partner import

The second campaign mission uses 4,800 req/s at the nominal peak, with 30% creates during the same 14–22 s window. Estimated write demand is 1,440 req/s before jitter, beyond one primary’s 1,000 operations/s capacity. It applies the same cost and latency limits and grades create and redirect success separately at ≥99.9%. The Writes chart compares attempted and completed creates over the drill.

All reachable apps must use one consistent short-code keyspace. A direct primary represents one keyspace. Shard routers are equivalent when they use the same partition key and the same sorted list of primaries. This topology check represents consistent lookup and write placement in the cohort model. The mission keeps the player’s design from Short-link launch so they can compare the same architecture under the changed request mix.

## On-call rush

This optional 30-second shift uses a fixed, prewired network. The two faults each last four seconds. The seed changes their timing and order, with some schedules overlapping. Alerts reveal each failure 2.5 seconds before it happens. A failed cache is bypassed to storage. A failed app reduces reachable app capacity after the same health-check delay as the campaign.

The emergency reserve can power either a fourth app or two read replicas. Both groups share 110 ticks of reserve time. An activation takes six ticks and consumes reserve time during startup. Switching drops the previous group immediately. Releasing the reserve stops consumption and unused time remains. There is no recharge during a shift.

The shift grades the traffic handled in that run during seconds 8–30 and requires at least 98.5% success, p95 ≤ 200 ms and reconciled requests without stale redirects. A surviving run earns one star, with one extra for at least 99.5% success and one for keeping at least 1.5 seconds of reserve time. Losses displayed per incident count all failed requests while that component was offline. Overlapping windows can include the same requests in both incident totals.

## Archive shelf and Batch window

Archive shelf projects retained capacity from 500,000 records/day × 2,000 bytes × 90 days, for 90 decimal GB. It checks the share each reachable SQL primary needs to hold. The short-code mode projects an even split. The campaign key assigns 85% to the first shard before sharing the remainder. Disk tiers are 32, 64 and 128 GB with monthly surcharges of $0, $45 and $115. The brief’s record size includes modeled overhead. Disk throughput is independent of the selected size.

Batch window reaches 4,800 req/s with a 34% create share during the peak. Grouped commits cost $35 per primary. They consume one capacity unit for up to three creates from the same simulated cohort and add 65 ms to each create. Queue accounting remains in logical requests. The simulation omits storage-engine-specific commit behavior and cross-cohort batching.

## Independent practice

The Archive loading bay uses fixed indivisible shipments and a two-rack puzzle with its own fictional disk shop prices. Traffic gate starts its buckets empty and refills them once per one-second wave. Each request spends one token. The partner arrives first. Shared scope combines the customer and partner allocations, while separate scope gives customers a fixed allocation. Requests above available tokens are throttled. Requests accepted by the gate but over downstream capacity count as overload. This model uses a single gateway. [RFC 3290, Appendix A](https://www.rfc-editor.org/rfc/rfc3290.html#appendix-A)

Incident room replays the same seeded workload before and after a configuration repair. It keeps bounded cohort path samples at four points in the peak and service logs from the original run. Interview practice combines fixed scenario limits with a deterministic checklist for requirement discovery, the scale risk, the player’s design and the stated trade-off. The six-minute timer runs on the browser clock. Sandbox uses the player’s input profile for both its isolated drill and benchmark, with manual outages limited to the drill.

Cache carousel seeds 36 unique key positions on a 360-unit ring. Each cache owns the clockwise interval from its predecessor and has one position. The modulo comparison uses the same pre-hashed positions and a stable cache list. [Karger et al.](https://people.csail.mit.edu/karger/Papers/web.pdf)

Index sprint compares a full scan with lower-bound binary search over a sorted index followed by the matching entries. Each record and index entry uses one fictional storage unit, and inserting one maintained entry uses one write unit. Probe counts measure the simplified algorithm rather than actual page I/O. [PostgreSQL indexing introduction](https://www.postgresql.org/docs/17/indexes-intro.html)

Job rescue uses fixed job releases, deadlines and faults. Workers process one unit each turn. The model separates the job effect and its acknowledgement by one turn when acknowledgement occurs after completion. Deduplication checks the completed ID when redelivered. [RabbitMQ consumer acknowledgements](https://www.rabbitmq.com/docs/confirms)

Signal bridge models serialized operations on one versioned record. The network can split a two-replica region from a one-replica region. Isolated reads using local policy may return an earlier version. The reconnect step copies the latest accepted write on the game’s sequence clock. The counters measure the played trace. [Gilbert and Lynch](https://www.comp.nus.edu.sg/~gilbert/pubs/BrewersConjecture-SigAct.pdf)

Seat rush admits a configurable number of buyers per wave into a small booking queue. Abandoned holds expire before a payment due in the same wave. Split reservations share the start-of-wave snapshot and can create overlapping holds. Venue-wide locking processes one request per wave. Seat-level locking uses two counters with an atomic check per seat. [PostgreSQL explicit locking](https://www.postgresql.org/docs/17/explicit-locking.html)

Media freight uses fictional credits and an API and storage capacity per wave. Background API demand and upload authorization consume API units first. Proxy traffic consumes both API and storage capacity. Signed direct uploads consume storage capacity for file bytes. Transfers serve the earliest deadlines first. [Amazon S3 presigned uploads](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html)

Chunk relay represents each fixed 4 MB chunk by its hash symbol and tracks the last fetched file revision. It compares both sides with a shared base, requires a choice for overlapping changes, reuses chunks with known hashes, and checks the revision before accepting the upload and publishing the new file. [Dropbox file revisions](https://docs.dropboxapi.com/dropbox-api/docs/file-access)

Search spotlights uses one exact term per document. A scan reads the current corpus. The inverted index updates a term’s postings on the chosen refresh wave. Query work counts document or posting probes. Refresh work combines fixed per-refresh overhead with one unit per changed document. [Elastic near-real-time search](https://www.elastic.co/docs/manage-data/data-store/near-real-time-search)

Link ticket desk simulates a prefetched create route, replay after a lost response, and a series of lookups. A short-code map costs one probe per lookup, while a destination-keyed representation scans rows for a short code. The exercise allows its gateway to cache successful GET lookups. Request keys replay an earlier operation independently of the link’s destination. [HTTP semantics](https://www.rfc-editor.org/rfc/rfc9110.html), [HTTP Idempotency-Key draft](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/)

City dispatch uses Manhattan distance on an 8×5 street grid. The venue search enumerates an intersecting set of square buckets, then checks exact distance and category. Dispatch batches distinguish the position timestamp from the driver's actual position, and allow only one rider per driver under atomic reservation. [PostGIS spatial queries](https://postgis.net/docs/using_postgis_query.html)

Scoreboard relay computes exact counts or a two-row count-min sketch over the selected recent history. The candidate catalogue is fixed. The ranking challenge merges a top page from each of three single-owner partitions at the configured refresh interval. [Count-Min sketch](https://dimacs.rutgers.edu/~graham/pubs/papers/encalgs-cm.pdf), [Redis sorted sets](https://redis.io/docs/latest/develop/data-types/sorted-sets/)

The Cache carousel read replay starts from the caches warmed before expansion. It accesses every key twice under the new mapping. A moved key misses on the first access and populates its new owner. Job rescue also tracks the time between scheduled release and the first claim.

Stream clock closes four-unit event-time windows when a monotonic watermark reaches their ends. Explicit clock events advance the highest observed time. Stable event IDs permit deduplication. The report compares distinct arrivals and closing delay in the scripted replay. [Flink event-time debugging](https://nightlies.apache.org/flink/flink-docs-stable/docs/ops/debugging/debugging_event_time/)

Order recovery keeps workflow acknowledgements and external service effects in separate ledgers. A failure can arrive before or after a service applies its operation. The workflow resumes from the recorded prefix and a stable operation key protects the external effect. [Temporal activity definition](https://docs.temporal.io/activity-definition)

Log relay assigns keys to one of the chosen partitions and reads one retained change per partition per wave. At the simulated crash, a read may already be applied to the target while its consumer offset remains uncommitted. Replay starts from the selected offset policy and can deduplicate by change ID. [Kafka design](https://kafka.apache.org/43/design/design/), [Debezium FAQ](https://debezium.io/documentation/faq/)

Alarm station produces two synthetic error-rate series with changing client labels. Alerts fire at the end of a bucket with at least 20 observations and at least a 25% failure share. Optional compaction rolls expired raw buckets into four-wave summaries and preserves aggregate observation and error counts. [Prometheus labeling](https://prometheus.io/docs/practices/naming/), [InfluxDB downsampling and retention](https://docs.influxdata.com/influxdb/v1/guides/downsample_and_retain/)

Hot shelf uses one request per tick with fixed 5 ms hits and 30 ms misses. FIFO and exact LRU use the same insertion-time TTL. Gateway switchyard accumulates ingress, backend waiting and service time for each request. Its fixed admission quota applies to partner requests before assignment. [Redis key eviction](https://redis.io/docs/latest/develop/reference/eviction/)

Media edge yard models file transcoding as work assigned to fixed lanes. The playback metric includes pending transcode work and lookup delay. An extent lookup charges for every row fetched. Discovery studio uses fixed reader and writer distributions with a hot author, overlapping stories, concurrent likes and repeat reviews. [Spotify point query case](https://engineering.atspotify.com/2026/7/indexing-the-data-lake-for-online-point-queries)

Web signal desk uses a fixed local link graph, two synthetic price histories and simulated delivery failures. Ledger hall consumes scripted event sequences and synthetic credit amounts. Its stale-write guard compares a monotonically increasing owner token at the resource. Retrying a donation callback or settling an auction twice exercises duplicate keys. [Shopify inventory case](https://shopify.engineering/scaling-inventory-reservations), [ZooKeeper recipes](https://zookeeper.apache.org/doc/current/recipes.html)

Model lab uses fixed prompt arrivals, worker cost and an abstract queued prefill. It reports the maximum wait to the first token. Vector queries use exact Euclidean distances within the probed cells, with the exhaustive top three as ground truth. Move relay isolates transport and clock synchronization with four prevalidated moves. Case board displays synthetic traces from the games and links to the underlying engineering stories. [vLLM benchmarking](https://docs.vllm.ai/en/stable/benchmarking/cli/), [Faiss probe trade-offs](https://github.com/facebookresearch/faiss/wiki/FAQ)

The Traffic gate arena uses the same one-credit-per-request accounting as the browser. Seeded scenarios vary customer load, remaining capacity and partner demand. All policies see the current wave's complete arrivals and capacity. Hidden future waves and seed identifiers stay outside policy observations.
