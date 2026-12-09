import { applyAction, editableTypes, observe, reset, tick } from './core/game.mjs';
import { campaign, connectionPlan, mission, models, options, partnerImport } from './core/mission.mjs';
import { loadSave, missionUnlocked, newSave, parseSave, saveSizeLimit, writeSave } from './core/save.mjs';
import { workloadAt } from './core/simulation.mjs';
import { onCall } from './core/on-call.mjs';
import { createBoard, glyph } from './board.mjs';
import { paintMachine } from './factory-art.mjs';
import { drawChart } from './telemetry.mjs';
import { connectGuide } from './guide.mjs';
import { shiftPanel, shiftReport, updateShiftPanel } from './on-call-ui.mjs';

const $ = (id) => document.getElementById(id);
const url = new URL(location.href);
const fast = url.searchParams.get('fast') === '1';
const forcedSeed = Number(url.searchParams.get('seed')) >>> 0;
const dictionaries = Object.fromEntries(await Promise.all(['zh-HK', 'en'].map(async (locale) =>
  [locale, await fetch(`./i18n/${locale}.json`).then((response) => response.json())])));
const loaded = loadSave(window.localStorage);
let save = loaded.data;
let language = [url.searchParams.get('locale'), url.searchParams.get('lang')].find((id) => Object.hasOwn(dictionaries, id)) ?? save.locale;
let selected = null;
let linking = null;
let metric = 'traffic';
let noticeTimer;
const initialGraph = structuredClone(save.graph);
const initialVariant = save.variant;
let nextReset;

function translate(key, values = {}) {
  const value = dictionaries[language][key] ?? key;
  return value.replace(/\{(\w+)\}/g, (token, name) => Object.hasOwn(values, name) ? String(values[name]) : token);
}
const format = (number) => Math.round(number).toLocaleString(language);
const ratio = (number) => number == null ? '—' : (100 * number).toFixed(2) + '%';
const typeOf = (id) => id?.split('-')[0];
const nodeName = (id) => id ? translate(typeOf(id)) + (typeOf(id) === 'traffic' ? '' : ' ' + id.split('-').at(-1)) : '—';
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const t = (key, values) => escapeHtml(translate(key, values));
const attr = escapeHtml;

const kernel = window.GAKernel({
  init: (seed) => reset(seed, nextReset?.graph ?? initialGraph, nextReset?.variant ?? initialVariant),
  status: (state) => state.result ? (state.result.passed ? 'won' : 'lost') : 'playing',
  actions: (state) => {
    const actions = [{ id: 'advance', idle: true }];
    if (state.mode === 'ready') return actions;
    if (!state.run.shift) return actions.concat({ id: 'submit' }, editableTypes.map((type) => ({ id: `add-${type}` })));
    const { requested, fuel } = state.run.shift;
    return actions.concat(['apps', 'reads', 'off'].filter((target) =>
      target !== requested && (target === 'off' || fuel > 0)).map((target) => ({ id: `reserve-${target}` })));
  },
  apply(state, action) {
    if (action.id === 'advance') {
      const wasPaused = state.mode === 'paused';
      if (state.mode !== 'running') applyAction(state, { type: wasPaused ? 'resume' : 'start' });
      tick(state, 10);
      if (wasPaused && state.mode === 'running') applyAction(state, { type: 'pause' });
    } else if (action.id === 'submit') applyAction(state, { type: 'submit' });
    else if (action.id.startsWith('reserve-')) applyAction(state, { type: 'reserve', target: action.id.slice(8) });
    else applyAction(state, { type: 'add', component: action.id.slice(4) });
  },
  progress: (state) => state.result ? Number(state.result.passed) : Math.min(0.9, state.run.tick / mission.ticks),
  phase: (state) => state.run.tick ? workloadAt(state.run.tick - 1, state.variant).label : 'warmup',
});
const state = () => kernel.S;
const board = createBoard({
  getState: state, select: selectNode, move: (id, x, y) => dispatch({ type: 'move', id, x, y }), translate,
});
connectGuide({
  translate, locale: () => language, nodeName, format,
  current: () => ({ state: state(), observation: observe(state()) }),
  pause() {
    if (state().mode !== 'running') return;
    const focusId = document.activeElement?.id;
    dispatch({ type: 'pause' });
    if (focusId) $(focusId)?.focus({ preventScroll: true });
  },
  inspect(id) {
    linking = null;
    selectNode(id);
    board.focus(id);
  },
});

