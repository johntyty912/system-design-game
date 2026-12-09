import { restoreGraph } from './game.mjs';
import { campaign, mission, startGraph, variants } from './mission.mjs';

export const saveKey = 'system-design-tycoon.save';
export const saveSizeLimit = 64 * 1024;

export function newSave() {
  return { version: 1, graph: startGraph(), seed: mission.seed, variant: 'launch', locale: 'zh-HK',
    history: { attempts: 0, best: 0, wins: 0, reflection: '', cleared: [], shiftBest: 0 } };
}

export function missionUnlocked(variant, cleared) {
  const entry = campaign.find((item) => item.variant === variant);
  return Boolean(entry && (!entry.prerequisite || cleared.includes(entry.prerequisite)));
}

export function parseSave(text) {
  if (typeof text !== 'string' || text.length > saveSizeLimit) return null;
  let input;
  try { input = JSON.parse(text); } catch { return null; }
  if (!input || input.version !== 1) return null;
  const graph = restoreGraph(input.graph);
  const { seed, variant, locale, history } = input;
  if (!graph || !Number.isInteger(seed) || seed < 1 || seed > 0xffffffff || !variants.includes(variant) ||
    !['zh-HK', 'en'].includes(locale) || !history || !Number.isSafeInteger(history.attempts) || history.attempts < 0 ||
    !Number.isSafeInteger(history.wins) || history.wins < 0 || history.wins > history.attempts ||
    !Number.isInteger(history.best) || history.best < 0 || history.best > 100 ||
    typeof history.reflection !== 'string' || history.reflection.length > 1000) return null;
  const cleared = Object.hasOwn(history, 'cleared') ? history.cleared : history.wins > 0 ? ['launch'] : [];
  if (!Array.isArray(cleared) || cleared.length > history.wins || new Set(cleared).size !== cleared.length ||
    !cleared.every((id) => missionUnlocked(id, cleared)) ||
    (variant === 'partner-import' && !missionUnlocked(variant, cleared))) return null;
  const shiftBest = Object.hasOwn(history, 'shiftBest') ? history.shiftBest : 0;
  if (!Number.isInteger(shiftBest) || shiftBest < 0 || shiftBest > 3) return null;
  return { version: 1, graph, seed, variant, locale,
    history: { attempts: history.attempts, best: history.best, wins: history.wins, reflection: history.reflection, cleared: [...cleared], shiftBest } };
}

export function loadSave(storage) {
  try {
    const text = storage.getItem(saveKey);
    if (text === null) return { data: newSave(), error: null };
    const data = parseSave(text);
    return data ? { data, error: null } : { data: newSave(), error: 'saveInvalid' };
  } catch {
    return { data: newSave(), error: 'saveError' };
  }
}

export function writeSave(storage, data) {
  try { storage.setItem(saveKey, JSON.stringify(data)); return true; } catch { return false; }
}
