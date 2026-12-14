import { useEffect, useRef, useState } from "react";
import { requisitar, SemConexao } from "../api.js";
import { useConexao } from "../hooks/useConexao.js";
import { useOpcoes, useTagsDaCategoria } from "../hooks/useOpcoes.js";
import {
  ASPECTOS_REPORTE,
  IDIOMAS,
  marcarReportado,
  nomesDasTags,
} from "../util.js";
import { semErro, validarFormulario } from "../validacao.js";
import ErroCampo from "./ErroCampo.jsx";
import ListaTags from "./ListaTags.jsx";

const MAXIMO_COMENTARIO = 500;
const MAXIMO_TAGS = 5;
const SUGESTOES_VAZIAS = {
  url: "",
  tipoId: "",
  categoriaId: "",
  nivelId: "",
  idioma: "",
  tags: [],
};

// Formulário de "Reportar problema", mostrado ao lado dos detalhes da
// recomendação (o modal se expande para a pessoa continuar lendo).
// A pessoa marca um ou mais aspectos e, se souber, sugere o valor certo.
export default function FormularioReporte({ card, aoCancelar, aoEnviar }) {
  const { tipos, categorias, niveis } = useOpcoes();
  const online = useConexao();
  const [marcados, setMarcados] = useState([]);
  const [sugestoes, setSugestoes] = useState(SUGESTOES_VAZIAS);
  const [comentario, setComentario] = useState("");
  const [armadilha, setArmadilha] = useState(""); // campo escondido contra robôs
  const [erros, setErros] = useState({});
  const [erroEnvio, setErroEnvio] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const abertoEm = useRef(Date.now());
  const titulo = useRef(null);
  const aviso = useRef(null);

  // As tags sugeridas são da categoria sugerida (se houver) ou da atual
  const categoriaDasTags =
    marcados.includes("categoria") && sugestoes.categoriaId
      ? sugestoes.categoriaId
      : card.categoria_id;
  const tagsDaCategoria = useTagsDaCategoria(categoriaDasTags);

  const comentarioObrigatorio =
    marcados.includes("outro") || marcados.includes("texto");

  // Ao abrir, leva o foco (e a rolagem, no celular) para o formulário
  useEffect(() => {
    titulo.current?.focus();
    titulo.current?.scrollIntoView?.({ block: "start" });
  }, []);

  useEffect(() => {
    if (enviado) aviso.current?.focus();
  }, [enviado]);

  function alternarAspecto(aspecto) {
    setMarcados((atuais) =>
      atuais.includes(aspecto)
        ? atuais.filter((item) => item !== aspecto)
        : [...atuais, aspecto],
    );
    setErros((atuais) => semErro(atuais, "aspecto"));
  }

  function sugerir(campo, valor) {
    setSugestoes((atuais) =>
      campo === "categoriaId"
        ? { ...atuais, categoriaId: valor, tags: [] }
        : { ...atuais, [campo]: valor },
    );
    setErros((atuais) => semErro(atuais, `sugestao_${campo}`));
  }

  function montarItens() {
    return ASPECTOS_REPORTE.filter(({ aspecto }) => marcados.includes(aspecto)).map(
      ({ aspecto }) => {
        const item = { aspecto };
        if (aspecto === "link" && sugestoes.url.trim()) item.url = sugestoes.url.trim();
        if (aspecto === "tipo" && sugestoes.tipoId) item.tipoId = Number(sugestoes.tipoId);
        if (aspecto === "categoria" && sugestoes.categoriaId) {
          item.categoriaId = Number(sugestoes.categoriaId);
        }
        if (aspecto === "nivel" && sugestoes.nivelId) item.nivelId = Number(sugestoes.nivelId);
        if (aspecto === "idioma" && sugestoes.idioma) item.idioma = sugestoes.idioma;
        if (aspecto === "tags" && sugestoes.tags.length > 0) item.tags = sugestoes.tags;
        return item;
      },
    );
  }

  async function enviar(evento) {
    evento.preventDefault();
    setErroEnvio("");
    const formulario = evento.currentTarget;

    const encontrados = validarFormulario(formulario);
    delete encontrados.site;
    if (marcados.length === 0) {
      encontrados.aspecto = "Marque pelo menos um item.";
    }
    if (comentarioObrigatorio && !comentario.trim()) {
      encontrados.comentario = "Conte no comentário qual é o problema.";
    }
    if (marcados.includes("tags") && sugestoes.tags.length > MAXIMO_TAGS) {
      encontrados.sugestao_tags = `Escolha no máximo ${MAXIMO_TAGS} tags.`;
    }
    if (Object.keys(encontrados).length > 0) {
      setErros(encontrados);
      [...formulario.elements].find((campo) => encontrados[campo.name])?.focus();
      return;
    }
    setErros({});

    setEnviando(true);
    try {
      const { ok, dados } = await requisitar("/reportes", {
        metodo: "POST",
        corpo: {
          cardId: card.id,
          itens: montarItens(),
          comentario: comentario.trim(),
          site: armadilha,
          tempoPreenchimentoMs: Date.now() - abertoEm.current,
        },
      });
      if (ok) {
        marcarReportado(card.id);
        setEnviado(true);
        aoEnviar?.();
      } else {
        setErroEnvio(dados?.error ?? "Não foi possível enviar. Tente de novo.");
      }
    } catch (e) {
      setErroEnvio(
        e instanceof SemConexao ? e.message : "Não foi possível enviar. Tente de novo.",
      );
    } finally {
      setEnviando(false);
    }
  }

  const valorAtual = {
    tipo: card.tipo,
    categoria: card.categoria,
    tags: nomesDasTags(card),
    nivel: card.nivel,
    idioma: card.idioma,
  };

  function controleDeSugestao(tipoDeSugestao) {
    const selecao = (campo, rotulo, itens) => (
      <label className="sugestao-reporte">
        {rotulo} (opcional)
        <select
          name={`sugestao_${campo}`}
          value={sugestoes[campo]}
          onChange={(e) => sugerir(campo, e.target.value)}
        >
          <option value="">Não sei</option>
          {itens.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nome}
            </option>
          ))}
        </select>
      </label>
    );

    switch (tipoDeSugestao) {
      case "url":
        return (
          <label className="sugestao-reporte">
            Link certo, se souber (opcional)
            <input
              type="url"
              name="sugestao_url"
              maxLength={2048}
              pattern="https?://.+"
              data-erro="O link precisa começar com http:// ou https://."
              placeholder="https://"
              value={sugestoes.url}
              onChange={(e) => sugerir("url", e.target.value)}
              aria-invalid={erros.sugestao_url ? true : undefined}
              aria-describedby={erros.sugestao_url ? "erro_sugestao_url" : undefined}
            />
            <ErroCampo id="erro_sugestao_url" mensagem={erros.sugestao_url} />
          </label>
        );
      case "tipo":
        return selecao("tipoId", "Tipo certo", tipos.filter((t) => t.id !== card.tipo_id));
      case "categoria":
        return selecao(
          "categoriaId",
          "Categoria certa",
          categorias.filter((c) => c.id !== card.categoria_id),
        );
      case "nivel":
        return selecao("nivelId", "Nível certo", niveis.filter((n) => n.id !== card.nivel_id));
      case "idioma":
        return selecao(
          "idioma",
          "Idioma certo",
          IDIOMAS.filter((idioma) => idioma !== card.idioma).map((idioma) => ({
            id: idioma,
            nome: idioma,
          })),
        );
      case "tags":
        return (
          <fieldset
            className="sugestao-reporte"
            aria-describedby={erros.sugestao_tags ? "erro_sugestao_tags" : undefined}
          >
            <legend>Tags certas (opcional, até {MAXIMO_TAGS})</legend>
            <ListaTags
              id="reporte_tags"
              {...tagsDaCategoria}
              marcadas={sugestoes.tags}
              aoMudar={(tags) => sugerir("tags", tags)}
              semCategoria={false}
              avisoSemCategoria=""
            />
            <ErroCampo id="erro_sugestao_tags" mensagem={erros.sugestao_tags} />
          </fieldset>
        );
      default:
        return null;
    }
  }

  return (
    <section id="area_reporte" aria-labelledby="reporte_titulo">
      <h3 id="reporte_titulo" ref={titulo} tabIndex={-1}>
        Reportar problema
      </h3>

      {enviado ? (
        <>
          <p className="aviso aviso-sucesso" role="status" tabIndex={-1} ref={aviso}>
            Obrigado! A equipe vai verificar.
          </p>
          <button type="button" onClick={aoCancelar}>
            Voltar aos detalhes
          </button>
        </>
      ) : (
        <form id="formulario_reporte" noValidate onSubmit={enviar}>
          <p className="reporte-instrucao">
            Marque o que está errado. Se souber o valor certo, sugira. A equipe
            confere antes de mudar qualquer coisa.
          </p>

          {!online && (
            <p className="aviso aviso-erro" role="status">
              Você está sem conexão. Dá para preencher, mas o envio só funciona
              com internet.
            </p>
          )}

          <fieldset
            className="aspectos-reporte"
            aria-describedby={erros.aspecto ? "erro_aspecto" : undefined}
          >
            <legend>O que está errado? *</legend>
            {ASPECTOS_REPORTE.map(({ aspecto, rotulo, descricao, sugestao }) => {
              const marcado = marcados.includes(aspecto);
              return (
                <div
                  key={aspecto}
                  className={marcado ? "aspecto-reporte marcado" : "aspecto-reporte"}
                >
                  <label className="aspecto-reporte-opcao">
                    <input
                      type="checkbox"
                      name="aspecto"
                      value={aspecto}
                      checked={marcado}
                      onChange={() => alternarAspecto(aspecto)}
                    />
                    <span>
                      {rotulo}
                      {valorAtual[aspecto] && (
                        <span className="valor-atual">Atual: {valorAtual[aspecto]}</span>
                      )}
                      {descricao && <span className="valor-atual">{descricao}</span>}
                    </span>
                  </label>
                  {marcado && sugestao && controleDeSugestao(sugestao)}
                </div>
              );
            })}
            <ErroCampo id="erro_aspecto" mensagem={erros.aspecto} />
          </fieldset>

          <label>
            Comentário {comentarioObrigatorio ? "*" : "(opcional)"}
            <textarea
              name="comentario"
              maxLength={MAXIMO_COMENTARIO}
              required={comentarioObrigatorio}
              value={comentario}
              onChange={(e) => {
                setComentario(e.target.value);
                setErros((atuais) => semErro(atuais, "comentario"));
              }}
              aria-invalid={erros.comentario ? true : undefined}
              aria-describedby={
                erros.comentario ? "erro_comentario contador_comentario" : "contador_comentario"
              }
            />
            <span id="contador_comentario" className="contador-caracteres">
              {comentario.length}/{MAXIMO_COMENTARIO}
            </span>
            <ErroCampo id="erro_comentario" mensagem={erros.comentario} />
          </label>

          {/* Armadilha para robôs: pessoas não veem nem preenchem */}
          <div className="campo-armadilha" aria-hidden="true">
            <label>
              Site
              <input
                type="text"
                name="site"
                tabIndex={-1}
                autoComplete="off"
                value={armadilha}
                onChange={(e) => setArmadilha(e.target.value)}
              />
            </label>
          </div>

          {erroEnvio && (
            <p className="aviso aviso-erro" role="alert">
              {erroEnvio}
            </p>
          )}

          <p className="reporte-privacidade">
            Não pedimos seu nome nem e-mail. Saiba mais em{" "}
            <a href="/privacidade" target="_blank" rel="noopener">
              Privacidade
              <span className="visualmente-oculto"> (abre em nova aba)</span>
            </a>
            .
          </p>

          <div className="reporte-acoes">
            <button type="button" onClick={aoCancelar}>
              Cancelar
            </button>
            <button type="submit" disabled={enviando || !online}>
              {enviando ? "Enviando..." : "Enviar reporte"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