function announce(message) {
  clearTimeout(noticeTimer);
  $('notice').hidden = false;
  $('notice').textContent = message;
  noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 4200);
}

function persist() {
  if (!state().run.shift) {
    save.graph = state().graph;
    save.seed = state().seed;
    save.variant = state().variant;
  }
  save.locale = language;
  if (!fast && !writeSave(window.localStorage, save)) announce(translate('saveError'));
}

function dispatch(action) {
  const result = applyAction(state(), action);
  if (!result.ok) {
    announce(translate(result.error));
    return false;
  }
  if (action.type === 'add') {
    selected = result.id;
    announce(translate('placed', { node: nodeName(selected) }));
  }
  if (action.type === 'remove') {
    selected = null;
    linking = null;
    announce(translate('removed'));
  }
  if (action.type === 'connect' || action.type === 'disconnect') {
    linking = null;
    announce(result.replaced ? translate('relinked', { from: nodeName(result.replaced), to: nodeName(action.to) }) :
      translate(action.type === 'connect' ? 'linked' : 'unlinked'));
  }
  if (action.type === 'revise') {
    selected = result.id ?? null;
    linking = null;
  }
  if (action.type === 'configure' || action.type === 'idScheme') announce(translate('changed'));
  if (action.type === 'inject') announce(translate('startOutage', { node: nodeName(action.id) }));
  if (action.type === 'submit') rememberResult();
  if (['add', 'remove', 'move', 'connect', 'disconnect', 'configure', 'idScheme', 'retry'].includes(action.type)) persist();
  if (action.type === 'move') {
    board.render(state().graph, selected);
  } else render();
  if (action.type === 'revise' || action.type === 'add') {
    if (selected) board.focus(selected);
    else $('start').focus();
  }
  return true;
}

function rememberResult() {
  const { result } = state();
  if (!result) return;
  if (result.variant === onCall.variant) {
    save.history.shiftBest = Math.max(save.history.shiftBest, result.score);
    persist();
    return;
  }
  save.history.attempts += 1;
  save.history.wins += Number(result.passed);
  save.history.best = Math.max(save.history.best, result.score);
  if (result.passed && campaign.some(({ variant }) => variant === result.variant) &&
    !save.history.cleared.includes(result.variant)) save.history.cleared.push(result.variant);
  persist();
}

function selectNode(id) {
  if (linking && id && id !== linking) {
    dispatch({ type: 'connect', from: linking, to: id });
    return;
  }
  selected = id;
  linking = null;
  render();
}

function applyLanguage() {
  document.documentElement.lang = language;
  document.querySelectorAll('[data-copy]').forEach((element) => { element.textContent = translate(element.dataset.copy); });
  document.querySelector('.brand [data-ga-copy]').textContent = translate('title');
  $('locale').textContent = language === 'en' ? '繁中' : 'EN';
  $('locale').setAttribute('aria-label', language === 'en' ? '切換為繁體中文' : 'Switch to English');
  $('zoom-out').setAttribute('aria-label', translate('zoomOut'));
  $('zoom-in').setAttribute('aria-label', translate('zoom'));
  $('zoom-reset').setAttribute('aria-label', translate('zoomReset'));
}

const campaignTitle = (variant) => variant === 'partner-import' ? 'partnerTitle' : 'missionTitle';

