import { requisitar } from "../api.js";
import { useResumoReportes } from "../hooks/useResumoReportes.js";
import { useSessao } from "../hooks/useSessao.js";
import { Link, navegar, useLocalizacao } from "../roteador.jsx";

// Cabeçalho do Figma.
// Público: "Entrar". Área administrativa: navegação entre as telas, Alterar senha e Sair.
export default function Cabecalho({ area = "publica" }) {
  return (
    <header className="cabecalho">
      <Link className="cabecalho-marca" to="/">
        <span className="cabecalho-logo" aria-hidden="true"></span>
        Repositório GEPEN
      </Link>

      {area === "admin" ? (
        <NavegacaoAdmin />
      ) : (
        <nav className="cabecalho-acoes" aria-label="Conta">
          <Link to="/entrar">Entrar</Link>
        </nav>
      )}
    </header>
  );
}

function NavegacaoAdmin() {
  const { usuario } = useSessao();
  const { caminho } = useLocalizacao();
  const { recomendacoes: comReportes } = useResumoReportes();

  async function sair(evento) {
    evento.preventDefault();
    try {
      await requisitar("/logout", { metodo: "POST" });
    } finally {
      navegar("/entrar", { substituir: true });
    }
  }

  // Marca o link da tela atual. O "Painel" também vale para /painel/nova e /painel/editar/...
  function atual(destino) {
    const naTela =
      caminho === destino ||
      (destino === "/painel" && caminho.startsWith("/painel/"));
    return naTela ? "page" : undefined;
  }

  return (
    <nav className="cabecalho-acoes" aria-label="Área administrativa">
      <Link to="/painel" aria-current={atual("/painel")}>
        Painel
      </Link>
      <Link to="/reportes" aria-current={atual("/reportes")}>
        Reportes
        {comReportes > 0 && (
          <span className="contador-nav">
            <span className="visualmente-oculto"> (</span>
            {comReportes}
            <span className="visualmente-oculto">
              {comReportes === 1 ? " recomendação com reportes abertos)" : " recomendações com reportes abertos)"}
            </span>
          </span>
        )}
      </Link>
      {usuario?.papel === "professor" && (
        <Link to="/contas" aria-current={atual("/contas")}>
          Contas
        </Link>
      )}
      <Link to="/" className="cabecalho-catalogo">
        Ver catálogo
      </Link>
      <Link to="/senha" aria-current={atual("/senha")}>
        Alterar senha
      </Link>
      <form method="POST" action="/logout" onSubmit={sair}>
        <button type="submit">Sair</button>
      </form>
    </nav>
  );
}
