import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, uid } from '../db/db';
import type { GoalKind } from '../types';
import { display } from '../ai/extract';
import { addCondition, setConditionActive } from '../db/checks';
import { CONDITION_PRESETS } from '../analysis/conditions';
import ProfileForm from '../components/ProfileForm';

const KINDS: { kind: GoalKind; title: string; unit?: string; placeholder?: string }[] = [
  { kind: 'perder_peso', title: 'Emagrecer', unit: 'kg (peso alvo)', placeholder: '70' },
  { kind: 'ganhar_massa', title: 'Ganhar massa muscular', unit: 'kg (peso alvo)', placeholder: '75' },
  { kind: 'melhorar_sono', title: 'Dormir melhor', unit: 'horas por noite', placeholder: '7.5' },
  { kind: 'reduzir_sintoma', title: 'Reduzir um sintoma' },
  { kind: 'mais_atividade', title: 'Me exercitar mais', unit: 'dias por semana', placeholder: '4' },
  { kind: 'beber_agua', title: 'Beber mais água', unit: 'litros por dia', placeholder: '2' },
  { kind: 'livre', title: 'Outro objetivo' },
];

export default function Goals() {
  const goals = useLiveQuery(() => db.goals.orderBy('createdAt').reverse().toArray(), []);
  const [kind, setKind] = useState<GoalKind>('melhorar_sono');
  const [target, setTarget] = useState('');
  const [symptom, setSymptom] = useState('dor de cabeca');
  const [title, setTitle] = useState('');
  const def = KINDS.find((k) => k.kind === kind)!;
  const conditions = useLiveQuery(() => db.conditions.orderBy('createdAt').toArray(), []);
  const [newCond, setNewCond] = useState('');
  const activeKeys = new Set(conditions?.filter((c) => c.active).map((c) => c.label));

  async function addCond(label: string) {
    if (!label.trim()) return;
    await addCondition(label);
    setNewCond('');
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    await db.goals.add({
      id: uid(),
      kind,
      title: kind === 'livre' ? title || 'Meu objetivo' : kind === 'reduzir_sintoma' ? `Reduzir ${display(symptom)}` : def.title,
      target: target ? Number(target.replace(',', '.')) : undefined,
      symptom: kind === 'reduzir_sintoma' ? symptom : undefined,
      createdAt: Date.now(),
      status: 'ativo',
    });
    // Reduzir um sintoma = acompanhar dia a dia: já entra no check diário.
    if (kind === 'reduzir_sintoma') await addCondition(display(symptom));
    setTarget('');
    setTitle('');
  }

  return (
    <div>
      <header className="page-head">
        <h1>Objetivos</h1>
        <p className="muted">O app acompanha seus registros e sugere ajustes na aba Insights.</p>
      </header>

      <ProfileForm />

      <section className="card">
        <h2>O que eu monitoro</h2>
        <p className="muted small">
          Cada item ganha um check diário (teve ou não teve hoje?). O app cruza as respostas com sua alimentação e rotina para mostrar o que costuma vir
          antes. Você também pode só falar: "a herpes voltou" ou "hoje não tive candidíase".
        </p>
        <ul className="checks">
          {conditions?.map((c) => (
            <li className="check-row" key={c.id}>
              <span>
                <strong>{c.label}</strong>
                {!c.active && <small className="muted"> · pausado</small>}
              </span>
              <button className="link" onClick={() => setConditionActive(c.id, !c.active)}>
                {c.active ? 'Parar de monitorar' : 'Retomar'}
              </button>
            </li>
          ))}
        </ul>
        <div className="suggestions">
          {CONDITION_PRESETS.filter((p) => !activeKeys.has(p.label)).map((p) => (
            <button key={p.label} className="chip-btn" onClick={() => addCond(p.label)}>
              + {p.label}
            </button>
          ))}
        </div>
        <form
          className="text-entry"
          onSubmit={(e) => {
            e.preventDefault();
            addCond(newCond);
          }}
        >
          <input value={newCond} onChange={(e) => setNewCond(e.target.value)} placeholder="Outra condição (ex.: espinhas, coceira)" aria-label="Nova condição" />
          <button className="primary" type="submit" disabled={!newCond.trim()}>
            Adicionar
          </button>
        </form>
      </section>

      <form className="card form" onSubmit={add}>
        <label>
          Objetivo
          <select value={kind} onChange={(e) => setKind(e.target.value as GoalKind)}>
            {KINDS.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.title}
              </option>
            ))}
          </select>
        </label>
        {kind === 'reduzir_sintoma' && (
          <label>
            Sintoma
            <select value={symptom} onChange={(e) => setSymptom(e.target.value)}>
              {['dor de cabeca', 'enxaqueca', 'herpes', 'candidiase', 'cansaco', 'dor de estomago', 'mal-estar gastrico', 'insonia', 'nausea', 'gripe'].map((s) => (
                <option key={s} value={s}>
                  {display(s)}
                </option>
              ))}
            </select>
          </label>
        )}
        {kind === 'livre' && (
          <label>
            Descreva
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: comer menos açúcar" />
          </label>
        )}
        {def.unit && (
          <label>
            Meta ({def.unit})
            <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder={def.placeholder} />
          </label>
        )}
        <button className="primary" type="submit">
          Adicionar objetivo
        </button>
      </form>

      {goals?.map((g) => (
        <article className="card row" key={g.id}>
          <div>
            <strong>{g.title}</strong>
            {g.target !== undefined && <small className="muted"> · meta {g.target}</small>}
            <small className="muted block">{g.status}</small>
          </div>
          <button className="link" onClick={() => db.goals.update(g.id, { status: g.status === 'ativo' ? 'pausado' : 'ativo' })}>
            {g.status === 'ativo' ? 'Pausar' : 'Retomar'}
          </button>
        </article>
      ))}
    </div>
  );
}
