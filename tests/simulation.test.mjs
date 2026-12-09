import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyAction, observe, reset, tick, restoreGraph } from '../game/core/game.mjs';
import { archiveShelf, batchWindow, mission, partnerImport, startGraph, validateGraph } from '../game/core/mission.mjs';
import { sandbox, sandboxSettings } from '../game/core/sandbox.mjs';
import { attemptIncident, incidentCases, openIncident } from '../game/core/incident.mjs';
import { gradeInterview, interview, interviewCases, interviewQuestions } from '../game/core/interview.mjs';
import { archivePuzzles, gradePacking, quotaReport, quotaShifts, quotaStep, startQuota } from '../game/core/arcade.mjs';
import { comparePlacement, ringScenarios } from '../game/core/hash-ring.mjs';
import { indexReport, indexScenarios, indexStep, startIndexRace } from '../game/core/index-race.mjs';
import { assignBelt, beltReport, beltShifts, beltStep, startBelt } from '../game/core/job-belt.mjs';
import { bridgeReport, bridgeShifts, bridgeStep, startBridge } from '../game/core/bridge.mjs';
import { seatEvents, seatReport, seatStep, startSeatRush } from '../game/core/seat-rush.mjs';
import { freightReport, freightShifts, freightStep, startFreight } from '../game/core/freight.mjs';
import { planSync, publishSync, refreshSync, startSync, syncCases } from '../game/core/chunk-sync.mjs';
import { searchCases, searchReport, searchStep, startSearch } from '../game/core/search-lab.mjs';
import { contractCases, contractReport, contractStep, startContract } from '../game/core/link-contract.mjs';
import { dispatchCity, rideBatches, searchCity, venueCases } from '../game/core/city-grid.mjs';
import { rankCases, rankReplay, trendCases, trendScore } from '../game/core/scoreboard.mjs';
import { startStream, streamScenarios, streamTimingReport, streamTimingStep } from '../game/core/stream-timing.mjs';
import { orderCases, orderReport, replayOrder, resumeOrder, runOrderStage, startOrder } from '../game/core/order-replay.mjs';
import { logCases, logReport, logStep, startLog } from '../game/core/log-relay.mjs';
import { alarmDefaults, alarmReport, alarmStep, alertCases, startAlarm } from '../game/core/alarm-board.mjs';
import { shelfCases, shelfReport, shelfStep, startShelf } from '../game/core/cache-shelf.mjs';
import { evaluateGateway, gatewayCases, gatewayDefaults } from '../game/core/gateway-map.mjs';
import { deskCases, deskEvidence, gradeDesk } from '../game/core/design-desk.mjs';
import { inboxCases, inboxReport, inboxStep, startInbox } from '../game/core/message-station.mjs';
import { sharedCases, sharedReport, sharedStep, startSharedBoard } from '../game/core/shared-board.mjs';
import { clusterCases, evaluateCluster } from '../game/core/data-cluster.mjs';
import { scheduleCases, scheduleReport, scheduleStep, startSchedule } from '../game/core/work-schedule.mjs';
import { evaluateMedia, mediaDefaults } from '../game/core/media-yard.mjs';
import { discoveryDefaults, evaluateDiscovery } from '../game/core/discovery-studio.mjs';
import { evaluateWebSignal, webDefaults } from '../game/core/web-signal.mjs';
import { evaluateLedger, ledgerDefaults } from '../game/core/ledger-hall.mjs';
import { evaluateModel } from '../game/core/model-lab.mjs';
import { beginMoveRelay, clearedMatch, matchClocks, receiveMove, reconnectMatch } from '../game/core/move-relay.mjs';
import { caseEvidence, caseRounds, reviewCase, studies } from '../game/core/case-board.mjs';

test('model lab trades first-token latency and vector recall against bounded work', () => {
  const baseline = evaluateModel('inference', { workers: 1, batch: 1 });
  const tuned = evaluateModel('inference', { workers: 2, batch: 2 });
  assert.equal(tuned.passed, true);
  assert.equal(tuned.credits, 8);
  assert.ok(baseline.ttft > tuned.ttft);
  assert.ok(evaluateModel('inference', { workers: 3, batch: 4 }).ttft < tuned.ttft);
  assert.equal(evaluateModel('inference', { workers: 3, batch: 4 }).passed, false);
  const [shallow, balanced, exhaustive] = [1, 2, 3].map((probes) => evaluateModel('vectors', { probes }));
  assert.ok(shallow.recall < balanced.recall);
  assert.equal(balanced.passed, true);
  assert.equal(exhaustive.recall, 100);
  assert.ok(exhaustive.latency > balanced.latency);
  assert.equal(exhaustive.passed, false);
});

test('move relay rejects unordered packets and restores authoritative clocks', () => {
  const start = beginMoveRelay();
  assert.equal(receiveMove(start, 2).next, 1);
  const once = receiveMove(start, 1);
  assert.equal(receiveMove(once, 1).status, 'duplicate');
  const beforeGap = receiveMove(once, 2);
  assert.equal(receiveMove(beforeGap, 3), beforeGap);
  assert.equal(receiveMove(beforeGap, 4).status, 'gap');
  const synced = receiveMove(reconnectMatch(beforeGap, 'server'), 4);
  assert.equal(synced.board.f3, '♘');
  assert.equal(synced.board.c6, '♞');
  assert.deepEqual(matchClocks(synced), { white: 11, black: 12 });
  assert.equal(clearedMatch(synced), true);
  assert.equal(clearedMatch(receiveMove(reconnectMatch(beforeGap, 'local'), 4)), false);
});

test('case board requires a published pattern and a supporting measurement', () => {
  for (const id of caseRounds) {
    const { reason, url } = studies[id];
    assert.equal(reviewCase(id, id, reason).passed, true);
    assert.equal(reviewCase(id, id, '').passed, false);
    assert.equal(reviewCase(id, '', reason).passed, false);
    assert.ok(caseEvidence(id).some(({ value }) => value > 0));
    assert.equal(new URL(url).protocol, 'https:');
  }
});

test('web signal desk bounds crawl pressure, price delay and notification duplicates', () => {
  const measure = (id, config) => evaluateWebSignal(id, { ...webDefaults, ...config });
  assert.equal(measure('crawl', { seen: 'on', perOrigin: 2 }).passed, true);
  assert.ok(measure('crawl', { perOrigin: 2 }).repeats > 0);
  assert.equal(measure('crawl', { seen: 'on', perOrigin: 3 }).passed, false);
  assert.equal(measure('poll', { interval: 2, stagger: 'staggered' }).maxDelay, 1);
  assert.equal(measure('poll', { interval: 2, stagger: 'staggered' }).passed, true);
  assert.ok(measure('poll', { interval: 2 }).dropped > 0);
  assert.equal(measure('notify', { preference: 'honor', stable: 'yes' }).passed, true);
  assert.equal(measure('notify', { preference: 'honor' }).repeats, 1);
  assert.equal(measure('notify', { preference: 'honor', stable: 'yes', retries: 0 }).passed, false);
});

