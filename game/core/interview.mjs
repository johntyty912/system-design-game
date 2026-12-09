import { validateGraph } from './mission.mjs';

export const interview = 'interview';
export const interviewLesson = { id: 'interview-practice', objectives: ['deliver-a-timed-requirements-to-design-walkthrough'] };
export const interviewSeconds = 360;
export const interviewQuestions = ['demand', 'integrity', 'budget'];
export const interviewCases = {
  launch: { seed: 700501, title: 'interviewLaunch', brief: 'interviewLaunchBrief', answer: 'interviewRedirectDemand',
    profile: { baseline: 3200, burst: 4600, writeFraction: 0.1, budget: 400, splitTargets: true } },
  import: { seed: 700502, title: 'interviewImport', brief: 'interviewImportBrief', answer: 'interviewCreateDemand',
    profile: { baseline: 3200, burst: 4800, writeFraction: 0.29, budget: 500, splitTargets: true } },
};

export function gradeInterview(session, result, graph) {
  const scenario = interviewCases[session.id];
  const { unused } = validateGraph(graph, true);
  const reachable = graph.nodes.filter(({ id }) => !unused.includes(id));
  const defense = {
    interviewCacheDefense: reachable.some(({ type }) => type === 'cache') && scenario === interviewCases.launch,
    interviewBatchDefense: reachable.some(({ type, config }) => type === 'db' && config.batch === 'grouped'),
    interviewShardDefense: reachable.some(({ type, config }) => type === 'shard' && config.key === 'shortCode'),
  };
  return {
    interviewDiscovery: interviewQuestions.every((key) => session.asked.has(key)),
    interviewPriority: session.priority === scenario.answer,
    interviewArchitecture: result.passed,
    interviewDefense: defense[session.defense] === true && result.passed,
  };
}
