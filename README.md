# System Design Tycoon / 系統架構工程師

Build a short-link service in the factory campaign and practise system design across 31 Training arcade games. The game covers 81 original learning objectives with repeatable simulations.

[Play online on GitHub Pages](https://johntyty912.github.io/system-design-game/?mode=arcade). The Pages workflow publishes the `game/` directory after the tests and curriculum audit pass on `main`.

## Play on Windows

From this directory with Node.js 22.23 or newer:

```powershell
npm start
```

Open [the local game](http://127.0.0.1:4173/). The preview runs on loopback without network dependencies, an account or an API key. If the port is occupied, set `TYCOON_PORT` in PowerShell and use the URL printed by the server.

1. Select **開始演練 / Start drill**. Watch throughput, p95 and the request path.
2. Select a component to inspect utilization, configure it or manage connections. The palette adds capacity. To insert a load balancer, wire it to an app, then select it as the traffic source’s destination and choose **Replace route**.
3. Drag components to arrange the board or use the inspector’s move buttons. Tab to nodes and press Enter to select them. The inspector connects them through an ordinary destination selector. Alt+Arrow moves the focused node. Drag the blank grid to pan, or reset the view with the zoom percentage button.
4. Pause to inspect the latest metrics, or submit the design. The report uses fixed incoming demand and a fresh graph with an 8-second warm-up. **Revise this design** keeps the graph editable with the drill paused and opens the component flagged by the report when one is available.
5. Clear Short-link launch to unlock **Partner import**, **Archive shelf**, and **Batch window** in order. Your factory carries forward. Revisit any cleared mission from **Campaign**.

Open [**Training arcade**](http://127.0.0.1:4173/?mode=arcade) to play a concept directly.

| Game | What you do |
| --- | --- |
| Archive loading bay | Pack datasets into two racks, buy disks within budget, and meet retention and placement rules across three puzzles. |
| Traffic gate | Choose bucket scope and tune token refill and depth across six waves. Protect customers while leaving enough capacity for the partner. |
| Cache carousel | Install a cache at a dock and compare key movement and busiest-cache load under a hash ring and modulo. |
| Index sprint | Equip indexes, then watch queries probe shelves of records and compare read, write and storage use. |
| Job rescue | Dispatch jobs to two workers, recover unacknowledged work after a fault and meet job deadlines. |
| Signal bridge | Route reads and writes during a network partition and track old reads and rejected requests across both regions. |
| Seat rush | Run a ticket sale with temporary holds. Tune admission and compare reservation locks while watching the seat map. |
| Media freight | Route signed uploads around a busy API and conserve credits for files with tight deadlines. |
| Chunk relay | Transfer changed file chunks, refresh a stale cloud revision and resolve concurrent edits before publishing. |
| Search spotlights | Watch which documents a query matches and balance refresh cost against result freshness. |
| Link ticket desk | Replay browser prefetch, a lost create response and lookup requests against an API and storage contract. |
| City dispatch | Search a district inside a scan budget, then match riders with fresh driver locations. |
| Scoreboard relay | Compare exact counts, sketches and recent windows, then merge scores from three partitions. |
| Stream clock | Catch late events with a watermark and close click windows without double-counting. |
| Order recovery | Resume a failed checkout from recorded progress and protect each external effect with a stable key. |
| Log relay | Restore offsets, keep enough retention and catch up on change events without duplicate writes. |
| Alarm station | Find a failing route and preserve older metric history within a series and storage budget. |
| Hot shelf | Tune expiration and eviction, then compare cache hits and lookup latency. |
| Gateway switchyard | Find the first timed-out hop, route clients to suitable backends and tune admission. |
| Design desk | Interpret a short brief, order a practice plan and pick the exercise supported by the measured bottleneck. |
| Message station | Compare polling and push, replay from a cursor and deliver ordered messages through a reconnect. |
| Shared workbench | Merge character edits and canvas property changes across two disconnected replicas. |
| Data cluster | Balance shard load, route replica reads and reserve capacity for interactive clients. |
| Dispatch board | Assign isolated worker pools, prioritize deadlines and respect a dependency graph. |
| Media edge yard | Tune first-frame delay and image caching, reduce point-query reads and retain current activity revisions. |
| Discovery studio | Keep a busy feed fresh, deduplicate headlines, match mutual likes and refresh local rankings. |
| Web signal desk | Schedule a small crawl, stagger price checks and retry delivery without duplicates. |
| Ledger hall | Close an auction, reserve stock and hand over a lease without accepting a stale write. |
| Model lab | Watch GPU batches and tune vector search on a map of the candidate cells. |
| Move relay | Replay out-of-order chess moves and restore both clocks after reconnecting. |
| Case board | Match a plotted symptom to a published production case, then open its related game. |
| On-call rush | Dispatch one reserve between apps and read replicas during timed faults. |
| Incident room | Inspect logs and sampled request paths, name the root cause, and replay a repair across three incidents. |
| Interview | Ask about demand, integrity and constraints, build a design, and answer the rubric within six minutes. |
| Sandbox | Configure traffic, create mix and budget, edit an independent factory, and inject drill outages. |

Open **Help** from the factory or the arcade to search the glossary in English or Traditional Chinese. Underlined metrics and component names open the matching term. **Hints** in the factory inspector and report shows what to check first and lets you reveal a next step. The drill pauses when Help opens.

**On-call rush** is a [30-second live shift](http://127.0.0.1:4173/?mode=on-call) available from the title area. Watch the two fault warnings and share 11 seconds of reserve time between the spare app and the two read replicas. The shift scores actual service as it happens. Replay the same incident timing or start the next shift for a different schedule. Your best star rating is saved alongside campaign progress.

Traditional Chinese (Hong Kong) is the default. Select **EN** to switch. The workbench supports desktop and tablet layouts. Phone layouts are exploratory. The campaign save supports file export and import. The sandbox design and cleared arcade puzzles are saved separately in the browser. Reload opens the saved factory in the ready state.

## Checks

```powershell
npm test
npm run coverage -- --release
```

Browser tests use Playwright from the neighboring Game-Anything installation by default. Point `TYCOON_PLAYWRIGHT` to a different local Playwright module if needed. Use the matching Chromium revision and set `PLAYWRIGHT_BROWSERS_PATH` if it is outside Playwright’s default location.

```powershell
npm run test:browser
node ../my-ai-games/node_modules/game-anything/harness/cli/ga.mjs spec-check . --lint
node ../my-ai-games/node_modules/game-anything/harness/cli/ga.mjs verify . --details
```

On this Windows setup, Game-Anything’s file-identity check failed on Node 22.16.0 and worked on 22.23.2. The plain-web preview and unit tests have no dependency on the framework’s HTTP server.

## Headless Traffic gate arena

The arena runs the same bucket, overload and win rules as the browser game. Policies see the current wave and balances. The headless scenarios vary by seed with disjoint training, validation and held-out ranges.

```powershell
npm run arena:build
npm run arena:build -- --check
node ../my-ai-games/node_modules/game-anything/harness/cli/ga.mjs arena qa/traffic-arena --policies random,informed --split heldout --n 64 --difficulty 1
```

See the [model assumptions](docs/SIMULATION_ASSUMPTIONS.md), [curriculum matrix](content/curriculum.json), [coverage notes](docs/CURRICULUM.md) and [current verification status](docs/PROGRESS.md).