function render() {
  const { graph, mode, result, variant, run } = state();
  const shift = run.shift;
  const editable = ['running', 'paused'].includes(mode);
  const observation = observe(state());
  const root = document.documentElement;
  root.dataset.gaState = mode === 'running' ? 'playing' : mode === 'result' ? 'ended' : mode;
  $('mission-number').textContent = translate(shift ? 'shiftNumber' : variant === 'partner-import' ? 'partnerNumber' : 'missionNumber');
  $('mission-title').textContent = translate(shift ? 'shiftTitle' : campaignTitle(variant));
  $('mission-goal').textContent = translate(shift ? 'shiftGoal' : variant === 'partner-import' ? 'partnerGoal' : 'goal');
  $('shift-entry').textContent = translate(shift ? 'shiftExit' : 'shiftEntry');
  $('viewport').dataset.shift = String(Boolean(shift));
  document.title = translate('title') + ' · ' + $('mission-title').textContent;
  $('write-metric').hidden = variant !== 'partner-import';
  if ($('write-metric').hidden && metric === 'writes') metric = 'traffic';
  updateMetricTabs();
  const rank = save.history.wins ? 'infra' : 'junior';
  $('rank').textContent = translate(rank);
  $('rank').title = translate('attempts', { n: save.history.attempts }) + ' · ' + translate('highScore', { n: save.history.best });
  $('components-title').textContent = translate(shift ? 'shiftBriefTitle' : 'components');
  $('palette').innerHTML = shift ? `<div class="shift-brief">
    <p>${t('shiftBrief')}</p>
    <dl>
      <dt>${t('shiftPeak')}</dt><dd>${format(onCall.peakRate)} req/s</dd>
      <dt>${t('shiftStartup')}</dt><dd>${(onCall.startup / 10).toFixed(1)} s</dd>
      <dt>${t('shiftWarningLead')}</dt><dd>${(onCall.warning / 10).toFixed(1)} s</dd>
      <dt>${t('shiftBestLabel')}</dt><dd>${save.history.shiftBest}/3 ★</dd>
    </dl>
  </div>` : editableTypes.map((type) => `
    <button type="button" class="palette-item" data-add="${type}" data-ga-action="add-${type}" data-ga-preview
      data-ga-impact="medium" ${editable ? '' : 'disabled'}><canvas class="palette-art" data-type="${type}" width="224" height="144" aria-hidden="true"></canvas>
      <span><strong>${t(type)}</strong><small>$${models[type].cost} · ${format(models[type].rate)} /s</small></span></button>`).join('');
  $('palette').querySelectorAll('canvas').forEach((canvas) => paintMachine(canvas, canvas.dataset.type));
  $('board-help').textContent = shift ? translate('shiftBoardHelp') : linking ? translate('linkHelp', { node: nodeName(linking) }) :
    mode === 'ready' ? translate('readyHint') : translate('panHint');
  $('cancel-link').hidden = !linking;
  $('restart').disabled = mode === 'ready';
  $('submit').disabled = !editable;
  $('submit').hidden = Boolean(shift);
  $('advance').disabled = mode === 'result';
  const start = $('start');
  const canResume = mode === 'paused' && state().run.tick > 0;
  start.disabled = mode === 'result';
  start.dataset.gaUi = mode === 'running' ? 'pause' : canResume ? 'resume' : 'start';
  start.textContent = translate(shift ? (mode === 'running' ? 'shiftPause' : canResume ? 'shiftResume' : 'shiftStart') :
    mode === 'running' ? 'pause' : canResume ? (state().run.tick >= mission.ticks ? 'again' : 'resume') : 'start');
  board.render(graph, selected);
  renderInspector(observation);
  renderMetrics(observation);
  if (result) showResult(result);
  else if ($('results').open) $('results').close();
}

const option = (value, label, current) =>
  `<option value="${attr(value)}"${value === current ? ' selected' : ''}>${escapeHtml(label)}</option>`;
const button = (action, label, disabled = false, extra = '') =>
  `<button type="button" data-inspect="${action}" ${disabled ? 'disabled' : ''} ${extra}>${t(label)}</button>`;
const metricLine = (label, id, value) => `<dt>${t(label)}</dt><dd id="${id}">${escapeHtml(value)}</dd>`;

