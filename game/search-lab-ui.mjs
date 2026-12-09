import { icons, refreshTurns, searchCases, searchModes, searchReport, searchStep, startSearch } from './core/search-lab.mjs';

export function connectSearchLab({ body, t, choice, solved, record, returnButton }) {
  let id = 'depot';
  let state = startSearch(searchCases[id]);

  function render() {
    const { history, scenario, mode, interval, documents, pending } = state;
    const report = searchReport(state);
    const last = history.at(-1);
    const [updates, term] = scenario.waves[history.length] ?? [];
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="search-case">${Object.keys(searchCases).map((key) => choice(key, t('search_' + key) + solved('search-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="arcade-row"><label class="inspect-field">${t('searchMethod')}<select id="search-method" ${history.length ? 'disabled' : ''}>
      ${searchModes.map((key) => choice(key, t('searchMethod_' + key), mode)).join('')}</select></label>
      <label class="inspect-field">${t('searchRefresh')}<select id="search-refresh" ${history.length || mode === 'scan' ? 'disabled' : ''}>
      ${refreshTurns.map((turns) => choice(turns, t('searchTurns', { n: turns }), interval)).join('')}</select></label></div>
    <ul class="search-wall" aria-label="${t('searchDocs')}">${documents.map((value, index) => `<li data-hit="${last?.matches.includes(index) ?? false}"
      data-stale="${last?.stale.has(index) ?? false}" data-pending="${pending.has(index)}" data-doc="${index}">
      <span aria-hidden="true">${icons[value]}</span><b>${t('searchTerm_' + value)}</b></li>`).join('')}</ul>
    <div class="index-meters">${['latency', 'writes', 'stale'].map((key) => `<div data-over="${report[key] > scenario[key]}">
      <span>${t('searchMetric_' + key)}</span><strong>${report[key]} / ${scenario[key]}</strong></div>`).join('')}</div>
    <div aria-live="polite">${last ? `<p>${t('searchLast', { term: t('searchTerm_' + last.term), n: last.matches.length, misses: last.stale.size })}</p>` : ''}
      ${updates ? `<strong>${t('searchNext', { term: t('searchTerm_' + term), updates: updates.length })}</strong>` : ''}</div>
    ${report.done ? `<p role="status" class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'searchPassed' : 'searchMissed')}</p>` : ''}
    <div class="result-controls">${report.done ? '' : `<button type="button" class="primary" data-search-action="step">${t('searchStep')}</button>`}
      ${history.length ? `<button type="button" data-search-action="reset">${t('searchReset')}</button>` : ''}</div>
    <details class="inspect-group"><summary>${t('searchRules')}</summary><p>${t('searchRulesBody')}</p></details>`;
  }

  body.addEventListener('click', ({ target }) => {
    const action = target.closest('[data-search-action]')?.dataset.searchAction;
    if (action === 'step') {
      searchStep(state);
      if (searchReport(state).passed) record('search-' + id);
    } else if (action === 'reset') state = startSearch(searchCases[id], state.mode, state.interval);
    else return;
    render();
    body.querySelector('[data-search-action="step"], [data-search-action="reset"]')?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    if (target.id === 'search-case') {
      id = target.value;
      state = startSearch(searchCases[id]);
    } else if (target.id === 'search-method') state = startSearch(searchCases[id], target.value, state.interval);
    else if (target.id === 'search-refresh') state = startSearch(searchCases[id], state.mode, Number(target.value));
    else return;
    render();
    body.querySelector('#' + target.id)?.focus();
  });
  return render;
}
