import { beginMoveRelay, clearedMatch, matchClocks, movePackets, receiveMove, receivedPackets, reconnectMatch } from './core/move-relay.mjs';

export function connectMoveRelay({ body, t, record, returnButton }) {
  let state = beginMoveRelay();
  function render() {
    const clocks = matchClocks(state);
    const passed = clearedMatch(state);
    const finished = state.next > movePackets.length;
    body.innerHTML = `<div class="arcade-row"><p>${t('moveBrief')}</p>${returnButton()}</div>
      <div class="move-layout"><div class="move-board" role="group" aria-label="${t('moveBoard')}">${Array.from({ length: 64 }, (_, i) => {
        const file = i % 8;
        const rank = Math.floor(i / 8);
        const square = `${'abcdefgh'[file]}${8 - rank}`;
        return `<span class="${(file + rank) % 2 ? 'dark-square' : 'light-square'}" aria-hidden="true">${state.board[square] ?? ''}</span>`;
      }).join('')}</div>
      <div class="move-controls">
        <div class="move-clocks"><strong aria-label="${t('moveWhite')}" class="${state.next % 2 ? 'is-turn' : ''}">♔ ${clocks.white}s</strong>
          <strong aria-label="${t('moveBlack')}" class="${state.next % 2 ? '' : 'is-turn'}">♚ ${clocks.black}s</strong></div>
        <p>${t(finished ? 'moveFinished' : 'moveNext', { n: state.next })}</p>
        <div class="move-packets">${receivedPackets.map((id, index) => {
          const { from, to } = movePackets[id - 1];
          return `<button type="button" data-move-packet="${index}" ${finished ? 'disabled' : ''}>${id} · ${from}→${to}</button>`;
        }).join('')}</div>
        <div class="city-knobs">
          <button type="button" data-move-sync="server" ${finished ? 'disabled' : ''}>${t('moveServer')}</button>
          <button type="button" data-move-sync="local" ${finished ? 'disabled' : ''}>${t('moveLocal')}</button>
        </div>
        <p role="status" class="${finished ? passed ? 'lab-cleared' : 'lab-missed' : ''}">${t(finished ? passed ? 'moveCleared' : 'moveMissed' : `moveStatus_${state.status}`)}</p>
        <button type="button" data-move-reset>${t('moveReset')}</button>
      </div></div>`;
  }

  body.addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-move-reset')) state = beginMoveRelay();
    else if (button.dataset.movePacket !== undefined) state = receiveMove(state, receivedPackets[Number(button.dataset.movePacket)]);
    else if (button.dataset.moveSync) state = reconnectMatch(state, button.dataset.moveSync);
    else return;
    if (clearedMatch(state)) record('move-reconnect');
    render();
    const attr = button.getAttributeNames().find((name) => name.startsWith('data-move-'));
    const same = body.querySelector(`[${attr}="${button.getAttribute(attr)}"]`);
    (same?.disabled ? body.querySelector('[data-move-reset]') : same)?.focus({ preventScroll: true });
  });
  return render;
}