test('ledger hall preserves ordered effects, inventory and fenced ownership', () => {
  const measure = (id, config) => evaluateLedger(id, { ...ledgerDefaults, ...config });
  assert.equal(measure('auction', { order: 'sequence', dedupe: 'on' }).passed, true);
  assert.equal(measure('auction', { order: 'sequence' }).grants, 2);
  assert.equal(measure('trade', { order: 'sequence', atomic: 'locked' }).cash, 90);
  assert.equal(measure('trade', { order: 'sequence', atomic: 'locked' }).passed, true);
  assert.equal(measure('trade', { atomic: 'locked' }).passed, false);
  assert.equal(measure('inventory', { atomic: 'locked', scope: 'row' }).passed, true);
  assert.equal(measure('inventory', { atomic: 'locked' }).tail, 8);
  assert.ok(measure('inventory', { scope: 'row' }).oversold > 0);
  assert.equal(measure('donations', { atomic: 'locked', dedupe: 'on' }).raised, 30);
  assert.equal(measure('donations', { dedupe: 'on' }).passed, false);
  assert.equal(measure('lease', { ttl: 2, fence: 'on' }).passed, true);
  assert.equal(measure('lease', { ttl: 2 }).blocked, 0);
  assert.equal(measure('lease', { fence: 'on' }).passed, false);
});
import { createRun, evaluate, stepRun, summarize, workloadAt } from '../game/core/simulation.mjs';
import { missionUnlocked, newSave, parseSave } from '../game/core/save.mjs';
import { build } from './designs.mjs';

test('media yard verifies playback, write isolation, lookup amplification and activity history', () => {
  const measure = (id, config) => evaluateMedia(id, { ...mediaDefaults, ...config });
  assert.equal(measure('video', { encoders: 2, cache: 3 }).passed, true);
  assert.ok(measure('video', { encoders: 1, cache: 3 }).startup > 3);
  assert.equal(measure('video', { encoders: 2, cache: 0 }).passed, false);
  assert.equal(measure('photo', { cache: 3, separate: 'split' }).passed, true);
  assert.ok(measure('photo', { cache: 3, separate: 'shared' }).missed > 0);
  assert.equal(measure('lake', { index: 'catalogue' }).amplification, 3);
  assert.ok(measure('lake', { index: 'walk' }).amplification > 4);
  const versioned = measure('activity', { retention: 9, revisions: 'version' });
  assert.equal(versioned.passed, true);
  assert.equal(versioned.ignored, 2);
  assert.equal(measure('activity', { retention: 9, revisions: 'arrival' }).passed, false);
});

test('discovery studio checks skew, news freshness, concurrent likes and review abuse', () => {
  const measure = (id, config) => evaluateDiscovery(id, { ...discoveryDefaults, ...config });
  assert.equal(measure('feed', { fanout: 'hybrid' }).passed, true);
  assert.ok(measure('feed', { fanout: 'push' }).stale > 0);
  assert.ok(measure('feed', { fanout: 'pull' }).readCost > 11);
  assert.equal(measure('news', { refresh: 1, dedupe: 'on' }).passed, true);
  assert.ok(measure('news', { refresh: 2, dedupe: 'on' }).stale > 0);
  assert.ok(measure('news', { refresh: 1, dedupe: 'off' }).repeats > 0);
  assert.equal(measure('matches', { radius: 2, match: 'atomic' }).passed, true);
  assert.ok(measure('matches', { radius: 2, match: 'split' }).repeats > 0);
  assert.equal(measure('reviews', { cap: 1, refresh: 1, radius: 2 }).passed, true);
  assert.equal(measure('reviews', { cap: 1, refresh: 1, radius: 4 }).passed, false);
});

test('data cluster exposes partition heat, quorum, stale replicas and client isolation', () => {
  const safe = { key: 'record', read: 'safe', query: 'index', bulk: 12, isolate: false };
  const wide = clusterCases.wide;
  assert.equal(evaluateCluster(wide, { ...safe, read: 'quorum' }).passed, true);
  assert.ok(evaluateCluster(wide, { ...safe, read: 'primary' }).dropped > 0);
  for (const id of ['burst', 'history', 'replicas']) {
    assert.ok(evaluateCluster(clusterCases[id], safe).passed);
    assert.ok(evaluateCluster(clusterCases[id], { ...safe, key: 'tenant' }).dropped > 0);
    assert.ok(evaluateCluster(clusterCases[id], { ...safe, read: 'nearest' }).stale > 0);
  }
  assert.ok(evaluateCluster(clusterCases.replicas, safe).replica > 0);
  assert.equal(evaluateCluster(clusterCases.replicas, { ...safe, query: 'scan' }).passed, false);
  const unprotected = { ...safe, read: 'primary' };
  const closed = evaluateCluster(clusterCases.fleet, { ...unprotected, isolate: true });
  assert.equal(evaluateCluster(clusterCases.fleet, unprotected).passed, false);
  assert.equal(closed.passed, true);
  assert.ok(closed.gated > 0);
});

test('dispatch board enforces deadlines, worker isolation and build dependencies', () => {
  const replay = (scenario, settings) => {
    const state = startSchedule(scenario, settings);
    for (let turn = 0; turn < scenario.turns; turn += 1) assert.ok(scheduleStep(state));
    return state;
  };
  const delivery = scheduleCases.delivery;
  assert.ok(scheduleReport(replay(delivery, { slots: 2, policy: 'deadline', isolated: false })).passed);
  assert.ok(scheduleReport(replay(delivery, { slots: 2, policy: 'fifo', isolated: false })).late > 0);
  for (const id of ['judge', 'pipeline', 'queue']) {
    const scenario = scheduleCases[id];
    const settings = { slots: 3, policy: 'fifo', isolated: true };
    const cleared = replay(scenario, settings);
    assert.ok(scheduleReport(cleared).passed);
    assert.equal(scheduleReport(replay(scenario, { ...settings, isolated: false })).passed, false);
    for (const task of scenario.jobs) {
      assert.equal(cleared.jobs[task.id].worker === 0, task.priority);
      assert.ok(task.needs.every((parent) => cleared.jobs[parent].done <= cleared.jobs[task.id].start));
    }
  }
});

