import { db, dayKey, uid } from './db';
import { conditionFromLabel } from '../analysis/conditions';
import type { Condition, DailyCheck } from '../types';

export const checkId = (conditionId: string, day: string) => `${conditionId}|${day}`;

export async function addCondition(label: string): Promise<Condition> {
  const base = conditionFromLabel(label);
  const existing = await db.conditions.where('key').equals(base.key).first();
  if (existing) {
    if (!existing.active) await db.conditions.update(existing.id, { active: true });
    return { ...existing, active: true };
  }
  const c: Condition = { id: uid(), ...base, createdAt: Date.now(), active: true };
  await db.conditions.add(c);
  return c;
}

/** Para de pedir o check, mas mantém o histórico (dá para retomar). */
export const setConditionActive = (id: string, active: boolean) => db.conditions.update(id, { active });

export async function activeConditions() {
  return (await db.conditions.orderBy('createdAt').toArray()).filter((c) => c.active);
}

/**
 * Grava o check do dia. Uma marcação manual nunca é sobrescrita pela voz:
 * se a pessoa corrigiu, vale o que ela marcou.
 */
export async function setCheck(conditionId: string, day: string, occurred: boolean, source: DailyCheck['source'] = 'manual') {
  const id = checkId(conditionId, day);
  await db.transaction('rw', db.checks, async () => {
    const cur = await db.checks.get(id);
    if (source === 'voz' && cur?.source === 'manual') return;
    await db.checks.put({ id, conditionId, day, occurred, source, updatedAt: Date.now() });
  });
}

export const clearCheck = (conditionId: string, day: string) => db.checks.delete(checkId(conditionId, day));

export function checksSince(days: number, now = Date.now()) {
  return db.checks.where('day').aboveOrEqual(dayKey(now - days * 86_400_000)).toArray();
}
