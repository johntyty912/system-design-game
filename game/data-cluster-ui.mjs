import { clusterCases, clusterDefaults, clusterOptions, evaluateCluster } from './core/data-cluster.mjs';

export function connectDataCluster({ body, t, choice, solved, record, returnButton }) {
  let id = 'wide';
  let settings = { ...clusterDefaults };
  let result;

  function render() {
    const scenario = clusterCases[id];
    const batches = result?.trace ?? [];
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="cluster-case">${Object.keys(clusterCases).map((key) => choice(key, t('cluster_' + key) + solved('cluster-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="contract-knobs">${Object.entries(clusterOptions).filter(([key]) => key !== 'bulk' || scenario.admitted).map(([key, values]) => `
      <label class="inspect-field">${t('clusterLabel_' + key)}<select data-cluster-setting="${key}">
        ${values.map((value) => choice(value, typeof value === 'string' ? t('clusterValue_' + value) : value, settings[key])).join('')}</select></label>`).join('')}</div>
    ${scenario.admitted ? `<label><input type="checkbox" id="cluster-isolate" ${settings.isolate ? 'checked' : ''}> ${t('clusterIsolate')}</label>` : ''}
    <div class="cluster-lanes">${[0,1,2].map((i) => `<section><h3>${t('scoreShard', { n: i + 1 })}</h3>
      <div class="cluster-bars">${batches.map((wave) => `<span data-dropped="${wave[i].dropped > 0}"
        style="--height:${Math.min(100, wave[i].requested * 5)}%">${wave[i].requested}</span>`).join('')}</div></section>`).join('')}</div>
    <p>${t('clusterBrief_' + id)}</p>
    ${result ? `<ul class="arcade-goals"><li>${t('clusterServed', result)}</li><li>${t('clusterDropped', result)}</li><li>${t('clusterStale', result)}</li>
      <li>${t('clusterLag', result)}</li><li>${t('clusterReplicaReads', { ...result, target: scenario.minReplica })}</li>
      ${scenario.admitted ? `<li>${t('clusterBulk', { ...result, target: scenario.minBulk })}</li>` : ''}</ul>
      <p role="status" class="${result.passed ? 'lab-cleared' : 'lab-missed'}">${t(result.passed ? 'clusterPassed' : 'clusterMissed')}</p>` : ''}
    <button type="button" class="primary" data-cluster-action>${t('clusterRun')}</button>`;
  }

  body.addEventListener('click', ({ target }) => {
    if (!target.closest('[data-cluster-action]')) return;
    result = evaluateCluster(clusterCases[id], settings);
    if (result.passed) record('cluster-' + id);
    render();
    body.querySelector('[data-cluster-action]').focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    const { clusterSetting } = target.dataset;
    if (target.id === 'cluster-case') {
      id = target.value;
      settings = { ...clusterDefaults };
    } else if (target.id === 'cluster-isolate') settings.isolate = target.checked;
    else if (clusterSetting) settings[clusterSetting] = clusterSetting === 'bulk' ? Number(target.value) : target.value;
    else return;
    result = undefined;
    render();
    body.querySelector(clusterSetting ? `[data-cluster-setting="${clusterSetting}"]` : '#' + target.id)?.focus();
  });
  return render;
}
