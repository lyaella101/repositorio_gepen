import { useEffect, useState } from "react";

// Esqueletos de carregamento (protótipo: "Esqueleto/Card de recomendação",
// "Esqueleto/Card do painel" e "Esqueleto/Linha da tabela").
// Só aparecem depois de 300 ms de espera, para não piscar em conexões rápidas.
function useDepoisDe(ms) {
  const [passou, setPassou] = useState(false);
  useEffect(() => {
    const espera = setTimeout(() => setPassou(true), ms);
    return () => clearTimeout(espera);
  }, [ms]);
  return passou;
}

const Barra = ({ largura, classe = "" }) => (
  <span className={`esqueleto-barra ${classe}`} style={{ width: largura }}></span>
);

// Catálogo: cards cinza no formato dos cards reais.
export function EsqueletosCatalogo({ quantidade = 6 }) {
  const mostrar = useDepoisDe(300);
  return (
    <div className="esqueletos" role="status">
      <span className="visualmente-oculto">Carregando recomendações…</span>
      {mostrar &&
        Array.from({ length: quantidade }, (_, i) => (
          <article key={i} className="card-esqueleto" aria-hidden="true">
            <div className="esqueleto-linha">
              <Barra largura="48px" classe="esqueleto-etiqueta" />
              <Barra largura="40px" classe="esqueleto-etiqueta" />
            </div>
            <Barra largura="92%" classe="esqueleto-titulo" />
            <Barra largura="60%" classe="esqueleto-titulo" />
            <Barra largura="45%" />
            <div className="esqueleto-linha">
              <Barra largura="64px" classe="esqueleto-etiqueta" />
              <Barra largura="80px" classe="esqueleto-etiqueta" />
            </div>
            <div className="esqueleto-linha esqueleto-rodape">
              <Barra largura="72px" />
              <Barra largura="96px" />
            </div>
          </article>
        ))}
    </div>
  );
}

// Painel: linhas da tabela (no celular, viram cards pelo CSS da tabela).
export function EsqueletosPainel({ quantidade = 5 }) {
  const mostrar = useDepoisDe(300);
  return (
    <>
      <tr className="linha-esqueleto-aviso">
        <td colSpan={5} role="status">
          <span className="visualmente-oculto">Carregando recomendações…</span>
        </td>
      </tr>
      {mostrar &&
        Array.from({ length: quantidade }, (_, i) => (
          <tr key={i} className="linha-esqueleto" aria-hidden="true">
            <td>
              <Barra largura="85%" classe="esqueleto-titulo" />
            </td>
            <td>
              <Barra largura="70%" />
            </td>
            <td>
              <Barra largura="60%" />
            </td>
            <td>
              <Barra largura="72px" />
            </td>
            <td>
              <div className="esqueleto-linha">
                <Barra largura="40px" classe="esqueleto-botao" />
                <Barra largura="40px" classe="esqueleto-botao" />
              </div>
            </td>
          </tr>
        ))}
    </>
  );
}
