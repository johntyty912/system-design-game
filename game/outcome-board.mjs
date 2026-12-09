export function connectOutcomeBoard(api, { prefix, cases, options, defaults, evaluate, scene, draw }) {
  const { body, t, choice, solved, record, returnButton } = api;
  const settingAttr = `data-${prefix}-setting`;
  const actionAttr = `data-${prefix}-action`;
  const caseId = `${prefix}-case`;
  let id = cases[0];
  let settings = { ...defaults };
  let result;

  function render() {
    body.innerHTML = `<div class="arcade-row"><label class="inspect-field">${t('arcadeScenario')}
      <select id="${caseId}">${cases.map((key) => choice(key, t(`${prefix}_${key}`) + solved(`${prefix}-${key}`), id)).join('')}</select></label>
      ${returnButton()}</div>
    ${draw ? draw(id, result?.diagram) : `<div class="${scene}" aria-hidden="true"></div>`}
    <div class="city-knobs">${Object.entries(options[id]).map(([key, values]) => `
      <label class="inspect-field">${t(`${prefix}Label_${key}`)}<select ${settingAttr}="${key}">
        ${values.map((value) => choice(value, typeof value === 'string' ? t(`${prefix}Value_${value}`) : value, settings[key])).join('')}</select></label>`).join('')}</div>
    <p>${t(`${prefix}Brief_${id}`)}</p>
    ${result ? `<div class="media-trace" aria-label="${t(`${prefix}Trace_${id}`)}">${result.trace.map(({ key, value }) => `<div><b>${key}</b><small>${value}</small></div>`).join('')}</div>
      <ul class="arcade-goals">${Object.entries(result).filter(([key]) => !['trace', 'passed', 'diagram'].includes(key)).map(([key, n]) =>
        `<li>${t(`${prefix}Stat_${key}`, { n })}</li>`).join('')}</ul>
      <p role="status" class="${result.passed ? 'lab-cleared' : 'lab-missed'}">${t(`${prefix}${result.passed ? 'Passed' : 'Missed'}`)}</p>` : ''}
    <button type="button" class="primary" ${actionAttr}>${t(`${prefix}Run`)}</button>`;
  }

  body.addEventListener('click', ({ target }) => {
    if (!target.closest(`[${actionAttr}]`)) return;
    result = evaluate(id, settings);
    if (result.passed) record(`${prefix}-${id}`);
    render();
    body.querySelector(`[${actionAttr}]`).focus({ preventScroll: true });
  });
  body.addEventListener('change', ({ target }) => {
    const setting = target.getAttribute(settingAttr);
    if (target.id === caseId) {
      id = target.value;
      settings = { ...defaults };
    } else if (setting) settings[setting] = typeof defaults[setting] === 'number' ? Number(target.value) : target.value;
    else return;
    result = undefined;
    render();
    body.querySelector(setting ? `[${settingAttr}="${setting}"]` : `#${caseId}`).focus();
  });
  return render;
}
