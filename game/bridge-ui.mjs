import { bridgeReport, bridgeShifts, bridgeStep, startBridge } from './core/bridge.mjs';

export function connectBridge({ body, t, choice, solved, record, returnButton }) {
  let id = 'inventory';
  let state = startBridge(bridgeShifts[id]);

  function render() {
    const report = bridgeReport(state);
    const step = state.history.length;
    const last = state.history.at(-1);
    const next = state.shift.events[step];
    const connected = (next ?? last).connected;
    const site = (side) => `<div class="bridge-site" data-active="${side === next?.side}">
      <strong>${t('bridge_' + side)}</strong>
      <div class="bridge-racks" aria-hidden="true">${'<span></span>'.repeat(side === 'west' ? 2 : 1)}</div>
      <b>v${state.replicas[side]}</b>
      <small>${t(side === 'west' ? 'bridgeMajority' : 'bridgeMinority')}</small></div>`;
    body.innerHTML = `<div class="arcade-row">
      <label class="inspect-field">${t('arcadeScenario')}<select id="bridge-case">${Object.keys(bridgeShifts).map((key) =>
        choice(key, t('bridge_' + key) + solved('bridge-' + key), id)).join('')}</select></label>${returnButton()}
    </div>
    <div class="bridge-stage">
      ${site('west')}
      <div class="bridge-line" data-connected="${connected}"><b aria-hidden="true">${connected ? '↔' : '×'}</b>
        <span>${t(connected ? 'bridgeOnline' : 'bridgeDown')}</span></div>
      ${site('east')}
    </div>
    <div class="index-meters" aria-live="polite">
      ${['stale', 'rejected'].map((key) => `<div data-over="${report[key] > state.shift[key]}"><span>${t('bridgeScore_' + key)}</span>
        <strong>${report[key]} / ${state.shift[key]}</strong></div>`).join('')}
    </div>
    ${last ? `<p class="bridge-result" role="status">${t('bridgeResult_' + last.outcome, last)}</p>` : ''}
    ${next ? `<div class="bridge-request"><strong>${t('bridgeRequest', { n: step + 1, total: state.shift.events.length,
      action: t('bridgeAction_' + next.action), side: t('bridge_' + next.side) })}</strong></div>
      <div class="result-controls">${['quorum', 'local'].map((policy) =>
        `<button type="button" class="${policy === 'quorum' ? 'primary' : 'quiet'}" data-bridge-policy="${policy}">${t('bridgePolicy_' + policy)}</button>`).join('')}</div>` :
      `<p class="${report.passed ? 'lab-cleared' : 'lab-missed'}">${t(report.passed ? 'bridgePassed' : 'bridgeMissed')}</p>`}
    ${step ? `<button type="button" data-bridge-reset>${t('bridgeRestart')}</button>` : ''}
    <details class="inspect-group"><summary>${t('bridgeRules')}</summary><p>${t('bridgeRulesBody')}</p></details>`;
  }

  body.addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    const { bridgePolicy } = button.dataset;
    if (bridgePolicy) {
      bridgeStep(state, bridgePolicy);
      if (bridgeReport(state).passed) record('bridge-' + id);
    } else if (button.hasAttribute('data-bridge-reset')) state = startBridge(bridgeShifts[id]);
    else return;
    render();
    const same = bridgePolicy && body.querySelector(`[data-bridge-policy="${bridgePolicy}"]`);
    (same || body.querySelector('[data-bridge-policy], [data-bridge-reset]'))?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    if (target.id !== 'bridge-case') return;
    id = target.value;
    state = startBridge(bridgeShifts[id]);
    render();
    body.querySelector('#bridge-case').focus();
  });
  return render;
}
