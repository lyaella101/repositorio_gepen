import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

export async function enviarEmail({
  destinatario,
  assunto,
  texto,
  html
}) {
  return await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: destinatario,
    subject: assunto,
    text: texto,
    html
  });
}