function renderInspector(observation) {
  const { graph, mode, seed, variant } = state();
  const node = graph.nodes.find(({ id }) => id === selected);
  const inspection = $('inspection');
  if (state().run.shift) {
    $('inspector-title').textContent = translate('shiftControlTitle');
    $('brief').hidden = true;
    if (!$('shift-controls') || inspection.dataset.shiftLocale !== language) {
      inspection.innerHTML = shiftPanel(t);
      inspection.dataset.shiftLocale = language;
    }
    return;
  }
  const nodeId = node?.id ?? '';
  if (inspection.dataset.inspectedNode !== nodeId) inspection.scrollTop = 0;
  inspection.dataset.inspectedNode = nodeId;
  const blocked = mode === 'ready' || mode === 'result';
  $('inspector-title').textContent = translate(node ? 'inspector' : 'inspection');
  $('brief').hidden = !node;
  if (!node) {
    const partner = variant === 'partner-import';
    const brief = partner ? ['partnerIntro', 'partnerStep1', 'partnerStep2'] : ['intro', 'step1', 'step2'];
    $('inspection').innerHTML = `<p class="brief-copy">${t(brief[0])}</p>
      <ol class="brief-steps"><li>${t(brief[1], { rate: format(partnerImport.burst), percent: partnerImport.burstWriteFraction * 100 })}</li><li>${t(brief[2])}</li><li>${t('step3')}</li></ol>
      <p class="callout">${t('scope')}</p>
      <div id="brief-pressure"></div>
      <details class="inspect-group"><summary>${t('endpoint')}</summary><p class="brief-copy">${t('endpointCopy')}</p></details>
      <details class="inspect-group"><summary>${t('scenario')}</summary>
        ${partner ? '' : `<label class="inspect-field">${t('scenario')} <select id="variant" ${mode === 'ready' ? '' : 'disabled'}>${
          ['launch', 'write-surge'].map((entry) => option(entry, translate(entry), variant)).join('')}</select></label>`}
        <div class="inspect-controls"><span class="brief-copy">${t('seed', { n: seed })}</span>
          ${button('seed', 'nextSeed', mode !== 'ready')}</div>
      </details>`;
    updateInspection(observation);
    return;
  }
  const { id, type, config } = node;
  const model = models[type];
  const targets = graph.nodes.filter((candidate) => {
    const { error, replaces } = connectionPlan(graph, id, candidate.id);
    return !error || replaces;
  });
  const canPickOnBoard = targets.some(({ id: target }) => !connectionPlan(graph, id, target).error);
  const edges = graph.edges.filter((edge) => edge.includes(id));
  const designOptions = Object.entries(options[type]);
  const fields = designOptions.map(([key, values]) => `<label class="inspect-field">${t(key)}
    <select data-config="${key}" ${blocked ? 'disabled' : ''}>${values.map((value) => option(value,
      typeof value === 'number' ? value + (key === 'ttl' ? ' s' : key === 'lag' ? ' ms' : '') : translate(value), config[key])).join('')}</select></label>`).join('');
  const idOption = type === 'app' || type === 'traffic' ? `<label class="inspect-field">${t('idScheme')}
    <select id="id-scheme" ${blocked ? 'disabled' : ''}>${['ranged', 'local'].map((entry) => option(entry, translate(entry), graph.idScheme)).join('')}</select></label>` : '';
  const links = `<details class="inspect-group" open><summary>${t('ports')}</summary>
    ${targets.length ? `<label class="inspect-field">${t('outgoing')} <select id="target" ${blocked ? 'disabled' : ''}>${
      targets.map((target) => option(target.id, nodeName(target.id))).join('')}</select></label>
      <div class="inspect-controls">${button('connect', 'connect', blocked)}${
        canPickOnBoard ? button('pick', 'wire', blocked) : ''}</div>` : ''}
    ${edges.map(([from, to]) => `<div class="edge-row"><span>${id === from ? '→ ' + escapeHtml(nodeName(to)) :
      '← ' + escapeHtml(nodeName(from))}</span>${button('disconnect', 'unlink', blocked, `data-from="${from}" data-to="${to}"`)}</div>`).join('')}</details>`;
  $('inspection').innerHTML = `
    <div class="inspect-heading">${glyph(type)}<div>
      <h3><button id="inspect-term" type="button" class="term-link" data-guide-term="${type === 'traffic' ? 'throughput' : type}"
        title="${t('guideLookUp', { term: nodeName(id) })}">${escapeHtml(nodeName(id))}</button></h3>
      <p>${escapeHtml(id)}</p>
    </div></div>
    <p class="brief-copy">${t(type + 'Desc')}</p>
    <dl class="inspect-data">
      ${metricLine('budget', 'node-cost', '$' + model.cost)}
      ${type === 'traffic' ? '' : metricLine('capacity', 'node-capacity', format(model.rate) + ' /s') +
        metricLine('used', 'node-used', '—') + metricLine('queue', 'node-queue', '—') + metricLine('dropped', 'node-dropped', '—')}
      ${type === 'replica' ? metricLine('lag', 'node-lag', config.lag + ' ms') : ''}
    </dl>
    <div id="node-issues"></div>${fields}${idOption}${links}
    <details class="inspect-group"><summary>${t('move')}</summary>
      <div class="direction">${['←', '↑', '↓', '→'].map((direction, index) =>
        `<button data-inspect="move" data-direction="${index}" aria-label="${t('move')} ${direction}" ${blocked ? 'disabled' : ''}>${direction}</button>`).join('')}</div></details>
    <div class="inspect-controls">
      ${type === 'traffic' ? '' : button('inject', 'inject', mode !== 'running') +
        button('remove', 'remove', blocked, 'class="danger"')}
    </div>`;
  updateConnectionButton();
  updateInspection(observation);
}

