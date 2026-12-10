import { formatarData, rotuloDoAspecto } from "../util.js";

const SITUACAO_DO_LINK = {
  quebrado: "Link quebrado (confirmado pelo teste automático)",
  ok: "O link abriu no teste automático",
  indeterminado: "O teste automático não conseguiu confirmar",
};

// Mostra o que foi reportado numa recomendação: cada aspecto com a quantidade,
// as sugestões mais votadas, o resultado do teste do link e os comentários.
// "grupo" vem de GET /admin/reportes.
export default function ResumoReporte({ grupo, maximoComentarios = 5 }) {
  const aspectos = Object.entries(grupo.aspectos).sort((a, b) => b[1].total - a[1].total);
  const { link } = grupo;

  return (
    <div className="resumo-reporte">
      <ul className="aspectos-reportados">
        {aspectos.map(([aspecto, { total, sugestoes }]) => (
          <li key={aspecto}>
            <strong>{rotuloDoAspecto(aspecto)}</strong>{" "}
            <span className="contagem-aspecto">
              {total} {total === 1 ? "reporte" : "reportes"}
            </span>
            {sugestoes.length > 0 && (
              <span className="sugestoes-aspecto">
                Sugerido:{" "}
                {sugestoes.map(({ valor, total: votos }, indice) => (
                  <span key={valor}>
                    {indice > 0 && "; "}
                    {/^https?:\/\//.test(valor) ? (
                      <a href={valor} target="_blank" rel="noopener noreferrer">
                        {valor}
                        <span className="visualmente-oculto"> (abre em nova aba)</span>
                      </a>
                    ) : (
                      valor
                    )}{" "}
                    ({votos})
                  </span>
                ))}
              </span>
            )}
          </li>
        ))}
      </ul>

      {link.ultimoDetalhe && (
        <p className={`teste-link teste-link-${link.ultimoDetalhe.situacao}`}>
          {SITUACAO_DO_LINK[link.ultimoDetalhe.situacao]}
          {link.ultimoDetalhe.detalhe && ` (${link.ultimoDetalhe.detalhe})`}
        </p>
      )}

      {grupo.comentarios.length > 0 && (
        <div className="comentarios-reporte">
          <h4>Comentários</h4>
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
