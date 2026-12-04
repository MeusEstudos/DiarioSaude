import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, dayKey } from '../db/db';
import { analyzeCondition, findTriggers, type Trigger } from '../analysis/correlations';
import { evaluateGoal } from '../analysis/goals';
import { adherence } from '../analysis/adherence';

const pct = (x: number) => `${Math.round(x * 100)}%`;

function TriggerList({ triggers }: { triggers: Trigger[] }) {
  return (
    <ul className="triggers">
      {triggers.slice(0, 6).map((t) => (
        <li key={t.symptom + t.factor}>
          <strong>{t.label}</strong> antes de <strong>{t.symptom}</strong>
          <small>
            {t.hits} de {t.episodes} episódios · {t.lift}x mais que nos dias sem · confiança {t.confidence}
          </small>
        </li>
      ))}
    </ul>
  );
}

export default function Insights() {
  const since = dayKey(Date.now() - 90 * 86_400_000);
  const entries = useLiveQuery(() => db.entries.where('day').aboveOrEqual(since).toArray(), [since]);
  const checks = useLiveQuery(() => db.checks.where('day').aboveOrEqual(since).toArray(), [since]);
  const conditions = useLiveQuery(async () => (await db.conditions.orderBy('createdAt').toArray()).filter((c) => c.active), []);
  const goals = useLiveQuery(() => db.goals.where('status').equals('ativo').toArray(), []);

  const triggers = useMemo(() => (entries ? findTriggers(entries) : []), [entries]);
  const statuses = useMemo(() => (entries && goals ? goals.map((g) => evaluateGoal(g, entries)) : []), [entries, goals]);
  const perCondition = useMemo(() => {
    if (!entries || !checks || !conditions) return [];
    const adh = adherence(conditions, checks, entries);
    return conditions.map((c, i) => ({
      condition: c,
      adherence: adh.items[i],
      analysis: analyzeCondition(
        entries,
        checks.filter((k) => k.conditionId === c.id),
        c.label,
      ),
    }));
  }, [entries, checks, conditions]);

  // Sintomas monitorados por check aparecem nos cards próprios, não na lista geral.
  const monitored = new Set(perCondition.map((p) => p.condition.label));
  const general = triggers.filter((t) => !monitored.has(t.symptom));
  const days = new Set(entries?.map((e) => e.day)).size;

  return (
    <div>
      <header className="page-head">
        <h1>Insights</h1>
        <p className="muted">Baseado em {days} dia(s) de registros dos últimos 90 dias.</p>
      </header>

      {perCondition.map(({ condition, adherence: a, analysis: r }) => (
        <section className="card" key={condition.id}>
          <h2>{condition.label[0].toUpperCase() + condition.label.slice(1)}: o que aparece antes</h2>
          <p className="muted small">
            {r.yesDays} dia(s) com, {r.noDays} sem, {r.onsets} episódio(s) · check feito em {pct(a.coverage)} dos dias
          </p>
          {r.triggers.length ? (
            <TriggerList triggers={r.triggers} />
          ) : (
            <p>
              {!r.enoughData
                ? `Ainda faltam dados para comparar. O app precisa de pelo menos 2 episódios e 5 dias marcados como "não"${
                    a.coverage < 0.8 ? '; marcar o check todo dia acelera isso' : ''
                  }.`
                : 'Nenhum fator se destacou antes dos episódios até agora. Continue registrando: padrões podem levar algumas semanas para aparecer.'}
            </p>
          )}
          {r.yesWithoutContext > 0 && (
            <p className="muted small">
              {r.yesWithoutContext} dia(s) com {condition.label} não têm registro de alimentação ou rotina nos dias anteriores, então ficaram de fora da comparação.
            </p>
          )}
          <p className="disclaimer">
            São associações observadas nos seus registros, não um diagnóstico nem prova de causa. Se os episódios forem frequentes, intensos ou mudarem
            de padrão, converse com um profissional de saúde e leve esses dados.
          </p>
        </section>
      ))}

      <section className="card">
        <h2>Outros possíveis gatilhos</h2>
        {general.length === 0 ? (
          <p className="muted">Ainda não há padrão claro. Com ~2 semanas de registros (comida, sono, humor e sintomas) os padrões começam a aparecer.</p>
        ) : (
          <TriggerList triggers={general} />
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
    </div>
  );
}
