// Tarefas agendadas (Cron Jobs da Vercel).
//
//   GET /cron/verificar-links   testa todos os links (ver vercel.json)
//
// A Vercel chama este endereço sozinha, no horário definido em vercel.json,
// enviando o cabeçalho "Authorization: Bearer <CRON_SECRET>". Sem a variável
// CRON_SECRET configurada, ou com o valor errado, a resposta é 401: ninguém de
// fora consegue disparar a verificação.
import crypto from "node:crypto";
import express from "express";
import { verificarTodosOsLinks } from "../utils/verificarTodosLinks.js";

const router = express.Router();

// A função da Vercel (plano Hobby) para em 300 segundos. Depois de 240, não
// começa testes novos, para sobrar tempo de terminar os que estão em andamento.
const PRAZO_MS = 240_000;

function autorizado(req) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return false;

  const recebido = Buffer.from(req.get("authorization") ?? "");
  const esperado = Buffer.from(`Bearer ${segredo}`);
  // Comparação em tempo constante, para não revelar o segredo aos poucos.
  return recebido.length === esperado.length && crypto.timingSafeEqual(recebido, esperado);
}

router.get("/cron/verificar-links", async (req, res) => {
  res.set("Cache-Control", "no-store");

  if (!autorizado(req)) {
    return res.status(401).json({ erro: "Não autorizado." });
  }

  try {
    const resumo = await verificarTodosOsLinks({
      simultaneos: 6,
      prazoMs: PRAZO_MS,
      aleatorio: true,
    });
    console.log("Verificação de links:", JSON.stringify(resumo));
    res.json(resumo);
  } catch (error) {
    console.error("Erro ao verificar links:", error);
    res.status(500).json({ erro: "Erro ao verificar links." });
  }
});

export default router;
