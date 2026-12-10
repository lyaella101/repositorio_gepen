import "dotenv/config";
import { enviarEmail } from "../src/utils/email.js";

try {
  const resultado = await enviarEmail({
    destinatario: process.env.EMAIL_USER,
    assunto: "Teste de envio - GEPEN",
    texto: "O serviço de e-mail do GEPEN está funcionando!",
    html: `
      <h1>GEPEN</h1>
      <p>O serviço de e-mail está funcionando!</p>
      <p>Este é um e-mail de teste.</p>
    `
  });

  console.log("E-mail enviado com sucesso!");
  console.log("ID:", resultado.messageId);
} catch (error) {
  console.error("Erro ao enviar e-mail:", error.message);
}