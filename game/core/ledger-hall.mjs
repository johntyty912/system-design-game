export const ledgerCases = ['auction','trade','inventory','donations','lease'];
export const ledgerDefaults = { order: 'arrival', atomic: 'split', scope: 'global', dedupe: 'off', ttl: 4, fence: 'off' };
export const ledgerOptions = {
  auction: { order: ['arrival','sequence'], dedupe: ['off','on'] }, trade: { order: ['arrival','sequence'], atomic: ['split','locked'] },
  inventory: { atomic: ['split','locked'], scope: ['global','row'] }, donations: { atomic: ['split','locked'], dedupe: ['off','on'] },
  lease: { ttl: [2,4], fence: ['off','on'] },
};

function auction({ order, dedupe }) {
  const bids = [[2,'B',24],[1,'A',20],[3,'C',31],[5,'D',50]];
  if (order === 'sequence') bids.sort((a,b) => a[0] - b[0]);
  let highest = 0;
  const accepted = [];
  const trace = bids.map(([sequence,key,bid]) => {
    if (sequence < 4 && bid > highest) {
      accepted.push(key);
      highest = bid;
    }
    return { key, value: highest };
  });
  const settlement = [accepted.at(-1), accepted.at(-1)];
  const grants = dedupe === 'on' ? new Set(settlement).size : settlement.length;
  return { trace, highest, grants, accepted: accepted.length, passed: accepted.join('') === 'ABC' && grants === 1 };
}

function trade({ order, atomic }) {
  const requests = [[2,'B',3,20],[1,'A',3,20]];
  if (order === 'sequence') requests.sort((a,b) => a[0] - b[0]);
  let cash = 100;
  let shares = 0;
  const trace = requests.map(([,key,quantity,price]) => {
    if ((atomic === 'locked' ? cash : 100) < quantity * price) return { key, value: '–' };
    shares += quantity;
    cash -= quantity * price;
    return { key, value: cash };
  });
  if (shares >= 2) {
    shares -= 2;
    cash += 50;
    trace.push({ key: 'C', value: cash });
  }
  return { trace, cash, shares, passed: trace[0].key === 'A' && cash === 90 && shares === 1 };
}

function inventory({ atomic, scope }) {
  const available = { A: 3, B: 1, C: 2 };
  const batches = [[['A',2,true],['A',2,true],['B',1,false],['C',1,true]], [['B',1,true],['A',1,true],['C',1,true]]];
  let sold = 0;
  let tail = 0;
  const trace = [];
  for (const [turn, batch] of batches.entries()) {
    const initial = { ...available };
    const queues = {};
    const expired = [];
    for (const [key, units, paid] of batch) {
      const lane = scope === 'row' ? key : 'all';
      queues[lane] = (queues[lane] ?? 0) + 2;
      tail = Math.max(tail, queues[lane]);
      if ((atomic === 'locked' ? available : initial)[key] < units) continue;
      available[key] -= units;
      if (paid) sold += units;
      else expired.push([key, units]);
    }
    for (const [key, units] of expired) available[key] += units;
    trace.push({ key: turn + 1, value: sold });
  }
  const oversold = Object.values(available).reduce((total, stock) => total + Math.max(0, -stock), 0);
  return { trace, sold, tail, oversold, passed: sold === 6 && oversold === 0 && tail <= 4 };
}

function donations({ atomic, dedupe }) {
  const batches = [[['P1',10],['P2',15]], [['P2',15],['P3',5]]];
  const seen = new Set();
  let raised = 0;
  let repeated = 0;
  const trace = batches.map((batch, turn) => {
    const begin = raised;
    for (const [key, amount] of batch) {
      if (seen.has(key)) {
        if (dedupe === 'on') continue;
        repeated += 1;
      }
      raised = (atomic === 'locked' ? raised : begin) + amount;
      seen.add(key);
    }
    return { key: turn + 1, value: raised };
  });
  return { trace, raised, repeated, passed: raised === 30 && repeated === 0 };
}

function lease({ ttl, fence }) {
  const trace = [{ key: 'A', value: 1 }];
  let newest = 1;
  if (ttl <= 3) {
    newest = 2;
    trace.push({ key: 'B', value: 2 });
  }
  const rejected = fence === 'on' && newest > 1;
  trace.push({ key: 'A', value: rejected ? '–' : 1 });
  return { trace, newest, blocked: Number(rejected), passed: newest === 2 && rejected };
}

export function evaluateLedger(id, settings) {
  return { auction, trade, inventory, donations, lease }[id](settings);
}
