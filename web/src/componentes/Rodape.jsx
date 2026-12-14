// Rodapé de todas as telas: o GEPEN e seus contatos, a equipe que desenvolveu
// o repositório, a disciplina e as instituições.
import { Link } from "../roteador.jsx";

const EQUIPE = ["Laura Liziero", "Letícia Rodrigues", "Luise Gomes", "Rafael Bezerra"];

const INSTITUICOES = [
  { arquivo: "ufc.svg", nome: "Universidade Federal do Ceará" },
  { arquivo: "iuvi.svg", nome: "Instituto Universidade Virtual" },
  { arquivo: "smd.svg", nome: "Sistemas e Mídias Digitais" },
];

export default function Rodape() {
  return (
    <footer className="rodape">
      <div className="rodape-colunas">
        <section className="rodape-gepen" aria-labelledby="rodape_gepen">
          <img
            src="/img/logo-gepen-completo.svg"
            alt=""
            width="64"
            height="64"
            loading="lazy"
          />
          <div>
            <h2 id="rodape_gepen">GEPEN</h2>
            <p>Grupo de Ensino e Pesquisas Nipônicas</p>
            <ul className="rodape-contatos">
              <li>
                Instagram:{" "}
                <a href="https://www.instagram.com/gepen_ufc/" target="_blank" rel="noopener noreferrer">
                  @gepen_ufc
                  <span className="visualmente-oculto"> (abre em nova aba)</span>
                </a>
              </li>
              <li>
                E-mail: <a href="mailto:gepenufc@gmail.com">gepenufc@gmail.com</a>
              </li>
            </ul>
          </div>
        </section>

        <section aria-labelledby="rodape_equipe">
          <h2 id="rodape_equipe">Equipe de desenvolvimento</h2>
          <ul>
            {EQUIPE.map((nome) => (
              <li key={nome}>{nome}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="rodape_projeto">
          <h2 id="rodape_projeto">Sobre o projeto</h2>
          <p>
            Desenvolvido na disciplina de Engenharia de Software da UFC, com a Profa. Dra. Maria de
            Fátima Costa de Souza.
          </p>
          <p>
            Feito em parceria com Thallyson Pinheiro de Lima, dirigente do GEPEN.
          </p>
        </section>
      </div>

      <div className="rodape-instituicoes">
        <ul aria-label="Instituições">
          {INSTITUICOES.map(({ arquivo, nome }) => (
            <li key={arquivo}>
              <img src={`/img/instituicoes/${arquivo}`} alt={nome} loading="lazy" />
            </li>
          ))}
        </ul>
        <p>
          © {new Date().getFullYear()} GEPEN · Universidade Federal do Ceará ·{" "}
          <Link to="/privacidade">Privacidade</Link>
        </p>
      </div>
    </footer>
  );
}
