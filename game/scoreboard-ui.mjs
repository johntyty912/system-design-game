import { rankCases, rankReplay, trendCases, trendChoices, trendScore } from './core/scoreboard.mjs';

export function connectScoreboard({ body, t, choice, solved, record, returnButton }) {
  let id = 'clips';
  let interval = 2;
  let page = 2;
  let width = 0;
  let window = 1;
  let wave = 0;
  let calculated = false;
  const podium = (entries, title) => `<section class="score-podium" aria-label="${t(title)}">
    <h3>${t(title)}</h3><ol>${entries.map(([id, score]) => `<li><b>${id}</b><span>${score}</span></li>`).join('')}</ol></section>`;

  function trendBoard() {
    const scenario = trendCases[id];
    const result = trendScore(scenario, window, width);
    return `<div class="score-waves" aria-label="${t('scoreStream')}">${scenario.stream.map((events, index) =>
      `<div data-retained="${index >= scenario.stream.length - window}">${[...events].map((event) => `<span>${event}</span>`).join('')}</div>`).join('')}</div>
      <div class="arcade-row"><label class="inspect-field">${t('scoreWindow')}<select id="score-window">${trendChoices.windows.map((n) => choice(n, n, window)).join('')}</select></label>
      <label class="inspect-field">${t('scoreCounter')}<select id="score-width">${trendChoices.widths.map((n) => choice(n, n ? t('scoreSketch', { n }) : t('scoreExact'), width)).join('')}</select></label>
      <span class="tag">${t('scoreTargetWindow', { window: scenario.window })}</span></div>
      ${calculated ? `<div class="score-compare">${podium(result.shown, 'scoreActual')}${podium(result.truth, 'scoreExpected')}</div>
        <ul class="arcade-goals"><li>${t('scoreBudget', { memory: result.memory, budget: scenario.budget })}</li>
        <li>${t('scoreError', { n: result.error, cap: scenario.error })}</li><li>${t('scoreRankError', { n: result.rank, cap: scenario.rankTolerance })}</li></ul>
        ${outcome(result.passed)}` : ''}
      <button type="button" class="primary" data-score-action="trend">${t('scoreCount')}</button>
      <details class="inspect-group"><summary>${t('scoreCounter')}</summary><p>${t('scoreRulesBody')}</p></details>`;
  }

  function rankBoard() {
    const scenario = rankCases.finals;
    const report = rankReplay(scenario, interval, page);
    const last = report.history[wave - 1];
    const done = wave === scenario.waves.length;
    const changes = scenario.waves[wave];
    return `<div class="arcade-row"><label class="inspect-field">${t('scoreRefresh')}<select id="score-interval" ${wave ? 'disabled' : ''}>
      ${[1, 2, 3].map((n) => choice(n, n, interval)).join('')}</select></label>
      <label class="inspect-field">${t('scorePage')}<select id="score-page" ${wave ? 'disabled' : ''}>
      ${[1, 2, 3].map((n) => choice(n, n, page)).join('')}</select></label><span>${t('scoreWave', { wave, total: scenario.waves.length })}</span></div>
      ${last ? `<div class="score-shards">${last.shards.map((entries, index) => `<div><b>${t('scoreShard', { n: index + 1 })}</b>
        <span>${entries.map(([id, score]) => `${id}·${score}`).join(' ')}</span></div>`).join('')}</div>
        <div class="score-compare">${podium(last.shown, 'scoreActual')}${podium(last.truth, 'scoreExpected')}</div>
        <ul class="arcade-goals"><li>${t('scoreStale', last)}</li><li>${t('scoreWork', { cost: last.cost, cap: scenario.targets.cost })}</li></ul>` : ''}
      ${changes ? `<p>${t('scoreNext', { changes: changes.map(([id, score]) => `${id} +${score}`).join(', ') })}</p>` : outcome(report.passed)}
      <div class="result-controls">${done ? '' : `<button type="button" class="primary" data-score-action="rank">${t('searchStep')}</button>`}
        ${wave ? `<button type="button" data-score-action="reset">${t('scoreReset')}</button>` : ''}</div>`;
  }

  function outcome(passed) {
    return `<p role="status" class="${passed ? 'lab-cleared' : 'lab-missed'}">${t(passed ? 'scorePassed' : 'scoreMissed')}</p>`;
  }

  function render() {
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="score-case">${['clips', 'tournament', 'finals'].map((key) => choice(key, t('score_' + key) + solved('score-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>${id === 'finals' ? rankBoard() : trendBoard()}`;
  }

  body.addEventListener('click', ({ target }) => {
    const action = target.closest('[data-score-action]')?.dataset.scoreAction;
    if (action === 'trend') {
      calculated = true;
      if (trendScore(trendCases[id], window, width).passed) record('score-' + id);
    } else if (action === 'rank') {
      wave += 1;
      if (wave === rankCases.finals.waves.length && rankReplay(rankCases.finals, interval, page).passed) record('score-' + id);
    } else if (action === 'reset') wave = 0;
    else return;
    render();
    body.querySelector('[data-score-action]')?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    if (target.id === 'score-case') {
      id = target.value;
      wave = 0;
    } else if (target.id === 'score-window') window = Number(target.value);
    else if (target.id === 'score-width') width = Number(target.value);
    else if (target.id === 'score-interval') interval = Number(target.value);
    else if (target.id === 'score-page') page = Number(target.value);
    else return;
    calculated = false;
    render();
    body.querySelector('#' + target.id)?.focus();
  });
  return render;
}
