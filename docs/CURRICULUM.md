# System design curriculum

The public index was checked on December 9, 2026. The [machine-readable matrix](../content/curriculum.json) has 81 records. It includes seven orientation and overview pages, nine core concepts, 32 written question breakdowns, seven patterns, ten technology deep dives, five advanced topics, seven In the Wild pages including the index, and four practice-only listings from the question index. The written indexes and each sidebar destination were checked. The course companion repackages written material in its modules and adds gated assessments, videos and practice. Its outline was reviewed and used to reconcile the written topics. Those assessments are source formats for existing topics. [System Design in a Hurry](https://www.hellointerview.com/learn/system-design/in-a-hurry/introduction), [question index](https://www.hellointerview.com/learn/system-design/in-a-hurry/problem-breakdowns), [In the Wild index](https://www.hellointerview.com/learn/system-design/in-the-wild), [course outline](https://www.hellointerview.com/learn/courses/system-design)

Access statuses are `public-page` for observed pages without a captured paywall, `premium-preview` for pages with a visible article unlock notice and `practice-metadata` for cases with a title and no written breakdown. Course media and authenticated practice were unavailable. Public previews were checked for metadata. New gameplay uses original scenarios and independent technical references.

| Campaign world | Curriculum sections | Planned player work |
| --- | --- | --- |
| Engineer Academy | Orientation, API and data modelling, estimation | Translate a brief into workload targets and validate interfaces |
| Infrastructure City | Networking, caching, sharding, consistency, indexes | Trace requests and tune reachable service capacity |
| Technology Lab | Redis, PostgreSQL, Kafka and other technology deep dives | Operate stores and pipelines with latency, durability and cost constraints |
| Architecture Patterns | All seven dedicated patterns plus cross-cutting overview concepts | Run workloads that expose the relevant trade-off |
| Design Boss Battles | 32 breakdowns and four metadata-only practice entries | Resolve distinct requirements under scenario-specific constraints |
| Advanced Engineering | All five advanced topics | Tune indexing, lag, read amplification or approximation error |
| Production War Room | Six published cases | Investigate and recover original incidents with comparable constraints |

Run `npm run coverage` to list unassigned topics, unavailable full sources, missing evidence for verified topics and broken mission links. Run `npm run coverage -- --release` to enforce the release gate. The overview sections also name technologies such as queues, load balancing, distributed locks and CDN. These are tracked within the technology overview objective and will be split into standalone game objectives as the Technology Lab is designed.
