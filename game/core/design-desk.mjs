import { openIncident } from './incident.mjs';

export const deskCases = {
  event: { incident: 'coldCache', needs: ['create','redirect','latency','budget'], pattern: 'cache', practice: 'shelf' },
  import: { incident: 'unevenShard', needs: ['create','redirect','freshness','availability'], pattern: 'shard', practice: 'ring' },
};

export const deskNeeds = ['create','redirect','feed','latency','budget','freshness','availability'];
export const deskPlan = ['ask','size','rehearse','publish'];
export const deskPatterns = ['cache','shard','batch','replica'];
export const deskPractice = ['shelf','ring','score','order'];

export function deskEvidence(scenario) {
  const { before } = openIncident(scenario.incident);
  const { metrics, pressure } = before;
  return { p95: metrics.p95, errors: metrics.errors, hitRate: metrics.hitRate,
    creates: metrics.createAttempts, attempted: metrics.attempted, pressure: pressure[0]?.[0] };
}

export function gradeDesk(scenario, selection) {
  const { needs, plan, pattern, practice } = selection;
  const checks = {
    deskRequirement: needs.size === scenario.needs.length && scenario.needs.every((item) => needs.has(item)),
    deskSequence: plan.length === 3 && deskPlan.slice(0, 3).every((key, index) => plan[index] === key),
    deskDiagnosis: scenario.pattern === pattern,
    deskPractice: scenario.practice === practice,
  };
  return { checks, passed: Object.values(checks).every(Boolean) };
}
