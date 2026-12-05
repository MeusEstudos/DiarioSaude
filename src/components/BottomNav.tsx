// Barra de navegação inferior (abas do app). Para criar uma aba nova, some o id em Tab,
// um item em TABS (rótulo + desenho SVG do ícone) e a tela correspondente em App.tsx.
export type Tab = 'hoje' | 'historico' | 'insights' | 'objetivos' | 'guia';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'hoje', label: 'Hoje', icon: 'M12 3v18M3 12h18' },
  { id: 'historico', label: 'Histórico', icon: 'M4 6h16M4 12h16M4 18h10' },
  { id: 'insights', label: 'Insights', icon: 'M4 18l5-6 4 3 7-9' },
  { id: 'objetivos', label: 'Objetivos', icon: 'M12 3a9 9 0 1 0 .01 0M12 8a4 4 0 1 0 .01 0' },
  { id: 'guia', label: 'Guia', icon: 'M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4zM9 9h6M9 13h6' },
];

export default function BottomNav({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="bottom-nav" aria-label="Navegação principal">
      {TABS.map((t) => (
        <button key={t.id} className={tab === t.id ? 'active' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => onChange(t.id)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={t.icon} />
          </svg>
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
