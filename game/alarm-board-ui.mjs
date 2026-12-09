import { alarmDefaults, alarmOptions, alarmReport, alarmStep, alertCases, startAlarm } from './core/alarm-board.mjs';

export function connectAlarmBoard({ body, t, choice, solved, record, returnButton }) {
  let id = 'ingest';
  let state = startAlarm(alertCases[id], alarmDefaults);

  function render() {
    const report = alarmReport(state);
    const { turn, scenario, settings } = state;
    const series = [...state.archive.values(), ...state.raw.values()].slice(-12);
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="alarm-case">${Object.keys(alertCases).map((key) => choice(key, t('alarm_' + key) + solved('alarm-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="contract-knobs">${Object.entries(alarmOptions).map(([key, values]) => `
      <label class="inspect-field">${t('alarmChoice_' + key)}<select data-alarm-setting="${key}" ${turn ? 'disabled' : ''}>
        ${values.map((value) => choice(value, typeof value === 'string' ? t('alarmValue_' + value) : value, settings[key])).join('')}</select></label>`).join('')}
      <label><input type="checkbox" id="alarm-compact" ${settings.compact ? 'checked' : ''} ${turn ? 'disabled' : ''}> ${t('alarmCompact')}</label></div>
    <div class="alarm-chart" aria-label="${t('alarmTimeline')}">${Array.from({ length: scenario.history }, (_, i) => {
      const sample = state.traces[i];
      return `<div data-seen="${!!sample}" data-alert="${state.alarms.some(({ detected }) => detected === i + 1)}">
        <span class="alarm-column" style="--level:${sample ? sample.sync * 20 + 7 : 0}%"></span><small>${i + 1}</small></div>`;
    }).join('')}</div>
    ${series.length ? `<div class="alarm-series">${series.map(({ time, width, route }, i) =>
      `<span data-summary="${i < Math.max(0, series.length - state.raw.size)}">${t('alarmPoint', { time, width, route: t('alarmRoute_' + route) })}</span>`).join('')}</div>` : ''}
    <ul class="arcade-goals"><li>${t('alarmDetected', { n: report.alert?.detected ?? '—', cap: scenario.alarmBy })}</li>
      <li>${t('alarmSeries', { n: report.peakSeries, cap: scenario.maxSeries })}</li><li>${t('alarmMemory', { n: report.peakSlots, cap: scenario.slots })}</li>
      <li>${t('alarmRaw', { n: report.peakRaw, cap: scenario.maxRaw })}</li>
      <li>${t('alarmOldest', { n: report.oldest ?? '—' })}</li></ul>
    ${report.done ? `<p role="status" class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'alarmPassed' : 'alarmMissed')}</p>` : ''}
    <div class="result-controls">${report.done ? '' : `<button type="button" class="primary" data-alarm-action="step">${t('searchStep')}</button>
      <button type="button" data-alarm-action="drain">${t('streamFinish')}</button>`}
      ${turn ? `<button type="button" data-alarm-action="reset">${t('alarmReset')}</button>` : ''}</div>
    <details class="inspect-group"><summary>${t('alarmRules')}</summary><p>${t('alarmRulesBody')}</p></details>`;
  }

  body.addEventListener('click', ({ target }) => {
    const action = target.closest('[data-alarm-action]')?.dataset.alarmAction;
    if (action === 'step') alarmStep(state);
    else if (action === 'drain') for (let i = state.turn; i < state.scenario.history; i += 1) alarmStep(state);
    else if (action === 'reset') state = startAlarm(alertCases[id], state.settings);
    else return;
    if (alarmReport(state).passed) record('alarm-' + id);
    render();
    body.querySelector('[data-alarm-action]')?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    const { alarmSetting } = target.dataset;
    if (target.id === 'alarm-case') {
      id = target.value;
      state = startAlarm(alertCases[id], alarmDefaults);
    } else if (target.id === 'alarm-compact') state = startAlarm(alertCases[id], { ...state.settings, compact: target.checked });
    else if (alarmSetting) state = startAlarm(alertCases[id], { ...state.settings, [alarmSetting]: alarmSetting === 'grouping' ? target.value : Number(target.value) });
    else return;
    render();
    body.querySelector(alarmSetting ? `[data-alarm-setting="${alarmSetting}"]` : '#' + target.id)?.focus();
  });
  return render;
}
