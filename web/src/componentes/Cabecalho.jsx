import { useEffect, useState } from "react";
import { requisitar } from "../api.js";
import AvisoOffline from "./AvisoOffline.jsx";
import { useResumoReportes } from "../hooks/useResumoReportes.js";
import { useSessao } from "../hooks/useSessao.js";
import { Link, navegar, useLocalizacao } from "../roteador.jsx";

// Cabeçalho do Figma.
// Área administrativa: navegação entre as telas, Alterar senha e Sair.
// Telas públicas (catálogo, login): "Entrar" para quem não está logado; quem
// está logado continua vendo a navegação da área administrativa.
export default function Cabecalho({ area = "publica" }) {
  return (
    <>
    <header className="cabecalho">
      <a href="#conteudo" className="pular-conteudo" onClick={pularParaConteudo}>
        Pular para o conteúdo
      </a>
      <Link className="cabecalho-marca" to="/">
        <span className="cabecalho-logo" aria-hidden="true"></span>
        Repositório GEPEN
      </Link>

      {area === "admin" ? <CabecalhoAdmin /> : <CabecalhoPublico />}
    </header>
    <AvisoOffline />
    </>
  );
}

// Primeiro item do teclado em todas as telas: leva o foco direto para o
// conteúdo (<main>), sem passar por todos os links do cabeçalho.
function pularParaConteudo(evento) {
  evento.preventDefault();
  const conteudo = document.querySelector("main");
  if (!conteudo) return;
  conteudo.setAttribute("tabindex", "-1");
  conteudo.focus();
}

// Na área administrativa a sessão é obrigatória: sem login, vai para /entrar.
function CabecalhoAdmin() {
  const { usuario } = useSessao();
  return <NavegacaoAdmin usuario={usuario} />;
}

// Nas telas públicas, só pergunta se há alguém logado (GET /sessao, que
// responde mesmo sem login). Isso só muda o que o cabeçalho mostra: quem não
// está logado e tenta abrir uma tela administrativa continua sendo barrado
// pelo servidor.
function CabecalhoPublico() {
  const [sessao, setSessao] = useState({ carregando: true, usuario: null });

  useEffect(() => {
    let ativo = true;
    requisitar("/sessao")
      .then(({ ok, dados }) => {
        if (ativo) setSessao({ carregando: false, usuario: ok ? (dados?.usuario ?? null) : null });
      })
      .catch(() => {
        // Sem conexão: mostra "Entrar".
        if (ativo) setSessao({ carregando: false, usuario: null });
      });
    return () => {
      ativo = false;
    };
  }, []);

  // Enquanto confere, não mostra nada, para "Entrar" não piscar para quem está logado.
  if (sessao.carregando) return <nav className="cabecalho-acoes" aria-label="Conta"></nav>;

  if (sessao.usuario) return <NavegacaoAdmin usuario={sessao.usuario} />;

  return (
    <nav className="cabecalho-acoes" aria-label="Conta">
      <Link to="/entrar">Entrar</Link>
    </nav>
  );
}

function NavegacaoAdmin({ usuario }) {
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
      <Link to="/" className="cabecalho-catalogo" aria-current={atual("/")}>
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
