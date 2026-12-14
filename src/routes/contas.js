import express from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { pool } from "../db.js";
import { enviarEmail } from "../utils/email.js";

const router = express.Router();

function idValido(valor) {
  return Number.isInteger(valor) && valor >= 1;
}

async function verificarGerenciamento(
  alvoId,
  solicitanteId,
  mensagemPropriaConta,
) {
  if (alvoId === solicitanteId) {
    return { status: 400, error: mensagemPropriaConta };
  }

  const resultado = await pool.query(
    "SELECT nome, email, papel, ativo FROM administrador WHERE id = $1",
    [alvoId],
  );
  const conta = resultado.rows[0];

  if (!conta) {
    return { status: 404, error: "Conta não encontrada" };
  }

  if (conta.papel === "professor") {
    const original = await pool.query(
      "SELECT MIN(id) AS id FROM administrador WHERE papel = 'professor'",
    );
    if (original.rows[0].id !== solicitanteId) {
      return {
        status: 403,
        error: "Apenas o professor original pode gerenciar outros professores",
      };
    }
  }

  return { conta };
}

router.get("/admin/contas", async (req, res) => {
  try {
    const resultado = await pool.query(`
            SELECT id, nome, email, papel, ativo, criado_em FROM administrador 
            ORDER BY nome`);

    res.json(resultado.rows);
  } catch (error) {
    console.error("Erro ao listar contas", error);
    res.status(500).json({ error: "Erro ao listar contas" });
  }
});

router.post("/admin/contas", async (req, res) => {
  const { nome, email, papel } = req.body;

  if (!nome || !nome.trim() || !email || !email.trim()) {
    return res.status(400).json({ error: "Informe o nome e o e-mail" });
  }
  if (nome.trim().length > 100) {
    return res
      .status(400)
      .json({ error: "O nome deve ter no máximo 100 caracteres" });
  }
  if (email.trim().length > 255 || !email.includes("@")) {
    return res.status(400).json({ error: "Informe um email válido" });
  }
  if (papel !== "professor" && papel !== "bolsista") {
    return res
      .status(400)
      .json({ error: "Escolha um papel: professor ou bolsista" });
  }

  const senhaProvisoria = crypto.randomBytes(9).toString("base64url");
  const hash = await bcrypt.hash(senhaProvisoria, 10);

  try {
    const resultado = await pool.query(
      `
        INSERT INTO administrador (nome, email, senha_hash, papel) 
        VALUES ($1, $2, $3 , $4)
        RETURNING id`,
      [nome.trim(), email.trim(), hash, papel],
    );

    let emailEnviado = false;

try {
  await enviarEmail({
    destinatario: email.trim(),
    assunto: "Bem-vindo ao GEPEN!",
    texto: `
Olá, ${nome.trim()}!

Sua conta no GEPEN foi criada com sucesso.

E-mail: ${email.trim()}
Senha provisória: ${senhaProvisoria}
Papel: ${papel}

Acesse: ${process.env.APP_URL}

Por segurança, altere sua senha após o primeiro acesso.

Equipe GEPEN
    `,
  });

  emailEnviado = true;
} catch (erroEmail) {
  console.error("Erro ao enviar e-mail:", erroEmail.message);
}

res.status(201).json({
  message: emailEnviado
    ? "Administrador cadastrado e e-mail enviado com sucesso"
    : "Administrador cadastrado, mas não foi possível enviar o e-mail",
  id: resultado.rows[0].id,
  senhaProvisoria,
  emailEnviado,
});

  } catch (error) {
    if (error.code === "23505") {
      return res
        .status(400)
        .json({ error: "Já existe uma conta com esse email" });
    }
    console.error("Erro ao cadastrar administrador", error);
    res.status(500).json({ error: "Erro ao cadastrar administrador" });
  }
});

router.patch("/admin/contas/:id/desativar", async (req, res) => {
  const contaId = Number(req.params.id);

  if (!idValido(contaId)) {
    return res.status(400).json({ error: "Conta inválida" });
  }

  try {
    const verificacao = await verificarGerenciamento(
      contaId,
      req.session.administradorId,
      "Você não pode desativar a própria conta",
    );

    if (verificacao.error) {
      return res.status(verificacao.status).json({ error: verificacao.error });
    }

    await pool.query("UPDATE administrador SET ativo = false WHERE id = $1", [
      contaId,
    ]);
    await pool.query(
      "DELETE FROM session WHERE sess->>'administradorId' = $1",
      [String(contaId)],
    );

    res.json({ message: "Conta desativada com sucesso" });
  } catch (error) {
    console.error("Erro ao desativar conta:", error);
    res.status(500).json({ error: "Erro ao desativar conta" });
  }
});