function updateConnectionButton() {
  const target = $('target');
  if (!target) return;
  const connect = $('inspection').querySelector('[data-inspect="connect"]');
  const { replaces } = connectionPlan(state().graph, selected, target.value);
  connect.dataset.replace = String(Boolean(replaces));
  connect.textContent = translate(replaces ? 'replaceRoute' : 'connect');
}

function updateInspection(observation) {
  if ($('brief-pressure')) {
    $('brief-pressure').innerHTML = observation.bottleneck
      ? `<p class="callout warning">${t('pressure', { node: nodeName(observation.bottleneck) })}</p>` : '';
  }
  if ($('node-issues')) {
    const health = observation.health[selected];
    if ($('node-used')) $('node-used').textContent = ratio(health?.utilization);
    if ($('node-queue')) $('node-queue').textContent = health?.queue ?? '—';
    if ($('node-dropped')) $('node-dropped').textContent = health?.dropped ?? '—';
    if ($('node-lag') && health?.lag) $('node-lag').textContent = health.lag + ' ms';
    const issue = observation.graphCheck.issues.find((entry) => entry.id === selected);
    const message = issue ? t(issue.code, { node: nodeName(selected) }) : health?.down ? t('offline') :
      observation.graphCheck.unused.includes(selected) ? t('unused') : '';
    const value = message ? `<p class="callout warning">${message}</p>` : '';
    if ($('node-issues').innerHTML !== value) $('node-issues').innerHTML = value;
  }
}

function renderMetrics(observation = observe(state())) {
  const { clock, cost, metrics, logs, series } = observation;
  const { mode, variant, run } = state();
  const shift = run.shift;
  const clockText = ('0' + clock.toFixed(1)).slice(-4);
  $('clock').textContent = '00:' + clockText;
  const phase = mode === 'running' ? workloadAt(Math.max(0, state().run.tick - 1), variant).label : mode;
  $('phase').dataset.phase = phase;
  $('phase').textContent = translate(phase);
  $('budget-label').textContent = translate(shift ? 'shiftFuel' : 'budget');
  $('budget-target').textContent = translate(shift ? 'shiftFuelTarget' : 'budgetTarget');
  $('availability-target').textContent = translate(shift ? 'shiftTarget' : 'availabilityTarget');
  $('budget').textContent = shift ? (shift.fuel / 10).toFixed(1) + ' s' : '$' + format(cost);
  $('availability').textContent = ratio(metrics.successRate);
  $('latency').textContent = metrics.p95 == null ? '—' : metrics.p95 + ' ms';
  const sample = series.at(-1);
  $('throughput').textContent = sample?.seconds ? format(sample.completed / sample.seconds) + ' /s' : '—';
  $('demand').textContent = sample?.seconds ? translate('demand', { n: format(sample.demand / sample.seconds) }) : translate('noDemand');
  for (const [id, meets] of [
    ['budget', shift ? shift.fuel >= onCall.bonusFuel : cost <= mission.budget],
    ['availability', metrics.successRate == null ? null : metrics.successRate >= (shift ? onCall.minSuccess : mission.minSuccess)],
    ['latency', metrics.p95 == null ? null : metrics.p95 <= mission.maxP95],
  ]) $(id).parentElement.dataset.limit = meets === null ? '' : meets ? 'ok' : 'warn';
  $('chart-body').hidden = metric === 'logs';
  $('events').hidden = metric !== 'logs';
  if (metric === 'logs') $('events').innerHTML = logs.length ? [...logs].reverse().map((entry) =>
    `<div class="event"><time>${(entry.tick / 10).toFixed(1)} s</time><span>${t(entry.code, { node: nodeName(entry.id) })}</span></div>`).join('')
    : t('noEvents');
  else drawChart(metric, observation, translate, format, shift ? [onCall.peakStart, onCall.peakEnd] : undefined);
  if (shift) updateShiftPanel(state(), translate, nodeName);
  else updateInspection(observation);
  board.updateHealth();
}