test('message station compares reconnect delivery, ordering and hot-channel limits', () => {
  const best = { transport: 'push', capacity: 3, hotCap: 2, replay: true, ordered: true };
  const measure = (scenario, settings = {}) => {
    const state = startInbox(scenario, { ...best, ...settings });
    for (const _wave of scenario.waves) inboxStep(state);
    return inboxReport(state);
  };
  const reconnect = measure(inboxCases.travel);
  assert.equal(reconnect.passed, true);
  assert.ok(measure(inboxCases.travel, { replay: false }).missing > 0);
  const reorder = measure(inboxCases.travel, { ordered: false });
  assert.ok(reorder.order > 0 && reorder.duplicate > 0);
  const polling = measure(inboxCases.travel, { transport: 'poll', capacity: 4 });
  assert.ok(polling.maxLag > reconnect.maxLag && polling.requests > reconnect.requests);
  const hot = measure(inboxCases.comments);
  assert.equal(hot.passed, true);
  assert.ok(hot.thinned > 0);
  assert.equal(measure(inboxCases.comments, { capacity: 2 }).passed, false);
});

test('shared workbench merges offline document and canvas edits across delayed replay', () => {
  for (const [id, scenario] of Object.entries(sharedCases)) {
    const merge = startSharedBoard(scenario, 'merge');
    const overwrite = startSharedBoard(scenario, 'snapshot');
    for (const _round of scenario.deliveries) {
      sharedStep(merge);
      sharedStep(overwrite);
    }
    assert.equal(sharedReport(overwrite).passed, false);
    const result = sharedReport(merge);
    assert.equal(result.passed, true);
    assert.deepEqual(result.view[0], id === 'document' ? 'AXYZ' : { x: 5, width: 4, tint: 'amber' });
    assert.equal(sharedStep(merge), false);
  }
});

test('design desk verifies requirements, preparation order and evidence-based practice', () => {
  const prepared = { needs: new Set(['create', 'redirect', 'latency', 'budget']), plan: ['ask', 'size', 'rehearse'], pattern: 'cache', practice: 'shelf' };
  const actual = deskEvidence(deskCases.event);
  assert.ok(actual.p95 > 200 && actual.errors > 0);
  assert.ok(actual.pressure.startsWith('db-'));
  assert.equal(gradeDesk(deskCases.event, prepared).passed, true);
  assert.equal(gradeDesk(deskCases.event, { ...prepared, plan: ['size', 'ask', 'rehearse'] }).checks.deskSequence, false);
  assert.equal(gradeDesk(deskCases.event, { ...prepared, practice: 'order' }).checks.deskPractice, false);
  assert.equal(gradeDesk(deskCases.import, prepared).checks.deskDiagnosis, false);
  assert.equal(gradeDesk(deskCases.import, { ...prepared, needs: new Set(['create','redirect','freshness','availability']), pattern: 'shard', practice: 'ring' }).passed, true);
});

test('alarm station detects route failures while bounding series and retained storage', () => {
  const tune = { grouping: 'route', bucket: 2, retention: 4, compact: true };
  const measure = (scenario, extra = {}) => {
    const state = startAlarm(scenario, { ...alarmDefaults, ...tune, ...extra });
    for (let i = 0; i < scenario.history; i += 1) alarmStep(state);
    return alarmReport(state);
  };
  const ingest = measure(alertCases.ingest);
  assert.equal(ingest.passed, true);
  assert.equal(ingest.alert.detected, 6);
  assert.equal(measure(alertCases.ingest, { grouping: 'all' }).alert, undefined);
  assert.ok(measure(alertCases.ingest, { grouping: 'client' }).peakSeries > alertCases.ingest.maxSeries);
  assert.ok(measure(alertCases.ingest, { compact: false }).oldest > 0);
  assert.equal(measure(alertCases.pulse).passed, false);
  assert.equal(measure(alertCases.pulse, { bucket: 1 }).passed, true);
});

test('hot shelf compares expiration and eviction against cache hit and latency limits', () => {
  const measure = (scenario, settings = {}) => {
    const state = startShelf(scenario, { slots: scenario.slots, ttl: 8, policy: 'lru', ...settings });
    for (const _ of scenario.keys) shelfStep(state);
    return shelfReport(state);
  };
  for (const scenario of Object.values(shelfCases)) {
    const tuned = measure(scenario);
    assert.equal(tuned.passed, true);
    assert.ok(measure(scenario, { policy: 'fifo' }).latency > tuned.latency);
    assert.ok(measure(scenario, { ttl: 2 }).expirations > tuned.expirations);
    assert.equal(measure(scenario, { slots: 5 }).passed, false);
  }
});

test('gateway switchyard traces timeouts and balances client routing and admission', () => {
  for (const scenario of Object.values(gatewayCases)) {
    const broken = evaluateGateway(scenario, gatewayDefaults);
    const timedOut = broken.traces.find(({ timeout }) => timeout);
    assert.equal(timedOut.timedAt, 'core');
    assert.ok(timedOut.gate + timedOut.queue < scenario.deadline);
    assert.ok(timedOut.gate + timedOut.queue + timedOut.work > scenario.deadline);
    const settings = { customer: 'edge', partner: 'core', cap: 4 };
    const fixed = evaluateGateway(scenario, settings);
    assert.equal(fixed.passed, true);
    assert.equal(fixed.timeouts, 0);
    assert.ok(evaluateGateway(scenario, { ...settings, cap: 2 }).served.partner < scenario.target);
    assert.ok(evaluateGateway(scenario, { ...settings, cap: 6 }).timeouts > 0);
  }
});

test('log relay restores offsets, catches up and applies each change once', () => {
  const good = { partitions: 2, retention: 4, restart: 'saved', dedupe: true };
  const replay = (scenario, settings = {}) => {
    const state = startLog(scenario, { ...good, ...settings });
    scenario.waves.forEach(() => logStep(state));
    return state;
  };
  const restored = replay(logCases.restart);
  assert.equal(logReport(restored).passed, true);
  assert.ok(restored.failover > 0);
  assert.ok(logReport(replay(logCases.restart, { retention: 2 })).expired > 0);
  assert.ok(logReport(replay(logCases.restart, { dedupe: false })).repeats > 0);
  assert.ok(logReport(replay(logCases.restart, { restart: 'latest' })).missing > 0);
  assert.equal(logReport(replay(logCases.backlog)).passed, false);
  const balanced = logReport(replay(logCases.backlog, { partitions: 3 }));
  assert.equal(balanced.passed, true);
  assert.equal(balanced.applied, logCases.backlog.waves.flat().reduce((sum, [, delta]) => sum + delta, 0));
});

