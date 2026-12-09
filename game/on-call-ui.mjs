import { onCall } from './core/on-call.mjs';
import { mission } from './core/mission.mjs';

const seconds = (ticks) => (ticks * mission.tickMs / 1000).toFixed(1);

export function shiftPanel(t) {
  return `<div id="shift-controls">
    <div class="shift-alerts" id="shift-alerts"></div>
    <p class="shift-state" id="shift-reserve-state" role="status"></p>
    <div class="shift-actions">
      <button type="button" data-inspect="reserve" data-reserve="apps" data-ga-action="reserve-apps">${t('shiftApps')}</button>
      <button type="button" data-inspect="reserve" data-reserve="reads" data-ga-action="reserve-reads">${t('shiftReads')}</button>
      <button type="button" class="quiet" data-inspect="reserve" data-reserve="off" data-ga-action="reserve-off">${t('shiftRelease')}</button>
    </div>
  </div>`;
}

export function updateShiftPanel(state, translate, nodeName) {
  const { shift, tick } = state.run;
  const list = document.getElementById('shift-alerts');
  const status = document.getElementById('shift-reserve-state');
  if (!list || !status) return;
  while (list.children.length < shift.faults.length) {
    const item = document.createElement('div');
    item.className = 'shift-alert';
    item.append(document.createElement('strong'), document.createElement('span'));
    list.append(item);
  }
  shift.faults.forEach((fault, index) => {
    const card = list.children[index];
    const phase = tick >= fault.to ? 'restored' : tick >= fault.from ? 'outage' :
      tick >= fault.from - onCall.warning ? 'warning' : 'pending';
    card.dataset.phase = phase;
    card.firstElementChild.textContent = phase === 'pending' ? translate('shiftWatch', { n: index + 1 }) : nodeName(fault.id);
    const detail = translate({
      pending: 'shiftPending', warning: 'shiftWarning', outage: 'shiftOutage', restored: 'shiftRestored',
    }[phase], { time: seconds(Math.max(0, (phase === 'outage' ? fault.to : fault.from) - tick)) });
    if (card.lastElementChild.textContent !== detail) card.lastElementChild.textContent = detail;
  });
  const reserveStatus = shift.fuel === 0 ? translate('shiftEmpty') : shift.requested === 'off' ?
    translate('shiftStandby') : shift.active === 'off' ? translate('shiftStarting', {
      group: translate(shift.requested === 'apps' ? 'shiftApps' : 'shiftReads'),
      time: seconds(Math.max(0, shift.readyAt - tick)),
    }) : translate('shiftOnline', { group: translate(shift.active === 'apps' ? 'shiftApps' : 'shiftReads') });
  if (status.textContent !== reserveStatus) status.textContent = reserveStatus;
  for (const button of document.querySelectorAll('[data-reserve]')) {
    const selected = button.dataset.reserve === shift.requested;
    button.disabled = state.mode === 'ready' || state.mode === 'result' ||
      (button.dataset.reserve !== 'off' && shift.fuel === 0);
    button.setAttribute('aria-pressed', selected);
  }
}

export function shiftReport(result, t, format, ratio, nodeName, best) {
  const { score, passed, metrics, checks, bonuses, fuelLeft, faults } = result;
  return `<p class="result-kicker">${t('shiftTitle')}</p>
    <h2 id="result-title">${t(passed ? 'shiftCleared' : 'shiftMissed')}</h2>
    <p data-ga-cause>${t(passed ? 'shiftClearedDetail' : 'shiftMissedDetail')}</p>
    <p class="result-stars" aria-label="${t('shiftStars', { n: score })}">${'★'.repeat(score)}${'☆'.repeat(3 - score)}</p>
    <p class="result-stats">${t('shiftBest', { n: best })} · ${t('shiftFuelResult', { time: seconds(fuelLeft) })}</p>
    <p class="result-stats">${t('resultCounts', { attempted: format(metrics.attempted), completed: format(metrics.completed), errors: format(metrics.errors) })}</p>
    <ul class="shift-impact">
      ${faults.map(({ id, errors }) => `<li>${t('shiftImpact', { node: nodeName(id), errors: format(errors) })}</li>`).join('')}
    </ul>
    <ul class="result-checks">
      <li data-passed="${checks.success}"><span>${ratio(metrics.successRate)}</span> · ${t('shiftTarget')}</li>
      <li data-passed="${checks.latency}"><span>${metrics.p95 === null ? '—' : metrics.p95 + ' ms'}</span> · ${t('checkLatency')}</li>
      ${passed ? `<li data-passed="${bonuses.success}"><span>${t(bonuses.success ? 'passed' : 'failed')}</span> · ${t('shiftBonusSuccess', { target: ratio(onCall.bonusSuccess) })}</li>
        <li data-passed="${bonuses.fuel}"><span>${t(bonuses.fuel ? 'passed' : 'failed')}</span> · ${t('shiftBonusFuel', { time: seconds(onCall.bonusFuel) })}</li>` : ''}
    </ul>
    <div class="result-controls">
      <button class="primary" data-result="next-shift" autofocus>${t('shiftNext')}</button>
      <button data-result="retry-shift" data-ga-ui="restart">${t('shiftAgain')}</button>
      <button data-result="leave-shift">${t('shiftExit')}</button>
    </div>`;
}
