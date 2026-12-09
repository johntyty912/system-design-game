import { gates, seatEvents, seatModes, seatReport, seats, seatStep, startSeatRush } from './core/seat-rush.mjs';

export function connectSeatRush({ body, t, choice, solved, record, returnButton }) {
  let id = 'doors';
  let admit = 3;
  let state = startSeatRush(seatEvents[id]);

  function render() {
    const { event, round, mode, holds, sold } = state;
    const report = seatReport(state);
    const incoming = event.requests.filter(([arrival]) => arrival === round + 1).length;
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="seats-case">${Object.keys(seatEvents).map((key) => choice(key, t('seats_' + key) + solved('seats-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="seat-room" aria-label="${t('seatsMap')}"><div class="seat-grid">${seats.map((seat) => {
      const held = holds.filter((hold) => hold.seat === seat);
      const ttl = held.length ? Math.min(...held.map((hold) => hold.expires - round)) : 0;
      const count = sold[seat] ?? 0;
      const status = count > 1 ? 'over' : count ? 'sold' : ttl ? 'hold' : 'open';
      return `<div class="seat" data-seat="${seat}" data-status="${status}" aria-label="${t('seatsCell', { seat, status: t('seatsStatus_' + status) })}">
        <b>${seat}</b><span>${ttl ? t('seatsTtl', { n: ttl }) : t('seatsStatus_' + status)}</span></div>`;
    }).join('')}</div></div>
    <ul class="arcade-goals" aria-live="polite"><li>${t('seatsAccepted', { ...report, target: event.target })}</li><li>${t('seatsWait', { ...report, limit: event.wait })}</li>
      <li>${t('seatsOversold', report)}</li><li>${t('seatsOverflow', report)}</li><li>${t('seatsExpired', report)}</li></ul>
    <div class="arcade-row"><label class="inspect-field">${t('seatsLock')} <select id="seats-mode" ${round ? 'disabled' : ''}>
      ${seatModes.map((value) => choice(value, t('seatsMode_' + value), mode)).join('')}</select></label>
      <label class="inspect-field">${t('seatsAdmit')} <select id="seats-gate" ${report.done ? 'disabled' : ''}>${gates.map((value) => choice(value, value, admit)).join('')}</select></label>
      <strong>${t('seatsRound', { round, total: event.rounds })}</strong></div>
    ${report.done ? `<p role="status" class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'seatsPassed' : 'seatsMissed')}</p>` :
      `<p>${t('seatsNext', { incoming, queued: report.waiting })}</p>`}
    <div class="result-controls">${report.done ? '' : `<button type="button" class="primary" data-seats-action="step">${t('seatsStep')}</button>`}
      ${round ? `<button type="button" data-seats-action="reset">${t('seatsReset')}</button>` : ''}</div>
    <details class="inspect-group"><summary>${t('seatsRules')}</summary><p>${t('seatsRulesBody')}</p></details>`;
  }

  body.addEventListener('click', ({ target }) => {
    const action = target.closest('[data-seats-action]')?.dataset.seatsAction;
    if (action === 'step') {
      seatStep(state, admit);
      if (seatReport(state).passed) record('seats-' + id);
    } else if (action === 'reset') state = startSeatRush(seatEvents[id], state.mode);
    else return;
    render();
    body.querySelector('[data-seats-action="step"], [data-seats-action="reset"]')?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    if (target.id === 'seats-case') {
      id = target.value;
      admit = 3;
      state = startSeatRush(seatEvents[id]);
    } else if (target.id === 'seats-mode') state = startSeatRush(seatEvents[id], target.value);
    else if (target.id === 'seats-gate') admit = Number(target.value);
    else return;
    render();
    body.querySelector('#' + target.id)?.focus();
  });
  return render;
}