function showResult(result) {
  const panel = $('results');
  if (result.variant === onCall.variant) {
    panel.innerHTML = shiftReport(result, t, format, ratio, nodeName, save.history.shiftBest);
    if (!panel.open) panel.showModal();
    return;
  }
  const { passed, metrics, checks, score, pressure, collisions, staleReads, graphCheck } = result;
  const issue = graphCheck.issues[0];
  const partner = result.variant === 'partner-import';
  const nextMission = passed && result.variant === 'launch';
  const hint = !checks.unique ? 'debriefIds' : !checks.fresh ? 'debriefLag' : passed ?
    (partner ? 'partnerCleared' : 'debriefWin') : checks.creates === false ? 'partnerDebrief' : 'debriefFail';
  panel.innerHTML = `
    <span class="result-kicker">${t('testWindow')}</span>
    <h2 id="result-title">${t(passed ? 'pass' : 'fail')}</h2>
    <p data-ga-cause>${t(hint)}</p>
    ${issue ? `<p class="callout warning">${t(issue.code, { node: nodeName(issue.id) })}</p>` :
      pressure.length ? `<p class="callout warning">${t('pressureResult', { node: nodeName(pressure[0][0]) })}</p>` : ''}
    <p class="result-stats">${t('score', { n: score })} · $${metrics.monthlyCost} · ${ratio(metrics.successRate)} · ${
      metrics.p95 == null ? '—' : metrics.p95 + ' ms'}</p>
    <p class="result-stats">${t('resultCounts', { attempted: format(metrics.attempted), completed: format(metrics.completed), errors: format(metrics.errors) })}</p>
    ${partner ? `<p class="result-stats">${t('writeCounts', { completed: format(metrics.creates), attempted: format(metrics.createAttempts),
      success: ratio(metrics.createSuccess), redirects: ratio(metrics.redirectSuccess) })}</p>` : ''}
    <p class="result-stats">${t('integrityCounts', { duplicates: format(collisions), stale: format(staleReads) })}</p>
    <ul class="result-checks">${Object.entries(checks).map(([key, value]) =>
      `<li data-passed="${value}"><span>${t(value ? 'passed' : 'failed')}</span> · ${t('check' + key[0].toUpperCase() + key.slice(1))}</li>`).join('')}</ul>
    <label class="reflect">${t('reflection')}<textarea id="reflection" maxlength="1000" placeholder="${t('reflectionHint')}">${escapeHtml(save.history.reflection)}</textarea></label>
    <div class="result-controls">
      ${nextMission ? `<button class="primary" data-result="next" autofocus>${t('nextMission')}</button>` : ''}
      <button ${nextMission ? '' : 'class="primary" autofocus'} data-result="revise" data-ga-ui="restart">${t('revise')}</button>
      <button data-result="fresh">${t('restartFresh')}</button>
      <button data-result="note">${t('keepReflection')}</button>
      <button type="button" data-guide-open="hints">${t('guideHints')}</button>
    </div>`;
  if (!panel.open) panel.showModal();
}

function retry(keep) {
  selected = null;
  linking = null;
  dispatch({ type: 'retry', keep });
  $('start').focus();
}

