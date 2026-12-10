// Reportes de problemas nas recomendações.
//
// Público (sem login):
//   POST /reportes                         envia um reporte
// Área administrativa (exige login, professor ou bolsista):
//   GET   /admin/reportes                  lista agrupada por recomendação
//   GET   /admin/reportes/resumo           quantos reportes abertos (menu e painel)
//   PATCH /admin/reportes/cards/:cardId    analisar, resolver ou descartar
//
// Proteções contra flood (em camadas):
//   1. Nenhum reporte muda a recomendação sozinho.
//   2. A lista da equipe agrupa por recomendação e aspecto, com contagem.
//   3. Limite por IP: 5 envios por hora (memória) e 20 por dia (banco).
//   4. O mesmo IP só conta uma vez por recomendação a cada 24 horas.
//   5. Campo escondido ("site") e tempo mínimo de preenchimento contra robôs.
// Quando um envio é ignorado (2ª vez, robô, limite diário), a resposta é a
// mesma de sucesso, para quem tenta abusar não perceber.
import crypto from "node:crypto";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { pool } from "../db.js";
import { urlValida } from "../utils/validacao.js";
import { verificarLink } from "../utils/verificarLink.js";

const router = express.Router();

export const ASPECTOS = [
  "link",
  "tipo",
  "categoria",
  "tags",
  "nivel",
  "idioma",
  "texto",
  "inadequado",
  "outro",
];
const IDIOMAS = ["Japonês", "Português", "Inglês", "Outro"];
const MAXIMO_COMENTARIO = 500;
const MAXIMO_MOTIVO = 300;
const MAXIMO_TAGS = 5;
const TEMPO_MINIMO_MS = 2500;
const LIMITE_DIARIO_POR_IP = 20;
const MENSAGEM_OBRIGADO = "Obrigado! A equipe vai verificar.";
const TEMPO_MAXIMO_VERIFICACAO_MS = 8000;

const limiteReportes = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Muitos reportes em pouco tempo. Tente de novo mais tarde." },
});

function idValido(valor) {
  return Number.isInteger(valor) && valor >= 1;
}

// SHA-256 do IP com o segredo da sessão: dá para comparar envios do mesmo IP
// sem guardar o IP (LGPD).
function hashDoIp(ip) {
  const segredo = process.env.SESSION_SECRET || "gepen";
  return crypto.createHmac("sha256", segredo).update(String(ip)).digest("hex");
}

// Confere e normaliza o que veio do formulário.
// Devolve { erro } ou { dados }.
export function validarReporte(corpo) {
  const cardId = Number(corpo?.cardId);
  if (!idValido(cardId)) return { erro: "Recomendação inválida" };

  const itens = corpo?.itens;
  if (!Array.isArray(itens) || itens.length === 0) {
    return { erro: "Marque pelo menos um item com problema" };
  }
  if (itens.length > ASPECTOS.length) return { erro: "Itens inválidos" };

  const comentario =
    typeof corpo.comentario === "string" ? corpo.comentario.trim() : "";
  if (comentario.length > MAXIMO_COMENTARIO) {
    return { erro: `O comentário deve ter no máximo ${MAXIMO_COMENTARIO} caracteres` };
  }

  const vistos = new Set();
  const normalizados = [];
  for (const item of itens) {
    const aspecto = item?.aspecto;
    if (!ASPECTOS.includes(aspecto) || vistos.has(aspecto)) {
      return { erro: "Itens inválidos" };
    }
    vistos.add(aspecto);

    const normal = { aspecto };
    if (aspecto === "link" && item.url) {
      const url = String(item.url).trim();
      if (url.length > 2048 || !urlValida(url)) {
        return { erro: "O link sugerido precisa começar com http:// ou https://" };
      }
      normal.url = url;
    }
    for (const [campo, chave] of [
      ["tipo", "tipoId"],
      ["categoria", "categoriaId"],
      ["nivel", "nivelId"],
    ]) {
      if (aspecto === campo && item[chave] !== undefined && item[chave] !== null && item[chave] !== "") {
        const id = Number(item[chave]);
        if (!idValido(id)) return { erro: "Sugestão inválida" };
        normal[chave] = id;
      }
    }
    if (aspecto === "idioma" && item.idioma) {
      if (!IDIOMAS.includes(item.idioma)) return { erro: "Idioma sugerido inválido" };
      normal.idioma = item.idioma;
    }
    if (aspecto === "tags" && item.tags !== undefined) {
      const tags = Array.isArray(item.tags) ? [...new Set(item.tags.map(Number))] : null;
      if (!tags || tags.length > MAXIMO_TAGS || !tags.every(idValido)) {
        return { erro: `Sugira no máximo ${MAXIMO_TAGS} tags` };
      }
      if (tags.length > 0) normal.tags = tags;
    }
    normalizados.push(normal);
  }

  if ((vistos.has("outro") || vistos.has("texto")) && !comentario) {
    return { erro: "Conte no comentário qual é o problema" };
  }

  return {
    dados: {
      cardId,
      itens: normalizados,
      comentario: comentario || null,
    },
  };
}

