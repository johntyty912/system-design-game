import { scheduleCases, scheduleReport, scheduleStep, startSchedule } from './core/work-schedule.mjs';

const defaults = { slots: 2, policy: 'fifo', isolated: false };

export function connectWorkSchedule({ body, t, choice, solved, record, returnButton }) {
  let id = 'delivery';
  let state = startSchedule(scheduleCases[id], defaults);

  function render() {
    const report = scheduleReport(state);
    const { settings, turn, scenario, jobs, history } = state;
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="schedule-case">${Object.keys(scheduleCases).map((key) => choice(key, t('schedule_' + key) + solved('schedule-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="city-knobs"><label class="inspect-field">${t('scheduleSlots')}<select id="schedule-slots" ${turn ? 'disabled' : ''}>
      ${[2,3,4].map((n) => choice(n, n, settings.slots)).join('')}</select></label>
      <label class="inspect-field">${t('schedulePolicy')}<select id="schedule-policy" ${turn ? 'disabled' : ''}>
      ${['fifo','deadline'].map((key) => choice(key, t('schedule_' + key), settings.policy)).join('')}</select></label>
      <label><input type="checkbox" id="schedule-isolated" ${settings.isolated ? 'checked' : ''} ${turn ? 'disabled' : ''}> ${t('scheduleDedicated')}</label></div>
    <div class="schedule-timeline" aria-label="${t('scheduleTimeline')}">${Array.from({ length: settings.slots }, (_, i) =>
      `<div class="schedule-row" style="--turns:${scenario.turns}"><b>${i + 1}</b>${Array.from({ length: scenario.turns }, (_, step) => {
        const moment = history[step];
        const label = moment?.used[i];
        return `<span data-active="${!!label}" data-offline="${!!moment && i >= moment.online}">${label ?? ''}</span>`;
      }).join('')}</div>`).join('')}</div>
    <ul class="schedule-jobs">${scenario.jobs.map(({ id, deadline, needs, priority }) => `<li data-priority="${priority}"><b>${id}</b> · ${
      jobs[id]?.done ? `✓ ${jobs[id].done}/${deadline}` : t('scheduleDue', { n: deadline })}${needs.length ? ` · ${needs.join('+')} ↗` : ''}</li>`).join('')}</ul>
    <ul class="arcade-goals"><li>${t('scheduleDone', report)}</li><li>${t('scheduleLate', report)}</li>
      <li>${t('scheduleWait', { ...report, cap: scenario.cappedWait })}</li><li>${t('scheduleBudget', { n: scenario.slots })}</li></ul>
    ${report.finished ? `<p role="status" class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'schedulePassed' : 'scheduleMissed')}</p>` : ''}
    <div class="result-controls">${report.finished ? '' : `<button type="button" class="primary" data-schedule-action="step">${t('searchStep')}</button>
      <button type="button" data-schedule-action="drain">${t('streamFinish')}</button>`}
      ${turn ? `<button type="button" data-schedule-action="reset">${t('scheduleReset')}</button>` : ''}</div>
  `;
  }

  body.addEventListener('click', ({ target }) => {
    const action = target.closest('[data-schedule-action]')?.dataset.scheduleAction;
    if (action === 'step') scheduleStep(state);
    else if (action === 'drain') for (let i = state.turn; i < state.scenario.turns; i += 1) scheduleStep(state);
    else if (action === 'reset') state = startSchedule(scheduleCases[id], state.settings);
    else return;
    if (scheduleReport(state).passed) record('schedule-' + id);
    render();
    body.querySelector('[data-schedule-action]')?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    if (target.id === 'schedule-case') {
      id = target.value;
      state = startSchedule(scheduleCases[id], defaults);
    } else if (target.id === 'schedule-slots') state = startSchedule(scheduleCases[id], { ...state.settings, slots: Number(target.value) });
    else if (target.id === 'schedule-policy') state = startSchedule(scheduleCases[id], { ...state.settings, policy: target.value });
    else if (target.id === 'schedule-isolated') state = startSchedule(scheduleCases[id], { ...state.settings, isolated: target.checked });
    else return;
    render();
    body.querySelector('#' + target.id)?.focus();
  });
  return render;
}
