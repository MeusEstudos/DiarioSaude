// Rodapé com o badge da licença (CC BY-NC-SA 4.0) e a autoria. Aparece no fim
// de todas as telas (abaixo do conteúdo, acima da barra de abas) e na
// configuração inicial. O badge é um SVG local (public/badges/) para aparecer
// também sem internet. Mantenha alinhado com a seção "Licença" do README.
export default function Footer() {
  return (
    <footer className="site-footer">
      <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="license noopener noreferrer" className="license-badge">
        <img alt="Licença CC BY-NC-SA 4.0" src={`${import.meta.env.BASE_URL}badges/cc-by-nc-sa-4.0.svg`} width={152} height={20} />
      </a>{' '}
      © 2026 Desenvolvido por{' '}
      <a href="https://www.linkedin.com/in/marinamicas/" target="_blank" rel="noopener noreferrer">
        Marina Micas Jardim
      </a>
      .
    </footer>
  );
}
