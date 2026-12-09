import { freightCosts, freightReport, freightShifts, freightStep, startFreight } from './core/freight.mjs';

export function connectFreight({ body, t, choice, solved, record, returnButton }) {
  let id = 'studio';
  let state = startFreight(freightShifts[id]);

  function render() {
    const { wave, shift, open } = state;
    const report = freightReport(state);
    const last = state.flights.at(-1);
    const [size, deadline, control] = shift.waves[wave] ?? [];
    const meter = (key, used, capacity) => `<div class="freight-meter"><span>${t(key)}</span><strong>${used}/${capacity}</strong>
      <span class="arcade-meter" aria-hidden="true"><span style="width:${used * 100 / capacity}%"></span></span></div>`;
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="freight-case">${Object.keys(freightShifts).map((key) => choice(key, t('freight_' + key) + solved('freight-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="freight-scene" aria-hidden="true"></div>
    <div class="freight-map" aria-label="${t('freightPaths')}">
      <div class="freight-end"><span aria-hidden="true">▣</span><strong>${t('freightClient')}</strong></div>
      <div class="freight-lanes"><div class="freight-lane" data-active="${(last?.proxy ?? 0) > 0}"><b>${t('freightViaApi')}</b><strong>${last?.proxy ?? 0} MB</strong></div>
        <div class="freight-lane" data-active="${(last?.direct ?? 0) > 0}"><b>${t('freightViaDirect')}</b><strong>${last?.direct ?? 0} MB</strong></div></div>
      <div class="freight-end"><span aria-hidden="true">▥</span><strong>${t('freightStore')}</strong></div>
    </div>
    <div class="index-meters">${meter('freightApiUsed', last?.apiUsed ?? 0, shift.appRate)}${meter('freightStoreUsed', last?.storeUsed ?? 0, shift.storeRate)}</div>
    <ul class="arcade-goals" aria-live="polite"><li>${t('freightCost', { ...report, budget: shift.budget })}</li><li>${t('freightTotalApi', report)}</li>
      <li>${t('freightLate', report)}</li></ul>
    ${open.length ? `<div class="freight-backlog" aria-label="${t('freightBacklog')}">${open.map((job) =>
      `<span>${t('freightQueued', { ...job, turns: job.deadline - wave })}</span>`).join('')}</div>` : ''}
    ${report.done ? `<p role="status" class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'freightPassed' : 'freightMissed')}</p>` :
      `<p><strong>${t(size ? 'freightArrival' : 'freightDrain', { size, deadline, control })}</strong></p>`}
    <div class="result-controls">${report.done ? '' : size ? Object.entries(freightCosts).map(([key, cost]) =>
      `<button type="button" data-freight-route="${key}">${t('freightRoute_' + key, { cost })}</button>`).join('') :
      `<button type="button" class="primary" data-freight-route="idle">${t('freightStep')}</button>`}
      ${wave ? `<button type="button" data-freight-reset>${t('freightReset')}</button>` : ''}</div>
    <details class="inspect-group"><summary>${t('freightRules')}</summary><p>${t('freightRulesBody')}</p></details>`;
  }

  body.addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    const { freightRoute } = button.dataset;
    if (freightRoute) {
      freightStep(state, freightRoute);
      if (freightReport(state).passed) record('freight-' + id);
    } else if (button.hasAttribute('data-freight-reset')) state = startFreight(freightShifts[id]);
    else return;
    render();
    const same = freightRoute && body.querySelector(`[data-freight-route="${freightRoute}"]`);
    (same || body.querySelector('[data-freight-route], [data-freight-reset]'))?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    if (target.id !== 'freight-case') return;
    id = target.value;
    state = startFreight(freightShifts[id]);
    render();
    body.querySelector('#freight-case').focus();
  });
  return render;
}
