export function act({ observation, legal }) {
  const { capacity, customers, partner, partnerCredits } = observation;
  const headroom = capacity - customers;
  const choices = legal.filter(({ id }) => id.startsWith('tenant-')).map(({ id }) => {
    const [, rate, depth] = id.split('-');
    const admitted = Math.min(partner, Number(depth), partnerCredits + Number(rate));
    return { id, admitted, depth: Number(depth) };
  });
  return choices.filter(({ admitted }) => admitted <= headroom).sort((a, b) => b.admitted - a.admitted || a.depth - b.depth)[0]?.id
    ?? legal[0].id;
}
