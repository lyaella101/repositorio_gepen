import { useEffect, useMemo, useState } from "react";
import { buscarLista, requisitar, SemConexao } from "../api.js";
import Cabecalho from "../componentes/Cabecalho.jsx";
import Mensagem from "../componentes/Mensagem.jsx";
import Confirmacao from "../componentes/Confirmacao.jsx";
import { EsqueletosPainel } from "../componentes/Esqueletos.jsx";
import Opcoes from "../componentes/Opcoes.jsx";
import { useOpcoes } from "../hooks/useOpcoes.js";
import { atualizarResumoReportes, useResumoReportes } from "../hooks/useResumoReportes.js";
import { useSessao } from "../hooks/useSessao.js";
import { useTitulo } from "../hooks/useTitulo.js";
import { Link } from "../roteador.jsx";
import {
  classificacao,
  formatarData,
  IDIOMAS,
  nomesDasTags,
  cardCombinaComBusca,
  normalizarBusca,
  niveisDoFiltro,
} from "../util.js";

const FILTROS_VAZIOS = {
  busca: "",
  tipoId: "",
  categoriaId: "",
  nivelId: "",
  idioma: "",
};

export default function Painel() {
  useTitulo("Área administrativa");
  const { usuario, erro: erroSessao } = useSessao();
  const { tipos, categorias, niveis, erro: erroOpcoes } = useOpcoes();
  const [cards, setCards] = useState(null);
  const [filtros, setFiltros] = useState(FILTROS_VAZIOS);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [mensagem, setMensagem] = useState(null);
  const { porCard: reportesPorCard } = useResumoReportes();

  useEffect(() => {
    if (!usuario) return;
    buscarLista("/cards")
      .then(setCards)
      .catch(() => {
        setCards([]);
        setMensagem({
          tipo: "erro",
          texto: "Não foi possível carregar as recomendações.",
        });
      });
  }, [usuario]);

  useEffect(() => {
    if (erroOpcoes)
      setMensagem({
        tipo: "erro",
        texto: "Não foi possível carregar os filtros.",
      });
  }, [erroOpcoes]);

  const encontrados = useMemo(() => {
    if (!cards) return [];
    const termos = normalizarBusca(filtros.busca);
    return cards.filter(
      (card) =>
        cardCombinaComBusca(card, termos) &&
        (!filtros.tipoId || card.tipo_id === Number(filtros.tipoId)) &&
        (!filtros.categoriaId ||
          card.categoria_id === Number(filtros.categoriaId)) &&
        (!filtros.nivelId || card.nivel_id === Number(filtros.nivelId)) &&
        (!filtros.idioma || card.idioma === filtros.idioma),
    );
  }, [cards, filtros]);

  function alterarFiltro(evento) {
    setFiltros({ ...filtros, [evento.target.name]: evento.target.value });
  }

  const [paraExcluir, setParaExcluir] = useState(null);
  const [excluindo, setExcluindo] = useState(false);

  async function excluir() {
    const card = paraExcluir;
    setExcluindo(true);
    try {
      const { ok, status, dados } = await requisitar(
        `/admin/cards/${card.id}`,
        { metodo: "DELETE" },
      );
      if (status === 401) return;
      if (ok) {
        setCards((atuais) => atuais.filter((item) => item.id !== card.id));
        setMensagem({ tipo: "sucesso", texto: dados.message });
        atualizarResumoReportes(); // os reportes da recomendação excluída somem junto
      } else {
        setMensagem({
          tipo: "erro",
          texto: dados?.error ?? "Não foi possível excluir.",
        });
      }
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto:
          e instanceof SemConexao
            ? e.message
            : "Não foi possível excluir a recomendação. Tente novamente.",
      });
    } finally {
      setExcluindo(false);
      setParaExcluir(null);
    }
  }

  // Filtros que ficam no painel "mais filtros" (tipo, nível e idioma)
  const filtrosEscondidosAtivos = [
    filtros.tipoId,
    filtros.nivelId,
    filtros.idioma,
  ].filter(Boolean).length;

  let linhas;
  if (!cards) linhas = <EsqueletosPainel />;
  else if (encontrados.length === 0)
    linhas = (
      <LinhaUnica
        texto={
          cards.length === 0
            ? "Nenhuma recomendação cadastrada."
            : "Nenhuma recomendação encontrada."
        }
      />
    );
  else
    linhas = encontrados.map((card) => (
      <tr key={card.id}>
        <td>
          <a href={card.url} target="_blank" rel="noopener noreferrer">
            {card.titulo}
          </a>
          {reportesPorCard[card.id] > 0 && (
            <Link to={`/reportes?card=${card.id}`} className="indicador-reportes">
              {reportesPorCard[card.id]}{" "}
              {reportesPorCard[card.id] === 1 ? "reporte" : "reportes"}
              <span className="visualmente-oculto"> abertos de {card.titulo}</span>
            </Link>
          )}
        </td>
        <td>{classificacao(card)}</td>
        <td>
          {card.tags.length > 0 && (
            <span className="rotulo-celular">Tags: </span>
          )}
          {nomesDasTags(card)}
        </td>
        <td>
          <span className="rotulo-celular">Publicada em </span>
          {formatarData(card.data_envio)}
        </td>
        <td>
          <Link to={`/painel/editar/${card.id}`}>Editar</Link>{" "}
          <button type="button" onClick={() => setParaExcluir(card)}>
            Excluir
          </button>
        </td>
      </tr>
    ));

  return (
    <>
      <Cabecalho area="admin" />
      <p id="aviso_sessao">{erroSessao}</p>

      {usuario && (
        <main id="conteudo">
          <h1>Painel administrativo</h1>
          <p>
            Olá, {usuario.nome}. Gerencie as recomendações deste repositório.
          </p>

          <Link to="/painel/nova">Criar recomendação</Link>

          <Mensagem mensagem={mensagem} />

          {/* Mesmo formato do catálogo: busca, categoria e o botão "mais filtros"
              numa linha; tipo, nível e idioma ficam no painel que o botão abre. */}
          <form id="filtros" role="search" onSubmit={(e) => e.preventDefault()}>
            <div className="barra-filtros">
              <label className="campo-busca">
                <span className="visualmente-oculto">
                  Buscar por título, descrição, tag, categoria, tipo, nível ou idioma
                </span>
                <input
                  type="search"
                  id="busca"
                  name="busca"
                  placeholder="Buscar por título, tag, nível…"
                  value={filtros.busca}
                  onChange={alterarFiltro}
                />
              </label>

              <label className="campo-categoria">
                <span className="visualmente-oculto">Categoria</span>
                <select
                  id="filtro_categoria"
                  name="categoriaId"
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

            {filtrosAbertos && (
              <div id="mais_filtros">
                <label>
                  Tipo de material
                  <select
                    id="filtro_tipo"
                    name="tipoId"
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
                    id="filtro_nivel"
                    name="nivelId"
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
                    id="filtro_idioma"
                    name="idioma"
                    value={filtros.idioma}
                    onChange={alterarFiltro}
                  >
                    <option value="">Todos</option>
                    {IDIOMAS.map((idioma) => (
                      <option key={idioma} value={idioma}>
                        {idioma}
                      </option>
                    ))}
                  </select>
                </label>

                <button
                  type="button"
                  id="limpar_filtros"
                  onClick={() => setFiltros(FILTROS_VAZIOS)}
                >
                  Limpar filtros
                </button>
              </div>
            )}
          </form>

          <table>
            <thead>
              <tr>
                <th>Recomendação</th>
                <th>Classificação</th>
                <th>Tags</th>
                <th>Publicada em</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody id="tabela_cards">{linhas}</tbody>
          </table>
          <Confirmacao
            aberta={paraExcluir !== null}
            titulo="Excluir recomendação?"
            textoConfirmar="Excluir"
            textoProcessando="Excluindo..."
            processando={excluindo}
            aoConfirmar={excluir}
            aoCancelar={() => setParaExcluir(null)}
          >
            <p>
              A recomendação <b>{paraExcluir?.titulo}</b> será excluída. Esta
              ação não pode ser desfeita.
            </p>
          </Confirmacao>
        </main>
      )}
    </>
  );
}

function LinhaUnica({ texto }) {
  return (
    <tr>
      <td colSpan={5}>{texto}</td>
    </tr>
  );
}
