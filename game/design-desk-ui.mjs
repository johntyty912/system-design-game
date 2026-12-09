import { deskCases, deskEvidence, deskNeeds, deskPatterns, deskPlan, deskPractice, gradeDesk } from './core/design-desk.mjs';

export function connectDesignDesk({ body, t, choice, solved, record, returnButton, go }) {
  let id = 'event';
  let selection = { needs: new Set(), plan: [], pattern: '', practice: '' };
  let result;
  let evidence;

  function render() {
    evidence ??= deskEvidence(deskCases[id]);
    const report = result;
    const renderChoices = (options, field, active) => options.map((value) => `<button type="button" ${field}="${value}"
      aria-pressed="${active(value)}">${t('deskCard_' + value)}</button>`).join('');
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="desk-case">${Object.keys(deskCases).map((key) => choice(key, t('desk_' + key) + solved('desk-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <p class="desk-brief">${t('deskBrief_' + id)}</p>
    <section class="desk-stage"><h3>${t('deskRequirement')}</h3><div class="desk-choices">${renderChoices(deskNeeds, 'data-desk-need', (key) => selection.needs.has(key))}</div></section>
    <section class="desk-stage"><h3>${t('deskSequence')}</h3><div class="desk-choices">${deskPlan.map((key) => `<button type="button" data-desk-plan="${key}"
        aria-pressed="${selection.plan.includes(key)}">${selection.plan.includes(key) ? `${selection.plan.indexOf(key) + 1}. ` : ''}${t('deskCard_' + key)}</button>`).join('')}</div></section>
    <section class="desk-stage"><h3>${t('deskDiagnosis')}</h3><ul class="arcade-goals">
      <li>${t('deskLatency', evidence)}</li><li>${t('deskPressure', evidence)}</li>
      <li>${t(id === 'event' ? 'deskHit' : 'deskWrites', { percent: Math.round(100 * (id === 'event' ? evidence.hitRate : evidence.creates / evidence.attempted)) })}</li></ul>
      <div class="desk-choices">${renderChoices(deskPatterns, 'data-desk-pattern', (key) => selection.pattern === key)}</div></section>
    <section class="desk-stage"><h3>${t('deskPractice')}</h3><div class="desk-choices">
      ${renderChoices(deskPractice, 'data-desk-practice', (key) => selection.practice === key)}</div></section>
    ${report ? `<div role="status"><strong class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'deskPassed' : 'deskMissed')}</strong>
      <ul class="result-checks">${Object.entries(report.checks).map(([key, passed]) => `<li data-passed="${passed}">
        <span>${t(passed ? 'passed' : 'failed')}</span> · ${t(key)}</li>`).join('')}</ul></div>` : ''}
    <div class="result-controls"><button type="button" class="primary" data-desk-action="review">${t('deskSubmit')}</button>
      ${report?.passed ? `<button type="button" data-desk-action="practice">${t('deskStartPractice')}</button>` : ''}</div>`;
  }

  body.addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    const { deskNeed, deskPlan: step, deskPattern, deskPractice: selected, deskAction } = button.dataset;
    if (deskAction === 'practice') {
      go(selection.practice);
      return;
    }
    if (deskNeed) {
      if (selection.needs.has(deskNeed)) selection.needs.delete(deskNeed);
      else selection.needs.add(deskNeed);
    } else if (step) {
      if (selection.plan.includes(step)) selection.plan = selection.plan.filter((key) => key !== step);
      else selection.plan.push(step);
    } else if (deskPattern) selection.pattern = deskPattern;
    else if (selected) selection.practice = selected;
    else if (deskAction !== 'review') return;
    result = deskAction === 'review' ? gradeDesk(deskCases[id], selection) : undefined;
    if (result?.passed) record('desk-' + id);
    const attr = button.getAttributeNames().find((key) => key.startsWith('data-desk'));
    const value = button.getAttribute(attr);
    render();
    body.querySelector(`[${attr}="${value}"]`)?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    if (target.id !== 'desk-case') return;
    id = target.value;
    selection = { needs: new Set(), plan: [], pattern: '', practice: '' };
    result = undefined;
    evidence = undefined;
    render();
    body.querySelector('#desk-case').focus();
  });
  return render;
}
