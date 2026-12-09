# Progress

## 2026-12-09

The requested workspace started with the plan as its only file and no Git metadata. The neighboring Game-Anything installation supplied the builder-sandbox template. The game reuses its generated kernel and lifecycle conventions. The preview runs locally on port 4173.

The owner chose “Request style changes” at the initial review, then selected “More game-like factory floor.” The revised design uses original machine sprites, a tiled floor and animated belts. The owner approved the revised style and requested the playtest. The local checkpoint ledger at `production/checkpoints.json` contains the verbatim approval.

The first campaign mission is playable in Traditional Chinese (Hong Kong) and English. It includes typed topology edits, live queues and saturation feedback, cache and replication settings, a write-surge variant, drill-only outage injection, fixed-workload submission, a launch report and versioned local persistence. Desktop and tablet screenshots were captured in both locales. The curriculum inventory contains 81 public records, of which 28 have premium previews and four are practice-only listings. The implemented objectives cover four records at the simulator’s documented level.

| Evidence | Observed result |
| --- | --- |
| `npx --no-install ga doctor` with Node 22.16.0 | Exit 0. Headless runtime passed and Playwright Chromium was available. |
| `npx --no-install ga --help` with Node 22.16.0 | Exit 0. Verified the actual CLI command list. |
| `ga spec-check . --lint` | Exit 0. The contract is well formed. |
| `npm test` | 9 engine, scenario and persistence tests. Baseline fails on the fixed seed. Two passing strategies replay across seven seeds. |
| `npm run test:browser` | Passed the Chromium desktop loop, keyboard and pointer editing, pause, submit, retry, reload, locale switch and save controls. Captured tablet opening frames in both locales. |
| `npm run coverage` | Lists unassigned topics and unavailable full sources and checks objective and evidence links. The full release gate remains open. |
| `ga verify . --details` with Node 22.16.0 | Exit 1. Framework HTTP entries returned 404 and its file reader rejected the style checkpoint’s file identity. |
| `ga verify . --only launch,render,input,restart --details` with Node 22.23.2 | Exit 0 on both style revisions. The package layout emitted warnings for local design, QA and development files. |
| `ga verify . --only launch,render,input,restart,i18n,spec --details` with Node 22.23.2 | Stopped during the framework’s i18n policy replay. The direct Playwright locale switch and both viewport checks passed. |
| `ga spec-check .` with Node 22.23.2 | Two scripted requirements passed. Two requirements need independent visual/play evidence. |
| `ga checkpoint . style` with Node 22.23.2 | Opened a bilingual local review, revision `488fae12aec71bdbf0eed841439d426563867110952fe67115f68fbfcda84a53`. The owner verdict was recorded as `revise`. |

The approved style checkpoint is `82358a7c6b958a93bfe6c1f686fa70a465af9979e57bc3558d79a4a8b4e58336`. It pairs with build `sha256:ff1925c814c4c437ee571c5e63598b8fee9593298f7928d4068742a3c519bdf5`. The revised browser playthrough passed, including the export, reset and import round trip. The factory was visually checked at desktop and tablet sizes and mid-surge. The benchmark values below were unchanged by the redesign.

Default launch seed 700001. The original $150/month topology completed 22,000 of 81,506 graded arrivals at 470 ms p95. After TTL tuning the cache topology completed all 81,506 at 90 ms p95 for $350/month. The safe replica topology completed all 81,506 at 80 ms p95 for $490/month. The shard-key test exercised the independent write-surge variant and accounted for all attempted requests.

## Greybox round 1

