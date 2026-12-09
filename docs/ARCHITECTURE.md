# Architecture

The browser loads the original workbench and Game-Anything's generated plain-web kernel. The UI dispatches serializable graph edits and lifecycle actions to `game/core/game.mjs`. The same simulation modules run in Node tests. The UI draws graph, health, rolling telemetry and the report from returned state. Neither canvas layout nor wall-clock cadence decides a graded result. Browser snapshots and rule probes use the template's `window.__GA__` API.

- `game/core/mission.mjs` contains the workload, component prices, settings, graph rules and start topology.
- `game/core/simulation.mjs` models service queues, read placement, key locality, outages, accounting and scoring.
- `game/core/game.mjs` validates actions, owns simulation lifecycles and exposes observation data.
- `game/core/save.mjs` validates local save files. Local progress stores design, seed, locale, attempt totals, best score and a note. Reload opens the saved graph in Ready. Live drill samples are temporary.
- `game/app.mjs`, `game/board.mjs` and `game/telemetry.mjs` render the factory floor and dispatch the same edits from pointer, form or keyboard controls. `game/factory-art.mjs` draws the original floor and machine sprites with Canvas.

The board uses typed directed edges. An app chooses one backing primary or shard router and can consult a cache. The cache remembers the original app's data path for a miss. A primary can delegate reads to its connected replicas. Every stage explicitly handles its incoming cohorts. Validation identifies disconnected traffic, unreachable components and incomplete storage paths. Extra components always count toward monthly cost.

A live architecture edit fails queued work explicitly, then resets runtime capacity and cache state so no queued references point at removed components. Moving a node preserves the live simulation. Submission uses an isolated, fixed workload and a clean system rather than the live drill. The renderer has no write access to the submitted result.
