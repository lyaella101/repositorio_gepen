import { useState } from "react";
import { requisitar, SemConexao } from "../api.js";
import Cabecalho from "../componentes/Cabecalho.jsx";
import { NotaSemConexao } from "../componentes/AvisoOffline.jsx";
import { useConexao } from "../hooks/useConexao.js";
import ErroCampo from "../componentes/ErroCampo.jsx";
import Mensagem from "../componentes/Mensagem.jsx";
import { useSessao } from "../hooks/useSessao.js";
import { useTitulo } from "../hooks/useTitulo.js";
import { Link } from "../roteador.jsx";
import { atributosDeErro, semErro, validarFormulario } from "../validacao.js";

const VAZIO = { senhaAtual: "", novaSenha: "", confirmarNovaSenha: "" };

export default function Senha() {
  useTitulo("Alterar senha");
  const online = useConexao();
  useSessao(); // sem login, vai para /entrar
  const [campos, setCampos] = useState(VAZIO);
  const [erros, setErros] = useState({}); // erros de preenchimento, por campo
  const [mensagem, setMensagem] = useState(null); // resposta do servidor

  function alterar(evento) {
    const { name, value } = evento.target;
    setCampos({ ...campos, [name]: value });
    setErros((atuais) => semErro(atuais, name));
  }

  async function salvar(evento) {
    evento.preventDefault();
    setMensagem(null);

    const formulario = evento.currentTarget;
    const encontrados = validarFormulario(formulario);
    if (!encontrados.novaSenha) {
      if (new TextEncoder().encode(campos.novaSenha).length > 72) {
        encontrados.novaSenha = "A nova senha é muito longa. Use menos caracteres.";
      } else if (campos.novaSenha && campos.novaSenha === campos.senhaAtual) {
        encontrados.novaSenha = "A nova senha não pode ser igual à senha atual.";
      }
    }
    if (!encontrados.confirmarNovaSenha && campos.confirmarNovaSenha !== campos.novaSenha) {
      encontrados.confirmarNovaSenha = "As senhas não coincidem.";
    }

    if (Object.keys(encontrados).length > 0) {
      setErros(encontrados);
      [...formulario.elements].find((campo) => encontrados[campo.name])?.focus();
      return;
    }
    setErros({});

    try {
      const { ok, status, dados } = await requisitar("/admin/senha", { metodo: "POST", corpo: campos });
      if (status === 401) return;
      if (ok) {
        setMensagem({ tipo: "sucesso", texto: dados.message });
        setCampos(VAZIO);
      } else {
        setMensagem({ tipo: "erro", texto: dados?.error ?? "Não foi possível alterar a senha." });
      }
    } catch (e) {
      setMensagem({ tipo: "erro", texto: e instanceof SemConexao ? e.message : "Erro ao alterar a senha." });
    }
  }

  return (
    <>
      <Cabecalho area="admin" />
      <main>
        <h1>Alterar senha</h1>
        <form id="formulario_senha" noValidate onSubmit={salvar}>
          <label>
            Senha atual
            <input
              type="password"
              name="senhaAtual"
              required
              autoComplete="current-password"
              value={campos.senhaAtual}
              onChange={alterar}
              {...atributosDeErro(erros, "senhaAtual")}
            />
            <ErroCampo id="erro_senhaAtual" mensagem={erros.senhaAtual} />
          </label>
          <label>
            Nova senha
            <input
              type="password"
              name="novaSenha"
              required
              minLength={8}
              maxLength={64}
              autoComplete="new-password"
              value={campos.novaSenha}
              onChange={alterar}
              {...atributosDeErro(erros, "novaSenha")}
            />
            <ErroCampo id="erro_novaSenha" mensagem={erros.novaSenha} />
          </label>
          <label>
            Confirmar nova senha
            <input
              type="password"
              name="confirmarNovaSenha"
              required
              autoComplete="new-password"
              value={campos.confirmarNovaSenha}
              onChange={alterar}
              {...atributosDeErro(erros, "confirmarNovaSenha")}
            />
            <ErroCampo id="erro_confirmarNovaSenha" mensagem={erros.confirmarNovaSenha} />
          </label>
          {!online && <NotaSemConexao />}
          <button type="submit" disabled={!online}>
            Salvar nova senha
          </button>
        </form>
        <Mensagem id="error_message" mensagem={mensagem} />

        <Link to="/painel">Voltar ao painel</Link>
      </main>
    </>
  );
}
