// Testes da captura: o que vira registro, o que é descartado e os checks preenchidos pela voz.
import { beforeEach, describe, expect, it } from 'vitest';
import { db, dayKey } from '../db/db';
import { addCondition, checkId, setCheck } from '../db/checks';
import { captureText, looksLikeNoise } from './capture';

beforeEach(async () => {
  await Promise.all([db.entries.clear(), db.conditions.clear(), db.checks.clear()]);
});

describe('captureText (escuta contínua)', () => {
  it('descarta conversa sem relação com saúde e alucinações do Whisper', async () => {
    expect(looksLikeNoise('Legendas pela comunidade Amara.org')).toBe(true);
    const r = await captureText('vou buscar as crianças na escola às cinco', 'voz');
    expect(r).toMatchObject({ saved: false, reason: 'sem-dados-de-saude' });
    expect(await db.entries.count()).toBe(0);
  });

  it('salva relato de saúde e preenche o check da condição mencionada', async () => {
    const h = await addCondition('herpes');
    const r = await captureText('almocei feijoada e a herpes apareceu de novo', 'voz');
    expect(r.saved).toBe(true);
    expect(r.entry?.factors).toEqual(expect.arrayContaining(['food:arroz e feijao', 'symptom:herpes']));
    expect(await db.checks.get(checkId(h.id, dayKey()))).toMatchObject({ occurred: true, source: 'voz' });
  });

  it('voz não sobrescreve um check marcado à mão', async () => {
    const c = await addCondition('candidíase');
    await setCheck(c.id, dayKey(), false, 'manual');
    await captureText('acho que estou com candidíase', 'voz');
    expect(await db.checks.get(checkId(c.id, dayKey()))).toMatchObject({ occurred: false, source: 'manual' });
  });

  it('texto digitado é sempre salvo', async () => {
    const r = await captureText('nada de especial hoje', 'texto');
    expect(r.saved).toBe(true);
  });
});
