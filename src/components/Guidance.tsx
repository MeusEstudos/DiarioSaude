import { useLiveQuery } from 'dexie-react-hooks';
import { db, dayKey, setSetting } from '../db/db';
import { guidanceFor } from '../guidance/engine';

/**
 * Cartões de orientação na tela Hoje. Aparecem quando um registro do dia
 * não combina com a base de referências (aba Guia) ou com os objetivos.
 * "Entendi" esconde a orientação até o dia seguinte.
 */
export default function Guidance({ onOpenGuide }: { onOpenGuide: () => void }) {
  const today = dayKey();
  const data = useLiveQuery(async () => {
    const since = dayKey(Date.now() - 7 * 86_400_000);
    const [recent, guidelines, goals, conditions, dismissed] = await Promise.all([
      db.entries.where('day').aboveOrEqual(since).toArray(),
      db.guidelines.toArray(),
      db.goals.toArray(),
      db.conditions.toArray(),
      db.settings.get('guidanceDismissed'),
    ]);
    return { recent, guidelines, goals, conditions, dismissed: (dismissed?.value as Record<string, string>) ?? {} };
  }, []);
  if (!data) return null;

  const todays = data.recent.filter((e) => e.day === today);
  const items = guidanceFor(todays, data.recent, data.guidelines, data.goals, Date.now(), data.conditions).filter((g) => data.dismissed[g.guideline.id] !== today);
  if (!items.length) return null;

  return (
    <section aria-label="Orientações de hábitos">
      {items.map(({ guideline: g, daysThisWeek, goal, condition, entry }) => (
        <article key={g.id} className="card guidance" role="status">
          <p className="eyebrow">
            Orientação · {g.title}
            {goal && <> · objetivo “{goal.title}”</>}
            {condition && <> · você acompanha {condition.label}</>}
          </p>
          {g.why && <p>{g.why}</p>}
          {daysThisWeek !== undefined && <p className="muted small">Apareceu em {daysThisWeek} dos últimos 7 dias.</p>}
          <p className="advice">
            <strong>O que fazer: </strong>
            {g.advice}
          </p>
          <p className="muted small">
            Por causa do registro das {new Date(entry.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            {g.source && <> · Fonte: {g.source}</>}
          </p>
          <div className="row">
            <button className="link" onClick={onOpenGuide}>
              Ver referências
            </button>
            <button className="link" onClick={() => setSetting('guidanceDismissed', { ...data.dismissed, [g.id]: today })}>
              Entendi
            </button>
          </div>
        </article>
      ))}
      <p className="muted small disclaimer">Orientações educativas, baseadas nas suas referências. Não substituem um profissional de saúde.</p>
    </section>
  );
}
