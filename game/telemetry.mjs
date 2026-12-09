import { mission, partnerImport } from './core/mission.mjs';
import { surface } from './board.mjs';

export function drawChart(metric, observation, t, format, [peakStart, peakEnd] = [mission.burstStart, mission.burstEnd]) {
  const canvas = document.getElementById('chart');
  const { ctx, width, height } = surface(canvas);
  const { series, metrics, bottleneck } = observation;
  const samples = series.filter((item) => item.seconds);
  const writes = metric === 'writes';
  const rateChart = writes || metric === 'traffic';
  let paths;
  if (metric === 'p95') paths = [{ color: '#f5d48b', value: (sample) => sample.p95 || 0 }];
  else if (metric === 'queue') paths = [{ color: '#ffc379', value: (sample) => sample.queue }];
  else if (metric === 'cache') paths = [{ color: '#80d6ad', value: (sample) => 100 * (sample.hits / sample.lookups || 0) }];
  else paths = [
    { color: '#f5d48b', value: (item) => (writes ? item.createAttempts : item.demand) / item.seconds },
    { color: '#80d6ad', value: (item) => (writes ? item.creates : item.completed) / item.seconds },
  ];
  const max = metric === 'p95' ? 500 : metric === 'cache' ? 100 : metric === 'queue' ?
    Math.max(100, Math.ceil(Math.max(...samples.map((item) => item.queue), 0) / 100) * 100) :
    Math.max(writes ? 1600 : 5000, Math.ceil(Math.max(...paths.flatMap(({ value }) => samples.map(value)), 0) / 200) * 200);
  const labels = [max, max / 2, 0].map((value) => format(value) + (metric === 'cache' ? '%' : metric === 'p95' ? ' ms' : ''));
  document.getElementById('axis').innerHTML = labels.map((label) => `<span>${label}</span>`).join('');
  document.getElementById('chart-empty').hidden = Boolean(samples.length);
  const summary = document.getElementById('chart-summary');
  summary.innerHTML = rateChart
    ? `${writes ? `<strong>${t('peakWrites', { n: format(partnerImport.burst * partnerImport.burstWriteFraction) })}</strong>` :
      samples.length ? `<strong>${t('outageMetric', { n: format(samples.at(-1).errors) })}</strong>` : ''}<span style="color:#f5d48b">●</span> ${t('attemptedLegend')} &nbsp; <span style="color:#80d6ad">●</span> ${t('completedLegend')}`
    : `<strong>${metric === 'p95' ? (metrics.p95 == null ? t('latencyNA') : metrics.p95 + ' ms') :
      metric === 'cache' ? (metrics.hitRate == null ? '—' : (100 * metrics.hitRate).toFixed(1) + '%') :
        format(samples.at(-1)?.queue ?? 0)}</strong>${metric === 'queue' && bottleneck ? bottleneck : ''}`;
  canvas.setAttribute('aria-label', `${t(writes ? 'writeChart' : metric === 'traffic' ? 'trafficChart' : metric === 'p95' ? 'latencyShort' :
    metric === 'cache' ? 'hitRate' : 'queue')}. ${summary.textContent.trim()}`);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#4b5960';
  for (const y of [1, height / 2, height - 1]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  if (samples.length) {
    ctx.fillStyle = '#5a4e36';
    ctx.globalAlpha = 0.47;
    ctx.fillRect(width * peakStart / mission.ticks, 0, width * (peakEnd - peakStart) / mission.ticks, height);
    ctx.globalAlpha = 1;
  }
  for (const { color, value } of paths) {
    if (!samples.length) break;
    ctx.beginPath();
    for (const sample of samples) {
      const x = width * sample.tick / mission.ticks;
      const y = height - Math.min(1, value(sample) / max) * (height - 3) - 1;
      if (sample === samples[0]) {
        ctx.moveTo(x, y);
        ctx.lineTo(Math.max(x + 1, width * (sample.tick + 1) / mission.ticks), y);
      } else ctx.lineTo(x, y);
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}
