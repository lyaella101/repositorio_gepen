// Verifica o link de todas as recomendações.
//
// Uso: npm run verificar-links
//
// Para cada link quebrado, cria um reporte automático (origem "automatico"),
// que aparece na tela Reportes como qualquer outro. Se a recomendação já tem
// um reporte automático aberto, não cria outro.
//
// No site publicado, a Vercel já roda esta verificação toda semana (Cron Job,
// ver vercel.json e routes/cron.js). Este comando serve para rodar na hora, no
// seu computador.
import { pool } from "../src/db.js";
import { verificarTodosOsLinks } from "../src/utils/verificarTodosLinks.js";

const MARCAS = { ok: "ok        ", quebrado: "QUEBRADO  ", indeterminado: "incerto   " };

try {
  const resumo = await verificarTodosOsLinks({
    aoVerificar: ({ card, situacao, detalhe }) => {
      console.log(`${MARCAS[situacao]} #${card.id} ${card.titulo} (${detalhe})`);
    },
  });

  console.log(
    `\nResumo: ${resumo.ok} ok, ${resumo.quebrados} quebrados, ${resumo.incertos} incertos.`,
  );
  console.log(`${resumo.reportesCriados} reporte(s) automático(s) criado(s).`);
} catch (error) {
  console.error("Erro ao verificar links:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
