import { useEffect, useMemo, useRef, useState } from "react";
import Cabecalho from "../componentes/Cabecalho.jsx";
import ConviteInstalar from "../componentes/ConviteInstalar.jsx";
import { EsqueletosCatalogo } from "../componentes/Esqueletos.jsx";
import FormularioReporte from "../componentes/FormularioReporte.jsx";
import ListaTags from "../componentes/ListaTags.jsx";
import Opcoes from "../componentes/Opcoes.jsx";
import { useOpcoes, useTagsDaCategoria } from "../hooks/useOpcoes.js";
import { useTitulo } from "../hooks/useTitulo.js";
import {
  classificacao,
  formatarData,
  IDIOMAS,
  jaReportou,
  nomesDasTags,
  cardCombinaComBusca,
  normalizarBusca,
  niveisDoFiltro,
} from "../util.js";

// Quantos cards por página. 12 divide certinho em 1, 2, 3 ou 4 colunas.
const POR_PAGINA = 12;

const FILTROS_VAZIOS = {
  tipoId: "",
  categoriaId: "",
  nivelId: "",
  idioma: "",
  tags: [],
};

// Busca, filtros e página ficam no endereço (ex.: /?nivel=3&busca=kanji):
// recarregar não perde nada e o link pode ser compartilhado já filtrado.
function lerDoEndereco() {
  const p = new URLSearchParams(window.location.search);
  const id = (nome) => (/^\d+$/.test(p.get(nome) ?? "") ? p.get(nome) : "");
  return {
    busca: p.get("busca") ?? "",
    filtros: {
      ...FILTROS_VAZIOS,
      tipoId: id("tipo"),
      categoriaId: id("categoria"),
      nivelId: id("nivel"),
      idioma: p.get("idioma") ?? "",
      tags: (p.get("tags") ?? "")
        .split(",")
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0),
    },
    pagina: Math.max(1, Number.parseInt(p.get("pagina"), 10) || 1),
  };
}

function escreverNoEndereco(busca, filtros, pagina) {
  const p = new URLSearchParams();
  if (busca.trim()) p.set("busca", busca.trim());
  if (filtros.tipoId) p.set("tipo", filtros.tipoId);
  if (filtros.categoriaId) p.set("categoria", filtros.categoriaId);
  if (filtros.nivelId) p.set("nivel", filtros.nivelId);
  if (filtros.idioma) p.set("idioma", filtros.idioma);
  if (filtros.tags.length > 0) p.set("tags", filtros.tags.join(","));
  if (pagina > 1) p.set("pagina", String(pagina));
  const consulta = p.toString();
  const endereco = window.location.pathname + (consulta ? `?${consulta}` : "");
  if (endereco !== window.location.pathname + window.location.search) {
    // replaceState: mudar um filtro não cria uma entrada nova no "voltar" do navegador.
    window.history.replaceState(window.history.state, "", endereco);
  }
}

