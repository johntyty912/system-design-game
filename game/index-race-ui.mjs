import { indexFields, indexReport, indexScenarios, indexStep, startIndexRace } from './core/index-race.mjs';

export function connectIndexRace({ body, t, choice, solved, record, returnButton }) {
  let id = 'receipts';
  let state = startIndexRace(indexScenarios[id], []);

  function render() {
    const summary = indexReport(state);
    const { history, indexes, rows, scenario } = state;
    const prev = history.at(-1);
    const next = scenario.jobs[history.length];
    const preview = prev ?? next;
    const shownField = preview?.field;
    const sorted = shownField && indexes.includes(shownField);
    const displayed = sorted ? rows.slice().sort((a, b) => a[shownField] - b[shownField] || a.order - b.order) : rows;
    const positions = new Map();
    prev?.scanned.forEach((order, index) => { if (!positions.has(order)) positions.set(order, index); });
    const hits = new Set(prev?.matches);
    const noIndex = summary.done && startIndexRace(scenario, []);
    if (noIndex) for (const _job of scenario.jobs) indexStep(noIndex);
    body.innerHTML = `<div class="arcade-row">
      <label class="inspect-field">${t('arcadeScenario')}<select id="index-case">${Object.keys(indexScenarios).map((key) =>
        choice(key, t('index_' + key) + solved('index-' + key), id)).join('')}</select></label>${returnButton()}
    </div>
    <div class="index-controls" role="group" aria-label="${t('indexToggle')}">${indexFields.map((field) => `
      <button type="button" data-index-toggle="${field}" aria-pressed="${indexes.includes(field)}" ${history.length ? 'disabled' : ''}>
        <span aria-hidden="true">${field === 'order' ? '#' : '◈'}</span>${t('indexOn_' + field)}
      </button>`).join('')}</div>
    <div class="index-meters" aria-label="${t('indexLimits')}">${Object.entries(scenario.limits).map(([key, limit]) => `
      <div data-over="${!summary.checks[key]}"><span>${t('indexMeter_' + key)}</span><strong>${summary[key]} / ${limit}</strong>
        <span class="arcade-meter" aria-hidden="true"><span style="width:${Math.min(100, summary[key] / limit * 100)}%"></span></span></div>`).join('')}</div>
    <ul class="index-floor" aria-label="${t(sorted ? 'indexSorted_' + shownField : 'indexTable')}">${displayed.map(({ order, customer }) => `
      <li aria-label="${t('indexTile', { order, customer })}" data-index-row="${order}" data-probe="${positions.has(order)}" data-hit="${hits.has(order)}"
        style="--visit:${(positions.get(order) ?? 0) * 26}ms"><strong>${order}</strong><span data-customer="${customer}">◈ ${customer}</span></li>`).join('')}</ul>
    <div class="index-next" aria-live="polite">
      ${prev && !prev.insert ? `<p>${t(prev.indexed ? 'indexUsed' : 'indexScan', { probes: prev.reads, hits: hits.size })}</p>` : ''}
      ${prev?.insert ? `<p>${t('indexWrote', { n: prev.writes })}</p>` : ''}
      ${next ? `<strong>${t(next.insert ? 'indexInsertNext' : 'indexReadNext_' + next.field, { key: next.key ?? next.insert.order })}</strong>` : ''}
    </div>
    ${summary.done ? `<div role="status"><strong class="${summary.passed ? 'lab-cleared' : 'lab-missed'}">${t(summary.passed ? 'indexPassed' : 'indexMissed')}</strong>
      <p>${t('indexCompare', { indexed: summary.reads, plain: indexReport(noIndex).reads })}</p></div>` : ''}
    <div class="result-controls">
      ${summary.done ? '' : `<button type="button" class="primary" data-index-action="step">${t('indexRun')}</button>`}
      ${history.length ? `<button type="button" data-index-action="reset">${t('indexReset')}</button>` : ''}
    </div>
    <details class="inspect-group"><summary>${t('indexRules')}</summary><p>${t('indexRulesBody')}</p></details>`;
  }

  body.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { indexAction, indexToggle } = button.dataset;
    if (indexToggle) {
      if (state.history.length) return;
      const fields = state.indexes.includes(indexToggle) ? state.indexes.filter((field) => field !== indexToggle) : [...state.indexes, indexToggle];
      state = startIndexRace(indexScenarios[id], fields);
    } else if (indexAction === 'step') {
      indexStep(state);
      if (indexReport(state).passed) record('index-' + id);
    } else if (indexAction === 'reset') state = startIndexRace(indexScenarios[id], state.indexes);
    else return;
    render();
    const target = indexToggle ? `[data-index-toggle="${indexToggle}"]` : '[data-index-action="step"], [data-index-action="reset"]';
    body.querySelector(target)?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    if (target.id !== 'index-case') return;
    id = target.value;
    state = startIndexRace(indexScenarios[id], []);
    render();
    body.querySelector('#index-case').focus();
  });
  return render;
}