// Editar nome e e-mail. O papel (professor/bolsista) não pode ser alterado.
router.patch("/admin/contas/:id", async (req, res) => {
  const contaId = Number(req.params.id);
  const { nome, email } = req.body ?? {};

  if (!idValido(contaId)) {
    return res.status(400).json({ error: "Conta inválida" });
  }
  if (typeof nome !== "string" || !nome.trim() || typeof email !== "string" || !email.trim()) {
    return res.status(400).json({ error: "Informe o nome e o e-mail" });
  }
  if (nome.trim().length > 100) {
    return res.status(400).json({ error: "O nome deve ter no máximo 100 caracteres" });
  }
  if (email.trim().length > 255 || !email.includes("@")) {
    return res.status(400).json({ error: "Informe um email válido" });
  }

  try {
    // A própria conta pode ser editada; as outras seguem as regras de gerenciamento.
    if (contaId !== req.session.administradorId) {
      const verificacao = await verificarGerenciamento(
        contaId,
        req.session.administradorId,
        "",
      );
      if (verificacao.error) {
        return res.status(verificacao.status).json({ error: verificacao.error });
      }
    }

    const resultado = await pool.query(
      "UPDATE administrador SET nome = $1, email = $2 WHERE id = $3",
      [nome.trim(), email.trim(), contaId],
    );
    if (resultado.rowCount === 0) {
      return res.status(404).json({ error: "Conta não encontrada" });
    }

    res.json({ message: "Conta atualizada." });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(400).json({ error: "Já existe uma conta com esse e-mail." });
    }
    console.error("Erro ao editar conta:", error);
    res.status(500).json({ error: "Erro ao editar conta" });
  }
});

// Reativar: a conta volta a funcionar com a mesma senha de antes.
router.patch("/admin/contas/:id/reativar", async (req, res) => {
  const contaId = Number(req.params.id);

  if (!idValido(contaId)) {
    return res.status(400).json({ error: "Conta inválida" });
  }

  try {
    const verificacao = await verificarGerenciamento(
      contaId,
      req.session.administradorId,
      "Você não pode reativar a própria conta",
    );

    if (verificacao.error) {
      return res.status(verificacao.status).json({ error: verificacao.error });
    }

    if (verificacao.conta.ativo) {
      return res.status(400).json({ error: "Esta conta já está ativa" });
    }

    await pool.query("UPDATE administrador SET ativo = true WHERE id = $1", [
      contaId,
    ]);

    res.json({ message: "Conta reativada." });
  } catch (error) {
    console.error("Erro ao reativar conta:", error);
    res.status(500).json({ error: "Erro ao reativar conta" });
  }
});

router.patch("/admin/contas/:id/redefinir_senha", async (req, res) => {
  const contaId = Number(req.params.id);

  if (!idValido(contaId)) {
    return res.status(400).json({ error: "Conta inválida" });
  }

  try {
    const verificacao = await verificarGerenciamento(
      contaId,
      req.session.administradorId,
      "Para a sua própria conta, use a tela Alterar senha",
    );

    if (verificacao.error) {
      return res.status(verificacao.status).json({ error: verificacao.error });
    }

    if (!verificacao.conta.ativo) {
      return res
        .status(400)
        .json({
          error: "Não é possível redefinir a senha de uma conta desativada",
        });
    }

    const senhaProvisoria = crypto.randomBytes(9).toString("base64url");
    const senhaHash = await bcrypt.hash(senhaProvisoria, 10);

    await pool.query("UPDATE administrador SET senha_hash = $1 WHERE id = $2", [
      senhaHash,
      contaId,
    ]);

    await pool.query(
      "DELETE FROM session WHERE sess->>'administradorId' = $1",
      [String(contaId)],
    );

let emailEnviado = false;

try {
  await enviarEmail({
    destinatario: verificacao.conta.email,
    assunto: "Redefinição de senha - GEPEN",
    texto: `
Olá, ${verificacao.conta.nome}!

Sua senha de acesso ao GEPEN foi redefinida
por um administrador responsável.

Nova senha provisória: ${senhaProvisoria}

Acesse: ${process.env.APP_URL}

Por segurança, altere sua senha após o login.

Caso não reconheça essa alteração, entre em
contato com o professor responsável.

Equipe GEPEN
    `,
  });

  emailEnviado = true;
} catch (erroEmail) {
  console.error("Erro ao enviar e-mail:", erroEmail.message);
}

res.json({
  message: emailEnviado
    ? "Senha redefinida e e-mail enviado com sucesso"
    : "Senha redefinida, mas não foi possível enviar o e-mail. Entregue a senha provisória à pessoa.",
  senhaProvisoria,
  emailEnviado,
});

  } catch (error) {
    console.error("Erro ao redefinir senha:", error);
    res.status(500).json({ error: "Erro ao redefinir senha" });
  }
});

export default router;
