import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, setSetting } from '../db/db';
import type { Profile } from '../types';

/**
 * "Minhas medidas": idade, altura, peso, % de gordura, cintura e quadril.
 * Fica só no aparelho (settings 'perfil' do IndexedDB) e nunca vai para o código.
 * Calcula IMC e relação cintura/quadril como informação educativa.
 */

const FIELDS: { key: keyof Profile; label: string; unit: string; step?: string }[] = [
  { key: 'idade', label: 'Idade', unit: 'anos' },
  { key: 'alturaM', label: 'Altura', unit: 'm', step: '0.01' },
  { key: 'pesoKg', label: 'Peso', unit: 'kg', step: '0.1' },
  { key: 'gorduraPct', label: 'Gordura corporal', unit: '%', step: '0.1' },
  { key: 'cinturaCm', label: 'Cintura', unit: 'cm', step: '0.5' },
  { key: 'quadrilCm', label: 'Quadril', unit: 'cm', step: '0.5' },
];

const fmt = (n: number, d = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: d });

export default function ProfileForm() {
  const saved = useLiveQuery(async () => ((await db.settings.get('perfil'))?.value as Profile) ?? {}, []);
  const [p, setP] = useState<Profile>({});
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (saved) setP(saved);
  }, [saved]);
  if (!saved) return null;

  const imc = p.pesoKg && p.alturaM ? p.pesoKg / (p.alturaM * p.alturaM) : undefined;
  const rcq = p.cinturaCm && p.quadrilCm ? p.cinturaCm / p.quadrilCm : undefined;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    await setSetting('perfil', { ...p, atualizadoEm: Date.now() });
    setOpen(false);
  }

  return (
    <section className="card">
      <div className="row">
        <h2>Minhas medidas</h2>
        <button className="link inline" onClick={() => setOpen((v) => !v)}>
          {open ? 'Fechar' : saved.atualizadoEm ? 'Atualizar' : 'Preencher'}
        </button>
      </div>
      {(imc || rcq) && (
        <p className="small">
          {imc && <>IMC {fmt(imc)} </>}
          {rcq && <>· cintura/quadril {fmt(rcq, 2)} </>}
          {p.gorduraPct && <>· gordura {fmt(p.gorduraPct)}%</>}
        </p>
      )}
      {saved.atualizadoEm && <p className="muted small">Atualizado em {new Date(saved.atualizadoEm).toLocaleDateString('pt-BR')}.</p>}
      {!saved.atualizadoEm && !open && <p className="muted small">Guarde suas medidas aqui para acompanhar a evolução. Ficam só neste aparelho.</p>}
      {open && (
        <form className="form" onSubmit={save}>
          <label>
            Sexo
            <select value={p.sexo ?? ''} onChange={(e) => setP({ ...p, sexo: (e.target.value || undefined) as Profile['sexo'] })}>
              <option value="">Prefiro não dizer</option>
              <option value="F">Feminino</option>
              <option value="M">Masculino</option>
              <option value="outro">Outro</option>
            </select>
          </label>
          {FIELDS.map((f) => (
            <label key={f.key}>
              {f.label} <span className="muted small">({f.unit})</span>
              <input
                type="number"
                inputMode="decimal"
                step={f.step ?? '1'}
                value={(p[f.key] as number | undefined) ?? ''}
                onChange={(e) => setP({ ...p, [f.key]: e.target.value === '' ? undefined : Number(e.target.value) })}
              />
            </label>
          ))}
          <button type="submit" className="primary">
            Salvar medidas
          </button>
          <p className="muted small">IMC e relação cintura/quadril são indicadores gerais, não diagnóstico.</p>
        </form>
      )}
    </section>
  );
}