export default function Catalogo() {
  useTitulo("Repositório de recomendações da GEPEN");
  const { tipos, categorias, niveis } = useOpcoes();
  const [cards, setCards] = useState(null); // null = carregando
  const [erro, setErro] = useState(false);
  // Data da cópia salva no aparelho, quando o catálogo veio dela (sem internet).
  const [copiaSalvaEm, setCopiaSalvaEm] = useState(null);
  const [doEndereco] = useState(lerDoEndereco);
  const [busca, setBusca] = useState(doEndereco.busca);
  const [filtros, setFiltros] = useState(doEndereco.filtros);
  const [selecionado, setSelecionado] = useState(null);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [pagina, setPagina] = useState(doEndereco.pagina);
  const contagemRef = useRef(null);
  const tagsDaCategoria = useTagsDaCategoria(filtros.categoriaId);

  useEffect(() => {
    async function carregar() {
      try {
        const resposta = await fetch("/cards");
        const dados = await resposta.json();
        if (!resposta.ok || !Array.isArray(dados)) throw new Error("Resposta inesperada");
        setCards(dados);
        setErro(false);
        const salvoEm = resposta.headers.get("X-Gepen-Salvo-Em");
        setCopiaSalvaEm(salvoEm ? new Date(salvoEm) : null);
      } catch {
        setErro(true);
      }
    }
    carregar();
    // A internet voltou: busca a versão atual e o aviso de cópia some.
    window.addEventListener("online", carregar);
    return () => window.removeEventListener("online", carregar);
  }, []);

  const copiaAntiga = copiaSalvaEm && Date.now() - copiaSalvaEm.getTime() > 7 * 24 * 60 * 60 * 1000;

  const visiveis = useMemo(() => {
    if (!cards) return [];
    const termos = normalizarBusca(busca);
    return cards.filter(
      (card) =>
        cardCombinaComBusca(card, termos) &&
        (!filtros.tipoId || card.tipo_id === Number(filtros.tipoId)) &&
        (!filtros.categoriaId ||
          card.categoria_id === Number(filtros.categoriaId)) &&
        (!filtros.nivelId || card.nivel_id === Number(filtros.nivelId)) &&
        (!filtros.idioma || card.idioma === filtros.idioma) &&
        // Tags com lógica "OU": basta o card ter uma das tags marcadas.
        (filtros.tags.length === 0 ||
          filtros.tags.some((id) => card.tags.some((tag) => tag.id === id))),
    );
  }, [cards, busca, filtros]);

  // Mudou a busca ou um filtro: a lista é outra, então volta para a página 1.
  // (Na primeira vez não: a página pode ter vindo do endereço.)
  const primeiraVez = useRef(true);
  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false;
      return;
    }
    setPagina(1);
  }, [busca, filtros]);

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  // Se a lista encolheu (ex.: uma recomendação saiu), não fica numa página vazia.
  const paginaAtual = Math.min(pagina, totalPaginas);
  const inicio = (paginaAtual - 1) * POR_PAGINA;
  const daPagina = visiveis.slice(inicio, inicio + POR_PAGINA);

  // Enquanto o catálogo carrega, a página do endereço é mantida.
  useEffect(() => {
    escreverNoEndereco(busca, filtros, cards ? paginaAtual : pagina);
  }, [busca, filtros, pagina, paginaAtual, cards]);

  // Troca de página: leva a pessoa (e o foco do teclado) para o topo da lista.
  function irParaPagina(numero) {
    setPagina(numero);
    const contagem = contagemRef.current;
    if (!contagem) return;
    const semMovimento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    contagem.scrollIntoView({ behavior: semMovimento ? "auto" : "smooth", block: "start" });
    contagem.focus({ preventScroll: true });
  }

  function alterarFiltro(evento) {
    const { name, value } = evento.target;
    setFiltros((atual) =>
      name === "categoriaId"
        ? { ...atual, categoriaId: value, tags: [] }
        : { ...atual, [name]: value },
    );
  }

  // "Limpar filtros" tira só os filtros; o termo de busca continua.
  function limpar() {
    setFiltros(FILTROS_VAZIOS);
  }

  const temFiltros =
    filtros.tipoId ||
    filtros.categoriaId ||
    filtros.nivelId ||
    filtros.idioma ||
    filtros.tags.length > 0;

  let lista;
  if (erro) lista = "Não foi possível carregar o catálogo. Tente novamente.";
  else if (!cards) lista = <EsqueletosCatalogo />;
  else if (cards.length === 0) lista = "Nenhuma recomendação cadastrada ainda.";
  else if (visiveis.length === 0)
    lista = (
      <div id="sem_resultados">
        <p>Nenhuma recomendação encontrada.</p>
        <div className="sem-resultados-acoes">
          {temFiltros && (
            <button type="button" onClick={limpar}>
              Limpar filtros
            </button>
          )}
          {busca && (
            <button type="button" onClick={() => setBusca("")}>
              Limpar busca
            </button>
          )}
        </div>
      </div>
    );
  else
    lista = daPagina.map((card) => (
      <CardRecomendacao key={card.id} card={card} aoAbrir={setSelecionado} />
    ));

  const total = `${visiveis.length} ${visiveis.length === 1 ? "recomendação" : "recomendações"}`;
  const contagem =
    cards && visiveis.length > 0
      ? totalPaginas > 1
        ? `${inicio + 1}–${inicio + daPagina.length} de ${total} (Mais recentes)`
        : `${total} (Mais recentes)`
      : "";

  // Quantos dos filtros escondidos no painel estão ativos.
  // Categoria e tags ficam sempre à vista, então não entram na conta.
  const filtrosEscondidosAtivos = [
    filtros.tipoId,
    filtros.nivelId,
    filtros.idioma,
  ].filter(Boolean).length;

  // Resumo dos filtros escolhidos, na ordem:
  // material > categoria > nível > idioma > tags. Os que estão em "Todos" ficam de fora.
  const nomeDe = (itens, id) =>
    itens.find((item) => String(item.id) === String(id))?.nome;
  const resumoFiltros = [
    nomeDe(tipos, filtros.tipoId),
    nomeDe(categorias, filtros.categoriaId),
    nomeDe(niveis, filtros.nivelId),
    filtros.idioma,
    ...filtros.tags.map((id) => nomeDe(tagsDaCategoria.tags, id)),
  ]
    .filter(Boolean)
    .join(" - ");

  return (
    <>
      <Cabecalho />
      <main>
        <h1>Repositório de recomendações</h1>
        <p>Materiais de língua e cultura japonesa indicados pela GEPEN</p>

        <form id="filtros" role="search" onSubmit={(e) => e.preventDefault()}>
          <div className="barra-filtros">
            <label className="campo-busca">
              <span className="visualmente-oculto">
                Buscar por título, descrição, tag, categoria, tipo, nível ou idioma
              </span>
              <input
                type="search"
                id="busca"
                placeholder="Buscar por título, tag, nível…"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </label>

            <label className="campo-categoria">
              <span className="visualmente-oculto">Categoria</span>
              <select
                name="categoriaId"
                id="filtro_categoria"
                value={filtros.categoriaId}
                onChange={alterarFiltro}
              >
                <option value="">Todas as categorias</option>
                <Opcoes itens={categorias} />
              </select>
            </label>

            <button
              type="button"
              id="botao_filtros"
              aria-expanded={filtrosAbertos}
              aria-controls="mais_filtros"
              aria-label={
                filtrosEscondidosAtivos > 0
                  ? `Mais filtros (${filtrosEscondidosAtivos} ativos)`
                  : "Mais filtros"
              }
              onClick={() => setFiltrosAbertos((aberto) => !aberto)}
            >
              {filtrosEscondidosAtivos > 0 && (
                <span className="contador">{filtrosEscondidosAtivos}</span>
              )}
            </button>
          </div>

          {filtros.categoriaId && (
            <fieldset className="filtro-tags">
              <legend className="visualmente-oculto">Tags</legend>
              <ListaTags
                id="filtro_tags"
                {...tagsDaCategoria}
                marcadas={filtros.tags}
                aoMudar={(tags) => setFiltros((atual) => ({ ...atual, tags }))}
                semCategoria={false}
                avisoSemCategoria=""
              />
            </fieldset>
          )}

          {filtrosAbertos && (
            <div id="mais_filtros">
              <label>
                Tipo de material
                <select
                  name="tipoId"
                  id="filtro_tipo"
                  value={filtros.tipoId}
                  onChange={alterarFiltro}
                >
                  <option value="">Todos</option>
                  <Opcoes itens={tipos} />
                </select>
              </label>

              <label>
                Nível de aprendizado
                <select
                  name="nivelId"
                  id="filtro_nivel"
                  value={filtros.nivelId}
                  onChange={alterarFiltro}
                >
                  <option value="">Todos</option>
                  <Opcoes itens={niveisDoFiltro(niveis)} />
                </select>
              </label>

              <label>
                Idioma do material
                <select
                  name="idioma"
                  value={filtros.idioma}
                  onChange={alterarFiltro}
                >
                  <option value="">Todos</option>
                  {IDIOMAS.map((idioma) => (
                    <option key={idioma}>{idioma}</option>
                  ))}
                </select>
              </label>

              <button type="button" id="limpar_filtros" onClick={limpar}>
                Limpar filtros
              </button>
            </div>
          )}
        </form>

        {resumoFiltros && <p id="resumo_filtros">{resumoFiltros}</p>}

        {copiaSalvaEm && (
          <p className="aviso aviso-copia" role="status">
            Você está vendo a cópia do catálogo salva em {formatarData(copiaSalvaEm)}. Ela pode
            estar desatualizada.
            {copiaAntiga && " Conecte-se à internet para ver as recomendações mais recentes."}
          </p>
        )}

        <p id="contagem" ref={contagemRef} tabIndex={-1}>
          {contagem}
        </p>

        <div id="lista_cards">{lista}</div>

        {cards && totalPaginas > 1 && (
          <Paginacao atual={paginaAtual} total={totalPaginas} aoMudar={irParaPagina} />
        )}

        <Detalhes card={selecionado} aoFechar={() => setSelecionado(null)} />

        <ConviteInstalar />
      </main>
    </>
  );
}

