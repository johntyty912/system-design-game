import { assignBelt, beltReport, beltShifts, beltStep, startBelt } from './core/job-belt.mjs';

export function connectJobBelt({ body, t, choice, solved, record, returnButton }) {
  let id = 'relay';
  let selected;
  let state = startBelt(beltShifts[id]);

  function render() {
    const { shift, turn, waiting, workers, offline, ack, dedupe } = state;
    const report = beltReport(state);
    const warning = shift.faults.find((event) => event.turn === turn + 1);
    const locked = turn > 0 || workers.some(Boolean);
    body.innerHTML = `<div class="arcade-row">
      <label class="inspect-field">${t('arcadeScenario')}<select id="belt-case">${Object.keys(beltShifts).map((key) =>
        choice(key, t('belt_' + key) + solved('belt-' + key), id)).join('')}</select></label>${returnButton()}
    </div>
    <div class="belt-settings">
      <label class="inspect-field">${t('beltAck')}<select id="belt-ack" ${locked ? 'disabled' : ''}>
        ${choice('early', t('beltEarly'), ack)}${choice('late', t('beltLate'), ack)}</select></label>
      <label><input type="checkbox" id="belt-dedupe" ${dedupe ? 'checked' : ''} ${locked ? 'disabled' : ''}> ${t('beltDedupe')}</label>
      <strong class="belt-clock">${t('beltTurn', { turn, total: shift.turns })}</strong>
    </div>
    ${!turn ? `<p>${t('beltPick')}</p>` : ''}
    <div class="belt-stage">
      <div class="belt-rail" aria-label="${t('beltWaiting', { n: waiting.length, max: shift.limit })}">
        ${Array.from({ length: shift.limit }, (_, index) => waiting[index]).map((job) => job ? `
          <button type="button" class="belt-card" data-belt-job="${job.id}" aria-pressed="${selected === job.id}" ${report.finished ? 'disabled' : ''}>
            <strong>${job.id}</strong><span>${t('beltWork', { n: job.length })}</span><small>${t('beltDue', { n: job.due })}</small>
          </button>` : '<span class="belt-slot" aria-hidden="true"></span>').join('')}
      </div>
      <div class="belt-workers">${workers.map((active, index) => {
        const stopped = turn < offline[index];
        const alert = warning?.worker === index;
        const phase = stopped ? 'offline' : alert ? 'alert' : active ? active.remaining ? 'running' : 'receipt' : 'ready';
        return `<button type="button" data-belt-worker="${index}" data-phase="${phase}" ${report.finished || stopped || active || !selected ? 'disabled' : ''}>
          <span class="belt-worker-label">${t('beltWorker', { n: index + 1 })}</span>
          <strong>${active?.job.id ?? '·'}</strong><span>${t('beltPhase_' + phase)}</span>
          <span class="arcade-meter" aria-hidden="true"><span style="width:${active ? 100 - 100 * active.remaining / active.job.length : 0}%"></span></span>
        </button>`;
      }).join('')}</div>
    </div>
    <ul class="arcade-goals" aria-live="polite"><li>${t('beltCompleted', report)}</li><li>${t('beltRequeued', report)}</li>
      <li>${t('beltFailedJobs', report)}</li><li>${t('beltDuplicates', report)}</li><li>${t('beltClaimLag', report)}</li></ul>
    ${report.finished ? `<p role="status" class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'beltPassed' : 'beltMissed')}</p>` : ''}
    <div class="result-controls">
      ${report.finished ? '' : `<button type="button" class="primary" data-belt-action="step">${t('beltStep')}</button>`}
      <button type="button" data-belt-action="reset">${t('beltReset')}</button>
    </div>
    <details class="inspect-group"><summary>${t('beltRules')}</summary><p>${t('beltRulesBody')}</p></details>`;
  }

  function reset(ack = state.ack, dedupe = state.dedupe) {
    selected = undefined;
    state = startBelt(beltShifts[id], ack, dedupe);
  }

  body.addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    const { beltJob, beltWorker, beltAction } = button.dataset;
    if (beltJob) selected = selected === beltJob ? undefined : beltJob;
    else if (beltWorker !== undefined) {
      if (!assignBelt(state, Number(beltWorker), selected)) return;
      selected = undefined;
    } else if (beltAction === 'step') {
      beltStep(state);
      if (beltReport(state).passed) record('belt-' + id);
    } else if (beltAction === 'reset') reset();
    else return;
    render();
    const next = beltJob ? `[data-belt-job="${beltJob}"]` : '[data-belt-action="step"], [data-belt-action="reset"]';
    body.querySelector(next)?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    if (target.id === 'belt-case') {
      id = target.value;
      reset('early', false);
    } else if (target.id === 'belt-ack') reset(target.value);
    else if (target.id === 'belt-dedupe') reset(state.ack, target.checked);
    else return;
    render();
    body.querySelector('#' + target.id)?.focus();
  });
  return render;
}
