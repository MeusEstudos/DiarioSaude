// Tela Histórico: registros agrupados por dia e botão de exportar o backup em JSON.
import { useLiveQuery } from 'dexie-react-hooks';
import { db, exportJSON } from '../db/db';
import EntryCard from '../components/EntryCard';
import type { Entry } from '../types';

export default function History() {
  const entries = useLiveQuery(() => db.entries.orderBy('createdAt').reverse().limit(300).toArray(), []);
  const byDay = new Map<string, Entry[]>();
  entries?.forEach((e) => byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]));

  async function backup() {
    const blob = await exportJSON();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `diario-saude-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div>
      <header className="page-head row">
        <h1>Histórico</h1>
        <button className="link" onClick={backup}>
          Exportar backup
        </button>
      </header>
      {entries?.length === 0 && <p className="empty">Nenhum registro ainda. Comece pela aba Hoje.</p>}
      {[...byDay].map(([day, list]) => (
        <section key={day}>
          <h2 className="day-title">{new Date(`${day}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })}</h2>
          {list.map((e) => (
            <EntryCard key={e.id} entry={e} />
          ))}
        </section>
      ))}
    </div>
  );
}
