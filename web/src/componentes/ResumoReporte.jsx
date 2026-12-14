import { formatarData, rotuloDoAspecto } from "../util.js";

// Resultado do teste automático do link; "detalhe" é o motivo técnico
// (ex.: "HTTP 404"), quando houver.
const SITUACAO_DO_LINK = {
  quebrado: (detalhe) => `Não abre (teste automático${detalhe ? `: ${detalhe}` : ""})`,
  ok: (detalhe) => `O link abriu no teste automático${detalhe ? ` (${detalhe})` : ""}`,
  indeterminado: (detalhe) =>
    `O teste automático não conseguiu confirmar${detalhe ? ` (${detalhe})` : ""}`,
};

// Valor que a recomendação tem hoje em cada campo que dá para reportar.
const VALOR_ATUAL = {
  tipo: (card) => card.tipo,
  categoria: (card) => card.categoria,
  nivel: (card) => card.nivel,
  idioma: (card) => card.idioma,
  tags: (card) => (card.tags.length > 0 ? card.tags.join(", ") : "sem tags"),
};

export function pessoas(total) {
  return `${total} ${total === 1 ? "pessoa" : "pessoas"}`;
}

// Lista o que foi apontado numa recomendação, do aspecto mais reportado
// para o menos. O teste automático do link cria um reporte do aspecto
// "link" sem ser uma pessoa, por isso ele não entra na contagem.
export function problemasDoReporte(grupo) {
  const problemas = Object.entries(grupo.aspectos)
    .map(([aspecto, { total, sugestoes }]) => ({
      aspecto,
      rotulo: rotuloDoAspecto(aspecto),
      pessoas: aspecto === "link" && grupo.automatico ? Math.max(total - 1, 0) : total,
      sugestoes,
    }))
    .sort((a, b) => b.pessoas - a.pessoas);

  if (grupo.link.ultimoDetalhe && !grupo.aspectos.link) {
    problemas.push({ aspecto: "link", rotulo: rotuloDoAspecto("link"), pessoas: 0, sugestoes: [] });
  }
  return problemas;
}

function Sugestoes({ sugestoes }) {
  const varias = sugestoes.length > 1;
  return (
    <p className="sugestao-problema">
      Sugerido:{" "}
      {sugestoes.map(({ valor, total }, indice) => (
        <span key={valor}>
          {indice > 0 && "; "}
          {/^https?:\/\//.test(valor) ? (
            <a href={valor} target="_blank" rel="noopener noreferrer">
              {valor}
              <span className="visualmente-oculto"> (abre em nova aba)</span>
            </a>
          ) : (
            valor
          )}
          {varias && ` (${total})`}
        </span>
      ))}
    </p>
  );
}

// Mostra o que foi reportado numa recomendação: cada problema numa caixa,
// com o valor atual ("Está como") e o que as pessoas sugeriram; no link,
// só o resultado do teste automático. Depois vêm os comentários.
// "grupo" vem de GET /admin/reportes.
export default function ResumoReporte({ grupo, maximoComentarios = 5 }) {
  const { card, link } = grupo;
  const problemas = problemasDoReporte(grupo);

  return (
    <div className="resumo-reporte">
      <ul className="problemas-reporte">
        {problemas.map(({ aspecto, rotulo, pessoas: total, sugestoes }) => {
          const valorAtual = VALOR_ATUAL[aspecto]?.(card);
          const testeLink = aspecto === "link" ? link.ultimoDetalhe : null;
          return (
            <li key={aspecto}>
              <p className="problema-topo">
                <strong>{rotulo}</strong>
                {total > 0 && <span className="contagem-aspecto">{pessoas(total)}</span>}
              </p>
              {valorAtual && <p>Está como: {valorAtual}</p>}
              {testeLink && (
                <p className={`teste-link teste-link-${testeLink.situacao}`}>
                  {SITUACAO_DO_LINK[testeLink.situacao](testeLink.detalhe)}
                </p>
              )}
              {sugestoes.length > 0 && <Sugestoes sugestoes={sugestoes} />}
            </li>
          );
        })}
      </ul>

      {grupo.comentarios.length > 0 && (
        <div className="comentarios-reporte">
          <h3>Comentários ({grupo.comentarios.length})</h3>
          <ul>
            {grupo.comentarios.slice(0, maximoComentarios).map((comentario, indice) => (
              <li key={indice}>
                <q>{comentario.texto}</q>{" "}
                <span className="data-comentario">
                  {formatarData(comentario.criadoEm)}
                </span>
              </li>
            ))}
          </ul>
          {grupo.comentarios.length > maximoComentarios && (
            <p className="mais-comentarios">
              E mais {grupo.comentarios.length - maximoComentarios} comentário(s).
            </p>
          )}
        </div>
      )}
    </div>
  );
}