test('stream clock preserves distinct events under the correct watermark delay', () => {
  const replay = (scenario, lag, dedupe) => {
    const state = startStream(scenario, lag, dedupe);
    scenario.trace.forEach(() => streamTimingStep(state));
    return streamTimingReport(state);
  };
  const clicks = streamScenarios.clicks;
  assert.ok(replay(clicks, 0, true).late > 0);
  assert.equal(replay(clicks, 2, false).countedAgain, 1);
  assert.equal(replay(clicks, 2, true).passed, true);
  assert.ok(replay(clicks, 4, true).delay > clicks.lag);
  assert.equal(replay(streamScenarios.backlog, 2, true).passed, false);
  assert.equal(replay(streamScenarios.backlog, 4, true).passed, true);
});

test('order recovery replays durable history and reconciles lost replies without a second charge', () => {
  const replay = (scenario, journal, keys) => {
    const state = startOrder(scenario, journal, keys);
    while (!orderReport(state).done) {
      if (state.paused) resumeOrder(state);
      else runOrderStage(state);
    }
    return state;
  };
  for (const scenario of Object.values(orderCases)) {
    const recovered = replay(scenario, true, true);
    assert.deepEqual(orderReport(recovered), { done: true, charges: 1, duplicates: 0, attempts: 5, passed: true });
    assert.equal(replayOrder(recovered.journal), 4);
    assert.deepEqual(replay(scenario, true, true), recovered);
    assert.ok(orderReport(replay(scenario, false, true)).attempts > 5);
  }
  assert.equal(orderReport(replay(orderCases.checkout, true, false)).charges, 2);
  assert.equal(replayOrder(['reserve', 'dispatch']), 1);
});

test('scoreboard relay bounds sketch error and merges fresh ranks across partitions', () => {
  const compact = trendScore(trendCases.clips, 2, 4);
  assert.equal(compact.passed, true);
  assert.equal(compact.memory, 8);
  assert.ok(compact.error > 0);
  assert.equal(trendScore(trendCases.clips, 2, 0).passed, false);
  assert.equal(trendScore(trendCases.clips, 1, 4).passed, false);
  assert.equal(trendScore(trendCases.tournament, 3, 0).error, 0);
  assert.equal(trendScore(trendCases.tournament, 3, 9).passed, true);
  const finals = rankCases.finals;
  assert.equal(rankReplay(finals, 1, 3).passed, true);
  assert.ok(rankReplay(finals, 2, 3).history.at(-1).stale > 0);
  assert.ok(rankReplay(finals, 1, 2).history.at(-1).stale > 0);
  assert.deepEqual(rankReplay(finals, 1, 3).history[2].shown.map(([key]) => key), ['C', 'B', 'A']);
});

test('city dispatch verifies proximity budgets, fresh locations and unique assignments', () => {
  const cafe = venueCases.cafe;
  assert.equal(searchCity(cafe, 1, 2, true).passed, false);
  assert.ok(searchCity(cafe, 2, 0, true).candidates.length > cafe.scanLimit);
  assert.equal(searchCity(cafe, 2, 2, false).passed, false);
  assert.ok(searchCity(cafe, 2, 1, true).lookups > cafe.lookupLimit);
  assert.equal(searchCity(cafe, 2, 2, true).passed, true);
  assert.equal(searchCity(venueCases.market, 3, 3, true).passed, true);
  assert.equal(dispatchCity(rideBatches[0], ['A', 'A'], false, false).duplicate, 1);
  const atomic = dispatchCity(rideBatches[0], ['A', 'A'], false, true);
  assert.equal(atomic.duplicate, 0);
  assert.equal(atomic.missed, 1);
  assert.equal(dispatchCity(rideBatches[1], ['B', 'C'], false, true).stale, 2);
  const pairs = [['A', 'B'], ['B', 'C'], ['A', 'C']];
  for (const [index, batch] of rideBatches.entries()) assert.ok(dispatchCity(batch, pairs[index], index === 1, true).passed);
});

test('link ticket desk tests prefetch, lost replies and primary-key lookup costs', () => {
  const passing = { createMethod: 'POST', lookupMethod: 'GET', retry: 'token', keyBy: 'code' };
  const replay = (events, settings = {}) => {
    const state = startContract(events, { ...passing, ...settings });
    events.forEach(() => contractStep(state));
    return state;
  };
  for (const events of Object.values(contractCases)) assert.ok(contractReport(replay(events)).passed);
  const partners = replay(contractCases.partners);
  assert.deepEqual(partners.history.slice(1, 4).map(({ status, code }) => [status, code]),
    [['lost', 'L9'], ['created', 'L10'], ['replay', 'L9']]);
  assert.equal(contractReport(replay(contractCases.launch, { createMethod: 'GET' })).unwanted, 1);
  assert.equal(contractReport(replay(contractCases.partners, { retry: 'url' })).shared, 1);
  assert.equal(contractReport(replay(contractCases.partners, { retry: 'none' })).duplicates, 1);
  assert.ok(contractReport(replay(contractCases.launch, { keyBy: 'url' })).probes > 2);
  assert.ok(contractReport(replay(contractCases.launch, { lookupMethod: 'POST' })).probes > 2);
});

test('search spotlights balances refresh work and stale results against query probes', () => {
  for (const [id, scenario] of Object.entries(searchCases)) {
    const scan = startSearch(scenario, 'scan');
    const flush = startSearch(scenario, 'index', 1);
    const batched = startSearch(scenario, 'index', 2);
    const delayed = startSearch(scenario, 'index', 3);
    for (const _ of scenario.waves) {
      const exact = searchStep(scan);
      const indexed = searchStep(flush);
      assert.deepEqual(indexed.matches.toSorted((a, b) => a - b), exact.matches);
      searchStep(batched);
      searchStep(delayed);
    }
    assert.equal(searchReport(scan).passed, false);
    assert.equal(searchReport(flush).passed, id === 'alerts');
    assert.equal(searchReport(batched).passed, id === 'depot');
    assert.ok(searchReport(delayed).stale > 0);
    assert.ok(searchReport(flush).latency < searchReport(scan).latency);
    assert.ok(searchReport(batched).writes < searchReport(flush).writes);
  }
});

test('media freight trades signing credits against API bytes and deadlines', () => {
  const directWaves = { studio: [1, 3], newsroom: [1, 3, 4] };
  for (const [id, shift] of Object.entries(freightShifts)) {
    const replay = (choose) => {
      const state = startFreight(shift);
      shift.waves.forEach(([size], index) => {
        const wave = freightStep(state, size ? choose(index) : 'idle');
        assert.ok(wave.apiUsed <= shift.appRate && wave.storeUsed <= shift.storeRate);
      });
      return freightReport(state);
    };
    const proxy = replay(() => 'proxy');
    const direct = replay(() => 'direct');
    const mixed = replay((wave) => directWaves[id].includes(wave) ? 'direct' : 'proxy');
    assert.ok(proxy.late > 0);
    assert.equal(direct.apiMB, 0);
    assert.ok(direct.cost > shift.budget);
    assert.equal(mixed.passed, true);
    assert.ok(mixed.apiMB < proxy.apiMB);
  }
});

