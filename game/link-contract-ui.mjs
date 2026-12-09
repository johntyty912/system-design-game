import { contractCases, contractDefaults, contractOptions, contractReport, contractStep, startContract } from './core/link-contract.mjs';

export function connectLinkContract({ body, t, choice, solved, record, returnButton }) {
  let id = 'launch';
  let state = startContract(contractCases[id], contractDefaults);

  function render() {
    const { history, events, settings, records } = state;
    const report = contractReport(state);
    const next = events[history.length];
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="contract-case">${Object.keys(contractCases).map((key) => choice(key, t('contract_' + key) + solved('contract-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="contract-knobs">${Object.entries(contractOptions).map(([key, values]) => `
      <label class="inspect-field">${t('contractLabel_' + key)}<select data-contract-setting="${key}" ${history.length ? 'disabled' : ''}>
        ${values.map((value) => choice(value, key.endsWith('Method') ? value : t('contractValue_' + value), settings[key])).join('')}</select></label>`).join('')}</div>
    <ol class="contract-track" aria-label="${t('contractTrack')}">${events.map((event, index) => {
      const result = history[index];
      const request = event.type === 'create' ? t('contractCardCreate', { key: event.key }) :
        event.type === 'lookup' ? t('contractCardLookup', { code: event.code }) : t('contractCardPrefetch');
      return `<li data-current="${index === history.length}" data-result="${result?.status ?? 'waiting'}">
        <b>${request}</b><span>${result ? t('contractStatus_' + result.status, result) : '·'}</span></li>`;
    }).join('')}</ol>
    <ul class="arcade-goals" aria-live="polite"><li>${t('contractAccidental', report)}</li><li>${t('contractDuplicates', report)}</li>
      <li>${t('contractShared', report)}</li><li>${t('contractProbes', report)}</li><li>${t('contractRows', { n: records.length })}</li></ul>
    ${report.done ? `<p role="status" class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'contractPassed' : 'contractMissed')}</p>` : ''}
    <div class="result-controls">${next ? `<button type="button" class="primary" data-contract-action="step">${t('contractStep')}</button>` : ''}
      ${history.length ? `<button type="button" data-contract-action="reset">${t('contractReset')}</button>` : ''}</div>
    <details class="inspect-group"><summary>${t('contractRules')}</summary><p>${t('contractRulesBody')}</p></details>`;
  }

  body.addEventListener('click', ({ target }) => {
    const action = target.closest('[data-contract-action]')?.dataset.contractAction;
    if (action === 'step') {
      contractStep(state);
      if (contractReport(state).passed) record('contract-' + id);
    } else if (action === 'reset') state = startContract(contractCases[id], state.settings);
    else return;
    render();
    body.querySelector('[data-contract-action="step"], [data-contract-action="reset"]')?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    const { contractSetting } = target.dataset;
    if (target.id === 'contract-case') {
      id = target.value;
      state = startContract(contractCases[id], contractDefaults);
    } else if (contractSetting) state = startContract(contractCases[id], { ...state.settings, [contractSetting]: target.value });
    else return;
    render();
    body.querySelector(contractSetting ? `[data-contract-setting="${contractSetting}"]` : '#contract-case').focus();
  });
  return render;
}
