import { useCallback, useEffect, useState } from "react";
import { requisitar, SemConexao } from "../api.js";
import Cabecalho from "../componentes/Cabecalho.jsx";
import Confirmacao from "../componentes/Confirmacao.jsx";
import Mensagem from "../componentes/Mensagem.jsx";
import ResumoReporte, { problemasDoReporte } from "../componentes/ResumoReporte.jsx";
import { atualizarResumoReportes } from "../hooks/useResumoReportes.js";
import { useSessao } from "../hooks/useSessao.js";
import { useTitulo } from "../hooks/useTitulo.js";
import { Link, useLocalizacao } from "../roteador.jsx";
import { formatarData } from "../util.js";

const MAXIMO_MOTIVO = 300;
const NOMES_SITUACAO = {
  novo: "Novo",
  em_analise: "Em análise",
  resolvido: "Resolvido",
  descartado: "Descartado",
};

// Tela "Reportes": problemas que estudantes apontaram nas recomendações,
// agrupados por recomendação (um flood vira uma linha com contagem alta,
// e não centenas de itens).
export default function Reportes() {
  useTitulo("Reportes");
  const { usuario, erro: erroSessao } = useSessao();
  const { busca } = useLocalizacao();
  const destaque = Number(new URLSearchParams(busca).get("card")) || null;
  const [aba, setAba] = useState("abertos");
  const [grupos, setGrupos] = useState(null);
  const [mensagem, setMensagem] = useState(null);
  const [acao, setAcao] = useState(null); // { tipo: "resolver" | "descartar", grupo }
  const [motivo, setMotivo] = useState("");
  const [processando, setProcessando] = useState(false);

  const carregar = useCallback(async () => {
    setGrupos(null);
    try {
      const { ok, status, dados } = await requisitar(`/admin/reportes?situacao=${aba}`);
      if (status === 401) return;
      if (!ok) throw new Error();
      setGrupos(dados);
    } catch {
      setGrupos([]);
      setMensagem({ tipo: "erro", texto: "Não foi possível carregar os reportes." });
    }
  }, [aba]);

  useEffect(() => {
    if (usuario) carregar();
  }, [usuario, carregar]);

  // Veio do painel com ?card=ID: rola até a recomendação
  useEffect(() => {
    if (!destaque || !grupos) return;
    document.getElementById(`reporte_card_${destaque}`)?.scrollIntoView({ block: "center" });
  }, [destaque, grupos]);

  async function aplicar(tipo, grupo, motivoDescarte) {
    try {
      const { ok, status, dados } = await requisitar(`/admin/reportes/cards/${grupo.card.id}`, {
        metodo: "PATCH",
        corpo: { acao: tipo, motivo: motivoDescarte },
      });
      if (status === 401) return;
      setMensagem({
        tipo: ok ? "sucesso" : "erro",
        texto: ok ? dados.message : dados?.error ?? "Não foi possível atualizar.",
      });
      if (ok) {
        atualizarResumoReportes();
        await carregar();
      }
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto: e instanceof SemConexao ? e.message : "Não foi possível atualizar.",
      });
    }
  }

  async function confirmarAcao() {
    setProcessando(true);
    try {
      await aplicar(acao.tipo, acao.grupo, motivo.trim() || undefined);
    } finally {
      setProcessando(false);
      setAcao(null);
      setMotivo("");
    }
  }

  let lista;
  if (!grupos) lista = <p className="estado-lista">Carregando...</p>;
  else if (grupos.length === 0)
    lista = (
      <p className="estado-lista">
        {aba === "abertos" ? "Nenhum reporte aberto." : "Nenhum reporte encerrado ainda."}
      </p>
    );
  else
    lista = (
      <ul className="lista-reportes">
        {grupos.map((grupo) => (
          <GrupoReporte
            key={grupo.card.id}
            grupo={grupo}
            aberto={aba === "abertos"}
            destacado={grupo.card.id === destaque}
            aoAnalisar={() => aplicar("analisar", grupo)}
            aoResolver={() => setAcao({ tipo: "resolver", grupo })}
            aoDescartar={() => setAcao({ tipo: "descartar", grupo })}
          />
        ))}
      </ul>
    );

  return (
    <>
      <Cabecalho area="admin" />
      <p id="aviso_sessao">{erroSessao}</p>

      {usuario && (
        <main id="conteudo">
          <Link to="/painel" className="link-voltar">
            Voltar ao painel
          </Link>
          <h1>Reportes</h1>
          <p>
            Problemas que estudantes apontaram nas recomendações. Confira, edite
            a recomendação se for o caso e marque como resolvido.
          </p>

          <div className="abas-reportes" role="group" aria-label="Mostrar reportes">
            <button
              type="button"
              aria-pressed={aba === "abertos"}
              onClick={() => setAba("abertos")}
            >
              Abertos
            </button>
            <button
              type="button"
              aria-pressed={aba === "encerrados"}
              onClick={() => setAba("encerrados")}
            >
              Resolvidos e descartados
            </button>
          </div>

          <Mensagem mensagem={mensagem} />

          <p id="contagem_reportes" aria-live="polite">
            {grupos && grupos.length > 0
              ? `${grupos.length} ${grupos.length === 1 ? "recomendação" : "recomendações"}`
              : ""}
          </p>

          {lista}

          <Confirmacao
            aberta={acao !== null}
            titulo={acao?.tipo === "descartar" ? "Descartar reportes?" : "Marcar como resolvido?"}
            textoConfirmar={acao?.tipo === "descartar" ? "Descartar" : "Marcar como resolvido"}
            textoProcessando="Salvando..."
            processando={processando}
            perigo={acao?.tipo === "descartar"}
            aoConfirmar={confirmarAcao}
            aoCancelar={() => {
              setAcao(null);
              setMotivo("");
            }}
          >
            {acao?.tipo === "descartar" ? (
              <>
                <p>
                  Os {acao.grupo.total} reporte(s) abertos de <b>{acao.grupo.card.titulo}</b>{" "}
                  serão descartados. A recomendação não muda.
                </p>
                <label>
                  Motivo (opcional)
                  <textarea
                    maxLength={MAXIMO_MOTIVO}
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                  />
                </label>
              </>
            ) : (
              <p>
                Os {acao?.grupo.total} reporte(s) abertos de <b>{acao?.grupo.card.titulo}</b>{" "}
                serão marcados como resolvidos. Use quando o problema já tiver sido
                corrigido.
              </p>
            )}
          </Confirmacao>
        </main>
      )}
    </>
  );
}

