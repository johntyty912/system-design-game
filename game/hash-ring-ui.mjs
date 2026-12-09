import { comparePlacement, ringPositions, ringScenarios } from './core/hash-ring.mjs';

function polar(position, radius) {
  const angle = 2 * Math.PI * position / ringPositions;
  return `--x:${(50 + Math.sin(angle) * radius).toFixed(2)}%;--y:${(50 - Math.cos(angle) * radius).toFixed(2)}%`;
}

export function connectHashRing({ body, t, choice, solved, record, returnButton }) {
  let id = 'expansion';
  let selected;
  let result;
  let method = 'ring';
  const letters = 'ABCD';

  function render() {
    const scenario = ringScenarios[id];
    const base = comparePlacement(scenario, scenario.docks[0]);
    const current = result?.[method] ?? base.initial;
    const remapped = new Set(current.moved);
    const nodes = result ? [...scenario.nodes, selected] : scenario.nodes;
    const movementOk = current.moved.length <= scenario.maxMoves;
    const loadOk = current.peak <= scenario.maxLoad;
    body.innerHTML = `<div class="arcade-row">
      <label class="inspect-field">${t('arcadeScenario')}<select id="ring-case">${Object.keys(ringScenarios).map((key) =>
        choice(key, t('ring_' + key) + solved('ring-' + key), id)).join('')}</select></label>${returnButton()}
    </div>
    <div class="ring-layout">
      <div class="ring-board" role="group" aria-label="${t('ringBoard')}">
        <div class="ring-centre"><strong>${result ? current.moved.length : base.keys.length}</strong>
          <span>${t(result ? 'ringMoved' : 'ringKeys')}</span></div>
        ${base.keys.map(({ id: key, position }) => `<span aria-hidden="true" class="ring-key${remapped.has(key) ? ' ring-moved' : ''}"
          data-rack="${current.owners[key]}" style="${polar(position, 39.5 + (key % 3) * 2.2)};--delay:${(key % 8) * 35}ms"></span>`).join('')}
        ${nodes.map((position, rack) => `<span aria-hidden="true" class="ring-node" data-rack="${rack}" style="${polar(position, 31)}">${letters[rack]}</span>`).join('')}
        ${result ? '' : scenario.docks.map((position, index) => `<button type="button" class="ring-dock" data-ring-dock="${position}"
          style="${polar(position, 31)}" aria-label="${t('ringDock', { n: index + 1 })}" aria-pressed="${selected === position}">+</button>`).join('')}
      </div>
      <div class="ring-console">
        <div class="ring-targets" aria-live="polite">
          <div data-met="${!!result && movementOk}"><span>${t('ringMoved')}</span><strong>${result ? current.moved.length : '—'} / ${scenario.maxMoves}</strong></div>
          <div data-met="${!!result && loadOk}"><span>${t('ringRackPeak')}</span><strong>${current.peak} / ${scenario.maxLoad}</strong></div>
        </div>
        <div class="ring-loads" aria-label="${t('ringRackLoad')}">${current.loads.map((load, rack) => `<div data-rack="${rack}">
          <b>${letters[rack]}</b><span class="arcade-meter" aria-hidden="true"><span style="width:${load / base.keys.length * 100}%"></span></span><span>${load}</span>
        </div>`).join('')}</div>
        ${result ? `<div class="ring-actions" role="group" aria-label="${t('ringCompare')}">${['ring', 'modulo'].map((mode) =>
          `<button type="button" data-ring-method="${mode}" aria-pressed="${method === mode}">${t('ringMethod_' + mode)}</button>`).join('')}</div>
          <p class="ring-comparison">${t('ringCompareValues', { ring: result.ring.moved.length, modulo: result.modulo.moved.length })}</p>
          <p class="ring-comparison">${t('ringReplayMisses', current.replay)}</p>
          <p role="status" class="${result.passed ? 'lab-cleared' : 'lab-missed'}">${t(result.passed ? 'ringPassed' : 'ringMissed')}</p>
          <button type="button" data-ring-action="retry">${t('ringRetry')}</button>` : `
          <button type="button" class="primary" data-ring-action="install" ${selected === undefined ? 'disabled' : ''}>${t('ringInstall')}</button>
          <p>${t('ringPick')}</p>`}
      </div>
    </div>
    <details class="inspect-group"><summary>${t('ringRules')}</summary><p>${t('ringRulesBody')}</p></details>`;
  }

  function reset() {
    selected = undefined;
    result = undefined;
    method = 'ring';
  }

  body.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const { ringDock, ringAction, ringMethod } = button.dataset;
    if (ringDock !== undefined) selected = Number(ringDock);
    else if (ringAction === 'install') {
      result = comparePlacement(ringScenarios[id], selected);
      if (!result) return;
      if (result.passed) record('ring-' + id);
    } else if (ringAction === 'retry') reset();
    else if (ringMethod) method = ringMethod;
    else return;
    render();
    const matching = ringDock ? `[data-ring-dock="${ringDock}"]` : ringMethod ? `[data-ring-method="${ringMethod}"]` :
      ringAction === 'install' ? '[data-ring-method="ring"]' : '[data-ring-dock]';
    body.querySelector(matching)?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    if (target.id !== 'ring-case') return;
    id = target.value;
    reset();
    render();
    body.querySelector('#ring-case').focus();
  });
  return render;
}
