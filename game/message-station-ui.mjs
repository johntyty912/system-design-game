import { inboxCases, inboxDefaults, inboxReport, inboxStep, startInbox } from './core/message-station.mjs';

export function connectMessageStation({ body, t, choice, solved, record, returnButton }) {
  let id = 'travel';
  let state = startInbox(inboxCases[id], inboxDefaults);

  function render() {
    const report = inboxReport(state);
    const { turn, scenario, settings, visible } = state;
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="inbox-case">${Object.keys(inboxCases).map((key) => choice(key, t('inbox_' + key) + solved('inbox-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="contract-knobs">${Object.entries({ transport: ['poll','push'], capacity: [2,3,4], hotCap: [1,2,3] }).map(([key, values]) => `
      <label class="inspect-field">${t('inboxLabel_' + key)}<select data-inbox-setting="${key}" ${turn ? 'disabled' : ''}>
        ${values.map((value) => choice(value, typeof value === 'string' ? t('inboxValue_' + value) : value, settings[key])).join('')}</select></label>`).join('')}</div>
    <div class="city-knobs">${['replay','ordered'].map((key) => `<label><input type="checkbox" data-inbox-check="${key}"
      ${settings[key] ? 'checked' : ''} ${turn ? 'disabled' : ''}> ${t('inboxCheck_' + key)}</label>`).join('')}</div>
    <div class="inbox-wall" data-offline="${state.lostConnection}" aria-label="${t('inboxVisible')}">${visible.slice(-12).map(({ id, channel }) =>
      `<span data-channel="${channel}">${id}</span>`).join('')}</div>
    <p>${t(state.lostConnection ? 'inboxOffline' : 'inboxOnline', { turn, total: scenario.waves.length, cursor: state.cursor })}</p>
    <ul class="arcade-goals"><li>${t('inboxMissing', report)}</li><li>${t('inboxDuplicate', report)}</li><li>${t('inboxOrder', report)}</li>
      <li>${t('inboxLag', { ...report, cap: scenario.lag })}</li><li>${t('inboxLoad', { n: report.requests + report.replayed, cap: scenario.cap })}</li>
      ${scenario.minHot ? `<li>${t('inboxThinned', report)}</li>` : ''}</ul>
    ${report.done ? `<p role="status" class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'inboxPassed' : 'inboxMissed')}</p>` : ''}
    <div class="result-controls">${report.done ? '' : `<button type="button" class="primary" data-inbox-action="step">${t('searchStep')}</button>
      <button type="button" data-inbox-action="drain">${t('streamFinish')}</button>`}
      ${turn ? `<button type="button" data-inbox-action="reset">${t('inboxReset')}</button>` : ''}</div>`;
  }

  body.addEventListener('click', ({ target }) => {
    const action = target.closest('[data-inbox-action]')?.dataset.inboxAction;
    if (action === 'step') inboxStep(state);
    else if (action === 'drain') for (let i = state.turn; i < state.scenario.waves.length; i += 1) inboxStep(state);
    else if (action === 'reset') state = startInbox(inboxCases[id], state.settings);
    else return;
    if (inboxReport(state).passed) record('inbox-' + id);
    render();
    body.querySelector('[data-inbox-action]')?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    const { inboxSetting, inboxCheck } = target.dataset;
    if (target.id === 'inbox-case') {
      id = target.value;
      state = startInbox(inboxCases[id], inboxDefaults);
    } else if (inboxCheck) state = startInbox(inboxCases[id], { ...state.settings, [inboxCheck]: target.checked });
    else if (inboxSetting) state = startInbox(inboxCases[id], { ...state.settings, [inboxSetting]: inboxSetting === 'transport' ? target.value : Number(target.value) });
    else return;
    render();
    const focus = inboxSetting ? `[data-inbox-setting="${inboxSetting}"]` : inboxCheck ? `[data-inbox-check="${inboxCheck}"]` : '#' + target.id;
    body.querySelector(focus)?.focus();
  });
  return render;
}
