import { caseEvidence, caseRounds, reviewCase, studies } from './core/case-board.mjs';

export function connectCaseBoard({ body, t, choice, record, returnButton }) {
  let round = 0;
  let source = '';
  let reason = '';
  let result;

  function render() {
    const id = caseRounds[round];
    const correct = studies[id];
    const trace = caseEvidence(id);
    const max = Math.max(1, ...trace.map(({ value }) => value));
    body.innerHTML = `<div class="arcade-row"><strong>${t('caseRound', { n: round + 1, total: caseRounds.length })}</strong>${returnButton()}</div>
      <div class="case-evidence case-evidence-${id}"><strong>${t(`caseMetric_${id}`)}</strong>
        <div class="case-bars">${trace.map(({ key, value }) =>
        `<div><b>${value}</b><i style="height:${Math.round(66 * value / max)}px" aria-hidden="true"></i><small>${key}</small></div>`).join('')}</div></div>
      <div class="city-knobs">
        <label class="inspect-field">${t('casePickSource')}<select id="case-source">${choice('', t('caseSelect'), source)}
          ${Object.keys(studies).map((key) => choice(key, t(`caseStudy_${key}`), source)).join('')}</select></label>
        <label class="inspect-field">${t('casePickReason')}<select id="case-reason">${choice('', t('caseSelect'), reason)}
          ${Object.values(studies).map(({ reason: key }) => choice(key, t(`caseReason_${key}`), reason)).join('')}</select></label>
      </div>
      ${result ? `<p role="status" class="${result.passed ? 'lab-cleared' : 'lab-missed'}">${t(result.passed ? 'casePassed' : result.source ? 'caseTryReason' : 'caseTrySource')}</p>` : ''}
      <div class="city-knobs">${result?.passed ? `<a href="${correct.url}" target="_blank" rel="noopener noreferrer">${t('caseRead')}</a>
        <button type="button" data-arcade-view="${correct.view}">${t('casePlay')}</button>
        <button type="button" class="primary" data-case-next>${t('caseNext')}</button>` :
        `<button type="button" class="primary" data-case-check ${!source || !reason ? 'disabled' : ''}>${t('caseCheck')}</button>`}</div>`;
  }

  body.addEventListener('change', ({ target }) => {
    if (target.id === 'case-source') source = target.value;
    else if (target.id === 'case-reason') reason = target.value;
    else return;
    result = undefined;
    render();
    body.querySelector(`#${target.id}`).focus();
  });
  body.addEventListener('click', ({ target }) => {
    if (target.closest('[data-case-check]')) {
      result = reviewCase(caseRounds[round], source, reason);
      if (result.passed) record(`cases-${caseRounds[round]}`);
      render();
      body.querySelector(result.passed ? '[data-case-next]' : '[data-case-check]').focus({ preventScroll: true });
    } else if (target.closest('[data-case-next]')) {
      round = (round + 1) % caseRounds.length;
      source = reason = '';
      result = undefined;
      render();
      body.querySelector('#case-source').focus();
    }
  });
  return render;
}
