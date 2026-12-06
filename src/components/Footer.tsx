// Rodapé com a autoria e, na linha de baixo, o selo da licença (CC BY-NC-SA 4.0).
// Aparece no fim de todas as telas (abaixo do conteúdo, acima da barra de abas) e
// na configuração inicial. O selo vem de assets/selos/ e é empacotado pelo Vite,
// então aparece também sem internet. Mantenha alinhado com a seção "Licença" do README.
import seloLicenca from '../../assets/selos/licenca-cc-by-nc-sa-4.0.svg';

export default function Footer() {
  return (
    <footer className="site-footer">
      <p>
        © 2026 Desenvolvido por{' '}
        <a href="https://www.linkedin.com/in/marinamicas/" target="_blank" rel="noopener noreferrer">
          Marina Micas Jardim
        </a>
        .
      </p>
      <p>
        <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="license noopener noreferrer" className="license-badge">
          <img alt="Licença CC BY-NC-SA 4.0" src={seloLicenca} width={152} height={20} />
        </a>
      </p>
    </footer>
  );
}
