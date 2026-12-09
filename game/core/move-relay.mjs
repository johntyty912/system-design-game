export const movePackets = [
  { id: 1, side: 'white', time: 3, from: 'e2', to: 'e4' },
  { id: 2, side: 'black', time: 7, from: 'e7', to: 'e5' },
  { id: 3, side: 'white', time: 11, from: 'g1', to: 'f3' },
  { id: 4, side: 'black', time: 15, from: 'b8', to: 'c6' },
];
export const receivedPackets = [2, 1, 1, 4];
const timeAtFinish = 17;

export function beginMoveRelay() {
  return { board: { e2: '♙', e7: '♟', g1: '♘', b8: '♞' }, clocks: { white: 20, black: 20 }, next: 1, time: 0, status: 'ready' };
}

function applyMove(state, packet) {
  const clocks = { ...state.clocks, [packet.side]: state.clocks[packet.side] - (packet.time - state.time) };
  const board = { ...state.board, [packet.to]: state.board[packet.from] };
  delete board[packet.from];
  return { board, clocks, next: state.next + 1, time: packet.time, status: 'applied' };
}

export function receiveMove(state, id) {
  if (!receivedPackets.includes(id)) return state;
  if (id < state.next) return { ...state, status: 'duplicate' };
  if (id > state.next) return { ...state, status: 'gap' };
  return applyMove(state, movePackets[id - 1]);
}

export function reconnectMatch(state, source) {
  if (state.next < 3 || state.next > 4) return { ...state, status: 'syncEarly' };
  const remote = movePackets.slice(0, 3).reduce(applyMove, beginMoveRelay());
  return { ...remote, clocks: source === 'server' ? remote.clocks : state.clocks, status: 'synced' };
}

export function matchClocks(state) {
  if (state.next <= movePackets.length) return state.clocks;
  return { ...state.clocks, white: state.clocks.white - (timeAtFinish - state.time) };
}

export function clearedMatch(state) {
  const clocks = matchClocks(state);
  return state.next === 5 && clocks.white === 11 && clocks.black === 12;
}
