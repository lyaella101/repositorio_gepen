// Verifica o link de todas as recomendações e cria um reporte automático
// (origem "automatico") para cada link quebrado.
//
// Usado em dois lugares:
//   - scripts/verificar_links.js   (npm run verificar-links, no computador)
//   - routes/cron.js               (Cron Job da Vercel, toda semana)
//
// Não cria outro reporte se a recomendação já tem um automático aberto, então
// rodar duas vezes seguidas não duplica nada.
import { pool } from "../db.js";
import { verificarLink } from "./verificarLink.js";

function embaralhar(lista) {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
}

// Cria o reporte e o aspecto "link" em um único comando, só se não houver
// um reporte automático aberto para a recomendação. Devolve true se criou.
async function criarReporteAutomatico(cardId, detalhe) {
  const { rowCount } = await pool.query(
    `WITH novo AS (
       INSERT INTO reporte (card_id, origem, link_verificacao, link_detalhe)
       SELECT $1, 'automatico', 'quebrado', $2
        WHERE NOT EXISTS (
          SELECT 1 FROM reporte
           WHERE card_id = $1 AND origem = 'automatico'
             AND situacao IN ('novo', 'em_analise'))
       RETURNING id)
     INSERT INTO reporte_item (reporte_id, aspecto)
     SELECT id, 'link' FROM novo
     RETURNING reporte_id`,
    [cardId, detalhe.slice(0, 120)],
  );
  return rowCount > 0;
}

// Opções:
//   simultaneos   quantos links testar ao mesmo tempo (padrão 4)
//   prazoMs       depois desse tempo, não começa novos testes (padrão: sem
//                 limite). Na Vercel a função tem no máximo 300 segundos.
//   aleatorio     testa em ordem aleatória, para que, se o prazo acabar, os
//                 links que ficaram de fora mudem a cada semana
//   aoVerificar   função chamada após cada teste ({ card, situacao, detalhe })
export async function verificarTodosOsLinks({
  simultaneos = 4,
  prazoMs = Infinity,
  aleatorio = false,
  aoVerificar = () => {},
} = {}) {
  const inicio = Date.now();
  const { rows } = await pool.query("SELECT id, titulo, url FROM card ORDER BY id");
  const cards = aleatorio ? embaralhar(rows) : rows;

  const resumo = {
    total: cards.length,
    ok: 0,
    quebrados: 0,
    incertos: 0,
    naoVerificados: 0,
    reportesCriados: 0,
    quebradosIds: [],
  };
  const campo = { ok: "ok", quebrado: "quebrados", indeterminado: "incertos" };
  let proximo = 0;

  async function trabalhar() {
    while (proximo < cards.length && Date.now() - inicio < prazoMs) {
      const card = cards[proximo++];
      const { situacao, detalhe } = await verificarLink(card.url);
      resumo[campo[situacao]]++;
      aoVerificar({ card, situacao, detalhe });

      if (situacao === "quebrado") {
        resumo.quebradosIds.push(card.id);
        if (await criarReporteAutomatico(card.id, detalhe)) resumo.reportesCriados++;
      }
    }
  }

  await Promise.all(Array.from({ length: simultaneos }, trabalhar));

  resumo.naoVerificados = cards.length - proximo;
  resumo.quebradosIds.sort((a, b) => a - b);
  resumo.duracaoMs = Date.now() - inicio;
  return resumo;
}