$('start').addEventListener('click', () => dispatch({ type: state().mode === 'running' ? 'pause' : 'start' }));
$('advance').addEventListener('click', () => kernel.api.step('advance'));
$('submit').addEventListener('click', () => dispatch({ type: 'submit' }));
$('restart').addEventListener('click', () => retry(true));
$('shift-entry').addEventListener('click', () => {
  if (state().run.shift) leaveShift();
  else startShift(onCall.seed);
});
$('brief').addEventListener('click', () => selectNode(null));
$('cancel-link').addEventListener('click', () => { linking = null; render(); });
$('palette').addEventListener('click', (event) => {
  const component = event.target.closest('[data-add]')?.dataset.add;
  if (component) dispatch({ type: 'add', component });
});
$('inspection').addEventListener('click', (event) => {
  const button = event.target.closest('[data-inspect]');
  if (!button) return;
  const { inspect, from, to, direction } = button.dataset;
  if (inspect === 'reserve') dispatch({ type: 'reserve', target: button.dataset.reserve });
  if (inspect === 'connect' && dispatch({
    type: 'connect', from: selected, to: $('target').value, replace: button.dataset.replace === 'true',
  })) {
    if ($('target')) $('target').focus();
    else board.focus(selected);
  }
  if (inspect === 'pick') { linking = selected; render(); }
  if (inspect === 'disconnect') dispatch({ type: 'disconnect', from, to });
  if (inspect === 'remove' || inspect === 'inject') dispatch({ type: inspect, id: selected });
  if (inspect === 'seed') setScenario((state().seed + 1) >>> 0 || 1, state().variant);
  if (inspect === 'move') {
    const node = state().graph.nodes.find(({ id }) => id === selected);
    const [dx, dy] = [[-4, 0], [0, -5], [0, 5], [4, 0]][Number(direction)];
    dispatch({ type: 'move', id: selected, x: node.x + dx, y: node.y + dy });
  }
});
$('inspection').addEventListener('change', (event) => {
  const target = event.target;
  if (target.id === 'target') updateConnectionButton();
  if (target.id === 'variant') setScenario(state().seed, target.value);
  if (target.id === 'id-scheme') dispatch({ type: 'idScheme', value: target.value });
  const key = target.dataset.config;
  if (key) dispatch({ type: 'configure', id: selected, key, value: ['ttl', 'lag', 'entries'].includes(key) ? Number(target.value) : target.value });
});

function setScenario(seed, variant) {
  resetWithGraph(seed, state().run.shift ? save.graph : state().graph, variant);
  persist();
}

function startShift(seed) {
  selected = null;
  linking = null;
  resetWithGraph(seed, save.graph, onCall.variant);
  $('start').focus();
}

function leaveShift() {
  selected = null;
  linking = null;
  if (url.searchParams.get('mode') === onCall.variant) {
    url.searchParams.delete('mode');
    history.replaceState(null, '', url);
  }
  resetWithGraph(save.seed, save.graph, save.variant);
  $('start').focus();
}

function enterMission(variant) {
  if (!missionUnlocked(variant, save.history.cleared)) return;
  const entry = campaign.find((item) => item.variant === variant);
  selected = null;
  linking = null;
  setScenario(entry.definition.seed, variant);
  $('start').focus();
}

$('campaign').addEventListener('click', () => {
  const current = state().variant === 'write-surge' ? 'launch' : state().variant;
  $('campaign-missions').innerHTML = campaign.map(({ variant }, index) => {
    const unlocked = missionUnlocked(variant, save.history.cleared);
    const status = save.history.cleared.includes(variant) ? 'missionCleared' : unlocked ? 'missionOpen' : 'missionLocked';
    return `<button type="button" data-campaign-mission="${variant}" ${unlocked ? '' : 'disabled'}>
      <span class="chapter">0${index + 1}</span> <strong>${t(campaignTitle(variant))}</strong>
      <span class="mission-status">${t(variant === current ? 'missionCurrent' : status)}</span>
    </button>`;
  }).join('');
  $('campaign-dialog').showModal();
});
$('close-campaign').addEventListener('click', () => $('campaign-dialog').close());
$('campaign-missions').addEventListener('click', (event) => {
  const variant = event.target.closest('[data-campaign-mission]')?.dataset.campaignMission;
  if (!variant) return;
  $('campaign-dialog').close();
  enterMission(variant);
});

