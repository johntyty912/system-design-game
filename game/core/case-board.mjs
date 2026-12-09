import { clusterCases, clusterDefaults, evaluateCluster } from './data-cluster.mjs';
import { evaluateMedia, mediaDefaults } from './media-yard.mjs';
import { scheduleCases, scheduleReport, scheduleStep, startSchedule } from './work-schedule.mjs';

export const studies = {
  discord: { reason: 'partition', view: 'cluster', url: 'https://discord.com/blog/how-discord-stores-trillions-of-messages' },
  slack: { reason: 'queueAge', view: 'schedule', url: 'https://slack.engineering/scaling-slacks-job-queue/' },
  spotify: { reason: 'pointRead', view: 'media', url: 'https://engineering.atspotify.com/2026/7/indexing-the-data-lake-for-online-point-queries' },
};
export const caseRounds = ['discord', 'spotify', 'slack'];

export function caseEvidence(id) {
  if (id === 'discord') {
    const { trace } = evaluateCluster(clusterCases.burst, clusterDefaults);
    return trace[2].map(({ requested }, index) => ({ key: index + 1, value: requested }));
  }
  if (id === 'spotify') return evaluateMedia('lake', mediaDefaults).trace;
  const run = startSchedule(scheduleCases.queue, { policy: 'arrival', slots: 3, isolated: false });
  const trace = [];
  while (scheduleStep(run)) trace.push({ key: run.turn, value: scheduleReport(run).oldest });
  return trace;
}

export function reviewCase(id, source, reason) {
  const correct = studies[id];
  return { source: id === source, reason: correct.reason === reason, passed: id === source && correct.reason === reason };
}
