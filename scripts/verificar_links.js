// Verifica o link de todas as recomendações.
//
// Uso: npm run verificar-links
//
// Para cada link quebrado, cria um reporte automático (origem "automatico"),
// que aparece na tela Reportes como qualquer outro. Se a recomendação já tem
// um reporte automático aberto, não cria outro.
//
// Para rodar toda semana: no Windows, use o Agendador de Tarefas; em um
// servidor Linux, o cron (ex.: "0 3 * * 1 cd /caminho && npm run verificar-links").
import { pool } from "../src/db.js";
import { verificarLink } from "../src/utils/verificarLink.js";

const SIMULTANEOS = 4;

async function verificarTodos(cards) {
  const resultados = [];
  let proximo = 0;

  async function trabalhar() {
    while (proximo < cards.length) {
      const card = cards[proximo++];
      const resultado = await verificarLink(card.url);
      resultados.push({ card, ...resultado });
      const marca = { ok: "ok        ", quebrado: "QUEBRADO  ", indeterminado: "incerto   " }[resultado.situacao];
      console.log(`${marca} #${card.id} ${card.titulo} (${resultado.detalhe})`);
    }
  }

  await Promise.all(Array.from({ length: SIMULTANEOS }, trabalhar));
  return resultados;
}

try {
  const { rows: cards } = await pool.query("SELECT id, titulo, url FROM card ORDER BY id");
  console.log(`Verificando ${cards.length} links...\n`);

  const resultados = await verificarTodos(cards);
  let criados = 0;

  for (const { card, situacao, detalhe } of resultados) {
    if (situacao !== "quebrado") continue;

    const aberto = await pool.query(
      `SELECT 1 FROM reporte
        WHERE card_id = $1 AND origem = 'automatico'
          AND situacao IN ('novo', 'em_analise')`,
      [card.id],
    );
    if (aberto.rows.length > 0) continue;

    const novo = await pool.query(
      `INSERT INTO reporte (card_id, origem, link_verificacao, link_detalhe)
       VALUES ($1, 'automatico', 'quebrado', $2) RETURNING id`,
      [card.id, detalhe.slice(0, 120)],
    );
    await pool.query("INSERT INTO reporte_item (reporte_id, aspecto) VALUES ($1, 'link')", [
      novo.rows[0].id,
    ]);
    criados++;
  }

  const contar = (situacao) => resultados.filter((r) => r.situacao === situacao).length;
  console.log(
    `\nResumo: ${contar("ok")} ok, ${contar("quebrado")} quebrados, ${contar("indeterminado")} incertos.`,
  );
  console.log(`${criados} reporte(s) automático(s) criado(s).`);
} catch (error) {
  console.error("Erro ao verificar links:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
