import { chunkSize, planSync, publishSync, refreshSync, startSync, syncCases } from './core/chunk-sync.mjs';

export function connectChunkSync({ body, t, choice, solved, record, returnButton }) {
  let id = 'delta';
  let state = startSync(syncCases[id]);
  let resolution = {};
  let selected = new Set();
  let result;

  function render() {
    const tiles = planSync(state, resolution);
    const bytes = selected.size * chunkSize;
    const policy = Object.values(state.scenario.conflicts)[0];
    const canEdit = !state.published && result?.status !== 'stale';
    const blocks = (key) => tiles.map((chunk, index) => `<span class="sync-block" data-diff="${chunk.local !== chunk.remote}"
      aria-label="${t('syncBlock', { n: index + 1, hash: chunk[key] ?? '—' })}">${chunk[key] ?? '·'}</span>`).join('');
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="sync-case">${Object.keys(syncCases).map((key) => choice(key, t('sync_' + key) + solved('sync-' + key), id)).join('')}</select></label>
      ${returnButton()}</div>
    <div class="sync-board">
      <div class="sync-strip"><strong>${t('syncDevice')}</strong>${blocks('local')}</div>
      <div class="sync-strip"><strong>${t('syncCloud', { revision: state.seen })}</strong>${blocks('remote')}</div>
      <div class="sync-strip sync-overlay"><strong>${t('syncPlan')}</strong>${tiles.map((chunk, index) => `
        <button type="button" class="sync-block" data-sync-upload="${index}" ${!canEdit || !chunk.result ? 'disabled' : ''}
          aria-label="${t('syncInclude', { n: index + 1, hash: chunk.result ?? '—' })}" aria-pressed="${selected.has(index)}">${chunk.result ?? '?'}</button>`).join('')}</div>
    </div>
    ${policy ? `<p>${t('syncPolicy_' + policy)}</p>` : ''}
    ${tiles.map((chunk, index) => chunk.conflict && canEdit ? `<div class="sync-conflict"><strong>${t('syncConflict', { n: index + 1 })}</strong>
      ${['local', 'remote'].map((key) => `<button type="button" data-sync-resolve="${index}" data-source="${key}"
        aria-pressed="${resolution[index] === key}">${t('syncKeep_' + key, { hash: chunk[key] })}</button>`).join('')}</div>` : '').join('')}
    <ul class="arcade-goals"><li>${t('syncTransfer', { bytes, budget: state.scenario.budget })}</li><li>${t('syncChunkSize', { size: chunkSize })}</li></ul>
    ${result ? `<p role="status" class="${result.status === 'passed' ? 'lab-cleared' : 'lab-missed'}">${t('syncResult_' + result.status, result)}</p>` :
      `<p>${t('syncPick')}</p>`}
    <div class="result-controls">${canEdit ? `<button type="button" class="primary" data-sync-action="publish">${t('syncPublish')}</button>` : ''}
      ${result?.status === 'stale' ? `<button type="button" class="primary" data-sync-action="refresh">${t('syncRefresh')}</button>` : ''}
      ${result || selected.size ? `<button type="button" data-sync-action="reset">${t('syncReset')}</button>` : ''}</div>
    <details class="inspect-group"><summary>${t('syncRules')}</summary><p>${t('syncRulesBody')}</p></details>`;
  }

  function reset() {
    state = startSync(syncCases[id]);
    resolution = {};
    selected = new Set();
    result = undefined;
  }

  body.addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    const { syncAction, syncUpload, syncResolve, source } = button.dataset;
    if (syncUpload !== undefined) {
      const index = Number(syncUpload);
      if (selected.has(index)) selected.delete(index);
      else selected.add(index);
      result = undefined;
    } else if (syncResolve !== undefined) {
      resolution[syncResolve] = source;
      selected.delete(Number(syncResolve));
      result = undefined;
    } else if (syncAction === 'publish') {
      result = publishSync(state, resolution, [...selected]);
      if (result.status === 'passed') record('sync-' + id);
    } else if (syncAction === 'refresh') {
      refreshSync(state);
      resolution = {};
      selected.clear();
      result = undefined;
    } else if (syncAction === 'reset') reset();
    else return;
    render();
    const focus = syncUpload !== undefined ? `[data-sync-upload="${syncUpload}"]` : syncResolve !== undefined ?
      `[data-sync-resolve="${syncResolve}"][data-source="${source}"]` : '.result-controls button';
    body.querySelector(focus)?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    if (target.id !== 'sync-case') return;
    id = target.value;
    reset();
    render();
    body.querySelector('#sync-case').focus();
  });
  return render;
}
