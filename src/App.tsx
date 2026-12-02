import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db/db';
import { setupPWA } from './pwa';
import { useModels } from './useModels';
import Setup from './screens/Setup';
import Today from './screens/Today';
import History from './screens/History';
import Insights from './screens/Insights';
import Goals from './screens/Goals';
import BottomNav, { type Tab } from './components/BottomNav';

export default function App() {
  const setupDone = useLiveQuery(async () => (await db.settings.get('setupDone'))?.value === true, [], undefined);
  const [tab, setTab] = useState<Tab>('hoje');
  const [update, setUpdate] = useState<null | (() => void)>(null);
  const models = useModels(setupDone === true);

  useEffect(() => setupPWA((fn) => setUpdate(() => fn)), []);

  if (setupDone === undefined) return <div className="splash" aria-busy="true" />;
  if (!setupDone) return <Setup models={models} />;

  return (
    <div className="app">
      {update && (
        <div className="banner" role="status">
          Nova versão disponível. <button onClick={update}>Atualizar</button>
        </div>
      )}
      {!navigator.onLine && <div className="banner subtle">Modo offline: tudo continua funcionando.</div>}
      <main className="content">
        {tab === 'hoje' && <Today models={models} />}
        {tab === 'historico' && <History />}
        {tab === 'insights' && <Insights models={models} />}
        {tab === 'objetivos' && <Goals />}
      </main>
      <BottomNav tab={tab} onChange={setTab} />
    </div>
  );
}
