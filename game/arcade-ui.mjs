import { archivePuzzles, bytesPerRecord, diskShop, gradePacking, quotaDepths, quotaRates, quotaReport, quotaShifts,
  quotaStep, startQuota } from './core/arcade.mjs';
import { connectHashRing } from './hash-ring-ui.mjs';
import { connectIndexRace } from './index-race-ui.mjs';
import { connectJobBelt } from './job-belt-ui.mjs';
import { connectBridge } from './bridge-ui.mjs';
import { connectSeatRush } from './seat-rush-ui.mjs';
import { connectFreight } from './freight-ui.mjs';
import { connectChunkSync } from './chunk-sync-ui.mjs';
import { connectSearchLab } from './search-lab-ui.mjs';
import { connectLinkContract } from './link-contract-ui.mjs';
import { connectCityGrid } from './city-grid-ui.mjs';
import { connectScoreboard } from './scoreboard-ui.mjs';

export function connectArcade({ t, format, pause, launch }) {
  const modal = document.getElementById('arcade-dialog');
  const body = document.getElementById('arcade-body');
  const storageKey = 'system-design-tycoon.arcade';
  const completed = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) saved.forEach((id) => { if (typeof id === 'string') completed.add(id); });
  } catch { /* Progress is optional. */ }
  let view = 'menu';
  let puzzle;
  let assignment;
  let disks;
  let checked = false;
  let shift;
  let quota;
  let scope = 'shared';
  let rate = 4;
  let depth = 4;

  const titles = { menu: 'arcadeTitle', archive: 'packingTitle', quota: 'quotaTitle', ring: 'ringTitle', index: 'indexTitle',
    belt: 'beltTitle', bridge: 'bridgeTitle', seats: 'seatsTitle', freight: 'freightTitle', sync: 'syncTitle', search: 'searchTitle',
    contract: 'contractTitle', city: 'cityTitle', score: 'scoreboardTitle' };
  const choice = (value, label, current) => `<option value="${value}"${value === current ? ' selected' : ''}>${label}</option>`;
  const gameTile = (id, title, skill) => `<button type="button" class="arcade-tile" data-arcade-view="${id}">
    <span class="arcade-cover" aria-hidden="true"></span><span class="arcade-tile-caption">
    <span class="arcade-skill">${t(skill)}</span><strong>${t(title)}</strong></span><span class="tile-enter" aria-hidden="true">↗</span></button>`;
  const solved = (id) => completed.has(id) ? ` · ${t('missionCleared')}` : '';
  const returnButton = () => `<button type="button" data-arcade-view="menu" class="quiet">${t('arcadeBack')}</button>`;
  const labApi = { body, t, choice, solved, record, returnButton };
  const renderRing = connectHashRing(labApi);
  const renderIndex = connectIndexRace(labApi);
  const renderBelt = connectJobBelt(labApi);
  const renderBridge = connectBridge(labApi);
  const renderSeats = connectSeatRush(labApi);
  const renderFreight = connectFreight(labApi);
  const renderSync = connectChunkSync(labApi);
  const renderSearch = connectSearchLab(labApi);
  const renderContract = connectLinkContract(labApi);
  const renderCity = connectCityGrid(labApi);
  const renderScore = connectScoreboard(labApi);

  function record(id) {
    if (completed.has(id)) return;
    completed.add(id);
    try { localStorage.setItem(storageKey, JSON.stringify([...completed])); } catch { /* Keep progress during this session. */ }
  }

  function beginPacking(id) {
    puzzle = id;
    assignment = Array(archivePuzzles[id].daily.length).fill(-1);
    disks = [32, 32];
    checked = false;
  }

  function renderPacking() {
    const level = archivePuzzles[puzzle];
    const result = gradePacking(level, assignment, disks);
    if (checked && result.passed) record('archive-' + puzzle);
    body.innerHTML = `<div class="arcade-row">
        <label class="inspect-field">${t('arcadeScenario')} <select id="packing-case">${Object.keys(archivePuzzles).map((id) =>
          choice(id, t('packing_' + id) + solved('archive-' + id), puzzle)).join('')}</select></label>${returnButton()}
      </div>
      <ul class="arcade-goals"><li>${t('packingDays', { days: level.days })}</li><li>${t('packingBytes', { bytes: format(bytesPerRecord) })}</li>
        ${level.separate ? `<li>${t('packingRule')}</li>` : ''}</ul>
      <div class="packing-crates" aria-label="${t('packingCrates')}">${level.daily.map((daily, index) => `
        <article class="packing-crate" data-crate="${index}">
          <strong>${t('packingGroup', { id: 'ABCD'[index] })}</strong><span>${t('packingDaily', { count: format(daily) })}</span>
          <div class="packing-controls" role="group" aria-label="${t('packingGroup', { id: 'ABCD'[index] })}">${disks.map((_, lane) =>
            `<button type="button" data-pack="${index}" data-lane="${lane}" aria-pressed="${assignment[index] === lane}">${t('packingRack', { id: lane + 1 })}</button>`).join('')}</div>
        </article>`).join('')}
      </div>
      <div class="packing-racks">${disks.map((size, lane) => {
        const used = result.loads[lane];
        const cargo = assignment.map((target, index) => target === lane ? 'ABCD'[index] : '').filter(Boolean).join(' + ');
        return `<section class="packing-rack" data-full="${used > size}">
          <label class="inspect-field">${t('packingRack', { id: lane + 1 })} <select data-disk-buy="${lane}">${Object.entries(diskShop).map(([capacity, price]) =>
            choice(Number(capacity), capacity === '0' ? t('packingEmpty') : `${capacity} GB · $${price}`, size)).join('')}</select></label>
          <span class="arcade-meter" aria-hidden="true"><span style="width:${size ? Math.min(100, 100 * used / size) : used ? 100 : 0}%"></span></span>
          <p>${t('packingUsed', { used: +used.toFixed(2), size })}${cargo ? ` · ${cargo}` : ''}</p>
        </section>`;
      }).join('')}</div>
      <div class="arcade-row"><span>${t('packingSpend', { cost: result.cost, budget: level.budget })}</span>
        <button type="button" class="primary" data-arcade-action="grade-packing">${t('packingShip')}</button></div>
      ${checked ? `<div role="status" class="callout ${result.passed ? '' : 'warning'}">
        <strong>${t(result.passed ? 'packingPassed' : 'packingRetry')}</strong>
        <ul class="result-checks">${Object.entries(result.checks).map(([key, value]) => `<li data-passed="${value}">
          <span>${t(value ? 'passed' : 'failed')}</span> · ${t(key)}</li>`).join('')}</ul>
      </div>` : ''}`;
  }

  function beginQuota(id) {
    shift = id;
    scope = 'shared';
    rate = 4;
    depth = 4;
    quota = startQuota(quotaShifts[id], scope);
  }

  function renderQuota() {
    const stage = quota.history.length;
    const { rounds, target } = quota.shift;
    const report = quotaReport(quota);
    if (report.passed) record('quota-' + shift);
    const [customers, partner, capacity] = rounds[stage] ?? [];
    const last = quota.history.at(-1);
    const rulesOpen = body.querySelector('[data-quota-rules]')?.open;
    body.innerHTML = `<div class="arcade-row">
        <label class="inspect-field">${t('arcadeScenario')}<select id="quota-case">${Object.keys(quotaShifts).map((id) =>
          choice(id, t('quota_' + id) + solved('quota-' + id), shift)).join('')}</select></label>${returnButton()}</div>
      <ul class="arcade-goals"><li>${t('quotaGoalCustomers')}</li><li>${t('quotaGoalPartner', { target })}</li><li>${t('quotaGoalOverload')}</li></ul>
      <details class="inspect-group" data-quota-rules ${rulesOpen ? 'open' : ''}><summary>${t('quotaRules')}</summary><p>${t('quotaRulesBody')}</p></details>
      ${report.done ? `<div class="callout ${report.passed ? '' : 'warning'}" role="status"><strong>${t(report.passed ? 'quotaPassed' : 'quotaFailed')}</strong></div>` : `
        <div class="quota-board"><h3>${t('quotaRound', { n: stage + 1, total: rounds.length })}</h3>
          <div class="quota-lanes">${[['quotaCustomers', customers], ['quotaPartner', partner], ['quotaCapacity', capacity]].map(([label, n]) =>
            `<div class="quota-lane" data-lane-kind="${label}"><span>${t(label)}</span><strong>${n}</strong>
              <div class="quota-signal" aria-hidden="true">${Array.from({ length: 13 }, (_, i) =>
                `<span${i < n ? ' data-lit' : ''}></span>`).join('')}</div></div>`).join('')}</div>
          <p>${t('quotaCredits', { n: quota.credits[scope === 'shared' ? 'shared' : 'partner'] ?? 0 })}</p>
        </div>
        <div class="quota-options">
          <label class="inspect-field">${t('quotaScope')}<select id="quota-scope" ${stage ? 'disabled' : ''}>
            ${choice('shared', t('quotaShared'), scope)}${choice('client', t('quotaClient'), scope)}</select></label>
          <label class="inspect-field">${t('quotaRate')}<select id="quota-rate">${quotaRates.map((x) => choice(x, `${x} /s`, rate)).join('')}</select></label>
          <label class="inspect-field">${t('quotaDepth')}<select id="quota-depth">${quotaDepths.map((x) => choice(x, x, depth)).join('')}</select></label>
        </div>`}
      ${last ? `<p class="callout ${last.overload || last.customers !== last.customersServed ? 'warning' : ''}" role="status">${t('quotaLast', last)}</p>` : ''}
      <p class="result-stats">${t('quotaTotals', { ...report, target })}</p>
      ${report.done ? `<details class="inspect-group"><summary>${t('quotaHistory')}</summary><ol class="incident-evidence">${
        quota.history.map((wave) => `<li>${t('quotaWaveReport', wave)}</li>`).join('')}</ol></details>` : ''}
      <div class="result-controls">
        ${report.done ? '' : `<button type="button" class="primary" data-arcade-action="quota-step">${t('quotaSend')}</button>`}
        <button type="button" data-arcade-action="quota-reset">${t('quotaRestart')}</button>
      </div>`;
  }

  function render() {
    document.getElementById('arcade-title').innerHTML = t(titles[view]);
    modal.dataset.arcadeView = view;
    if (view === 'archive') renderPacking();
    else if (view === 'quota') renderQuota();
    else if (view === 'ring') renderRing();
    else if (view === 'index') renderIndex();
    else if (view === 'belt') renderBelt();
    else if (view === 'bridge') renderBridge();
    else if (view === 'seats') renderSeats();
    else if (view === 'freight') renderFreight();
    else if (view === 'sync') renderSync();
    else if (view === 'search') renderSearch();
    else if (view === 'contract') renderContract();
    else if (view === 'city') renderCity();
    else if (view === 'score') renderScore();
    else body.innerHTML = `<img class="arcade-hero" src="./assets/training-floor.webp" alt="" width="1440" height="480">
      <div class="arcade-grid">
        ${gameTile('archive', 'packingTitle', 'retentionSkill')}
        ${gameTile('quota', 'quotaTitle', 'quotaSkill')}
        ${gameTile('ring', 'ringTitle', 'ringSkill')}
        ${gameTile('index', 'indexTitle', 'indexSkill')}
        ${gameTile('belt', 'beltTitle', 'beltSkill')}
        ${gameTile('bridge', 'bridgeTitle', 'bridgeSkill')}
        ${gameTile('seats', 'seatsTitle', 'seatsSkill')}
        ${gameTile('freight', 'freightTitle', 'freightSkill')}
        ${gameTile('sync', 'syncTitle', 'syncSkill')}
        ${gameTile('search', 'searchTitle', 'searchSkill')}
        ${gameTile('contract', 'contractTitle', 'contractSkill')}
        ${gameTile('city', 'cityTitle', 'citySkill')}
        ${gameTile('score', 'scoreboardTitle', 'scoreSkill')}
      </div>
      <div class="arcade-modes">${[['on-call', 'shiftTitle', '◷'], ['incident', 'incidentTitle', '⌁'],
        ['interview', 'interviewTitle', '◈'], ['sandbox', 'sandboxTitle', '⛭']].map(([id, label, icon]) =>
        `<button type="button" data-arcade-view="${id}"><span aria-hidden="true">${icon}</span>${t(label)}</button>`).join('')}</div>`;
  }

  function open(start = 'menu') {
    if (!Object.hasOwn(titles, start)) return;
    pause();
    view = start;
    if (view === 'archive') beginPacking('pilot');
    if (view === 'quota') beginQuota('rush');
    render();
    modal.showModal();
  }

  document.getElementById('arcade-entry').addEventListener('click', () => open());
  document.getElementById('close-arcade').addEventListener('click', () => modal.close());
  body.addEventListener('click', (event) => {
    const control = event.target.closest('button');
    if (!control) return;
    const { arcadeView, arcadeAction, pack, lane } = control.dataset;
    if (!arcadeView && !arcadeAction && pack === undefined) return;
    if (arcadeView) {
      if (!Object.hasOwn(titles, arcadeView)) {
        modal.close();
        launch(arcadeView);
        return;
      }
      view = arcadeView;
      if (view === 'archive' && !puzzle) beginPacking('pilot');
      if (view === 'quota' && !shift) beginQuota('rush');
      render();
      body.querySelector('select, button')?.focus();
      return;
    }
    if (pack !== undefined) {
      assignment[Number(pack)] = assignment[Number(pack)] === Number(lane) ? -1 : Number(lane);
      checked = false;
    }
    if (arcadeAction === 'grade-packing') checked = true;
    if (arcadeAction === 'quota-step') quotaStep(quota, rate, depth);
    if (arcadeAction === 'quota-reset') beginQuota(shift);
    render();
    const matching = pack !== undefined ? `[data-pack="${pack}"][data-lane="${lane}"]` : `[data-arcade-action="${arcadeAction}"]`;
    (body.querySelector(matching) ?? body.querySelector('[data-arcade-action="quota-reset"]'))?.focus();
  });
  body.addEventListener('change', (event) => {
    const { id, value, dataset } = event.target;
    if (view !== 'archive' && view !== 'quota') return;
    if (id === 'packing-case') beginPacking(value);
    if (id === 'quota-case') beginQuota(value);
    if (id === 'quota-rate') rate = Number(value);
    if (id === 'quota-depth') depth = Number(value);
    if (id === 'quota-scope') {
      scope = value;
      quota = startQuota(quotaShifts[shift], scope);
    }
    if (dataset.diskBuy !== undefined) {
      disks[Number(dataset.diskBuy)] = Number(value);
      checked = false;
    }
    render();
    (id ? document.getElementById(id) : body.querySelector(`[data-disk-buy="${dataset.diskBuy}"]`))?.focus();
  });

  return open;
}