test('chunk relay transfers only changed hashes and guards concurrent publication', () => {
  const delta = startSync(syncCases.delta);
  assert.equal(publishSync(delta, {}, [1]).status, 'missing');
  assert.equal(publishSync(delta, {}, [0, 1, 3]).status, 'budget');
  assert.deepEqual(publishSync(delta, {}, [1, 3]), { status: 'passed', bytes: 8, revision: 2 });
  const shared = startSync(syncCases.merge);
  assert.equal(publishSync(shared, {}, [1]).status, 'resolve');
  assert.equal(publishSync(shared, { 3: 'local' }, [1, 3]).status, 'policy');
  assert.equal(publishSync(shared, { 3: 'remote' }, [1]).status, 'passed');
  assert.equal(shared.remote, 'AXCVET');
  const race = startSync(syncCases.race);
  assert.equal(publishSync(race, {}, [2, 4]).status, 'stale');
  assert.equal(race.remote, 'ABZDEQ');
  refreshSync(race);
  assert.equal(planSync(race, {})[2].conflict, true);
  assert.equal(publishSync(race, { 2: 'local' }, [2, 4]).status, 'passed');
  assert.equal(race.remote, 'ABXDYQ');
});

test('seat rush expires abandoned holds and distinguishes oversell, lock wait and queue overflow', () => {
  function replay(event, mode, admit) {
    const state = startSeatRush(event, mode);
    for (let round = 0; round < event.rounds; round += 1) assert.ok(seatStep(state, admit));
    return { state, report: seatReport(state) };
  }
  const turns = seatEvents.headline;
  const split = replay(turns, 'split', 2);
  assert.equal(split.report.oversold, 1);
  assert.equal(split.state.sold.A1, 2);
  const serialized = replay(turns, 'venue', 1).report;
  assert.equal(serialized.oversold, 0);
  assert.ok(serialized.maxWait > turns.wait);
  assert.ok(replay(turns, 'seat', 3).report.overflow > 0);
  const fine = replay(turns, 'seat', 2);
  assert.equal(fine.report.passed, true);
  assert.equal(fine.report.expired, 2);
  assert.equal(fine.state.sold.A2, 1);
  assert.equal(fine.state.holds.length, 0);
  assert.equal(replay(seatEvents.doors, 'seat', 2).report.passed, true);
});

test('signal bridge distinguishes availability and consistency during the same partition', () => {
  function replay(shift, policy) {
    const state = startBridge(shift);
    shift.events.forEach((_, index) => bridgeStep(state, policy(index)));
    assert.equal(bridgeStep(state, 'local'), null);
    return state;
  }
  const safe = replay(bridgeShifts.inventory, () => 'quorum');
  assert.deepEqual(bridgeReport(safe), { stale: 0, rejected: 3, finished: true, passed: true });
  assert.equal(replay(bridgeShifts.inventory, () => 'local').history[2].outcome, 'stale');
  assert.deepEqual(bridgeReport(replay(bridgeShifts.updates, () => 'local')),
    { stale: 3, rejected: 0, finished: true, passed: true });
  assert.equal(bridgeReport(replay(bridgeShifts.signal, () => 'local')).passed, false);
  assert.equal(bridgeReport(replay(bridgeShifts.signal, () => 'quorum')).passed, false);
  const mixed = replay(bridgeShifts.signal, (index) => [1, 6].includes(index) ? 'local' : 'quorum');
  assert.deepEqual(bridgeReport(mixed), { stale: 0, rejected: 2, finished: true, passed: true });
  assert.equal(mixed.replicas.west, mixed.replicas.east);
});

test('job rescue compares lost, retried and deduplicated work during worker faults', () => {
  const relay = [[0, 'AB'], [4, '-C'], [5, 'A-'], [6, 'DE'], [9, 'F-']];
  const crunch = [[0, 'AB'], [4, 'B-'], [5, 'C-'], [6, '-D'], [7, 'E-'], [8, '-E'], [10, 'F-'], [11, '-G']];
  function replay(shift, plan, dedupe) {
    const state = startBelt(shift, 'late', dedupe);
    const schedule = Object.fromEntries(plan);
    while (state.turn < shift.turns) {
      [...schedule[state.turn] ?? '--'].forEach((job, worker) => {
        if (job !== '-') assert.ok(assignBelt(state, worker, job));
      });
      beltStep(state);
    }
    return beltReport(state);
  }
  assert.equal(replay(beltShifts.relay, relay, true).passed, true);
  assert.equal(replay(beltShifts.relay, relay, true).lag, 4);
  assert.equal(replay({ ...beltShifts.relay, lagLimit: 3 }, relay, true).passed, false);
  assert.ok(replay(beltShifts.crunch, crunch, true).deduped > 0);
  assert.equal(replay(beltShifts.crunch, crunch, true).passed, true);
  const duplicate = startBelt(beltShifts.relay, 'late', false);
  assert.ok(assignBelt(duplicate, 0, 'A'));
  for (let n = 0; n < 3; n += 1) beltStep(duplicate);
  assert.ok(assignBelt(duplicate, 1, 'A'));
  beltStep(duplicate);
  beltStep(duplicate);
  assert.equal(duplicate.duplicates, 1);
  const early = startBelt(beltShifts.relay, 'early');
  assert.equal(assignBelt(early, 1, 'C'), false);
  assert.ok(assignBelt(early, 0, 'B'));
  for (let n = 0; n < 3; n += 1) beltStep(early);
  assert.deepEqual(early.lost, ['B']);
  const stalled = startBelt(beltShifts.relay);
  for (let n = 0; n < 5; n += 1) beltStep(stalled);
  assert.ok(stalled.overflow.length > 0);
  assert.equal(stalled.waiting.length, beltShifts.relay.limit);
});

