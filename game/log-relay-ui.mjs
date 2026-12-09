import { logCases, logReport, logStep, startLog } from './core/log-relay.mjs';

const defaults = { partitions: 1, retention: 2, restart: 'latest', dedupe: false };

export function connectLogRelay({ body, t, choice, solved, record, returnButton }) {
  let id = 'restart';
  let state = startLog(logCases[id], defaults);

  function render() {
    const report = logReport(state);
    const { settings, turn, scenario, lanes } = state;
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="log-case">${Object.keys(logCases).map((key) => choice(key, t('log_' + key) + solved('log-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="contract-knobs">${Object.entries({ partitions: [1,2,3], retention: [2,4,6], restart: ['latest','saved'] }).map(([key, values]) => `
      <label class="inspect-field">${t('logLabel_' + key)}<select data-log-setting="${key}" ${turn ? 'disabled' : ''}>
       ${values.map((value) => choice(value, typeof value === 'string' ? t('logValue_' + value) : value, settings[key])).join('')}</select></label>`).join('')}
      <label><input type="checkbox" id="log-dedupe" ${settings.dedupe ? 'checked' : ''} ${turn ? 'disabled' : ''}> ${t('logDedupe')}</label></div>
    <div class="log-lanes">${lanes.map((lane, i) => `<div class="log-lane"><b>${t('scoreShard', { n: i + 1 })}</b>
      <div>${lane.entries.map((entry) => `<span data-read="${entry.offset < lane.cursor}">${entry.offset}</span>`).join('')}</div>
      <small>${t('logOffsets', lane)}</small></div>`).join('')}</div>
    <p>${t(turn === scenario.fault ? 'logCrashed' : turn < scenario.startup ? 'logOffline' : 'logRunning', {
      wave: turn, total: scenario.waves.length, replay: state.failover,
    })}</p>
    <ul class="arcade-goals"><li>${t('logLag', report)}</li><li>${t('logMissed', report)}</li><li>${t('logRepeats', report)}</li>
      <li>${t('logCost', { ...report, budget: scenario.budget })}</li></ul>
    ${report.done ? `<p role="status" class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'logPassed' : 'logFailed')}</p>` : ''}
    <div class="result-controls">${report.done ? '' : `<button type="button" class="primary" data-log-action="step">${t('searchStep')}</button>
      <button type="button" data-log-action="drain">${t('streamFinish')}</button>`}
      ${turn ? `<button type="button" data-log-action="reset">${t('logReset')}</button>` : ''}</div>
    <details class="inspect-group"><summary>${t('logRules')}</summary><p>${t('logRulesBody')}</p></details>`;
  }

  body.addEventListener('click', ({ target }) => {
    const action = target.closest('[data-log-action]')?.dataset.logAction;
    if (action === 'step') logStep(state);
    else if (action === 'drain') for (let i = state.turn; i < state.scenario.waves.length; i += 1) logStep(state);
    else if (action === 'reset') state = startLog(logCases[id], state.settings);
    else return;
    if (logReport(state).passed) record('log-' + id);
    render();
    body.querySelector('[data-log-action]')?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    const { logSetting } = target.dataset;
    if (target.id === 'log-case') {
      id = target.value;
      state = startLog(logCases[id], defaults);
    } else if (target.id === 'log-dedupe') state = startLog(logCases[id], { ...state.settings, dedupe: target.checked });
    else if (logSetting) state = startLog(logCases[id], { ...state.settings, [logSetting]: logSetting === 'restart' ? target.value : Number(target.value) });
    else return;
    render();
    body.querySelector(logSetting ? `[data-log-setting="${logSetting}"]` : '#' + target.id)?.focus();
  });
  return render;
}