// Números que aparecem na paginação. Com muitas páginas, mostra a primeira,
// a última e as vizinhas da atual, com "…" no meio. Ex.: 1 … 4 5 6 … 10
function numerosDaPaginacao(atual, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (atual <= 4) return [1, 2, 3, 4, 5, "…", total];
  if (atual >= total - 3) return [1, "…", total - 4, total - 3, total - 2, total - 1, total];
  return [1, "…", atual - 1, atual, atual + 1, "…", total];
}

function Paginacao({ atual, total, aoMudar }) {
  return (
    <nav id="paginacao" aria-label="Páginas do catálogo">
      <button
        type="button"
        className="paginacao-seta"
        onClick={() => aoMudar(atual - 1)}
        disabled={atual === 1}
      >
        Anterior
      </button>

      <ol>
        {numerosDaPaginacao(atual, total).map((numero, i) =>
          numero === "…" ? (
            <li key={`reticencias-${i}`} className="paginacao-reticencias" aria-hidden="true">
              …
            </li>
          ) : (
            <li key={numero}>
              <button
                type="button"
                aria-label={`Página ${numero}`}
                aria-current={numero === atual ? "page" : undefined}
                onClick={() => numero !== atual && aoMudar(numero)}
              >
                {numero}
              </button>
            </li>
          ),
        )}
      </ol>

      <button
        type="button"
        className="paginacao-seta"
        onClick={() => aoMudar(atual + 1)}
        disabled={atual === total}
      >
        Próxima
      </button>

      <p className="paginacao-posicao">
        Página {atual} de {total}
      </p>
    </nav>
  );
}

