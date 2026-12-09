import { readFile } from 'node:fs/promises';
import { campaign } from '../game/core/mission.mjs';
import { arcadeLessons } from '../game/core/arcade.mjs';
import { interviewLesson } from '../game/core/interview.mjs';

const { records, asOf } = JSON.parse(await readFile(new URL('../content/curriculum.json', import.meta.url), 'utf8'));
const testSource = await readFile(new URL('../tests/simulation.test.mjs', import.meta.url), 'utf8');
const release = process.argv.includes('--release');
const allMissions = new Map([...campaign.map(({ definition }) => definition), ...arcadeLessons, interviewLesson].map((entry) => [entry.id, entry]));
const allIds = new Set(records.map((topic) => topic.id));
const issues = [];
const orphanTopics = records.filter((topic) => !topic.missionIds.length);
const unavailable = records.filter((topic) => topic.accessStatus !== 'public-page');
const unsupported = records.filter((topic) => topic.implementationStatus !== 'verified' &&
  !(topic.blocked && topic.limitations.length));
for (const topic of records) {
  if (!topic.objectives.length) issues.push(`${topic.id}: missing learning objectives`);
  for (const id of topic.prerequisites) if (!allIds.has(id)) issues.push(`${topic.id}: missing prerequisite ${id}`);
  for (const id of topic.missionIds) if (!allMissions.has(id)) issues.push(`${topic.id}: unknown mission ${id}`);
  if (topic.implementationStatus === 'verified' && (!topic.missionIds.length || !topic.mechanicIds.length ||
    !topic.testIds.length || !topic.evidence.length)) issues.push(`${topic.id}: missing coverage evidence`);
  for (const testName of topic.testIds) if (!testSource.includes(`test('${testName}'`)) issues.push(`${topic.id}: missing test ${testName}`);
}
for (const [id, definition] of allMissions) {
  if (!definition.objectives.length || !records.some((topic) => topic.missionIds.includes(id) && topic.objectives.length)) {
    issues.push(`${id}: missing learning objectives or curriculum mapping`);
  }
}
if (allIds.size !== records.length) issues.push('Duplicate curriculum IDs');
const statuses = records.reduce((counts, topic) =>
  ({ ...counts, [topic.implementationStatus]: (counts[topic.implementationStatus] || 0) + 1 }), {});
console.log(`Curriculum checked ${asOf}. ${records.length} records.`);
console.log('Status', statuses);
console.log(`Orphan topics (${orphanTopics.length})\n${orphanTopics.map(({ id }) => id).join(', ')}`);
console.log(`Unavailable full source (${unavailable.length})\n${unavailable.map(({ id, accessStatus }) => `${id} [${accessStatus}]`).join(', ')}`);
console.log(`Unresolved release coverage (${unsupported.length}).`);
if (issues.length) console.error(issues.join('\n'));
if (issues.length || (release && unsupported.length)) process.exitCode = 1;
