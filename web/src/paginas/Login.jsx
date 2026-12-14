import { useEffect, useRef, useState } from "react";
import { requisitar, SemConexao } from "../api.js";
import Cabecalho from "../componentes/Cabecalho.jsx";
import ErroCampo from "../componentes/ErroCampo.jsx";
import { useTitulo } from "../hooks/useTitulo.js";
import { Link, navegar } from "../roteador.jsx";
import { atributosDeErro, semErro, validarFormulario } from "../validacao.js";

export default function Login() {
  useTitulo("Login");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState(""); // erro vindo do servidor
  const [erros, setErros] = useState({}); // erros de preenchimento, por campo
  const [enviando, setEnviando] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const campoEmail = useRef(null);

  // Quando o servidor recusa o login, o cursor volta ao e-mail
  // (o aviso de erro é anunciado pelo leitor de tela por ter role="alert").
  useEffect(() => {
    if (erro) campoEmail.current?.focus();
  }, [erro]);

  // Quem já está logado vai direto para o painel. /sessao responde mesmo sem
  // login (com usuario: null), sem gerar erro 401 no console do navegador.
  useEffect(() => {
    requisitar("/sessao")
      .then(({ ok, dados }) => {
        if (ok && dados?.usuario) navegar("/painel", { substituir: true });
      })
      .catch(() => { });
  }, []);

  async function entrar(evento) {
    evento.preventDefault();
    setErro("");

    const formulario = evento.currentTarget;
    const encontrados = validarFormulario(formulario);
    if (Object.keys(encontrados).length > 0) {
      setErros(encontrados);
      [...formulario.elements].find((campo) => encontrados[campo.name])?.focus();
      return;
    }
    setErros({});

    setEnviando(true);
    try {
      const { ok, dados } = await requisitar("/login", { metodo: "POST", corpo: { email, senha } });
      if (ok) {
        navegar("/painel", { substituir: true });
        return;
      }
      setErro(dados?.error ?? "Não foi possível entrar.");
    } catch (e) {
      setErro(e instanceof SemConexao ? "Não foi possível conectar ao servidor. Tente novamente." : "Erro ao entrar.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <Cabecalho />
      <main>
        <Link to="/" className="link-voltar">
          Voltar ao catálogo
        </Link>
        <h1>Login</h1>
        <form id="formulario-login" method="POST" action="/login" noValidate onSubmit={entrar}>
          <p id="error-message" role="alert">
            {erro}
          </p>
          <label>
            E-mail
            <input
              type="email"
              name="email"
              required
              autoComplete="username"
              ref={campoEmail}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErros((atuais) => semErro(atuais, "email"));
              }}
              {...atributosDeErro(erros, "email")}
            />
            <ErroCampo id="erro_email" mensagem={erros.email} />
          </label>
          <label>
            Senha
            <input
              type={mostrarSenha ? "text" : "password"}
              name="senha"
              required
              autoComplete="current-password"
              value={senha}
              onChange={(e) => {
                setSenha(e.target.value);
                setErros((atuais) => semErro(atuais, "senha"));
              }}
              {...atributosDeErro(erros, "senha")}
            />
            <ErroCampo id="erro_senha" mensagem={erros.senha} />
          </label>
          {/* Fora do <label>, para não entrar no nome do campo de senha */}
          <button
            type="button"
            className="botao-mostrar-senha"
            aria-pressed={mostrarSenha}
            onClick={() => setMostrarSenha((atual) => !atual)}
          >
            Mostrar senha
          </button>
          <button type="submit" disabled={enviando}>
            {enviando ? "Entrando..." : "Entrar"}
          </button>
          <Link to="/esqueci-senha">
            Esqueci minha senha
          </Link>
        </form>
      </main>
    </>
  );
}