test('cache carousel moves only the new cache keys and exposes load and modulo trade-offs', () => {
  const optimal = { expansion: 278, hotspot: 318, night: 296 };
  for (const [id, scenario] of Object.entries(ringScenarios)) {
    const reports = scenario.docks.map((dock) => comparePlacement(scenario, dock));
    assert.equal(comparePlacement(scenario, 1), null);
    assert.ok(reports.some(({ passed }) => !passed));
    const good = comparePlacement(scenario, optimal[id]);
    assert.equal(good.passed, true);
    assert.equal(good.keys.length, 36);
    assert.ok(good.ring.moved.length < good.modulo.moved.length);
    assert.equal(good.ring.moved.length, good.ring.loads[3]);
    assert.equal(good.ring.loads.reduce((sum, keys) => sum + keys, 0), good.keys.length);
    assert.ok(good.ring.moved.every((id) => good.ring.owners[id] === 3));
    assert.equal(good.ring.replay.attempts, 72);
    assert.equal(good.ring.replay.misses, good.ring.moved.length);
    assert.equal(good.modulo.replay.misses, good.modulo.moved.length);
  }
});

test('index sprint returns the same rows while workloads reward different indexes', () => {
  const expected = { receipts: ['order'], pickup: ['customer'], counter: ['order', 'customer'] };
  for (const [id, scenario] of Object.entries(indexScenarios)) {
    const baseline = startIndexRace(scenario, []);
    const results = scenario.jobs.map(() => indexStep(baseline).matches.toSorted((a, b) => a - b));
    assert.equal(indexReport(baseline).passed, false);
    for (const choice of [['order'], ['customer'], ['order', 'customer']]) {
      const state = startIndexRace(scenario, choice);
      for (const [index] of scenario.jobs.entries()) {
        assert.deepEqual(indexStep(state).matches.toSorted((a, b) => a - b), results[index]);
      }
      const report = indexReport(state);
      assert.ok(report.writes > indexReport(baseline).writes);
      assert.ok(report.storage > indexReport(baseline).storage);
      assert.equal(report.passed, JSON.stringify(choice) === JSON.stringify(expected[id]));
      assert.equal(indexStep(state), null);
    }
  }
});

test('archive arcade evaluates physical packing, budget and independent racks', () => {
  const pilot = archivePuzzles.pilot;
  assert.deepEqual(gradePacking(pilot, [0, 1, 1], [32, 32]).loads, [30, 30]);
  assert.ok(gradePacking(pilot, [0, 1, 1], [32, 32]).passed);
  assert.ok(gradePacking(pilot, [0, 0, 0], [64, 0]).passed);
  assert.equal(gradePacking(pilot, [0, 1, -1], [32, 32]).passed, false);
  assert.equal(gradePacking(pilot, [0, 0, 0], [64, 64]).checks.packingBudget, false);
  const audit = archivePuzzles.audit;
  assert.equal(gradePacking(audit, [0, 0, 0, 0], [128, 0]).checks.packingSeparate, false);
  assert.equal(gradePacking(audit, [0, 1, 0, 1], [64, 64]).checks.packingFit, false);
  assert.ok(gradePacking(audit, [0, 1, 1, 0], [64, 64]).passed);
});

test('traffic gate rewards per-client buckets and adapting refill across waves', () => {
  const cases = [
    [quotaShifts.rush, [[2, 2], [4, 4], [6, 8], [2, 2], [6, 8], [2, 2]]],
    [quotaShifts.backfill, [[2, 2], [6, 8], [2, 2], [6, 8], [2, 2], [6, 8]]],
  ];
  for (const [shift, sequence] of cases) {
    const fair = startQuota(shift, 'client');
    const shared = startQuota(shift, 'shared');
    const narrow = startQuota(shift, 'client');
    assert.equal(quotaStep(fair, -1, 4), null);
    for (const [rate, depth] of sequence) {
      const wave = quotaStep(fair, rate, depth);
      assert.equal(wave.customers + wave.partner, wave.customersServed + wave.partnerServed + wave.limited + wave.overload);
      quotaStep(shared, rate, depth);
      quotaStep(narrow, 2, 2);
    }
    assert.equal(quotaReport(fair).passed, true);
    assert.equal(quotaReport(shared).passed, false);
    assert.equal(quotaReport(narrow).passed, false);
    assert.equal(quotaStep(fair, 2, 2), null);
  }
  const carry = startQuota(quotaShifts.backfill, 'client');
  quotaStep(carry, 2, 2);
  assert.equal(carry.credits.partner, 2);
  assert.equal(quotaStep(carry, 6, 8).partnerServed, 8);
});

test('incident evidence and repairs come from the same seeded workload', () => {
  for (const [id, scenario] of Object.entries(incidentCases)) {
    const session = openIncident(id);
    assert.equal(session.before.passed, false);
    assert.ok(session.before.traces.some(({ outcome }) => outcome !== 'completed'));
    assert.ok(session.before.traces.every(({ path }) => path[0] === 'traffic-1'));
    assert.ok(session.before.logs.length > 0);
    assert.equal(attemptIncident(session, 'random', id).passed, false);
    const fixed = attemptIncident(session, scenario.cause, id);
    assert.equal(fixed.passed, true);
    assert.equal(fixed.after.metrics.attempted, session.before.metrics.attempted);
    assert.ok(fixed.after.metrics.errors < session.before.metrics.errors);
  }
});

test('interview rubric grades discovery, traffic priority, benchmark and a supported trade-off', () => {
  for (const [id, entry] of Object.entries(interviewCases)) {
    const state = build('cache', entry.seed, interview);
    const session = { id, asked: new Set(interviewQuestions), priority: entry.answer,
      defense: id === 'launch' ? 'interviewCacheDefense' : 'interviewBatchDefense' };
    const score = () => gradeInterview(session, evaluate(state.graph, entry.seed, interview, entry.profile), state.graph);
    if (id === 'import') {
      assert.equal(score().interviewArchitecture, false);
      applyAction(state, { type: 'configure', id: 'db-1', key: 'batch', value: 'grouped' });
    }
    assert.ok(Object.values(score()).every(Boolean));
    session.defense = 'interviewShardDefense';
    session.asked.delete('budget');
    assert.deepEqual(score(), { interviewDiscovery: false, interviewPriority: true,
      interviewArchitecture: true, interviewDefense: false });
  }
});

test('archive capacity is projected for each reachable primary', () => {
  const { id, seed } = archiveShelf;
  const sharded = build('shards', seed, id);
  const compact = evaluate(sharded.graph, seed, id);
  assert.equal(compact.storage.retainedGB, 90);
  assert.equal(compact.checks.storage, false);
  for (const db of ['db-1', 'db-2']) {
    assert.ok(applyAction(sharded, { type: 'configure', id: db, key: 'disk', value: 64 }).ok);
  }
  const balanced = evaluate(sharded.graph, seed, id);
  assert.equal(balanced.passed, true);
  assert.deepEqual(balanced.storage.disks.map(({ required }) => required), [45, 45]);
  assert.ok(applyAction(sharded, { type: 'configure', id: 'shard-1', key: 'key', value: 'campaign' }).ok);
  const skewed = evaluate(sharded.graph, seed, id);
  assert.equal(skewed.checks.storage, false);
  assert.equal(skewed.storage.disks[0].required, 83.25);
  const single = build('cache', seed, id);
  assert.ok(applyAction(single, { type: 'configure', id: 'db-1', key: 'disk', value: 128 }).ok);
  assert.ok(applyAction(single, { type: 'add', component: 'db' }).ok);
  const spare = evaluate(single.graph, seed, id);
  assert.equal(spare.passed, true);
  assert.equal(spare.storage.disks.length, 1);
});

