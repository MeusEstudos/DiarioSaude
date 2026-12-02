import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { findTriggers } from '../analysis/correlations';
import { evaluateGoal } from '../analysis/goals';
import { coachStream } from '../ai/llm';
import type { ModelsState } from '../useModels';

export default function Insights({ models }: { models: ModelsState }) {
  const entries = useLiveQuery(() => db.entries.where('createdAt').above(Date.now() - 90 * 86_400_000).toArray(), []);
  const goals = useLiveQuery(() => db.goals.where('status').equals('ativo').toArray(), []);
  const triggers = useMemo(() => (entries ? findTriggers(entries) : []), [entries]);
  const statuses = useMemo(() => (entries && goals ? goals.map((g) => evaluateGoal(g, entries)) : []), [entries, goals]);
  const [coach, setCoach] = useState('');
  const [coaching, setCoaching] = useState(false);

  async function askCoach() {
    setCoach('');
    setCoaching(true);
    try {
      for await (const t of coachStream(statuses, triggers)) setCoach((c) => c + t);
    } finally {
      setCoaching(false);
    }
  }

  const days = new Set(entries?.map((e) => e.day)).size;

  return (
    <div>
      <header className="page-head">
        <h1>Insights</h1>
        <p className="muted">Baseado em {days} dia(s) de registros dos últimos 90 dias.</p>
      </header>

      <section className="card">
        <h2>Possíveis gatilhos</h2>
        {triggers.length === 0 ? (
          <p className="muted">Ainda não há padrão claro. Com ~2 semanas de registros (comida, sono, humor e sintomas) os padrões começam a aparecer.</p>
        ) : (
          <ul className="triggers">
            {triggers.slice(0, 8).map((t) => (
              <li key={t.symptom + t.factor}>
                <strong>{t.label}</strong> antes de <strong>{t.symptom}</strong>
                <small>
                  {t.hits} de {t.episodes} episódios · {t.lift}x mais que nos outros dias · confiança {t.confidence}
                </small>
              </li>
            ))}
          </ul>
        )}
        <p className="disclaimer">Correlação não é causa. Use como pista e converse com um profissional de saúde.</p>
      </section>

      {statuses.map((s) => (
        <section className="card" key={s.goal.id}>
          <h2>{s.goal.title}</h2>
          <p>
            {s.summary} <span className={`trend ${s.trend.replace(' ', '-')}`}>{s.trend}</span>
          </p>
          <ul>{s.advice.map((a, i) => <li key={i}>{a}</li>)}</ul>
        </section>
      ))}

      <section className="card">
        <h2>Assistente</h2>
        {models.llmStatus === 'ready' ? (
          <>
            <button className="primary" onClick={askCoach} disabled={coaching}>
              {coaching ? 'Pensando…' : 'Gerar análise da semana'}
            </button>
            {coach && <p className="coach">{coach}</p>}
          </>
        ) : (
          <p className="muted">
            {models.llmStatus === 'loading' ? `Carregando assistente… ${Math.round(models.llmProgress * 100)}%` : 'Assistente de IA desligado. As análises acima continuam funcionando.'}
          </p>
        )}
      </section>
    </div>
  );
}