// Um robô costuma preencher todos os campos (inclusive o escondido) e enviar
// na hora. Pessoas levam alguns segundos.
export function pareceRobo(corpo) {
  if (corpo?.site) return true;
  const tempo = Number(corpo?.tempoPreenchimentoMs);
  return !Number.isFinite(tempo) || tempo < TEMPO_MINIMO_MS;
}

router.post("/reportes", limiteReportes, async (req, res) => {
  if (pareceRobo(req.body)) {
    return res.status(201).json({ message: MENSAGEM_OBRIGADO });
  }

  const { erro, dados } = validarReporte(req.body);
  if (erro) return res.status(400).json({ error: erro });

  const ipHash = hashDoIp(req.ip);
  const client = await pool.connect();
  let reporteId = null;
  let urlDoCard = null;

  try {
    const card = await client.query(
      "SELECT id, url, tipo_id, categoria_id, nivel_id, idioma FROM card WHERE id = $1",
      [dados.cardId],
    );
    if (card.rows.length === 0) {
      return res.status(404).json({ error: "Recomendação não encontrada" });
    }
    const atual = card.rows[0];
    urlDoCard = atual.url;

    // Repetido (mesmo IP e recomendação em 24h) ou acima do limite diário: ignora em silêncio
    const anteriores = await client.query(
      `SELECT
         COUNT(*) FILTER (WHERE card_id = $2) AS mesma_recomendacao,
         COUNT(*) AS total
       FROM reporte
       WHERE ip_hash = $1 AND criado_em > NOW() - INTERVAL '24 hours'`,
      [ipHash, dados.cardId],
    );
    const { mesma_recomendacao, total } = anteriores.rows[0];
    if (Number(mesma_recomendacao) > 0 || Number(total) >= LIMITE_DIARIO_POR_IP) {
      return res.status(201).json({ message: MENSAGEM_OBRIGADO });
    }

    // Tags sugeridas precisam ser da categoria sugerida (ou da atual)
    const itemCategoria = dados.itens.find((item) => item.aspecto === "categoria");
    const itemTags = dados.itens.find((item) => item.aspecto === "tags");
    if (itemTags?.tags) {
      const categoriaDasTags = itemCategoria?.categoriaId ?? atual.categoria_id;
      const conferencia = await client.query(
        "SELECT COUNT(*) AS total FROM tag WHERE id = ANY($1) AND categoria_id = $2",
        [itemTags.tags, categoriaDasTags],
      );
      if (Number(conferencia.rows[0].total) !== itemTags.tags.length) {
        return res.status(400).json({ error: "As tags sugeridas não são da categoria escolhida" });
      }
    }

    // Sugestão igual ao valor atual não ajuda: é descartada
    for (const item of dados.itens) {
      if (item.tipoId === atual.tipo_id) delete item.tipoId;
      if (item.categoriaId === atual.categoria_id) delete item.categoriaId;
      if (item.nivelId === atual.nivel_id) delete item.nivelId;
      if (item.idioma === atual.idioma) delete item.idioma;
      if (item.url && item.url === atual.url) delete item.url;
    }

    await client.query("BEGIN");
    const novo = await client.query(
      `INSERT INTO reporte (card_id, comentario, ip_hash)
       VALUES ($1, $2, $3) RETURNING id`,
      [dados.cardId, dados.comentario, ipHash],
    );
    reporteId = novo.rows[0].id;

    for (const item of dados.itens) {
      await client.query(
        `INSERT INTO reporte_item
           (reporte_id, aspecto, sugestao_tipo_id, sugestao_categoria_id,
            sugestao_nivel_id, sugestao_idioma, sugestao_url, sugestao_tags)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          reporteId,
          item.aspecto,
          item.tipoId ?? null,
          item.categoriaId ?? null,
          item.nivelId ?? null,
          item.idioma ?? null,
          item.url ?? null,
          item.tags ?? null,
        ],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    if (error.code === "23503" || error.code === "23514") {
      return res.status(400).json({ error: "Sugestão inválida. Confira os campos." });
    }
    console.error("Erro ao registrar reporte:", error);
    return res.status(500).json({ error: "Não foi possível enviar o reporte. Tente de novo." });
  } finally {
    client.release();
  }

  // Reporte de link: testa o link antes de responder (em hospedagens sem
  // servidor fixo, como a Vercel, trabalho feito depois da resposta pode ser
  // interrompido). O teste tem tempo limite e nunca impede o reporte.
  if (dados.itens.some((item) => item.aspecto === "link")) {
    try {
      const { situacao, detalhe } = await Promise.race([
        verificarLink(urlDoCard),
        new Promise((resolver) =>
          setTimeout(
            () => resolver({ situacao: "indeterminado", detalhe: "O site demorou demais para responder" }),
            TEMPO_MAXIMO_VERIFICACAO_MS,
          ),
        ),
      ]);
      await pool.query(
        "UPDATE reporte SET link_verificacao = $1, link_detalhe = $2 WHERE id = $3",
        [situacao, detalhe.slice(0, 120), reporteId],
      );
    } catch (error) {
      console.error("Erro ao verificar link do reporte:", error);
    }
  }

  res.status(201).json({ message: MENSAGEM_OBRIGADO });
});

// Junta os reportes de cada recomendação: contagem por aspecto, sugestões
// mais votadas, comentários e situação do link.
export function agruparReportes(linhas, nomes) {
  const grupos = new Map();

  for (const linha of linhas) {
    let grupo = grupos.get(linha.card_id);
    if (!grupo) {
      grupo = {
        card: {
          id: linha.card_id,
          titulo: linha.titulo,
          url: linha.url,
          tipo: linha.tipo,
          categoria: linha.categoria,
          nivel: linha.nivel,
          idioma: linha.idioma,
          tags: linha.tags_atuais ?? [],
        },
        total: 0,
        reportes: [],
        ultimoEm: linha.criado_em,
        situacoes: {},
        aspectos: {},
        comentarios: [],
        link: { quebrado: 0, ok: 0, indeterminado: 0, ultimoDetalhe: null },
        automatico: false,
      };
      grupos.set(linha.card_id, grupo);
    }

    grupo.total += 1;
    grupo.reportes.push({
      id: linha.id,
      situacao: linha.situacao,
      tratadoPor: linha.tratado_por_nome,
      tratadoEm: linha.tratado_em,
      motivoDescarte: linha.motivo_descarte,
      criadoEm: linha.criado_em,
    });
    if (new Date(linha.criado_em) > new Date(grupo.ultimoEm)) grupo.ultimoEm = linha.criado_em;
    grupo.situacoes[linha.situacao] = (grupo.situacoes[linha.situacao] ?? 0) + 1;
    if (linha.origem === "automatico") grupo.automatico = true;

    if (linha.comentario) {
      grupo.comentarios.push({ texto: linha.comentario, criadoEm: linha.criado_em });
    }
    if (linha.link_verificacao) {
      grupo.link[linha.link_verificacao] += 1;
      grupo.link.ultimoDetalhe = grupo.link.ultimoDetalhe ?? {
        situacao: linha.link_verificacao,
        detalhe: linha.link_detalhe,
      };
    }

    for (const item of linha.itens ?? []) {
      const aspecto = (grupo.aspectos[item.aspecto] ??= { total: 0, sugestoes: {} });
      aspecto.total += 1;
      const sugestoes = [];
      if (item.sugestao_tipo_id) sugestoes.push(nomes.tipos[item.sugestao_tipo_id]);
      if (item.sugestao_categoria_id) sugestoes.push(nomes.categorias[item.sugestao_categoria_id]);
      if (item.sugestao_nivel_id) sugestoes.push(nomes.niveis[item.sugestao_nivel_id]);
      if (item.sugestao_idioma) sugestoes.push(item.sugestao_idioma);
      if (item.sugestao_url) sugestoes.push(item.sugestao_url);
      if (item.sugestao_tags?.length) {
        sugestoes.push(
          item.sugestao_tags
            .map((id) => nomes.tags[id])
            .filter(Boolean)
            .join(", "),
        );
      }
      for (const sugestao of sugestoes.filter(Boolean)) {
        aspecto.sugestoes[sugestao] = (aspecto.sugestoes[sugestao] ?? 0) + 1;
      }
    }
  }

  // Sugestões viram lista ordenada pela quantidade
  for (const grupo of grupos.values()) {
    for (const aspecto of Object.values(grupo.aspectos)) {
      aspecto.sugestoes = Object.entries(aspecto.sugestoes)
        .map(([valor, total]) => ({ valor, total }))
        .sort((a, b) => b.total - a.total || a.valor.localeCompare(b.valor));
    }
    grupo.comentarios.sort((a, b) => new Date(b.criadoEm) - new Date(a.criadoEm));
  }

  return [...grupos.values()].sort((a, b) => new Date(b.ultimoEm) - new Date(a.ultimoEm));
}

const ABERTOS = ["novo", "em_analise"];
const ENCERRADOS = ["resolvido", "descartado"];

router.get("/admin/reportes", async (req, res) => {
  const situacoes = req.query.situacao === "encerrados" ? ENCERRADOS : ABERTOS;
  const cardId = req.query.cardId ? Number(req.query.cardId) : null;
  if (cardId !== null && !idValido(cardId)) {
    return res.status(400).json({ error: "Recomendação inválida" });
  }

  try {
    const [resultado, tipos, categorias, niveis, tags] = await Promise.all([
      pool.query(
        `SELECT
           r.id, r.card_id, r.origem, r.comentario, r.situacao,
           r.link_verificacao, r.link_detalhe, r.criado_em,
           r.tratado_em, r.motivo_descarte, a.nome AS tratado_por_nome,
           c.titulo, c.url, c.idioma,
           tp.nome AS tipo, cat.nome AS categoria, n.nome AS nivel,
           (SELECT COALESCE(json_agg(t.nome ORDER BY t.nome), '[]')
              FROM card_tag ct JOIN tag t ON t.id = ct.tag_id
             WHERE ct.card_id = c.id) AS tags_atuais,
           (SELECT COALESCE(json_agg(ri ORDER BY ri.aspecto), '[]')
              FROM reporte_item ri
             WHERE ri.reporte_id = r.id) AS itens
         FROM reporte r
         JOIN card c ON c.id = r.card_id
         JOIN tipo tp ON tp.id = c.tipo_id
         JOIN categoria cat ON cat.id = c.categoria_id
         JOIN nivel n ON n.id = c.nivel_id
         LEFT JOIN administrador a ON a.id = r.tratado_por
         WHERE r.situacao = ANY($1)
           AND ($2::int IS NULL OR r.card_id = $2)
         ORDER BY r.criado_em DESC
         LIMIT 2000`,
        [situacoes, cardId],
      ),
      pool.query("SELECT id, nome FROM tipo"),
      pool.query("SELECT id, nome FROM categoria"),
      pool.query("SELECT id, nome FROM nivel"),
      pool.query("SELECT id, nome FROM tag"),
    ]);

    const porId = (linhas) => Object.fromEntries(linhas.map((l) => [l.id, l.nome]));
    const nomes = {
      tipos: porId(tipos.rows),
      categorias: porId(categorias.rows),
      niveis: porId(niveis.rows),
      tags: porId(tags.rows),
    };

    res.json(agruparReportes(resultado.rows, nomes));
  } catch (error) {
    console.error("Erro ao listar reportes:", error);
    res.status(500).json({ error: "Erro ao listar reportes" });
  }
});

router.get("/admin/reportes/resumo", async (req, res) => {
  try {
    const resultado = await pool.query(
      `SELECT card_id, COUNT(*) AS total
         FROM reporte
        WHERE situacao = ANY($1)
        GROUP BY card_id`,
      [ABERTOS],
    );
    const porCard = Object.fromEntries(
      resultado.rows.map((linha) => [linha.card_id, Number(linha.total)]),
    );
    res.json({ recomendacoes: resultado.rows.length, porCard });
  } catch (error) {
    console.error("Erro ao resumir reportes:", error);
    res.status(500).json({ error: "Erro ao resumir reportes" });
  }
});

const ACOES = {
  analisar: { de: ["novo"], para: "em_analise", mensagem: "Reportes marcados como em análise." },
  resolver: { de: ABERTOS, para: "resolvido", mensagem: "Reportes marcados como resolvidos." },
  descartar: { de: ABERTOS, para: "descartado", mensagem: "Reportes descartados." },
};

router.patch("/admin/reportes/cards/:cardId", async (req, res) => {
  const cardId = Number(req.params.cardId);
  if (!idValido(cardId)) return res.status(400).json({ error: "Recomendação inválida" });

  const acao = ACOES[req.body?.acao];
  if (!acao) return res.status(400).json({ error: "Ação inválida" });

  const motivo =
    req.body.acao === "descartar" && typeof req.body.motivo === "string"
      ? req.body.motivo.trim() || null
      : null;
  if (motivo && motivo.length > MAXIMO_MOTIVO) {
    return res.status(400).json({ error: `O motivo deve ter no máximo ${MAXIMO_MOTIVO} caracteres` });
  }

  const encerra = acao.para !== "em_analise";

  try {
    const resultado = await pool.query(
      `UPDATE reporte SET
         situacao = $1,
         tratado_por = CASE WHEN $4 THEN $3::int ELSE tratado_por END,
         tratado_em = CASE WHEN $4 THEN NOW() ELSE tratado_em END,
         motivo_descarte = $5
       WHERE card_id = $2 AND situacao = ANY($6)`,
      [acao.para, cardId, req.session.administradorId, encerra, motivo, acao.de],
    );
    if (resultado.rowCount === 0) {
      return res.status(404).json({ error: "Não há reportes abertos para esta recomendação" });
    }
    res.json({ message: acao.mensagem, atualizados: resultado.rowCount });
  } catch (error) {
    console.error("Erro ao atualizar reportes:", error);
    res.status(500).json({ error: "Erro ao atualizar reportes" });
  }
});

export default router;
