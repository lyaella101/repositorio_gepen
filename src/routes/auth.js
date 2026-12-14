import express from "express";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import { pool } from "../db.js";
import crypto from "crypto";
import { enviarEmail } from "../utils/email.js";

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  message: { error: "Muitas tentativas de login. Tente novamente mais tarde." },
});

const recuperacaoLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: {
    error: "Muitas tentativas. Tente novamente mais tarde."
  }
});

router.post("/login", loginLimiter, async (req, res) => {
  const { email, senha } = req.body;

  if (!email || !senha) {
    return res.status(400).json({ error: "Informe e-mail e senha" });
  }

  try {
    const resultado = await pool.query(
      "SELECT id, nome, senha_hash, ativo FROM administrador WHERE LOWER(email) = LOWER($1)",
      [email],
    );

    if (resultado.rows.length === 0) {
      return res.status(401).json({ error: "E-mail ou senha inválidos" });
    }

    const administrador = resultado.rows[0];

    const senhaCorreta = await bcrypt.compare(senha, administrador.senha_hash);
    if (!senhaCorreta) {
      return res.status(401).json({ error: "E-mail ou senha inválidos" });
    }

    if (!administrador.ativo) {
      return res.status(401).json({ error: "E-mail ou senha inválidos" });
    }

    req.session.regenerate((erro) => {
      if (erro) {
        console.error("Erro ao criar sessão:", erro);
        return res.status(500).json({ error: "Erro ao realizar login" });
      }

      req.session.administradorId = administrador.id;

      res.json({ message: "Login realizado com sucesso" });
    });
  } catch (error) {
    console.error("Erro ao realizar login:", error);
    res.status(500).json({ error: "Erro ao realizar login" });
  }
});

// Pública: diz se há alguém logado, sem exigir login (responde 200 sempre).
// O cabeçalho das telas públicas usa para mostrar a navegação da área
// administrativa a quem está logado. Não libera nada: as rotas /admin
// continuam exigindo a sessão.
router.get("/sessao", async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (!req.session.administradorId) return res.json({ usuario: null });
  try {
    const resultado = await pool.query(
      "SELECT nome, papel FROM administrador WHERE id = $1",
      [req.session.administradorId],
    );
    res.json({ usuario: resultado.rows[0] ?? null });
  } catch (error) {
    console.error("Erro ao buscar sessão:", error);
    res.status(500).json({ usuario: null });
  }
});

router.get("/admin/eu", async (req, res) => {
  try {
    const resultado = await pool.query(
      "SELECT nome, papel FROM administrador WHERE id = $1",
      [req.session.administradorId],
    );
    res.json(resultado.rows[0]);
  } catch (error) {
    console.error("Erro ao buscar administrador:", error);
    res.status(500).json({ error: "Erro ao buscar administrador" });
  }
});

router.post("/logout", (req, res) => {
  req.session.destroy((erro) => {
    if (erro) {
      console.error("Erro ao destruir sessão:", erro);
      return res.status(500).json({ error: "Erro ao destruir sessão" });
    }
    res.clearCookie("connect.sid");
    res.redirect("/login.html");
  });
});

router.post("/admin/senha", async (req, res) => {
  const { senhaAtual, novaSenha, confirmarNovaSenha } = req.body;
  if (!senhaAtual || !novaSenha || !confirmarNovaSenha) {
    return res.status(400).json({ error: "Todos os campos são obrigatórios" });
  }
  if (novaSenha !== confirmarNovaSenha) {
    return res.status(400).json({ error: "As senhas não coincidem" });
  }
  if (novaSenha.length > 64 || novaSenha.length < 8) {
    return res
      .status(400)
      .json({ error: "A nova senha deve ter entre 8 e 64 caracteres" });
  }
  if (Buffer.byteLength(novaSenha, "utf8") > 72) {
    return res
      .status(400)
      .json({ error: "A nova senha é muito longa, use menos caracteres" });
  }
  if (novaSenha === senhaAtual) {
    return res
      .status(400)
      .json({ error: "A nova senha não pode ser igual à senha atual" });
  }
  try {
    const resultado = await pool.query(
      "SELECT senha_hash FROM administrador WHERE id = $1",
      [req.session.administradorId],
    );
    const administrador = resultado.rows[0];
    const isMatch = await bcrypt.compare(senhaAtual, administrador.senha_hash);
    if (!isMatch) {
      return res.status(400).json({ error: "Senha atual incorreta" });
    }
    const novaSenhaHash = await bcrypt.hash(novaSenha, 10);
    await pool.query("UPDATE administrador SET senha_hash = $1 WHERE id = $2", [
      novaSenhaHash,
      req.session.administradorId,
    ]);
    await pool.query(
      "DELETE FROM session WHERE sess->>'administradorId' = $1 AND sid <> $2",
      [String(req.session.administradorId), req.sessionID],
    );
    res.json({ message: "Senha alterada com sucesso" });
  } catch (error) {
    console.error("Erro ao alterar senha:", error);
    res.status(500).json({ error: "Erro ao alterar senha" });
  }
});

