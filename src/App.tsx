import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db/db';
import { setupPWA } from './pwa';
import { useModels } from './useModels';
import { useHandsFree } from './voice/useHandsFree';
import Setup from './screens/Setup';
import Today from './screens/Today';
import History from './screens/History';
import Insights from './screens/Insights';
import Goals from './screens/Goals';
import Guide from './screens/Guide';
import { ensureSeedGuidelines } from './db/guidelines';
import BottomNav, { type Tab } from './components/BottomNav';
import Footer from './components/Footer';

export default function App() {
  const setupDone = useLiveQuery(async () => (await db.settings.get('setupDone'))?.value === true, [], undefined);
  const [tab, setTab] = useState<Tab>('hoje');
  const [update, setUpdate] = useState<null | (() => void)>(null);
  const models = useModels(setupDone === true);
  const hf = useHandsFree(models, setupDone === true);

  useEffect(() => setupPWA((fn) => setUpdate(() => fn)), []);
  // Coloca/atualiza as referências de base da aba Guia (só grava se a versão mudou).
  useEffect(() => {
    ensureSeedGuidelines();
  }, []);

  if (setupDone === undefined) return <div className="splash" aria-busy="true" />;
  if (!setupDone) return <Setup models={models} />;

  return (
    <div className="app">
      {update && (
        <div className="banner" role="status">
          Nova versão disponível. <button onClick={update}>Atualizar</button>
        </div>
      )}
      {tab !== 'hoje' && hf.state === 'ouvindo' && (
        <div className="banner subtle" role="status">
          🎙 Escuta automática ligada. <button onClick={() => hf.setEnabled(false)}>Pausar</button>
        </div>
      )}
      {!navigator.onLine && <div className="banner subtle">Modo offline: tudo continua funcionando.</div>}
      <main className="content">
        {tab === 'hoje' && <Today models={models} hf={hf} onManageConditions={() => setTab('objetivos')} onOpenGuide={() => setTab('guia')} />}
        {tab === 'historico' && <History />}
        {tab === 'insights' && <Insights />}
        {tab === 'objetivos' && <Goals />}
        {tab === 'guia' && <Guide />}
        <Footer />
      </main>
      <BottomNav tab={tab} onChange={setTab} />
    </div>
  );
}
