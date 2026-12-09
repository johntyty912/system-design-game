import { startStream, streamLagChoices, streamScenarios, streamTimingReport, streamTimingStep, streamWindow } from './core/stream-timing.mjs';

export function connectStreamTiming({ body, t, choice, solved, record, returnButton }) {
  let id = 'clicks';
  let state = startStream(streamScenarios[id], 0, false);

  function render() {
    const { history, lag, dedupe, scenario } = state;
    const report = streamTimingReport(state);
    const next = scenario.trace[history.length];
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="stream-case">${Object.keys(streamScenarios).map((key) => choice(key, t('stream_' + key) + solved('stream-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="arcade-row"><label class="inspect-field">${t('streamLag')}<select id="stream-lag" ${history.length ? 'disabled' : ''}>
      ${streamLagChoices.map((n) => choice(n, n, lag)).join('')}</select></label>
      <label><input id="stream-dedupe" type="checkbox" ${dedupe ? 'checked' : ''} ${history.length ? 'disabled' : ''}> ${t('streamDedupe')}</label>
      <span class="tag">${t('streamWatermark', { n: state.watermark })}</span></div>
    <div class="stream-windows" aria-label="${t('streamWindows')}">${Array.from({ length: 4 }, (_, i) => {
      const end = (i + 1) * streamWindow;
      const values = state.windows[end];
      const closed = end <= state.watermark;
      return `<div data-closed="${closed}"><b>${end - streamWindow}–${end}</b><span class="stream-am">◆ ${values?.amber ?? 0}</span>
        <span class="stream-teal">◆ ${values?.teal ?? 0}</span><small>${t(closed ? 'streamClosed' : 'streamOpen')}</small></div>`;
    }).join('')}</div>
    <div class="stream-arrivals" aria-label="${t('streamArrivals')}">${history.slice(-8).map((arrival) => `<div data-event="${arrival.status}">
      <b>${arrival.id ?? '◷'}</b><span>t${arrival.time}</span><small>${t('streamEvent_' + arrival.status)}</small></div>`).join('')}</div>
    <ul class="arcade-goals"><li>${t('streamComplete', report)}</li><li>${t('streamLate', report)}</li>
      <li>${t('streamAgain', report)}</li><li>${t('streamDelay', { ...report, cap: scenario.lag })}</li></ul>
    ${next ? `<p>${t(next[0] ? 'streamNextEvent' : 'streamNextClock', { id: next[0], time: next[1] })}</p>` :
      `<p role="status" class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'streamPassed' : 'streamMissed')}</p>`}
    <div class="result-controls">${report.done ? '' : `<button type="button" class="primary" data-stream-action="step">${t('streamStep')}</button>
      <button type="button" data-stream-action="drain">${t('streamFinish')}</button>`}
      ${history.length ? `<button type="button" data-stream-action="reset">${t('streamReset')}</button>` : ''}</div>
    <details class="inspect-group"><summary>${t('streamRules')}</summary><p>${t('streamRulesBody')}</p></details>`;
  }

  body.addEventListener('click', ({ target }) => {
    const action = target.closest('[data-stream-action]')?.dataset.streamAction;
    if (action === 'step') streamTimingStep(state);
    else if (action === 'drain') for (let i = state.history.length; i < state.scenario.trace.length; i += 1) streamTimingStep(state);
    else if (action === 'reset') state = startStream(streamScenarios[id], state.lag, state.dedupe);
    else return;
    if (streamTimingReport(state).passed) record('stream-' + id);
    render();
    body.querySelector('[data-stream-action]')?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    if (target.id === 'stream-case') {
      id = target.value;
      state = startStream(streamScenarios[id], 0, false);
    } else if (target.id === 'stream-lag') state = startStream(streamScenarios[id], Number(target.value), state.dedupe);
    else if (target.id === 'stream-dedupe') state = startStream(streamScenarios[id], state.lag, target.checked);
    else return;
    render();
    body.querySelector('#' + target.id)?.focus();
  });
  return render;
}
