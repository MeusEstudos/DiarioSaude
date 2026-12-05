import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { deleteGuideline, exportGuidelines, importGuidelines, saveGuideline, setGuidelineActive } from '../db/guidelines';
import { CATEGORY_LABEL, FACTOR_OPTIONS } from '../guidance/engine';
import { normalize } from '../ai/extract';
import type { GoalKind, Guideline, GuidelineCategory } from '../types';

/**
 * Aba "Guia": a base de referências que alimenta as orientações.
 * Aqui a pessoa vê, liga/desliga, cria, edita, importa e exporta referências.
 * Tudo é gravado só no aparelho (tabela "guidelines" do IndexedDB).
 */

const GOAL_LABEL: Record<GoalKind, string> = {
  perder_peso: 'Emagrecer',
  ganhar_massa: 'Ganhar massa',
  melhorar_sono: 'Dormir melhor',
  reduzir_sintoma: 'Reduzir sintoma',
  mais_atividade: 'Me exercitar mais',
  beber_agua: 'Beber mais água',
  livre: 'Outro objetivo',
};

const TEMPLATE = `## Trocar pão branco no café da manhã
categoria: alimentacao
quando: pao branco, bisnaguinha
limite: 2 por semana
objetivos: perder_peso
por que: Pão branco tem pouca fibra e dá fome logo depois.
orientação: Prefira pão integral, ovos ou tapioca com recheio de proteína.
fonte: Minha nutricionista`;

interface Draft {
  id?: string;
  title: string;
  category: GuidelineCategory;
  terms: string;
  factors: string[];
  limit: string;
  goalKinds: GoalKind[];
  why: string;
  advice: string;
  source: string;
}

const EMPTY: Draft = { title: '', category: 'alimentacao', terms: '', factors: [], limit: '', goalKinds: [], why: '', advice: '', source: '' };

function toDraft(g: Guideline, copy: boolean): Draft {
  return {
    id: copy ? undefined : g.id,
    title: copy ? `${g.title} (minha versão)` : g.title,
    category: g.category,
    terms: (g.trigger.terms ?? []).join(', '),
    factors: g.trigger.factors ?? [],
    limit: g.maxDaysPerWeek !== undefined ? String(g.maxDaysPerWeek) : '',
    goalKinds: g.goalKinds ?? [],
    why: g.why,
    advice: g.advice,
    source: g.source ?? '',
  };
}

