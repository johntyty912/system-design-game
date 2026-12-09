# System Design Tycoon

The shared product roadmap is `docs/ROADMAP.md`. The original `SYSTEM_DESIGN_TYCOON_PLAN.md` is a local project brief when available. Keep verification status current in `docs/PROGRESS.md`. The neighboring `my-ai-games` workspace owns the installed Game-Anything tooling. Use this directory for all game and evidence changes.

- Run `npm start` for the local preview, `npm test` for deterministic engine tests, and `npm run coverage` for curriculum gaps.
- Keep simulation rules independent of the browser. Validate actions before mutation and account for every logical request. Baseline and release validation use mission-owned demand.
- Ship Traditional Chinese (Hong Kong) and English together. Preserve the keyboard and pointer paths, the ready/pause lifecycle, and safe handling of saves.
- Record owner verdicts and human playtest evidence only after they occur. The URL Shortener build is provisional until those gates are met.
