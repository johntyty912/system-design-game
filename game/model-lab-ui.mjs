import { connectOutcomeBoard } from './outcome-board.mjs';
import { evaluateModel, modelCases, modelDefaults, modelOptions } from './core/model-lab.mjs';

export function connectModelLab(api) {
  const { t } = api;
  function draw(id, diagram) {
    if (!diagram) return `<div class="model-idle ${id}" aria-hidden="true">${Array.from({ length: 9 }, () => '<i></i>').join('')}</div>`;
    if (id === 'inference') {
      const end = Math.max(...diagram.batches.map(({ finish }) => finish)) + 1;
      return `<div class="gpu-rack" aria-label="${t('modelBatches')}">${Array.from({ length: diagram.workers }, (_, index) =>
        `<div><span>GPU ${index + 1}</span><div class="gpu-track">${diagram.batches.filter(({ lane }) => lane === index)
          .map(({ start, finish, count }) => `<b style="left:${start / end * 100}%;width:${(finish - start) / end * 100}%">${count}</b>`).join('')}</div></div>`).join('')}</div>`;
    }
    const spot = ([x, y]) => `left:${x * 10}%;top:${(y - 2) * 17}%`;
    return `<div class="vector-field" role="img" aria-label="${t('modelCandidates')}">${diagram.cells.flatMap((cell) =>
      cell.points.map((point) => `<i class="${diagram.found.includes(point) ? 'match' : diagram.visited.includes(cell) ? 'visited' : ''}"
        style="${spot(point)}"></i>`)).join('')}<b style="${spot(diagram.query)}">+</b></div>`;
  }

  return connectOutcomeBoard(api, { prefix: 'model', cases: modelCases, defaults: modelDefaults, options: modelOptions, evaluate: evaluateModel, draw });
}