function CardRecomendacao({ card, aoAbrir }) {
  return (
    <article onClick={() => aoAbrir(card)}>
      <div className="card-etiquetas">
        <span className="etiqueta etiqueta-tipo" data-tipo={card.tipo}>
          {card.tipo}
        </span>
        <span className="etiqueta etiqueta-nivel" data-nivel={card.nivel}>
          {card.nivel}
        </span>
      </div>

      <h2>
        <button type="button">{card.titulo}</button>
      </h2>

      <p className="card-categoria">{card.categoria}</p>
      {card.tags.length > 0 && (
        <ul className="card-tags" aria-label="Tags">
          {card.tags.map((tag) => (
            <li key={tag.id}>{tag.nome}</li>
          ))}
        </ul>
      )}

      <div className="card-rodape">
        <time className="card-data" dateTime={card.data_envio}>
          {formatarData(card.data_envio)}
        </time>
        <a
          href={card.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
        >
          Abrir material
        </a>
      </div>
    </article>
  );
}

function Detalhes({ card, aoFechar }) {
  const janela = useRef(null);
  const botaoReportar = useRef(null);
  // Com o formulário de report aberto, o modal se expande (detalhes + formulário)
  const [reportando, setReportando] = useState(false);
  const [reportado, setReportado] = useState(false);

  useEffect(() => {
    const dialogo = janela.current;
    if (card && !dialogo.open) dialogo.showModal();
    if (!card && dialogo.open) dialogo.close();
    setReportando(false);
    setReportado(card ? jaReportou(card.id) : false);
  }, [card]);

  function fecharReporte() {
    setReportando(false);
    // Devolve o foco para quem abriu o formulário (depois de enviar, o botão
    // vira um texto; aí o foco vai para o "Fechar" do modal)
    requestAnimationFrame(() =>
      (botaoReportar.current ?? janela.current?.querySelector("#fechar_detalhes"))?.focus(),
    );
  }

  return (
    <dialog
      id="detalhes"
      ref={janela}
      className={reportando ? "com-reporte" : undefined}
      aria-labelledby="detalhes_titulo"
      onClose={aoFechar}
      onClick={(evento) => {
        if (evento.target === janela.current) janela.current.close();
      }}
    >
      {card && (
        <>
          <button
            type="button"
            id="fechar_detalhes"
            aria-label="Fechar"
            onClick={() => janela.current.close()}
          >
            ✕
          </button>

          <div className="detalhes-conteudo">
          <h2 id="detalhes_titulo">{card.titulo}</h2>
          <p id="detalhes_classificacao">{classificacao(card)}</p>
          <p id="detalhes_tags">Tags: {nomesDasTags(card)}</p>

          <h3>Descrição</h3>
          <p id="detalhes_descricao">{card.descricao}</p>

          {card.observacoes && (
            <div id="detalhes_area_observacoes">
              <h3>Observações do professor</h3>
              <p id="detalhes_observacoes">{card.observacoes}</p>
            </div>
          )}

          <p id="detalhes_idioma">Idioma: {card.idioma}</p>
          <p id="detalhes_data">Publicado em {formatarData(card.data_envio)}</p>

          <a
            id="detalhes_link"
            href={card.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir material
          </a>

          <p className="detalhes-reportar">
            {reportado ? (
              "Você já reportou um problema nesta recomendação. Obrigado!"
            ) : (
              <button
                type="button"
                id="botao_reportar"
                ref={botaoReportar}
                aria-expanded={reportando}
                aria-controls="area_reporte"
                onClick={() => setReportando(true)}
              >
                Reportar problema
              </button>
            )}
          </p>
          </div>

          {reportando && (
            <FormularioReporte
              card={card}
              aoCancelar={fecharReporte}
              aoEnviar={() => setReportado(true)}
            />
          )}
        </>
      )}
    </dialog>
  );
}
