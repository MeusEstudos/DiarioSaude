import { useLiveQuery } from 'dexie-react-hooks';
import { db, dayKey } from '../db/db';
import { setCheck } from '../db/checks';
import type { Condition } from '../types';

/** Check do dia: "hoje teve X?" para cada condição monitorada. */
export default function DailyChecks({ conditions, onManage }: { conditions: Condition[]; onManage: () => void }) {
  const today = dayKey();
  const checks = useLiveQuery(() => db.checks.where('day').equals(today).toArray(), [today]);
  const byCond = new Map(checks?.map((c) => [c.conditionId, c]));

  if (!conditions.length) {
    return (
      <section className="card">
        <h2>Check diário</h2>
        <p className="muted">
          Quer acompanhar algo que vai e volta, como herpes, candidíase ou enxaqueca? Adicione a condição e o app pergunta todo dia se ela apareceu, para
          cruzar com sua alimentação e rotina.
        </p>
        <button className="primary" onClick={onManage}>
          Escolher o que monitorar
        </button>
      </section>
    );
  }

  const pending = conditions.filter((c) => !byCond.has(c.id)).length;
  return (
    <section className="card">
      <div className="row">
        <h2>Check de hoje</h2>
        <small className="muted">{pending ? `falta${pending > 1 ? 'm' : ''} ${pending}` : 'completo ✓'}</small>
      </div>
      <ul className="checks">
        {conditions.map((c) => (
          <CheckRow key={c.id} condition={c} day={today} value={byCond.get(c.id)?.occurred} fromVoice={byCond.get(c.id)?.source === 'voz'} />
        ))}
      </ul>
      <p className="disclaimer">Marque também os dias sem sintoma: eles são a base de comparação.</p>
    </section>
  );
}

export function CheckRow({ condition, day, value, fromVoice, dayLabel }: { condition: Condition; day: string; value?: boolean; fromVoice?: boolean; dayLabel?: string }) {
  return (
    <li className="check-row">
      <span>
        {dayLabel ? `${dayLabel}: ` : 'Hoje teve '}
        <strong>{condition.label}</strong>?{fromVoice && <small className="muted block">entendido pela sua fala</small>}
      </span>
      <span className="seg" role="group" aria-label={`${condition.label} em ${day}`}>
        <button className={value === true ? 'on yes' : ''} aria-pressed={value === true} onClick={() => setCheck(condition.id, day, true)}>
          Sim
        </button>
        <button className={value === false ? 'on no' : ''} aria-pressed={value === false} onClick={() => setCheck(condition.id, day, false)}>
          Não
        </button>
      </span>
    </li>
  );
}

