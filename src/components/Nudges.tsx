import { useLiveQuery } from 'dexie-react-hooks';
import { db, dayKey, setSetting } from '../db/db';
import { adherence } from '../analysis/adherence';
import { CheckRow } from './DailyChecks';
import type { Condition } from '../types';

const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' });

/**
 * Lembretes gentis quando o app percebe dias sem check ou sem registro de rotina.
 * Explica por que a constância melhora as orientações e permite preencher na hora.
 * "Agora não" esconde até o dia seguinte.
 */
export default function Nudges({ conditions }: { conditions: Condition[] }) {
  const today = dayKey();
  const data = useLiveQuery(async () => {
    const since = dayKey(Date.now() - 31 * 86_400_000);
    const [checks, entries, dismissed] = await Promise.all([
      db.checks.where('day').aboveOrEqual(since).toArray(),
      db.entries.where('day').aboveOrEqual(since).toArray(),
      db.settings.get('nudgesDismissed'),
    ]);
    return { checks, entries, dismissed: (dismissed?.value as Record<string, string>) ?? {} };
  }, []);
  if (!data || !conditions.length) return null;

  const { nudges } = adherence(conditions, data.checks, data.entries);
  const visible = nudges.filter((n) => data.dismissed[n.id] !== today);
  if (!visible.length) return null;

  return (
    <>
      {visible.map((n) => (
        <section key={n.id} className={`card nudge ${n.tone}`} role="status">
          <h2>{n.title}</h2>
          <p>{n.body}</p>
          {n.backfill && (
            <ul className="checks">
              {n.backfill.map((b) => (
                <CheckRow key={b.condition.id + b.day} condition={b.condition} day={b.day} dayLabel={fmtDay(b.day)} />
              ))}
            </ul>
          )}
          <button className="link" onClick={() => setSetting('nudgesDismissed', { ...data.dismissed, [n.id]: today })}>
            Agora não
          </button>
        </section>
      ))}
    </>
  );
}
