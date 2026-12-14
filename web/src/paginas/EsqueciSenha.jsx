import { useState } from "react";
import { requisitar, SemConexao } from "../api.js";
import Cabecalho from "../componentes/Cabecalho.jsx";
import ErroCampo from "../componentes/ErroCampo.jsx";
import Mensagem from "../componentes/Mensagem.jsx";
import { useTitulo } from "../hooks/useTitulo.js";
import { Link } from "../roteador.jsx";
import {
  atributosDeErro,
  semErro,
  validarFormulario
} from "../validacao.js";

export default function EsqueciSenha() {
  useTitulo("Recuperar senha");

  const [email, setEmail] = useState("");
  const [erros, setErros] = useState({});
  const [mensagem, setMensagem] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  async function solicitar(evento) {
    evento.preventDefault();
    setMensagem(null);

    const formulario = evento.currentTarget;
    const encontrados = validarFormulario(formulario);

    if (Object.keys(encontrados).length > 0) {
      setErros(encontrados);
      [...formulario.elements]
        .find((campo) => encontrados[campo.name])
        ?.focus();
      return;
    }

    setErros({});
    setEnviando(true);

    try {
      const { ok, dados } = await requisitar("/esqueci-senha", {
        metodo: "POST",
        corpo: { email }
      });

      if (ok) {
        setMensagem({
          tipo: "sucesso",
          texto: dados.message
        });
        setEnviado(true);
      } else {
        setMensagem({
          tipo: "erro",
          texto: dados?.error ?? "Não foi possível solicitar a recuperação."
        });
      }
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto: e instanceof SemConexao
          ? e.message
          : "Erro ao solicitar a recuperação."
      });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <Cabecalho />
      <main>

        <h1>Recuperar senha</h1>

        <p>
          Informe o e-mail cadastrado na sua conta
          para receber um link de recuperação de senha.
        </p>

        {!enviado && (
          <form
            id="formulario-recuperacao"
            noValidate
            onSubmit={solicitar}
          >
            <label>
              E-mail
              <input
                type="email"
                name="email"
                required
                maxLength={255}
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErros((atuais) => semErro(atuais, "email"));
                }}
                {...atributosDeErro(erros, "email")}
              />
              <ErroCampo
                id="erro_email"
                mensagem={erros.email}
              />
            </label>

            <button type="submit" disabled={enviando}>
              {enviando ? "Enviando..." : "Enviar link de recuperação"}
            </button>
          </form>
        )}

        <Mensagem id="error_message" mensagem={mensagem} />

        <Link to="/entrar">Voltar ao login</Link>
      </main>
    </>
  );
}