import { attemptIncident, incidentCases, openIncident } from './core/incident.mjs';

export function connectIncidents({ t, nodeName, format, ratio, pause }) {
  const panel = document.getElementById('incident-dialog');
  const body = document.getElementById('incident-body');
  let session;
  let result;
  let cause = '';
  let repair = '';
  const options = (entries, current) => entries.map(([id, label]) =>
    `<option value="${id}"${id === current ? ' selected' : ''}>${t(label)}</option>`).join('');
  const metrics = (key, report) => `<p class="result-stats">${t(key, {
    success: ratio(report.metrics.successRate), latency: report.metrics.p95 ?? '—',
    errors: format(report.metrics.errors), stale: format(report.staleReads),
  })}</p>`;

  function render() {
    const cases = Object.entries(incidentCases);
    if (!session) {
      body.innerHTML = `<p>${t('incidentIntro')}</p><div class="campaign-missions">${cases.map(([id, entry]) =>
        `<button type="button" data-incident="${id}">${t(entry.title)}</button>`).join('')}</div>`;
      return;
    }
    const { id, before } = session;
    const entry = incidentCases[id];
    const paths = new Map();
    for (const trace of before.traces) paths.set(`${trace.path.join('/')}:${trace.outcome}`, trace);
    const traces = [...paths.values()];
    const samples = [...traces.filter(({ outcome }) => outcome !== 'completed').slice(0, 4),
      ...traces.filter(({ outcome }) => outcome === 'completed').slice(0, 2)];
    body.innerHTML = `<h3>${t(entry.title)}</h3><p>${t(entry.alert)}</p>${metrics('incidentBefore', before)}
      <details class="inspect-group" open><summary>${t('incidentTraces')}</summary>
        <ul class="incident-evidence">${samples.map((trace) => `<li><strong>${t('trace_' + trace.outcome)}</strong>
          · ${t(trace.kind === 'create' ? 'incidentCreate' : 'incidentRead')} · ${trace.latency} ms
          <br>${trace.path.map(nodeName).join(' → ')}</li>`).join('')}</ul>
      </details>
      <details class="inspect-group"><summary>${t('logs')}</summary>
        <ul class="incident-evidence">${before.logs.slice(-20).map((event) => `<li>${(event.tick / 10).toFixed(1)} s · ${
          t(event.code, { node: nodeName(event.id) })}</li>`).join('')}</ul>
      </details>
      <form id="incident-form">
        <label class="inspect-field">${t('incidentDiagnosis')}<select name="cause" required>${options([
          ['', 'chooseAnswer'], ...cases.map(([, value]) => [value.cause, value.cause]),
        ], cause)}</select></label>
        <label class="inspect-field">${t('incidentRepair')}<select name="repair" required>${options([
          ['', 'chooseAnswer'], ...cases.map(([key]) => [key, 'repair_' + key]),
        ], repair)}</select></label>
        <div class="result-controls"><button type="submit" class="primary">${t('incidentRun')}</button>
          <button type="button" data-incident="back">${t('incidentOther')}</button></div>
      </form>
      ${result ? `<div class="callout ${result.passed ? '' : 'warning'}" role="status">
        <strong>${t(result.passed ? 'incidentRecovered' : !result.diagnosed ? 'incidentWrongCause' :
          !result.applied ? 'incidentWrongComponent' : 'incidentNeedsWork')}</strong>
        ${metrics('incidentAfter', result.after)}</div>` : ''}`;
  }

  document.getElementById('incident-entry').addEventListener('click', () => {
    pause();
    render();
    panel.showModal();
  });
  document.getElementById('close-incident').addEventListener('click', () => panel.close());
  panel.addEventListener('click', (event) => {
    const id = event.target.closest('[data-incident]')?.dataset.incident;
    if (!id) return;
    session = id === 'back' ? null : openIncident(id);
    result = null;
    cause = '';
    repair = '';
    render();
    body.querySelector('select, button')?.focus();
  });
  panel.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = new FormData(event.target);
    cause = values.get('cause');
    repair = values.get('repair');
    result = attemptIncident(session, cause, repair);
    render();
    body.querySelector('[role="status"]')?.scrollIntoView({ block: 'nearest' });
    body.querySelector('button[type="submit"]')?.focus({ preventScroll: true });
  });
}