test('write batching trades latency for throughput and lower cost than partitioning', () => {
  const { id, seed } = batchWindow;
  for (const input of [seed, seed + 1, seed + 2]) {
    const single = build('cache', input, id);
    assert.equal(evaluate(single.graph, input, id).checks.creates, false);
    assert.ok(applyAction(single, { type: 'configure', id: 'db-1', key: 'batch', value: 'grouped' }).ok);
    const batch = evaluate(single.graph, input, id);
    assert.equal(batch.passed, true);
    const sharded = build('shards', input, id);
    assert.ok(applyAction(sharded, { type: 'configure', id: 'cache-1', key: 'ttl', value: 30 }).ok);
    const spread = evaluate(sharded.graph, input, id);
    assert.equal(spread.passed, true);
    assert.ok(spread.metrics.p95 < batch.metrics.p95);
    assert.ok(spread.metrics.monthlyCost > batch.metrics.monthlyCost);
    assert.equal(spread.metrics.attempted, batch.metrics.attempted);
  }
});

test('sandbox traffic, budget and settings persist through retry without changing campaign workload', () => {
  const fields = { baseline: 400, burst: 900, writes: 20, budget: 150 };
  const settings = sandboxSettings(fields);
  assert.equal(sandboxSettings({ ...fields, writes: 101 }), null);
  const state = reset(mission.seed, undefined, sandbox, settings);
  assert.ok(applyAction(state, { type: 'start' }).ok);
  tick(state, 20);
  assert.ok(applyAction(state, { type: 'inject', id: 'db-1' }).ok);
  tick(state, 20);
  assert.ok(observe(state).metrics.errors > 0);
  assert.equal(observe(state).peakWrites, 180);
  assert.ok(applyAction(state, { type: 'submit' }).ok);
  assert.equal(state.result.budget, 150);
  assert.equal(state.result.passed, true);
  assert.ok(applyAction(state, { type: 'retry', keep: true }).ok);
  assert.deepEqual(state.run.settings, settings);
  assert.equal(workloadAt(mission.burstStart, 'launch').rate, 4600);
  const legacy = newSave();
  legacy.graph.nodes.find(({ type }) => type === 'db').config = { reads: 'safe' };
  assert.deepEqual(parseSave(JSON.stringify(legacy)).graph.nodes.find(({ type }) => type === 'db').config,
    { reads: 'safe', disk: 32, batch: 'individual' });
});

test('baseline overload and request conservation', () => {
  const graph = startGraph();
  const run = createRun(graph, mission.seed);
  for (let i = 0; i < mission.ticks; i += 1) {
    stepRun(run, graph);
    const value = summarize(run);
    assert.equal(value.attempted, value.completed + value.errors + value.inFlight);
    assert.ok(value.admitted <= value.attempted);
  }
  const baseline = evaluate(graph, mission.seed);
  assert.equal(baseline.passed, false);
  assert.equal(baseline.metrics.successRate < 0.5, true);
  assert.equal(baseline.checks.accounting, true);
  assert.equal(baseline.pressure[0][0], 'app-1');
});

test('two valid strategies', () => {
  for (const seed of [700001, 700002, 700003, 100001, 100002, 400001, 400002]) {
    const cache = evaluate(build('cache', seed).graph, seed);
    const replicas = evaluate(build('replicas', seed).graph, seed);
    assert.ok(cache.passed, JSON.stringify(cache.metrics));
    assert.ok(replicas.passed, JSON.stringify(replicas.metrics));
    assert.equal(cache.metrics.attempted, replicas.metrics.attempted);
    assert.equal(cache.metrics.monthlyCost, 350);
    assert.equal(replicas.metrics.monthlyCost, 490);
    assert.ok(cache.metrics.hitRate > 0.85);
    assert.equal(replicas.metrics.lookups, 0);
  }
});

test('cache warm-up and expiry', () => {
  const state = build('cache');
  tick(state, 1);
  assert.equal(observe(state).metrics.hits, 0);
  tick(state, 79);
  assert.ok(observe(state).metrics.hitRate > 0.8);
  applyAction(state, { type: 'configure', id: 'cache-1', key: 'ttl', value: 1 });
  const short = evaluate(state.graph, state.seed);
  applyAction(state, { type: 'configure', id: 'cache-1', key: 'ttl', value: 30 });
  const long = evaluate(state.graph, state.seed);
  assert.ok(short.metrics.hitRate < long.metrics.hitRate);
  applyAction(state, { type: 'configure', id: 'cache-1', key: 'entries', value: 12 });
  const limited = evaluate(state.graph, state.seed);
  assert.ok(limited.metrics.hitRate < long.metrics.hitRate);
  assert.ok(limited.metrics.errors > long.metrics.errors);
});

test('replica lag and write isolation', () => {
  const state = build('replicas');
  const lagging = structuredClone(state.graph);
  lagging.nodes.find(({ id }) => id === 'db-1').config.reads = 'eventual';
  assert.ok(evaluate(lagging, state.seed).staleReads > 0);
  assert.equal(evaluate(lagging, state.seed).checks.fresh, false);
  const run = createRun(state.graph, state.seed, 'write-surge');
  for (let i = 0; i < mission.ticks; i += 1) stepRun(run, state.graph);
  const primary = run.runtime['db-1'];
  const replicas = run.runtime['replica-1'].used + run.runtime['replica-2'].used;
  assert.ok(replicas > primary.used);
  assert.equal(run.committed, run.totals.creates);
  assert.ok(primary.used >= run.committed);
  assert.ok(primary.used <= mission.ticks * 100);
});

test('ID allocator and collisions', () => {
  const state = build('cache');
  assert.equal(evaluate(state.graph, state.seed).collisions, 0);
  applyAction(state, { type: 'idScheme', value: 'local' });
  const result = evaluate(state.graph, state.seed);
  assert.ok(result.collisions > 0);
  assert.equal(result.checks.unique, false);
  assert.equal(result.passed, false);
});