function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function Guide() {
  const all = useLiveQuery(() => db.guidelines.orderBy('createdAt').toArray(), []);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [importText, setImportText] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const [showImport, setShowImport] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  // Guarda a referência de base que está sendo "duplicada e editada", para desligá-la ao salvar.
  const [replacing, setReplacing] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !draft.title.trim() || !draft.advice.trim()) return;
    const old = draft.id ? all?.find((g) => g.id === draft.id) : undefined;
    // Ao fazer "minha versão", herda da original o que o formulário não mostra.
    const base = old ?? (replacing ? all?.find((g) => g.id === replacing) : undefined);
    const terms = draft.terms.split(/[,;]/).map((t) => normalize(t)).filter(Boolean);
    if (!terms.length && !draft.factors.length && !base?.trigger.metric && !base?.trigger.allFactors?.length) {
      alert('Diga quando a orientação deve aparecer: escreva palavras ou escolha ao menos um item da lista.');
      return;
    }
    await saveGuideline({
      id: draft.id,
      origin: old?.origin,
      createdAt: old?.createdAt,
      title: draft.title.trim(),
      category: draft.category,
      // Mantém partes do gatilho que o formulário não edita (horário, medida, "juntos", "faltando").
      trigger: { ...base?.trigger, terms, factors: draft.factors },
      conditionKeys: base?.conditionKeys,
      maxDaysPerWeek: draft.limit.trim() ? Number(draft.limit) : undefined,
      goalKinds: draft.goalKinds,
      why: draft.why.trim(),
      advice: draft.advice.trim(),
      source: draft.source.trim() || undefined,
      active: true,
    });
    if (replacing) await setGuidelineActive(replacing, false);
    setReplacing(null);
    setDraft(null);
  }

  async function runImport(text: string) {
    const res = await importGuidelines(text);
    const ok = res.guidelines.length ? `${res.guidelines.length} referência(s) importada(s).` : '';
    setImportMsg([ok, ...res.errors].filter(Boolean).join(' '));
    if (res.guidelines.length) setImportText('');
  }

  async function onFile(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    await runImport(await f.text());
    if (fileInput.current) fileInput.current.value = '';
  }

  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const groups = Object.keys(CATEGORY_LABEL) as GuidelineCategory[];

  return (
    <div>
      <header className="page-head">
        <h1>Guia de hábitos</h1>
        <p className="muted">
          Estas referências decidem quando o app te orienta. Quando um registro foge delas (ou dos seus objetivos), aparece uma
          orientação na tela Hoje. Adicione as suas para o app te conhecer melhor.
        </p>
      </header>

      {!draft && (
        <div className="row wrap">
          <button className="primary" onClick={() => setDraft({ ...EMPTY })}>
            + Nova referência
          </button>
          <button className="link" onClick={() => setShowImport((v) => !v)}>
            Importar
          </button>
          <button className="link" onClick={async () => download(await exportGuidelines('json'), 'referencias-saude.json')}>
            Exportar
          </button>
        </div>
      )}

      {showImport && !draft && (
        <section className="card">
          <h2>Importar referências</h2>
          <p className="muted small">
            Cole um texto no formato abaixo (um bloco por referência, começando com “## Título”) ou escolha um arquivo .json, .md ou
            .txt. Bom para trazer anotações de consultas, planos da nutricionista ou textos do seu Drive.
          </p>
          <textarea rows={8} value={importText} onChange={(e) => setImportText(e.target.value)} placeholder={TEMPLATE} aria-label="Texto para importar" />
          <div className="row wrap">
            <button className="primary" disabled={!importText.trim()} onClick={() => runImport(importText)}>
              Importar texto
            </button>
            <button className="link" onClick={() => setImportText(TEMPLATE)}>
              Usar modelo
            </button>
            <button className="link" onClick={() => fileInput.current?.click()}>
              Escolher arquivo
            </button>
            <button className="link" onClick={async () => download(await exportGuidelines('texto'), 'referencias-saude.md')}>
              Baixar tudo em texto
            </button>
          </div>
          <input ref={fileInput} type="file" accept=".json,.md,.txt,application/json,text/plain,text/markdown" hidden onChange={(e) => onFile(e.target.files)} />
          {importMsg && <p className="small" role="status">{importMsg}</p>}
        </section>
      )}

      {draft && (
        <form className="card form" onSubmit={submit}>
          <h2>{draft.id ? 'Editar referência' : 'Nova referência'}</h2>
          <label>
            Título
            <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Ex.: Evitar refrigerante" required />
          </label>
          <label>
            Área
            <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as GuidelineCategory })}>
              {groups.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Quando eu falar ou escrever… <span className="muted small">(palavras separadas por vírgula)</span>
            <input value={draft.terms} onChange={(e) => setDraft({ ...draft, terms: e.target.value })} placeholder="Ex.: refrigerante, coca, guaraná" />
          </label>
          <fieldset>
            <legend>…ou quando o app entender</legend>
            <div className="suggestions">
              {FACTOR_OPTIONS.map((f) => (
                <button
                  type="button"
                  key={f.value}
                  className={`chip-btn ${draft.factors.includes(f.value) ? 'on' : ''}`}
                  aria-pressed={draft.factors.includes(f.value)}
                  onClick={() => setDraft({ ...draft, factors: toggle(draft.factors, f.value) })}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </fieldset>
          <label>
            Só avisar se acontecer em mais de <span className="muted small">(dias por semana, vazio = sempre)</span>
            <input inputMode="numeric" value={draft.limit} onChange={(e) => setDraft({ ...draft, limit: e.target.value.replace(/\D/g, '') })} placeholder="Ex.: 2" />
          </label>
          <fieldset>
            <legend>Vale só para estes objetivos <span className="muted small">(nenhum = vale sempre)</span></legend>
            <div className="suggestions">
              {(Object.keys(GOAL_LABEL) as GoalKind[]).map((k) => (
                <button
                  type="button"
                  key={k}
                  className={`chip-btn ${draft.goalKinds.includes(k) ? 'on' : ''}`}
                  aria-pressed={draft.goalKinds.includes(k)}
                  onClick={() => setDraft({ ...draft, goalKinds: toggle(draft.goalKinds, k) })}
                >
                  {GOAL_LABEL[k]}
                </button>
              ))}
            </div>
          </fieldset>
          <label>
            Por que não combina com meus objetivos
            <textarea rows={2} value={draft.why} onChange={(e) => setDraft({ ...draft, why: e.target.value })} />
          </label>
          <label>
            O que fazer no lugar
            <textarea rows={3} value={draft.advice} onChange={(e) => setDraft({ ...draft, advice: e.target.value })} required />
          </label>
          <label>
            Fonte <span className="muted small">(opcional)</span>
            <input value={draft.source} onChange={(e) => setDraft({ ...draft, source: e.target.value })} placeholder="Ex.: consulta com nutricionista" />
          </label>
          <div className="row">
            <button type="button" className="link" onClick={() => { setDraft(null); setReplacing(null); }}>
              Cancelar
            </button>
            <button type="submit" className="primary">
              Salvar
            </button>
          </div>
        </form>
      )}

      {groups.map((cat) => {
        const items = all?.filter((g) => g.category === cat) ?? [];
        if (!items.length) return null;
        return (
          <section key={cat} className="card">
            <h2>{CATEGORY_LABEL[cat]}</h2>
            <ul className="guidelines">
              {items.map((g) => (
                <li key={g.id} className={g.active ? '' : 'off'}>
                  <div className="row">
                    <strong>{g.title}</strong>
                    <label className="switch">
                      <input type="checkbox" checked={g.active} onChange={(e) => setGuidelineActive(g.id, e.target.checked)} aria-label={`Ativar ${g.title}`} />
                      {g.active ? 'ativa' : 'desligada'}
                    </label>
                  </div>
                  <p className="small">{g.advice}</p>
                  <p className="muted small">
                    {g.origin === 'base' ? 'Referência do app' : g.origin === 'importada' ? 'Importada' : 'Criada por você'}
                    {g.source && <> · {g.source}</>}
                  </p>
                  <div className="row start">
                    {g.origin === 'base' ? (
                      <button className="link inline" onClick={() => { setReplacing(g.id); setDraft(toDraft(g, true)); }}>
                        Fazer minha versão
                      </button>
                    ) : (
                      <>
                        <button className="link inline" onClick={() => setDraft(toDraft(g, false))}>
                          Editar
                        </button>
                        <button className="link inline danger" onClick={() => confirm(`Apagar “${g.title}”?`) && deleteGuideline(g.id)}>
                          Apagar
                        </button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <p className="muted small disclaimer">As orientações são educativas e não substituem consulta com profissional de saúde.</p>
    </div>
  );
}