The bilingual [playtest checkpoint](http://127.0.0.1:63009/) serves a frozen snapshot at revision `052afe1fb719316b63e2da116d7e333c9253dff6f89b4ad1129cdf494745ea14`. It uses the approved build above. The previously scaffolded builder-sandbox project already has a playable entry, so the review uses that build directly. The CLI's `init --adopt` path applies to a pre-playable directory.

Chromium opened both language links from the checkpoint itself. Ready, start, baseline result and retry passed in both locales without page errors.

In an approximately two-minute session, start the drill, identify a bottleneck, make one change, submit, and retry. Collect what the player tried first, where they hesitated, and whether the report suggested a next move. This tests onboarding, topology editing, result clarity and retry. The owner playtest and greybox verdict are pending.

## Updated playtest candidate

An automated replay of the original checkpoint found that **Revise this design** returned to Ready and left the palette disabled until a new drill began. The updated candidate keeps the graph editable with the drill paused and opens the first topology issue or the most frequent bottleneck from the report. The destination selector also offers **Replace route** for an occupied output, so the player can reroute without first removing the old edge. Invalid destinations still leave the graph unchanged.

The [updated checkpoint](http://127.0.0.1:64686/) is revision `6d80545334b5cd3a3a5da1c837a76aa3333ff89ad8201ef871b74e28bbfe9d58` at build `sha256:8f1f47064910bb3a96787c7b78267ac89389fae9908073ed7203ae2c9e32df80`. All ten engine tests, the full Chromium playthrough, and Game-Anything’s launch, render, input and restart checks passed on this candidate. The original frozen checkpoint is available for comparison. No owner gameplay observations have been recorded yet.

## Campaign challenge 02

Partner import unlocks after clearing Short-link launch. The campaign switch keeps the player’s graph and restarts the drill with the selected mission’s seed. Existing saves with a recorded win qualify for the unlock. The new challenge introduces a 30% create mix at peak, a separate Writes chart, an explicit keyspace consistency check and per-operation success targets.

At seed 700101, the original cache design completed 12,254 of 16,053 creates and missed both operation targets. A partitioned design completed all 83,407 requests at 100 ms p95 for $485 per modeled month. The cache-only, replica-only and hot-partition designs missed the write target on three tested seeds. The campaign coverage audit maps two new partial topics and additional sharding evidence. Full storage estimates and batching are pending.

Build `sha256:3186ff3a2b74f14a5983d7b9113bff6facff4aecc10d348eb510eb972826ae72` passed 13 engine tests, the Chromium playthrough of both missions including unlock and save reload, the coverage audit, and Game-Anything’s launch, render, input and restart checks. The [live local preview](http://127.0.0.1:4173/) offers the updated campaign. The owner asked to continue after the previous revision. Detailed playtest observations and a formal greybox verdict are pending.

## Help and mission hints

Help covers controls and 23 technical terms with bilingual search, descriptions and examples tied to the current game. Underlined SLO metrics and component names open the relevant entries. The inspector and report offer two-step coaching based on the current topology, bottleneck, budget or validation result. Opening Help pauses an active drill.

Build `sha256:c02e5d3d01fa0a4a4730b594e6ac113428c85746b48fe9c57978d79fc57b0cd5` passed 16 unit and simulation tests, the full Chromium playthrough, requirements lint and Game-Anything’s launch, render, input and restart checks. Chromium exercised English and Chinese search, direct term lookup, pause, progressive hint reveal and return from the report. Screenshots are saved under the local evidence directory at `qa/help-and-hints/`.

## On-call rush

The owner reported that one clear was enough to make the original loop feel repetitive. The [live shift](http://127.0.0.1:4173/?mode=on-call) adds a separate 30-second dispatch challenge with varying fault timing. Two reserve groups share a limited supply with a startup delay. A later schedule can overlap app and cache outages, so switching priorities changes the outcome. The report shows losses for each fault window and two ways to earn bonus stars. The owner’s reaction to this replay loop is pending.

Seed 700301 showed 15,848 failed graded requests without reserves and 118 with timed dispatch. On the second shift, seed 700302, overlapping faults force a priority decision. The read-priority policy lost 149 requests and passed. App priority lost 3,957 requests and missed the target. These automated policy results exercise the shared capacity constraint.

Chromium exercised warning, two dispatches, automatic grading, an overlapping next shift and return to the campaign on build `sha256:41eec2d48063791bc6aac9ec980d83f8020221dae13f967d7dcee5a4f4cbe10f`. The on-call tests cover the alternate priorities and the first release candidate passed Game-Anything’s launch, render, input and restart checks. A separate real-time run confirmed automatic grading and persistence of the star record. Local evidence is under `qa/on-call-rush/`.

## Training arcade and expanded campaign

The owner asked for different ways to learn different concepts. The [Training arcade](http://127.0.0.1:4173/?mode=arcade) opens directly to standalone exercises. Archive loading bay has three storage-packing puzzles. Traffic gate has two six-wave schedules with a configurable token bucket. The arcade also links to live reserve dispatch, fault diagnosis with sampled traces, timed interview practice, and an independent configurable Sandbox.

Campaign now has four missions. Archive shelf validates a 90 GB retention estimate per reachable primary. Batch window accepts both a grouped single-primary solution at $385 and 145 ms p95 and a tuned sharded solution at $485 and 100 ms p95 on the default seed. In Traffic gate’s sample policy, all 39 customer requests and 21 of 44 partner requests completed, with 23 throttles and zero overload. The tests also show that a shared bucket or a fixed low cap can miss the target.

Build `sha256:9813f145780106f007ea38db797339fb924119bd9ddae25d10539b1b985bc42e` passed 26 automated rule tests, a Chromium playthrough, requirements lint and Game-Anything’s launch, render, input and restart checks. Local Chromium evidence is under `qa/training-arcade/`.

The curriculum audit records seven verified learning entries and 74 remaining. The rate-limit exercise verifies the burst-policy objective with a single gate. Broader curriculum cases, owner playtest evidence for the arcade and release packaging remain open.

## Illustrated arcade boards

The owner asked for more visuals and less text. The arcade uses an illustrated map and seven game tiles. Objectives are shown as short counters or targets, and optional rules open on demand. The five added games use an animated hash ring, a record grid with live scan traces, a dispatch belt with worker failures, two replica sites connected by a partitionable link, and a live venue seat map.

The default Cache carousel challenge remaps 8 of 36 keys with the passing ring placement versus 28 with modulo. In Index sprint’s receipt workload, the order index cuts 82 probes to 21 while doubling the modeled storage per record and the write work per insert. Job rescue checks backlog, deadlines, redelivery and duplicate effects. Signal bridge reproduces stale reads and rejected operations on the same partition schedule.

Seat rush’s headline case shows one oversell under a split read-and-hold. The seat-level lock with a two-buyer gate sells seven seats with zero oversells or queue overflow and a maximum wait of two waves.

Build `sha256:22031e4ccb518afa922c9169545fa292b98bf422ea20ae17c8f0a6868f17aa56` passed 31 automated rule tests, a bilingual Chromium playthrough, asset and requirements checks, and Game-Anything’s launch, render, input and restart checks. Chromium evidence lives under `qa/visual-arcade/`.

The coverage audit now marks 14 of 81 entries verified. Full curriculum, owner feedback and release packaging remain open.

## File transfer exercises

Media freight adds two visual lane-routing scenarios. In the studio scenario, a passing mix sends 11 MB through the API and pays 13 of 15 credits. Proxying every file misses deadlines, and signing every file exceeds the budget. Chunk relay adds three visual manifest puzzles, including a rejected concurrent publish followed by refresh, conflict resolution and a successful 8 MB delta upload.

Search spotlights and Link ticket desk add four more scenarios. The search catalogue meets its targets with a two-wave refresh and seven units of refresh work. The alerts workload needs an immediate refresh. The link exercise preserves separate create operations targeting the same URL, replays a response by request key, and completes the partner lookups in two storage probes.

Build `sha256:4b7d1b274e349a723e7c624013b7292b92583c2c99a5d4a356211835298e4cc3` passed 35 rule tests, the bilingual Chromium playthrough of all 11 arcade games, the asset manifest check and requirements lint. The coverage audit now marks 20 of 81 entries verified. Full curriculum, owner feedback and release packaging remain open.

## District maps and rankings

City dispatch adds venue search with visible distance bands and a pickup board for choosing drivers and refreshing stale locations. Scoreboard relay adds popularity windows, approximate counters and a live top-three merge across partitions. Cache carousel reports cold misses after rebalancing. Job rescue shows claim delay for work released at scheduled turns.

Build `sha256:a18cee3d437f08f2d20f7880decd9e9347596a7441442030924c3b087fb470a2` passed 37 rule tests, the Chromium playthrough of all 13 arcade games, and the generated asset manifest check. The coverage audit marks 28 of 81 entries verified. Evidence lives under `qa/visual-arcade/`.

## Streaming and operations

The arcade groups games by concept and marks cleared scenarios on the game cards. Stream clock shows late arrivals against a watermark. Order recovery distinguishes a lost reply from a failed external effect. Log relay combines offset, retention and partition settings with an idempotent target. Alarm station compares metrics grouped by route and client. Hot shelf shows eviction and expiry. Gateway switchyard combines a hop trace with a routing and admission benchmark.

Build `sha256:c019474478914a983cee567359943712933df6b2fdff690fac72e007f499b9f9` passed 43 rule tests, the Chromium playthrough of all 19 arcade games, asset validation and requirements lint. The curriculum audit marks 40 of 81 entries verified.

## Design, reconnect and worker pools

Design desk checks requirements, preparation order and an exercise choice against measured pressure. The timed interview report adds a walkthrough of the workload, design choice and benchmark. Message station replays ordered chat and live comments after reconnect. Shared workbench compares snapshot replacement with convergent document and canvas edits. Data cluster adds five partition, replica and admission scenarios. Dispatch board adds four deadline, backlog or dependency schedules.

Build `sha256:017aeb9f067f287129cb0665e249e63aa59228f4a2d5acef07f54db1dfffd4d9` passed 48 rule tests and all 24 arcade flows in Chromium. The curriculum audit marks 61 of 81 entries verified.

## Full curriculum playtest build

Media edge yard, Discovery studio, Web signal desk and Ledger hall bring the first checkpoint to 28 arcade games and 77 verified curriculum records at Git revision `b7bba65`. The final batch adds Model lab, Move relay and Case board. Players can compare GPU timelines and vector search matches, restore a chess board and its clocks, and match simulated signals to published production cases. The arcade opens the bilingual glossary directly.

| Verification | Result |
| --- | --- |
| `npm test` | 56 passing tests |
| `npm run test:browser` | Campaign, Sandbox, Interview, Incident room, On-call rush and all 31 arcade flows exercised in Chromium. Includes save/reload, bilingual glossary and tablet layouts. |
| `npm run coverage -- --release` | 81 verified records, 0 orphan topics, 0 unresolved objectives. The matrix records the 32 unavailable full sources and corresponding original scenarios. |
| `ga assets check .` and `ga spec-check . --lint` | Five generated art files accounted for and requirements lint passed. |
| `ga verify . --only launch,render,input,restart --details` | All four checks passed on `sha256:c0efb7cca720be2c78d66f45870afd6cf145bde1b49e084c2a5a0c66b110c72d`. |
| `ga spec-check .` | Two automated requirements passed. Four remain unassessed without a reviewer verdict. |
| `ga verify . --details` | Launch, render, input and restart passed. Stopped the run after the browser replay remained at `coreLoop` for several minutes. The full framework suite is still open. |
| Windows playtest ZIP | Fresh extraction ran all 56 unit tests, the release coverage audit and the complete Chromium playthrough with zero additional project dependencies. The browser test itself used the installed Playwright tool. |
| Campaign grading performance | Nine submitted runs per representative 7–9 node graph on this Windows host. Median wall time 43–74 ms. The cases each attempted roughly 82,000 requests. |

The headless Traffic gate arena uses the browser quota reducer and locks the chosen limit scope after the first wave. Its Game-Anything snapshot replay and hidden-wave leak check passed. The difficulty-1 informed policy won 16/16 training, 16/16 validation and 64/64 held-out episodes. The framework’s random policy won 0/16, 0/16 and 1/64 on the same splits. Held-out Wilson intervals are 94.3–100% and 0.3–8.3%, respectively. This benchmark covers Traffic gate.

The human release gates remain open. The owner approved the factory-floor art and gave feedback on the earlier game loop. The 31-game build still needs an owner greybox verdict, first-time playtest observations and an independent review of the technical explanations. Open the [arcade playtest](http://127.0.0.1:4173/?mode=arcade). Chromium screenshots are under `qa/visual-arcade/`. The local ZIP is under `qa/releases/`.