router.post("/esqueci-senha", recuperacaoLimiter, async (req, res) => {
  const { email } = req.body;

  if (typeof email !== "string" || !email.trim() || email.length > 255) {
    return res.status(400).json({
      error: "Informe um e-mail válido"
    });
  }

  const resposta = {
    message: "Se o e-mail estiver cadastrado, você receberá um link de recuperação."
  };

  try {
    const resultado = await pool.query(
      `SELECT id, nome, email FROM administrador
       WHERE LOWER(email) = LOWER($1) AND ativo = true`,
      [email.trim()]
    );

    if (resultado.rows.length === 0) {
      return res.json(resposta);
    }

    const administrador = resultado.rows[0];

    const token = crypto.randomBytes(32).toString("hex");

    const tokenHash = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    await pool.query(
      `INSERT INTO recuperacao_senha
       (administrador_id, token_hash, expira_em)
       VALUES ($1, $2, NOW() + INTERVAL '30 minutes')`,
      [administrador.id, tokenHash]
    );

    const link = `${process.env.APP_URL}/redefinir-senha?token=${token}`;

    await enviarEmail({
      destinatario: administrador.email,
      assunto: "Recuperação de senha - GEPEN",
      texto: `
Olá, ${administrador.nome}!

Recebemos uma solicitação de recuperação de senha.

Para definir uma nova senha, acesse:
${link}

Este link é válido por 30 minutos.

Caso não tenha solicitado a recuperação,
ignore este e-mail.

Equipe GEPEN
      `
    });

    return res.json(resposta);

  } catch (error) {
    console.error("Erro na recuperação de senha:", error.code || error.name);
    return res.json(resposta);
  }
});

router.post("/redefinir-senha", recuperacaoLimiter, async (req, res) => {
  const { token, novaSenha, confirmarNovaSenha } = req.body;

  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/.test(token) ||
    typeof novaSenha !== "string" ||
    typeof confirmarNovaSenha !== "string"
  ) {
    return res.status(400).json({
      error: "Dados inválidos"
    });
  }

  if (novaSenha !== confirmarNovaSenha) {
    return res.status(400).json({
      error: "As senhas não coincidem"
    });
  }

  if (
    novaSenha.length < 8 ||
    novaSenha.length > 64 ||
    Buffer.byteLength(novaSenha, "utf8") > 72
  ) {
    return res.status(400).json({
      error: "A senha deve ter entre 8 e 64 caracteres e até 72 bytes"
    });
  }

  const tokenHash = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  let client;

  try {
    const senhaHash = await bcrypt.hash(novaSenha, 10);

    client = await pool.connect();

    await client.query("BEGIN");

    const resultado = await client.query(
      `SELECT a.id AS administrador_id
       FROM administrador a
       JOIN recuperacao_senha r
         ON r.administrador_id = a.id
       WHERE r.token_hash = $1
         AND r.utilizado = false
         AND r.expira_em > NOW()
         AND a.ativo = true
       FOR UPDATE OF a`,
      [tokenHash]
    );

    if (resultado.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        error: "Link inválido ou expirado"
      });
    }

    const administradorId = resultado.rows[0].administrador_id;

    const tokenValido = await client.query(
      `UPDATE recuperacao_senha
       SET utilizado = true
       WHERE token_hash = $1
         AND utilizado = false
         AND expira_em > NOW()
       RETURNING id`,
      [tokenHash]
    );

    if (tokenValido.rowCount === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        error: "Link inválido ou expirado"
      });
    }

    await client.query(
      `UPDATE administrador
       SET senha_hash = $1
       WHERE id = $2`,
      [senhaHash, administradorId]
    );

    await client.query(
      `UPDATE recuperacao_senha
       SET utilizado = true
       WHERE administrador_id = $1`,
      [administradorId]
    );

    await client.query(
      `DELETE FROM session
       WHERE sess->>'administradorId' = $1`,
      [String(administradorId)]
    );

    await client.query("COMMIT");

    res.json({
      message: "Senha redefinida com sucesso"
    });

  } catch (error) {
    if (client) {
      await client.query("ROLLBACK");
    }

    console.error("Erro ao redefinir senha:", error);

    res.status(500).json({
      error: "Erro ao redefinir senha"
    });

  } finally {
    if (client) client.release();
  }
});

router.post("/validar-token", recuperacaoLimiter, async (req, res) => {
  const { token } = req.body;

  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/.test(token)
  ) {
    return res.status(400).json({ valido: false });
  }

  try {
    const tokenHash = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    const resultado = await pool.query(
      `SELECT r.id
       FROM recuperacao_senha r
       JOIN administrador a
         ON a.id = r.administrador_id
       WHERE r.token_hash = $1
         AND r.utilizado = false
         AND r.expira_em > NOW()
         AND a.ativo = true`,
      [tokenHash]
    );

    return res.json({
      valido: resultado.rows.length > 0
    });

  } catch (error) {
    console.error("Erro ao validar token:", error.code || error.name);

    return res.status(500).json({
      error: "Não foi possível validar o link."
    });
  }
});

export default router;
