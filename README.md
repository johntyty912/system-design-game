# System Design Tycoon / 系統架構工程師

Operate a short-link service through a launch surge. Follow requests along the factory floor’s belts to find a bottleneck, connect additional machinery, then submit your design against a fresh 30-second workload.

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
5. Clear Short-link launch to unlock **Partner import** in **Campaign**. Bring the same build into a write-heavy surge and compare attempted and completed creates in the Writes chart.

Open **Help** to search the glossary in English or Traditional Chinese. Underlined metrics and component names open the matching term. **Hints** in the inspector and report shows what to check first and lets you reveal a suggested next step. The drill pauses when Help opens.

**On-call rush** is a [30-second live shift](http://127.0.0.1:4173/?mode=on-call) available from the title area. Watch the two fault warnings and share 11 seconds of reserve time between the spare app and the two read replicas. The shift scores actual service as it happens. Replay the same incident timing or start the next shift for a different schedule. Your best star rating is saved alongside campaign progress.

Traditional Chinese (Hong Kong) is the default. Select **EN** to switch. The workbench supports desktop and tablet layouts. Phone layouts are exploratory. Saves preserve the graph, locale, seed, best score, attempt history and design note, with file export and import in the header. Reload resumes from the ready state for the saved graph.

## Checks

```powershell
npm test
npm run coverage
```

Browser tests use Playwright from the neighboring Game-Anything installation by default. Point `TYCOON_PLAYWRIGHT` to a different local Playwright module if needed. Use the matching Chromium revision and set `PLAYWRIGHT_BROWSERS_PATH` if it is outside Playwright’s default location.

```powershell
npm run test:browser
node ../my-ai-games/node_modules/game-anything/harness/cli/ga.mjs spec-check . --lint
node ../my-ai-games/node_modules/game-anything/harness/cli/ga.mjs verify . --details
```

On this Windows setup, Game-Anything’s file-identity check failed on Node 22.16.0 and worked on 22.23.2. The plain-web preview and unit tests have no dependency on the framework’s HTTP server.

See the [model assumptions](docs/SIMULATION_ASSUMPTIONS.md), [curriculum matrix](content/curriculum.json), [coverage notes](docs/CURRICULUM.md) and [current verification status](docs/PROGRESS.md).