function resetWithGraph(seed, graph, variant) {
  nextReset = { graph, variant };
  try { kernel.api.reset(seed); } finally { nextReset = undefined; }
}

function updateMetricTabs() {
  $('metric-tabs').querySelectorAll('button').forEach((item) => {
    const active = item.dataset.metric === metric;
    item.classList.toggle('active', active);
    item.setAttribute('aria-pressed', active);
  });
}

$('metric-tabs').addEventListener('click', (event) => {
  metric = event.target.closest('[data-metric]')?.dataset.metric ?? metric;
  updateMetricTabs();
  renderMetrics();
});
$('locale').addEventListener('click', () => {
  language = language === 'en' ? 'zh-HK' : 'en';
  applyLanguage();
  persist();
  render();
});
$('results').addEventListener('cancel', (event) => {
  event.preventDefault();
  if (state().run.shift) retry(true);
  else dispatch({ type: 'revise' });
});
$('results').addEventListener('click', (event) => {
  const choice = event.target.closest('[data-result]')?.dataset.result;
  if (!choice) return;
  if (state().run.shift) {
    if (choice === 'next-shift') startShift((state().seed + 1) >>> 0 || onCall.seed);
    if (choice === 'retry-shift') retry(true);
    if (choice === 'leave-shift') leaveShift();
    return;
  }
  if (choice === 'fresh' && !confirm(translate('confirmRetry'))) return;
  save.history.reflection = $('reflection').value.slice(0, 1000);
  persist();
  if (choice === 'note') announce(translate('reflectSaved'));
  else if (choice === 'next') enterMission('partner-import');
  else if (choice === 'revise') dispatch({ type: 'revise' });
  else retry(false);
});
$('saves').addEventListener('click', () => { $('save-feedback').textContent = ''; $('save-dialog').showModal(); });
$('close-saves').addEventListener('click', () => $('save-dialog').close());
$('export').addEventListener('click', () => {
  persist();
  const uri = URL.createObjectURL(new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = uri;
  link.download = 'system-design-tycoon.save.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(uri), 500);
});
$('import').labels[0].addEventListener('keydown', (event) => {
  if (['Enter', ' '].includes(event.key)) { event.preventDefault(); $('import').click(); }
});
$('import').addEventListener('change', async (event) => {
  const input = event.target;
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  let imported;
  try { if (file.size <= saveSizeLimit) imported = parseSave(await file.text()); } catch { /* report invalid below */ }
  if (!imported) { $('save-feedback').textContent = translate('saveInvalid'); return; }
  resetFromSave(imported);
  $('save-feedback').textContent = translate('saveImported');
});
$('reset-save').addEventListener('click', () => {
  if (!confirm(translate('confirmReset'))) return;
  resetFromSave({ ...newSave(), locale: language });
  $('save-feedback').textContent = translate('saveReset');
});
function resetFromSave(data) {
  save = data;
  language = data.locale;
  selected = null;
  linking = null;
  applyLanguage();
  resetWithGraph(data.seed, data.graph, data.variant);
  persist();
}

window.__GA__ = kernel.api;
kernel.on((event, action) => {
  if (event === 'step' && action.id.startsWith('add-')) {
    selected = state().graph.nodes.filter((node) => node.type === action.id.slice(4)).at(-1)?.id ?? null;
    persist();
  }
  if (event === 'step' && state().result) rememberResult();
  render();
});
applyLanguage();
if (url.searchParams.get('mode') === onCall.variant) startShift(forcedSeed || onCall.seed);
else kernel.api.reset(forcedSeed || save.seed);
if (loaded.error) announce(translate(loaded.error));
new ResizeObserver(() => renderMetrics()).observe($('chart-body'));
let last = performance.now();
let remainder = 0;
function frame(now) {
  const running = state().mode === 'running';
  if (running && !fast) {
    remainder += Math.min(250, now - last) * Number($('speed').value);
    if (remainder >= mission.tickMs) {
      const count = Math.floor(remainder / mission.tickMs);
      remainder -= count * mission.tickMs;
      tick(state(), count);
      if (state().mode === 'running') renderMetrics();
      else {
        if (state().result) rememberResult();
        render();
      }
    }
  } else remainder = 0;
  last = now;
  board.draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