test('partition key sensitivity', () => {
  const state = build('shards', mission.seed, 'write-surge');
  const even = evaluate(state.graph, state.seed, state.variant);
  applyAction(state, { type: 'configure', id: 'shard-1', key: 'key', value: 'campaign' });
  const skewed = evaluate(state.graph, state.seed, state.variant);
  assert.ok(even.passed);
  assert.ok(even.metrics.errors < skewed.metrics.errors);
  assert.equal(skewed.pressure[0][0], 'db-1');
});

test('fixed demand, cost and invalid ports are enforced', () => {
  const state = build('cache');
  const snapshot = structuredClone(state);
  assert.equal(applyAction(state, { type: 'connect', from: 'cache-1', to: 'traffic-1' }).ok, false);
  assert.deepEqual(state, snapshot);
  const demand = evaluate(state.graph, state.seed).metrics.attempted;
  applyAction(state, { type: 'disconnect', from: 'traffic-1', to: 'lb-1' });
  const cut = evaluate(state.graph, state.seed);
  assert.equal(cut.metrics.attempted, demand);
  assert.equal(cut.metrics.errors, demand);
  assert.equal(cut.checks.topology, false);
  applyAction(state, { type: 'connect', from: 'traffic-1', to: 'lb-1' });
  for (let i = 0; i < 3; i += 1) applyAction(state, { type: 'add', component: 'db' });
  assert.equal(evaluate(state.graph, state.seed).checks.budget, false);
  assert.equal(validateGraph(state.graph).unused.length, 3);
});

test('ready and paused state, seeded replay and drill outage', () => {
  const ready = reset();
  tick(ready, 15);
  assert.equal(ready.run.tick, 0);
  assert.equal(applyAction(ready, { type: 'submit' }).ok, false);
  function play() {
    const state = build('cache');
    tick(state, 40);
    applyAction(state, { type: 'pause' });
    const paused = structuredClone(state);
    tick(state, 60);
    assert.deepEqual(state, paused);
    applyAction(state, { type: 'resume' });
    applyAction(state, { type: 'inject', id: 'app-1' });
    tick(state, 1);
    assert.equal(observe(state).health['app-1'].down, true);
    tick(state, 22);
    assert.equal(observe(state).health['app-1'].down, false);
    applyAction(state, { type: 'submit' });
    assert.ok(state.result.passed);
    return state;
  }
  assert.deepEqual(play(), play());
});

test('revise keeps the graph editable and route replacement preserves validation', () => {
  const state = reset();
  applyAction(state, { type: 'start' });
  applyAction(state, { type: 'submit' });
  const suggestedNode = state.result.pressure[0][0];
  const graphBefore = structuredClone(state.graph);
  assert.deepEqual(applyAction(state, { type: 'revise' }), { ok: true, id: suggestedNode });
  assert.deepEqual(state.graph, graphBefore);
  assert.equal(state.result, null);
  tick(state, 20);
  assert.equal(state.run.tick, 0);
  assert.equal(applyAction(state, { type: 'add', component: 'lb' }).ok, true);
  assert.equal(applyAction(state, { type: 'connect', from: 'lb-1', to: 'app-1' }).ok, true);
  const reroute = { type: 'connect', from: 'traffic-1', to: 'lb-1' };
  assert.deepEqual(applyAction(state, reroute), { ok: false, error: 'trafficOnePort' });
  const beforeInvalid = structuredClone(state);
  assert.deepEqual(applyAction(state, { ...reroute, to: 'db-1', replace: true }), { ok: false, error: 'badPort' });
  assert.deepEqual(state, beforeInvalid);
  assert.deepEqual(applyAction(state, { ...reroute, replace: true }), { ok: true, replaced: 'app-1' });
  assert.deepEqual(state.graph.edges.filter(([from]) => from === 'traffic-1'), [['traffic-1', 'lb-1']]);
  assert.deepEqual(validateGraph(state.graph).issues, []);
});

test('versioned saves reject malformed and unsupported input', () => {
  const original = newSave();
  assert.deepEqual(parseSave(JSON.stringify(original)), original);
  assert.equal(parseSave(JSON.stringify({ ...original, version: 2 })), null);
  assert.equal(parseSave('{'), null);
  assert.equal(restoreGraph({ ...original.graph, nodes: [null] }), null);
  assert.equal(restoreGraph({ ...original.graph, edges: [['traffic-1', 'db-1']] }), null);
});

test('partner import grades write capacity independently on fixed demand', () => {
  const peak = workloadAt(mission.burstStart, 'partner-import');
  assert.equal(peak.rate * peak.writeFraction, 1440);
  for (const seed of [partnerImport.seed, partnerImport.seed + 1, partnerImport.seed + 2]) {
    const cache = evaluate(build('cache', seed).graph, seed, 'partner-import');
    const replicas = evaluate(build('replicas', seed).graph, seed, 'partner-import');
    const state = build('shards', seed);
    const balanced = evaluate(state.graph, seed, 'partner-import');
    applyAction(state, { type: 'configure', id: 'shard-1', key: 'key', value: 'campaign' });
    const hot = evaluate(state.graph, seed, 'partner-import');
    assert.equal(cache.checks.creates, false);
    assert.equal(replicas.checks.creates, false);
    assert.equal(hot.checks.creates, false);
    assert.equal(cache.metrics.createAttempts, balanced.metrics.createAttempts);
    assert.equal(balanced.metrics.attempted, balanced.metrics.creates + balanced.metrics.redirects);
    assert.equal(balanced.metrics.monthlyCost, 485);
    assert.equal(balanced.passed, true);
  }
});

test('partner import rejects split short-code keyspaces', () => {
  const state = build('shards', partnerImport.seed);
  assert.equal(applyAction(state, { type: 'connect', from: 'app-3', to: 'db-2', replace: true }).ok, true);
  const result = evaluate(state.graph, state.seed, 'partner-import');
  assert.equal(result.checks.topology, false);
  assert.deepEqual(result.graphCheck.issues, [{ code: 'splitKeyspace', id: 'app-3' }]);
});

test('campaign unlocks migrate older wins and survive save round trips', () => {
  const save = newSave();
  assert.equal(missionUnlocked('partner-import', save.history.cleared), false);
  assert.equal(parseSave(JSON.stringify({ ...save, variant: 'partner-import' })), null);
  const old = { ...save, history: { attempts: 2, wins: 1, best: 87, reflection: 'Keep the graph' } };
  const migrated = parseSave(JSON.stringify(old));
  assert.deepEqual(migrated.history.cleared, ['launch']);
  assert.equal(missionUnlocked('partner-import', migrated.history.cleared), true);
  const cleared = { ...migrated, variant: 'partner-import', history: { ...migrated.history, wins: 2, cleared: ['launch', 'partner-import'] } };
  assert.deepEqual(parseSave(JSON.stringify(cleared)), cleared);
});
