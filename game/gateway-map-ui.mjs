import { evaluateGateway, gatewayCases, gatewayDefaults } from './core/gateway-map.mjs';

export function connectGatewayMap({ body, t, choice, solved, record, returnButton }) {
  let id = 'catalog';
  let settings = { ...gatewayDefaults };
  let chosen;
  let result;

  function render() {
    const scenario = gatewayCases[id];
    const baseline = evaluateGateway(scenario, gatewayDefaults).traces.find(({ timeout }) => timeout);
    const { route, gate, queue, latency, timedAt, kind } = baseline;
    const hops = [['gateway', gate], [`${route}Queue`, gate + queue], [route, latency]];
    const pass = chosen === timedAt && result?.passed;
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="gateway-case">${Object.keys(gatewayCases).map((key) => choice(key, t('gateway_' + key) + solved('gateway-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="gateway-trace"><strong>${t('gatewayOriginal', { kind: t('gateway_' + kind), deadline: scenario.deadline })}</strong>
      <div class="gateway-hops">${hops.map(([hop, time]) => `<button type="button" data-gateway-hop="${hop}" aria-pressed="${chosen === hop}">
        <b>${t('gatewayHop_' + hop)}</b><span>${time} ms</span></button>`).join('')}</div></div>
    <div class="city-knobs">${['customer','partner'].map((key) => `<label class="inspect-field">${t('gateway_' + key)}
      <select data-gateway-setting="${key}">${['edge','core'].map((route) => choice(route, t('gatewayHop_' + route), settings[key])).join('')}</select></label>`).join('')}
      <label class="inspect-field">${t('gatewayAdmit')}<select data-gateway-setting="cap">${[2,4,6].map((n) => choice(n,n,settings.cap)).join('')}</select></label></div>
    ${result ? `<ul class="arcade-goals"><li>${t('gatewayCustomers', { n: result.served.customer, total: result.offered.customer })}</li>
      <li>${t('gatewayPartner', { n: result.served.partner, target: scenario.target })}</li><li>${t('gatewayTimeouts', result)}</li>
      <li>${t('gatewayThrottled', result)}</li></ul><p role="status" class="${pass ? 'lab-cleared' : 'lab-missed'}">
      ${t(pass ? 'gatewayPassed' : chosen === timedAt ? 'gatewayRetry' : 'gatewayFindHop')}</p>` : ''}
    <button type="button" class="primary" data-gateway-action>${t('gatewayReplay')}</button>`;
  }

  body.addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    const { gatewayHop } = button.dataset;
    if (gatewayHop) {
      chosen = gatewayHop;
      result = undefined;
    } else if (button.hasAttribute('data-gateway-action')) {
      result = evaluateGateway(gatewayCases[id], settings);
      const baseline = evaluateGateway(gatewayCases[id], gatewayDefaults).traces.find(({ timeout }) => timeout);
      if (result.passed && chosen === baseline.timedAt) record('gateway-' + id);
    } else return;
    render();
    body.querySelector(gatewayHop ? `[data-gateway-hop="${gatewayHop}"]` : '[data-gateway-action]')?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    const { gatewaySetting } = target.dataset;
    if (target.id === 'gateway-case') {
      id = target.value;
      settings = { ...gatewayDefaults };
      chosen = undefined;
    } else if (gatewaySetting) settings[gatewaySetting] = gatewaySetting === 'cap' ? Number(target.value) : target.value;
    else return;
    result = undefined;
    render();
    body.querySelector(gatewaySetting ? `[data-gateway-setting="${gatewaySetting}"]` : '#' + target.id)?.focus();
  });
  return render;
}
