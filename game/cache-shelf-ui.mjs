import { shelfCases, shelfReport, shelfStep, startShelf } from './core/cache-shelf.mjs';

const defaults = { slots: 3, ttl: 4, policy: 'fifo' };

export function connectCacheShelf({ body, t, choice, solved, record, returnButton }) {
  let id = 'catalogue';
  let state = startShelf(shelfCases[id], defaults);

  function render() {
    const report = shelfReport(state);
    const { history, scenario, settings, items } = state;
    const last = history.at(-1);
    const stored = [...items];
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="shelf-case">${Object.keys(shelfCases).map((key) => choice(key, t('shelf_' + key) + solved('shelf-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="city-knobs">${Object.entries({ slots: [2,3,4,5], ttl: [2,4,8], policy: ['fifo','lru'] }).map(([key, options]) => `
      <label class="inspect-field">${t('shelfSetting_' + key)}<select data-shelf-setting="${key}" ${history.length ? 'disabled' : ''}>
       ${options.map((value) => choice(value, typeof value === 'string' ? value.toUpperCase() : value, settings[key])).join('')}</select></label>`).join('')}</div>
    <div class="shelf-bank" aria-label="${t('shelfItems')}">${Array.from({ length: settings.slots }, (_, i) => {
      const [key, item] = stored[i] ?? [];
      return `<div data-lit="${key === last?.key && !!key}"><b>${key ?? '·'}</b><small>${item ? t('shelfRemaining', { n: item.expires - history.length + 1 }) : '—'}</small></div>`;
    }).join('')}</div>
    <div class="shelf-stream" aria-label="${t('shelfRequests')}">${[...scenario.keys].map((key, index) =>
      `<span data-state="${history[index] ? history[index].hit ? 'hit' : 'miss' : index === history.length ? 'next' : 'waiting'}">${key}</span>`).join('')}</div>
    <ul class="arcade-goals"><li>${t('shelfHits', { ...report, target: scenario.hits })}</li><li>${t('shelfLatency', { ...report, cap: scenario.delay })}</li>
      <li>${t('shelfRemoved', report)}</li><li>${t('shelfCap', { n: scenario.slots })}</li></ul>
    ${last ? `<p>${t(last.hit ? 'shelfHit' : 'shelfMiss', last)}${last.victim ? ` · ${t('shelfEvicted', last)}` : ''}</p>` : ''}
    ${report.done ? `<p role="status" class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'shelfPassed' : 'shelfMissed')}</p>` : ''}
    <div class="result-controls">${report.done ? '' : `<button type="button" class="primary" data-shelf-action="step">${t('shelfStep')}</button>
      <button type="button" data-shelf-action="drain">${t('streamFinish')}</button>`}
      ${history.length ? `<button type="button" data-shelf-action="reset">${t('shelfReset')}</button>` : ''}</div>
    <details class="inspect-group"><summary>${t('shelfRules')}</summary><p>${t('shelfRulesBody')}</p></details>`;
  }

  body.addEventListener('click', ({ target }) => {
    const action = target.closest('[data-shelf-action]')?.dataset.shelfAction;
    if (action === 'step') shelfStep(state);
    else if (action === 'drain') for (let i = state.history.length; i < state.scenario.keys.length; i += 1) shelfStep(state);
    else if (action === 'reset') state = startShelf(shelfCases[id], state.settings);
    else return;
    if (shelfReport(state).passed) record('shelf-' + id);
    render();
    body.querySelector('[data-shelf-action]')?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    const { shelfSetting } = target.dataset;
    if (target.id === 'shelf-case') {
      id = target.value;
      state = startShelf(shelfCases[id], defaults);
    } else if (shelfSetting) state = startShelf(shelfCases[id], { ...state.settings, [shelfSetting]: shelfSetting === 'policy' ? target.value : Number(target.value) });
    else return;
    render();
    body.querySelector(shelfSetting ? `[data-shelf-setting="${shelfSetting}"]` : '#' + target.id)?.focus();
  });
  return render;
}
