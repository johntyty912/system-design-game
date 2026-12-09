import { cityHeight, cityWidth, dispatchCity, rideBatches, ridePositions, searchCity, streetDistance, venueCases, venues } from './core/city-grid.mjs';

export function connectCityGrid({ body, t, choice, solved, record, returnButton }) {
  let id = 'cafe';
  let radius = 1;
  let cellSize = 0;
  let filter = false;
  let search;
  let batch = 0;
  let refreshed = false;
  let atomic = true;
  let assignments = ['', ''];
  let focusedRider = 0;
  let verdict;

  function grid(content, origin, reach) {
    return `<div class="city-map" aria-label="${t('cityMap')}">${Array.from({ length: cityWidth * cityHeight }, (_, i) => {
      const pos = { x: i % cityWidth, y: Math.floor(i / cityWidth) };
      return `<div class="city-cell" data-in-range="${origin ? streetDistance(pos, origin) <= reach : false}">${content(pos)}</div>`;
    }).join('')}</div>`;
  }
  const located = (pos, item) => pos.x === item.x && pos.y === item.y;

  function render() {
    const rideMode = id === 'rides';
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="city-case">${['cafe', 'market', 'rides'].map((key) => choice(key, t('city_' + key) + solved('city-' + key), id)).join('')}</select></label>
      ${returnButton()}</div><div class="city-scene" aria-hidden="true"></div>${rideMode ? renderRides() : renderVenues()}`;
  }

  function renderVenues() {
    const scenario = venueCases[id];
    const resultIds = new Set(search?.results.map(({ id }) => id));
    return `<div class="city-knobs">
      <label class="inspect-field">${t('cityRadius')}<select id="city-radius">${[1, 2, 3, 4].map((n) => choice(n, n, radius)).join('')}</select></label>
      <label class="inspect-field">${t('cityIndex')}<select id="city-cell-size">${[0, 1, 2, 3].map((n) => choice(n, n ? t('cityCellSize', { n }) : t('searchMethod_scan'), cellSize)).join('')}</select></label>
      <label><input type="checkbox" id="city-filter" ${filter ? 'checked' : ''}> ${t('cityFilter')}</label></div>
      ${grid((pos) => {
        const item = venues.find((entry) => located(pos, entry));
        return (located(pos, scenario.origin) ? `<span class="city-origin" aria-label="${t('cityOrigin')}">◎</span>` : '') +
          (item ? `<span class="city-marker" data-found="${resultIds.has(item.id)}" aria-label="${t('cityMarker', { kind: t('cityKind_' + item.kind), id: item.id })}">
            <span aria-hidden="true">${item.kind === 'coffee' ? '☕' : '▣'}</span>${item.id}</span>` : '');
      }, scenario.origin, radius)}
      <ul class="arcade-goals"><li>${t('cityRequested', { kind: t('cityKind_' + scenario.kind), n: scenario.reach })}</li>
        <li>${t('cityScanned', { n: search?.candidates.length ?? '—', cap: scenario.scanLimit })}</li>
        <li>${t('cityLookups', { n: search?.lookups ?? '—', cap: scenario.lookupLimit })}</li>
        <li>${t('cityRelevant', { n: search?.correct ?? '—', expected: search?.expected ?? '—', result: search?.results.length ?? '—' })}</li></ul>
      ${search ? `<p role="status" class="${search.passed ? 'lab-cleared' : 'lab-missed'}">${t(search.passed ? 'cityPassed' : 'cityMissed')}</p>` : ''}
      <button type="button" class="primary" data-city-action="search">${t('citySearch')}</button>`;
  }

  function renderRides() {
    const wave = rideBatches[batch];
    const cars = ridePositions(wave, refreshed);
    return `${grid((pos) => {
      const rider = wave.riders.findIndex((entry) => located(pos, entry));
      const car = cars.find((entry) => located(pos, entry));
      return (rider >= 0 ? `<span class="city-origin">R${rider + 1}</span>` : '') + (car ?
        `<button type="button" data-city-driver="${car.id}" class="city-driver" data-stale="${car.age > 1}" aria-label="${t('cityDriver', car)}"
          ${verdict?.passed ? 'disabled' : ''}>${car.id}</button>` : '');
    })}
      <div class="city-knobs">${assignments.map((value, index) => `<label class="inspect-field" data-active="${focusedRider === index}">
        ${t('cityPassenger', { n: index + 1 })}<select data-city-rider="${index}" ${verdict?.passed ? 'disabled' : ''}>
          ${choice('', '—', value)}${cars.map(({ id, age }) => choice(id, t('cityDriver', { id, age }), value)).join('')}</select></label>`).join('')}
        <label><input type="checkbox" id="city-atomic" ${atomic ? 'checked' : ''} ${verdict?.passed ? 'disabled' : ''}> ${t('cityReserve')}</label></div>
      <p>${t('cityBatch', { n: batch + 1, total: rideBatches.length })}</p>
      ${verdict ? `<p role="status" class="${verdict.passed ? 'lab-cleared' : 'lab-missed'}">${t(verdict.passed ? 'cityDispatchPassed' : 'cityDispatchMissed', verdict)}</p>` : ''}
      <div class="result-controls">${verdict?.passed ? (batch < rideBatches.length - 1 ? `<button type="button" class="primary" data-city-action="next">${t('cityNext')}</button>` :
        `<button type="button" data-city-action="replay">${t('cityReplay')}</button>`) :
        `<button type="button" data-city-action="refresh" ${refreshed ? 'disabled' : ''}>${t('cityRefresh')}</button>
        <button type="button" class="primary" data-city-action="dispatch">${t('cityDispatch')}</button>`}</div>`;
  }

  function resetRides() {
    refreshed = false;
    assignments = ['', ''];
    focusedRider = 0;
    verdict = undefined;
  }

  body.addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    const { cityAction, cityDriver } = button.dataset;
    if (cityDriver) {
      assignments[focusedRider] = cityDriver;
      focusedRider = 1 - focusedRider;
      verdict = undefined;
    } else if (cityAction === 'search') {
      search = searchCity(venueCases[id], radius, cellSize, filter);
      if (search.passed) record('city-' + id);
    } else if (cityAction === 'refresh') {
      refreshed = true;
      verdict = undefined;
    } else if (cityAction === 'dispatch') {
      verdict = dispatchCity(rideBatches[batch], assignments, refreshed, atomic);
      if (verdict.passed && batch === rideBatches.length - 1) record('city-rides');
    } else if (cityAction === 'next') {
      batch += 1;
      resetRides();
    } else if (cityAction === 'replay') {
      batch = 0;
      resetRides();
    } else return;
    render();
    const focus = cityDriver ? `[data-city-rider="${focusedRider}"]` : `[data-city-action="${cityAction}"]:not(:disabled)`;
    (body.querySelector(focus) ?? body.querySelector('[data-city-action]:not(:disabled)'))?.focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    const { cityRider } = target.dataset;
    if (target.id === 'city-case') {
      id = target.value;
      search = undefined;
      batch = 0;
      resetRides();
    } else if (target.id === 'city-radius') {
      radius = Number(target.value);
      search = undefined;
    } else if (target.id === 'city-cell-size') {
      cellSize = Number(target.value);
      search = undefined;
    } else if (target.id === 'city-filter') {
      filter = target.checked;
      search = undefined;
    } else if (target.id === 'city-atomic') atomic = target.checked;
    else if (cityRider !== undefined) {
      assignments[Number(cityRider)] = target.value;
      focusedRider = 1 - Number(cityRider);
      verdict = undefined;
    } else return;
    render();
    const focus = cityRider !== undefined ? `[data-city-rider="${cityRider}"]` : '#' + target.id;
    body.querySelector(focus)?.focus();
  });
  return render;
}
