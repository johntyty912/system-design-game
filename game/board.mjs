import { isReadPath, models } from './core/mission.mjs';
import { reserveGroup } from './core/on-call.mjs';
import { paintFloor, paintMachine } from './factory-art.mjs';

export const marks = { traffic: '◉', lb: '⋔', app: '▤', cache: 'ϟ', db: '▱', replica: '≋', shard: '◇' };
export const glyph = (type) => `<span class="glyph" data-type="${type}" aria-hidden="true">${marks[type]}</span>`;

export function surface(canvas) {
  const { clientWidth: width, clientHeight: height } = canvas;
  const scale = Math.min(devicePixelRatio || 1, 2);
  const pixelWidth = Math.round(width * scale);
  const pixelHeight = Math.round(height * scale);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}

export function createBoard({ getState, select, move, translate }) {
  const viewport = document.getElementById('viewport');
  const world = document.getElementById('world');
  const canvas = document.getElementById('wires');
  const floor = document.getElementById('factory-floor');
  const boardNodes = document.getElementById('nodes');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const nodes = new Map();
  let pan = { x: 0, y: 0 };
  let zoom = 1;
  let drag;

  new ResizeObserver(() => {
    const { ctx, width, height } = surface(floor);
    paintFloor(ctx, width, height);
  }).observe(viewport);

  function applyCamera() {
    world.style.transform = `translate(${pan.x}px,${pan.y}px) scale(${zoom})`;
    document.getElementById('zoom-reset').textContent = `${Math.round(zoom * 100)}%`;
  }
  function adjustZoom(delta) {
    if (!delta) pan = { x: 0, y: 0 };
    zoom = delta ? Math.max(0.65, Math.min(1.7, Math.round((zoom + delta) * 100) / 100)) : 1;
    applyCamera();
  }
  document.getElementById('zoom-in').addEventListener('click', () => adjustZoom(0.15));
  document.getElementById('zoom-out').addEventListener('click', () => adjustZoom(-0.15));
  document.getElementById('zoom-reset').addEventListener('click', () => adjustZoom(0));

  function render(graph, selected) {
    const active = document.activeElement;
    const focused = active?.dataset?.node;
    for (const [id, button] of nodes) {
      if (!graph.nodes.some((node) => node.id === id)) {
        button.remove();
        nodes.delete(id);
      }
    }
    for (const node of graph.nodes) {
      let button = nodes.get(node.id);
      if (!button) {
        button = document.createElement('button');
        button.className = 'node';
        button.type = 'button';
        button.dataset.node = node.id;
        button.dataset.gaWorldObject = '';
        button.innerHTML = '<canvas class="machine" width="224" height="144" aria-hidden="true"></canvas>' +
          '<span class="nameplate"><span class="node-label"></span><span class="node-status"></span></span>' +
          '<span class="node-load" aria-hidden="true"><i></i></span>' +
          (node.type !== 'traffic' ? '<i class="port input" aria-hidden="true"></i>' : '') +
          (!['cache', 'replica'].includes(node.type) ? '<i class="port output" aria-hidden="true"></i>' : '');
        boardNodes.append(button);
        paintMachine(button.querySelector('canvas'), node.type);
        nodes.set(node.id, button);
      }
      button.querySelector('.node-label').textContent = translate(node.type) + (node.type === 'traffic' ? '' : ` ${node.id.split('-').at(-1)}`);
      button.style.left = `${node.x}%`;
      button.style.top = `${node.y}%`;
      button.setAttribute('aria-pressed', node.id === selected);
      if (focused === node.id && document.activeElement !== button) button.focus({ preventScroll: true });
    }
    updateHealth();
  }

  function updateHealth() {
    const { graph, run } = getState();
    for (const node of graph.nodes) {
      const button = nodes.get(node.id);
      if (!button) continue;
      const current = run.health[node.id];
      const warning = Boolean(current?.queue || current?.dropped || current?.down);
      const standby = Boolean(run.shift && reserveGroup[node.id] && reserveGroup[node.id] !== run.shift.active);
      button.dataset.warning = warning;
      button.dataset.standby = standby;
      const status = node.type === 'traffic' ? 'HTTP' : current?.down ? translate('offline') :
        standby ? translate('shiftNodeStandby') : warning ? '▲ ' + translate('busyNode') :
          current?.used ? translate('okNode') : `${models[node.type].rate.toLocaleString()} /s`;
      const text = button.querySelector('.node-status');
      if (text.textContent !== status) text.textContent = status;
      button.querySelector('.node-load i').style.width = `${(current?.utilization || 0) * 100}%`;
    }
  }

  boardNodes.addEventListener('click', (event) => {
    const node = event.target.closest('[data-node]');
    if (node) select(node.dataset.node);
  });
  boardNodes.addEventListener('keydown', (event) => {
    if (!event.altKey || !event.key.startsWith('Arrow') || getState().run.shift) return;
    const id = event.target.closest('[data-node]')?.dataset.node;
    const node = getState().graph.nodes.find((item) => item.id === id);
    if (!node) return;
    event.preventDefault();
    move(id, node.x + (event.key === 'ArrowRight' ? 4 : event.key === 'ArrowLeft' ? -4 : 0),
      node.y + (event.key === 'ArrowDown' ? 5 : event.key === 'ArrowUp' ? -5 : 0));
  });
  viewport.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || drag) return;
    const button = event.target.closest('[data-node]');
    if (button && (getState().mode === 'ready' || getState().run.shift)) return;
    drag = { id: event.pointerId, button, x: event.clientX, y: event.clientY, pan: { ...pan }, active: false,
      originalX: parseFloat(button?.style.left), originalY: parseFloat(button?.style.top) };
    // Capture only after motion so clicks still target the node itself.
  });
  viewport.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.active && Math.hypot(dx, dy) < 5) return;
    if (!drag.active) viewport.setPointerCapture(event.pointerId);
    drag.active = true;
    if (drag.button) {
      drag.button.dataset.dragging = true;
      drag.button.style.left = `${drag.originalX + dx / zoom / world.clientWidth * 100}%`;
      drag.button.style.top = `${drag.originalY + dy / zoom / world.clientHeight * 100}%`;
    } else {
      pan = { x: Math.max(-world.clientWidth / 2, Math.min(world.clientWidth / 2, drag.pan.x + dx)),
        y: Math.max(-world.clientHeight / 2, Math.min(world.clientHeight / 2, drag.pan.y + dy)) };
      applyCamera();
    }
  });
  function finishDrag(event, commit) {
    if (drag?.id !== event.pointerId) return;
    const { button, active, originalX, originalY } = drag;
    drag = null;
    if (!button || !active) return;
    delete button.dataset.dragging;
    if (commit) move(button.dataset.node, parseFloat(button.style.left), parseFloat(button.style.top));
    else {
      button.style.left = `${originalX}%`;
      button.style.top = `${originalY}%`;
    }
  }
  viewport.addEventListener('pointerup', (event) => finishDrag(event, true));
  viewport.addEventListener('pointercancel', (event) => finishDrag(event, false));
  viewport.addEventListener('lostpointercapture', (event) => finishDrag(event, false));
  viewport.addEventListener('pointerleave', () => { if (drag && !drag.active) drag = null; });

  function draw(time) {
    const { ctx, width, height } = surface(canvas);
    const { mode, graph, run } = getState();
    for (const [from, to] of graph.edges) {
      const source = nodes.get(from);
      const target = nodes.get(to);
      if (!source || !target) continue;
      const x1 = parseFloat(source.style.left) * width / 100 + source.offsetWidth / 2 - 5;
      const y1 = parseFloat(source.style.top) * height / 100 + 7;
      const x2 = parseFloat(target.style.left) * width / 100 - target.offsetWidth / 2 + 5;
      const y2 = parseFloat(target.style.top) * height / 100 + 7;
      const read = isReadPath(from.split('-')[0], to.split('-')[0]);
      const offline = run.health[from]?.down || run.health[to]?.down;
      const intensity = run.health[to]?.used || (from === 'traffic-1' && run.tick);
      const tint = offline ? '#ffc379' : read ? '#91d8b7' : '#e1cba0';
      const mid = (x1 + x2) / 2;
      const trace = new Path2D();
      trace.moveTo(x1, y1);
      trace.bezierCurveTo(mid, y1, mid, y2, x2, y2);
      ctx.lineWidth = 11;
      ctx.strokeStyle = '#1f2a30';
      ctx.stroke(trace);
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#7b8173';
      ctx.stroke(trace);
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#3e4a4b';
      ctx.stroke(trace);
      ctx.lineWidth = 4;
      ctx.strokeStyle = read ? '#6ba691' : '#a79b79';
      ctx.setLineDash([2, 4]);
      ctx.stroke(trace);
      ctx.setLineDash([]);
      if (mode === 'running' && intensity && !offline && !reduceMotion.matches) {
        const t = (time / 1050 + x1 * 0.012) % 1;
        const u = 1 - t;
        const x = u ** 3 * x1 + 3 * u * t * mid + t ** 3 * x2;
        const y = u ** 3 * y1 + 3 * u ** 2 * t * y1 + 3 * u * t ** 2 * y2 + t ** 3 * y2;
        ctx.fillStyle = '#161f25';
        ctx.fillRect(x - 5, y - 5, 10, 10);
        ctx.fillStyle = tint;
        ctx.fillRect(x - 3.5, y - 3.5, 7, 7);
      } else if (offline) {
        ctx.strokeStyle = tint;
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 4]);
        ctx.stroke(trace);
        ctx.setLineDash([]);
      }
    }
  }
  return { render, updateHealth, draw, focus: (id) => nodes.get(id)?.focus() };
}
