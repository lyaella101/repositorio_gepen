import { useEffect, useState } from "react";
import { requisitar } from "../api.js";

const EVENTO = "gepen:reportes-atualizados";

// Avisa as telas abertas (menu, painel) que os reportes mudaram.
export function atualizarResumoReportes() {
  window.dispatchEvent(new Event(EVENTO));
}

// Quantas recomendações têm reportes abertos, e quantos cada uma tem.
// Devolve { recomendacoes: número, porCard: { [id]: número } }.
export function useResumoReportes() {
  const [resumo, setResumo] = useState({ recomendacoes: 0, porCard: {} });

  useEffect(() => {
    let ativo = true;
    function carregar() {
      requisitar("/admin/reportes/resumo")
        .then(({ ok, dados }) => {
          if (ativo && ok && dados) setResumo(dados);
        })
        .catch(() => {});
    }
    carregar();
    window.addEventListener(EVENTO, carregar);
    return () => {
      ativo = false;
      window.removeEventListener(EVENTO, carregar);
    };
  }, []);

  return resumo;
}
