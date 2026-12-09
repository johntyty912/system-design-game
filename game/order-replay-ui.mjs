import { orderCases, orderReport, orderStages, resumeOrder, runOrderStage, startOrder } from './core/order-replay.mjs';

export function connectOrderReplay({ body, t, choice, solved, record, returnButton }) {
  let id = 'checkout';
  let state = startOrder(orderCases[id], false, false);

  function render() {
    const report = orderReport(state);
    const last = state.log.at(-1);
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="order-case">${Object.keys(orderCases).map((key) => choice(key, t('order_' + key) + solved('order-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="arcade-row"><label><input type="checkbox" id="order-journal" ${state.durable ? 'checked' : ''} ${state.attempts ? 'disabled' : ''}> ${t('orderJournal')}</label>
      <label><input type="checkbox" id="order-key" ${state.stable ? 'checked' : ''} ${state.attempts ? 'disabled' : ''}> ${t('orderKeys')}</label></div>
    <ol class="order-stages" aria-label="${t('orderTimeline')}">${orderStages.map((stage, index) => {
      const count = state.effects[stage].size;
      return `<li data-active="${index === state.cursor}" data-duplicate="${count > 1}"><span aria-hidden="true">${['▣', '◈', '↗', '▤'][index]}</span>
        <b>${t('orderStage_' + stage)}</b><small>${t('orderEffects', { count })}</small><small>${t(state.journal.includes(stage) ? 'orderSaved' : 'orderUnsaved')}</small></li>`;
    }).join('')}</ol>
    <ul class="arcade-goals"><li>${t('orderCharges', report)}</li><li>${t('orderDuplicates', report)}</li><li>${t('orderAttempts', { ...report, cap: state.scenario.attempts })}</li></ul>
    ${state.paused ? `<p role="status" class="lab-missed">${t('orderFault_' + last.status, { stage: t('orderStage_' + last.stage) })}</p>` : ''}
    ${report.done ? `<p role="status" class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'orderPassed' : 'orderMissed')}</p>` : ''}
    <div class="result-controls">
      ${report.done ? '' : state.paused ? `<button type="button" class="primary" data-order-action="resume">${t('orderResume')}</button>` :
        `<button type="button" class="primary" data-order-action="run">${t('orderRun')}</button>`}
      ${state.attempts ? `<button type="button" data-order-action="reset">${t('orderReset')}</button>` : ''}</div>
    <details class="inspect-group"><summary>${t('orderRules')}</summary><p>${t('orderRulesBody')}</p></details>`;
  }

  body.addEventListener('click', ({ target }) => {
    const action = target.closest('[data-order-action]')?.dataset.orderAction;
    if (action === 'run') runOrderStage(state);
    else if (action === 'resume') resumeOrder(state);
    else if (action === 'reset') state = startOrder(orderCases[id], state.durable, state.stable);
    else return;
    if (orderReport(state).passed) record('order-' + id);
    render();
    body.querySelector('[data-order-action]')?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    if (target.id === 'order-case') {
      id = target.value;
      state = startOrder(orderCases[id], false, false);
    } else if (target.id === 'order-journal') state = startOrder(orderCases[id], target.checked, state.stable);
    else if (target.id === 'order-key') state = startOrder(orderCases[id], state.durable, target.checked);
    else return;
    render();
    body.querySelector('#' + target.id)?.focus();
  });
  return render;
}
