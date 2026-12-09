import { sharedCases, sharedReport, sharedStep, startSharedBoard } from './core/shared-board.mjs';

export function connectSharedBoard({ body, t, choice, solved, record, returnButton }) {
  let id = 'document';
  let state = startSharedBoard(sharedCases[id], 'snapshot');

  function render() {
    const report = sharedReport(state);
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="shared-case">${Object.keys(sharedCases).map((key) => choice(key, t('shared_' + key) + solved('shared-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="arcade-row"><label class="inspect-field">${t('sharedStrategy')}<select id="shared-strategy" ${state.tick ? 'disabled' : ''}>
      ${['snapshot','merge'].map((key) => choice(key, t('sharedMode_' + key), state.mode)).join('')}</select></label>
      <span class="tag">${t('sharedStage', { n: state.tick, total: state.scenario.deliveries.length })}</span></div>
    <div class="shared-replicas">${report.view.map((view, index) => `<section>
      <h3>${t('sharedDevice', { id: 'AB'[index] })}</h3>
      ${typeof view === 'string' ? `<div class="shared-blocks">${[...view].map((character) => `<span>${character}</span>`).join('')}</div>` :
        `<div class="shared-canvas" data-tint="${view.tint}"><span style="--left:${view.x * 9}%;--width:${view.width * 12}%"></span></div>`}
      <small>${t('sharedOps', { ops: [...state.logs[index]].sort().join(' · ') || '—' })}</small></section>`).join('')}</div>
    <p>${t(state.tick < 2 ? 'sharedOffline' : state.tick === 3 ? 'sharedDelayed' : 'sharedExchange')}</p>
    ${report.done ? `<p role="status" class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'sharedPassed' : 'sharedMissed')}</p>` : ''}
    <div class="result-controls">${report.done ? '' : `<button type="button" class="primary" data-shared-action="step">${t('searchStep')}</button>`}
      ${state.tick ? `<button type="button" data-shared-action="reset">${t('sharedReset')}</button>` : ''}</div>`;
  }

  body.addEventListener('click', ({ target }) => {
    const action = target.closest('[data-shared-action]')?.dataset.sharedAction;
    if (action === 'step') sharedStep(state);
    else if (action === 'reset') state = startSharedBoard(sharedCases[id], state.mode);
    else return;
    if (sharedReport(state).passed) record('shared-' + id);
    render();
    body.querySelector('[data-shared-action]')?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    if (target.id === 'shared-case') {
      id = target.value;
      state = startSharedBoard(sharedCases[id], 'snapshot');
    } else if (target.id === 'shared-strategy') state = startSharedBoard(sharedCases[id], target.value);
    else return;
    render();
    body.querySelector('#' + target.id)?.focus();
  });
  return render;
}