function GrupoReporte({ grupo, aberto, destacado, aoAnalisar, aoResolver, aoDescartar }) {
  const { card } = grupo;
  const tituloId = `reporte_titulo_${card.id}`;
  const detalhesId = `reporte_detalhes_${card.id}`;
  const ultimo = grupo.reportes[0];
  const [detalhesAbertos, setDetalhesAbertos] = useState(destacado);
  const situacoes = Object.entries(grupo.situacoes);
  const classes = ["grupo-reporte"];
  if (destacado) classes.push("destacado");
  if (detalhesAbertos) classes.push("detalhes-abertos");

  return (
    <li id={`reporte_card_${card.id}`} className={classes.join(" ")} aria-labelledby={tituloId}>
      <div className="grupo-reporte-topo">
        <div className="grupo-reporte-identificacao">
          <h2 id={tituloId}>
            <a href={card.url} target="_blank" rel="noopener noreferrer">
              {card.titulo}
              <span className="visualmente-oculto"> (abre em nova aba)</span>
            </a>
          </h2>
          <p className="situacao-reporte">
            {aberto ? (
              situacoes.map(([situacao, total]) => (
                <span key={situacao} className={`etiqueta-situacao situacao-${situacao}`}>
                  {NOMES_SITUACAO[situacao]}
                  {situacoes.length > 1 && `: ${total}`}
                </span>
              ))
            ) : (
              <span className={`etiqueta-situacao situacao-${ultimo.situacao}`}>
                {NOMES_SITUACAO[ultimo.situacao]}
              </span>
            )}
            {grupo.automatico && (
              <span className="etiqueta-situacao situacao-automatico">
                Verificação automática
              </span>
            )}
            <span>
              {grupo.total} {grupo.total === 1 ? "reporte" : "reportes"}
            </span>
          </p>
        </div>

        {aberto && (
          <div className="acoes-rapidas-reporte">
            <Link to={`/painel/editar/${card.id}`} className="botao-icone icone-editar">
              <span className="visualmente-oculto">Editar recomendação {card.titulo}</span>
            </Link>
            <button type="button" className="botao-icone icone-descartar" onClick={aoDescartar}>
              <span className="visualmente-oculto">Descartar reportes de {card.titulo}</span>
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        className="alternar-detalhes"
        aria-expanded={detalhesAbertos}
        aria-controls={detalhesId}
        onClick={() => setDetalhesAbertos((atual) => !atual)}
      >
        {detalhesAbertos ? "Ocultar detalhes" : "Ver detalhes"}
        <span className="visualmente-oculto"> de {card.titulo}</span>
      </button>

      <ul className="etiquetas-problemas">
        {problemasDoReporte(grupo).map(({ aspecto, rotulo, pessoas }) => (
          <li key={aspecto}>
            {rotulo}
            {pessoas > 0 && ` · ${pessoas}`}
          </li>
        ))}
      </ul>

      <div id={detalhesId} className="detalhes-reporte">
        <p className="classificacao-atual">
          Atual: {card.tipo} · {card.categoria} · {card.nivel} · {card.idioma}
          {card.tags.length > 0 && ` · Tags: ${card.tags.join(", ")}`}
        </p>
        <h3 className="titulo-problemas">O que foi apontado</h3>
        <ResumoReporte grupo={grupo} />
        <p className="datas-reporte">
          {aberto ? (
            <>Último reporte em {formatarData(grupo.ultimoEm)}</>
          ) : (
            <>
              {NOMES_SITUACAO[ultimo.situacao]}
              {ultimo.tratadoEm && ` em ${formatarData(ultimo.tratadoEm)}`}
              {ultimo.tratadoPor && ` por ${ultimo.tratadoPor}`}
              {ultimo.motivoDescarte && ` · Motivo: ${ultimo.motivoDescarte}`}
            </>
          )}
        </p>
      </div>

      {aberto && (
        <div className="acoes-reporte">
          <button type="button" className="botao-confirmar icone-resolver" onClick={aoResolver}>
            Resolver
            <span className="visualmente-oculto"> {card.titulo}</span>
          </button>
          {grupo.situacoes.novo > 0 && (
            <button type="button" className="icone-analisar" onClick={aoAnalisar}>
              <span className="rotulo-desktop">Marcar em análise</span>
              <span className="rotulo-celular-reporte">Em análise</span>
              <span className="visualmente-oculto"> {card.titulo}</span>
            </button>
          )}
        </div>
      )}
    </li>
  );
}
