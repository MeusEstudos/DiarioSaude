/**
 * Explica onde os dados cadastrados ficam salvos. Aparece na tela inicial
 * (configuração e "Hoje"). Mantenha o texto alinhado com a seção
 * "Onde ficam os seus dados" do README.
 */
export default function DataLocation() {
  return (
    <details className="card data-location">
      <summary>
        <strong>🔒 Seus dados ficam salvos só neste aparelho</strong>
        <span className="muted small"> Toque para saber onde</span>
      </summary>
      <ul className="plain small">
        <li>
          Tudo o que você registra (relatos, fotos, objetivos, checks e suas medidas) é guardado <strong>no navegador deste aparelho</strong>, num banco
          chamado IndexedDB (<code>saude</code>).
        </li>
        <li>
          <strong>Não existe servidor nem nuvem:</strong> nada é enviado para a internet. O áudio nunca é gravado; só o texto transcrito vira registro.
        </li>
        <li>Outro navegador ou outro celular não enxerga os mesmos dados.</li>
        <li>
          Limpar os dados do site, desinstalar o app ou usar aba anônima <strong>apaga tudo</strong>. Faça backup de vez em quando pelo botão de exportar
          na aba Histórico.
        </li>
      </ul>
    </details>
  );
}
