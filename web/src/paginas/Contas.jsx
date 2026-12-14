import { useCallback, useEffect, useMemo, useState } from "react";
import { requisitar, SemConexao } from "../api.js";
import Cabecalho from "../componentes/Cabecalho.jsx";
import Confirmacao from "../componentes/Confirmacao.jsx";
import { NotaSemConexao } from "../componentes/AvisoOffline.jsx";
import { useConexao } from "../hooks/useConexao.js";
import ErroCampo from "../componentes/ErroCampo.jsx";
import Mensagem from "../componentes/Mensagem.jsx";
import { useTitulo } from "../hooks/useTitulo.js";
import { Link } from "../roteador.jsx";
import { semAcentos } from "../util.js";
import { atributosDeErro, semErro, validarFormulario } from "../validacao.js";

const NOVA_CONTA = { nome: "", email: "", papel: "bolsista" };

// Textos da janela de confirmação de cada ação.
const TEXTOS_ACAO = {
  desativar: { titulo: "Desativar conta?", confirmar: "Desativar", processando: "Desativando..." },
  reativar: { titulo: "Reativar conta?", confirmar: "Reativar", processando: "Reativando..." },
  redefinir: { titulo: "Redefinir senha?", confirmar: "Redefinir senha", processando: "Redefinindo..." },
};

export default function Contas() {
  useTitulo("Gerenciar contas");
  const [contas, setContas] = useState(null);
  const [mensagem, setMensagem] = useState({
    tipo: "",
    texto: "Carregando...",
  });
  const [formulario, setFormulario] = useState(NOVA_CONTA);
  const [erros, setErros] = useState({}); // erros de preenchimento do formulário de nova conta
  const [senhaCriada, setSenhaCriada] = useState(null); // { nome, senha }
  const [acao, setAcao] = useState(null); // { tipo: "desativar" | "redefinir" | "reativar", conta }
  const [processando, setProcessando] = useState(false);
  const [busca, setBusca] = useState("");
  const [copiada, setCopiada] = useState(false);
  const [edicao, setEdicao] = useState(null); // { conta, nome, email }
  const online = useConexao();
  const [errosEdicao, setErrosEdicao] = useState({});

  // Busca por nome ou e-mail, sem diferenciar acentos e maiúsculas.
  const encontradas = useMemo(() => {
    if (!contas) return [];
    const termo = semAcentos(busca.trim());
    return contas.filter(
      (conta) =>
        semAcentos(conta.nome).includes(termo) ||
        semAcentos(conta.email).includes(termo),
    );
  }, [contas, busca]);

  async function copiarSenha() {
    try {
      await navigator.clipboard.writeText(senhaCriada.senha);
      setCopiada(true);
    } catch {
      // Sem permissão para a área de transferência: a senha continua na tela.
      setCopiada(false);
    }
  }

  // Uma senha nova volta a mostrar "Copiar".
  useEffect(() => {
    setCopiada(false);
  }, [senhaCriada]);

  const carregar = useCallback(async () => {
    try {
      const { ok, status, dados } = await requisitar("/admin/contas");
      if (status === 401) return;
      if (status === 403) {
        setMensagem({
          tipo: "erro",
          texto: "Acesso permitido apenas ao professor.",
        });
        return;
      }
      if (!ok) throw new Error();
      setContas(dados);
      setMensagem((atual) => (atual?.texto === "Carregando..." ? null : atual));
    } catch {
      setMensagem({
        tipo: "erro",
        texto: "Não foi possível carregar as contas.",
      });
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  function erroDeConexao(e) {
    setMensagem({
      tipo: "erro",
      texto:
        e instanceof SemConexao
          ? e.message
          : "Algo deu errado. Tente novamente.",
    });
  }

  async function criar(evento) {
    evento.preventDefault();
    setMensagem(null);
    setSenhaCriada(null);

    const campos = evento.currentTarget;
    const encontrados = validarFormulario(campos);
    // Um nome só com espaços passa no "required", mas o servidor recusa.
    if (!encontrados.nome && !formulario.nome.trim()) {
      encontrados.nome = "Preencha este campo.";
    }
    if (Object.keys(encontrados).length > 0) {
      setErros(encontrados);
      [...campos.elements].find((campo) => encontrados[campo.name])?.focus();
      return;
    }
    setErros({});

    const nome = formulario.nome.trim();
    try {
      const { ok, status, dados } = await requisitar("/admin/contas", {
        metodo: "POST",
        corpo: { ...formulario, nome },
      });
      if (status === 401) return;
      if (ok) {
        setSenhaCriada({ nome, senha: dados.senhaProvisoria });
        setFormulario(NOVA_CONTA);
        await carregar();
      } else {
        setMensagem({
          tipo: "erro",
          texto: dados?.error ?? "Não foi possível criar a conta.",
        });
      }
    } catch (e) {
      erroDeConexao(e);
    }
  }

  async function desativar(conta) {
    try {
      const { ok, status, dados } = await requisitar(
        `/admin/contas/${conta.id}/desativar`,
        { metodo: "PATCH" },
      );
      if (status === 401) return;
      setMensagem({
        tipo: ok ? "sucesso" : "erro",
        texto: ok ? dados.message : dados?.error,
      });
      if (ok) await carregar();
    } catch (e) {
      erroDeConexao(e);
    }
  }

  async function reativar(conta) {
    try {
      const { ok, status, dados } = await requisitar(
        `/admin/contas/${conta.id}/reativar`,
        { metodo: "PATCH" },
      );
      if (status === 401) return;
      setMensagem({
        tipo: ok ? "sucesso" : "erro",
        texto: ok ? dados.message : dados?.error,
      });
      if (ok) await carregar();
    } catch (e) {
      erroDeConexao(e);
    }
  }

  async function redefinirSenha(conta) {
    try {
      const { ok, status, dados } = await requisitar(
        `/admin/contas/${conta.id}/redefinir_senha`,
        {
          metodo: "PATCH",
        },
      );
      if (status === 401) return;
      if (ok) {
        setSenhaCriada({ nome: conta.nome, senha: dados.senhaProvisoria });
        setMensagem({ tipo: "sucesso", texto: dados.message });
      } else {
        setMensagem({ tipo: "erro", texto: dados?.error });
      }
    } catch (e) {
      erroDeConexao(e);
    }
  }

  function abrirEdicao(conta) {
    setErrosEdicao({});
    setEdicao({ conta, nome: conta.nome, email: conta.email });
  }

  function alterarEdicao(evento) {
    const { name, value } = evento.target;
    setEdicao((atual) => ({ ...atual, [name]: value }));
    setErrosEdicao((atuais) => semErro(atuais, name));
  }

  async function salvarEdicao() {
    const encontrados = {};
    // Mesmas mensagens dos outros formulários (validacao.js).
    if (!edicao.nome.trim()) encontrados.nome = "Preencha este campo.";
    if (!edicao.email.trim()) encontrados.email = "Preencha este campo.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(edicao.email.trim()))
      encontrados.email = "Digite um e-mail válido, como nome@ufc.br.";
    if (Object.keys(encontrados).length > 0) {
      setErrosEdicao(encontrados);
      return;
    }

    setProcessando(true);
    try {
      const { ok, status, dados } = await requisitar(`/admin/contas/${edicao.conta.id}`, {
        metodo: "PATCH",
        corpo: { nome: edicao.nome, email: edicao.email },
      });
      if (status === 401) return;
      if (ok) {
        setEdicao(null);
        setMensagem({ tipo: "sucesso", texto: dados.message });
        await carregar();
      } else if (status === 400 && /e-?mail/i.test(dados?.error ?? "")) {
        setErrosEdicao({ email: dados.error });
      } else {
        setEdicao(null);
        setMensagem({ tipo: "erro", texto: dados?.error });
      }
    } catch (e) {
      setEdicao(null);
      erroDeConexao(e);
    } finally {
      setProcessando(false);
    }
  }

  async function confirmarAcao() {
    setProcessando(true);
    try {
      if (acao.tipo === "desativar") {
        await desativar(acao.conta);
      } else if (acao.tipo === "reativar") {
        await reativar(acao.conta);
      } else {
        await redefinirSenha(acao.conta);
      }
    } finally {
      setProcessando(false);
      setAcao(null);
    }
  }

  function alterar(evento) {
    const { name, value } = evento.target;
    setFormulario({ ...formulario, [name]: value });
    setErros((atuais) => semErro(atuais, name));
  }

  return (
    <>
      <Cabecalho area="admin" />
      <main>
        <Link to="/painel">Voltar ao painel</Link>
        <h1>Gerenciar contas</h1>

        <Mensagem mensagem={mensagem} />

        {contas && (
          <section id="area_contas">
            <h2>Nova conta</h2>
            <form id="formulario_conta" noValidate onSubmit={criar}>
              <label>
                Nome *
                <input
                  type="text"
                  name="nome"
                  required
                  maxLength={100}
                  value={formulario.nome}
                  onChange={alterar}
                  {...atributosDeErro(erros, "nome")}
                />
                <ErroCampo id="erro_nome" mensagem={erros.nome} />
              </label>
              <label>
                E-mail *
                <input
                  type="email"
                  name="email"
                  required
                  maxLength={255}
                  value={formulario.email}
                  onChange={alterar}
                  {...atributosDeErro(erros, "email")}
                />
                <ErroCampo id="erro_email" mensagem={erros.email} />
              </label>
              <label>
                Papel *
                <select
                  name="papel"
                  required
                  value={formulario.papel}
                  onChange={alterar}
                  {...atributosDeErro(erros, "papel")}
                >
                  <option value="bolsista">Bolsista</option>
                  <option value="professor">Professor</option>
                </select>
                <ErroCampo id="erro_papel" mensagem={erros.papel} />
              </label>
              <button type="submit" disabled={!online}>
                Criar conta
              </button>
              {!online && <NotaSemConexao />}
            </form>

            {senhaCriada && (
              <div id="senha_criada">
                <p>
                  <strong>Senha provisória de {senhaCriada.nome}:</strong>{" "}
                  <code>{senhaCriada.senha}</code>{" "}
                  <button
                    type="button"
                    className="botao-copiar"
                    onClick={copiarSenha}
                  >
                    {copiada ? "Copiada" : "Copiar"}
                    <span className="visualmente-oculto"> senha provisória</span>
                  </button>
                  <span className="visualmente-oculto" aria-live="polite">
                    {copiada ? "Senha copiada." : ""}
                  </span>
                </p>
                <p>
                  Anote e entregue por um canal seguro. Ela não será mostrada de
                  novo.
                </p>
              </div>
            )}

            <h2>Contas</h2>
            <label className="campo-busca-contas">
              <span className="visualmente-oculto">Buscar por nome ou e-mail</span>
              <input
                type="search"
                id="busca_contas"
                placeholder="Buscar por nome ou e-mail"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </label>
            <p id="contagem_contas" aria-live="polite">
              {busca
                ? `${encontradas.length} ${encontradas.length === 1 ? "conta encontrada" : "contas encontradas"}`
                : ""}
            </p>
            <table>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>E-mail</th>
                  <th>Papel</th>
                  <th>Situação</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody id="tabela_contas">
                {encontradas.length === 0 && (
                  <tr>
                    <td colSpan={5}>Nenhuma conta encontrada.</td>
                  </tr>
                )}
                {encontradas.map((conta) => (
                  <tr key={conta.id}>
                    <td>{conta.nome}</td>
                    <td>
                      <span className="rotulo-celular">E-mail: </span>
                      {conta.email}
                    </td>
                    <td>
                      <span className="rotulo-celular">Papel: </span>
                      {conta.papel === "professor" ? "Professor" : "Bolsista"}
                    </td>
                    <td>
                      <span className="rotulo-celular">Situação: </span>
                      {conta.ativo ? "Ativa" : "Desativada"}
                    </td>
                    <td>
                      <button type="button" onClick={() => abrirEdicao(conta)}>
                        Editar
                      </button>{" "}
                      {!conta.ativo && (
                        <button
                          type="button"
                          onClick={() => setAcao({ tipo: "reativar", conta })}
                        >
                          Reativar
                        </button>
                      )}
                      {conta.ativo && (
                        <>
                          <button
                            type="button"
                            className="botao-desativar"
                            onClick={() => setAcao({ tipo: "desativar", conta })}
                          >
                            Desativar
                          </button>{" "}
                          <button
                            type="button"
                            onClick={() => setAcao({ tipo: "redefinir", conta })}
                          >
                            Redefinir senha
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <Confirmacao
          aberta={acao !== null}
          titulo={TEXTOS_ACAO[acao?.tipo ?? "redefinir"].titulo}
          textoConfirmar={TEXTOS_ACAO[acao?.tipo ?? "redefinir"].confirmar}
          textoProcessando={TEXTOS_ACAO[acao?.tipo ?? "redefinir"].processando}
          perigo={acao?.tipo !== "reativar"}
          processando={processando}
          aoConfirmar={confirmarAcao}
          aoCancelar={() => setAcao(null)}
        >
          {acao?.tipo === "desativar" ? (
            <p>
              A conta de <b>{acao.conta.nome}</b> será desativada. Essa pessoa não
              conseguirá mais entrar, e as sessões abertas dela serão encerradas.
            </p>
          ) : acao?.tipo === "reativar" ? (
            <p>
              A conta de <b>{acao.conta.nome}</b> volta a funcionar com a mesma senha
              de antes. Confirme que essa pessoa ainda faz parte do GEPEN. Se ela não
              lembrar a senha, use "Redefinir senha" depois.
            </p>
          ) : (
            <p>
              Uma nova senha provisória será criada para <b>{acao?.conta.nome}</b>
              . A senha atual deixará de funcionar, e as sessões abertas serão
              encerradas.
            </p>
          )}
        </Confirmacao>

        <Confirmacao
          aberta={edicao !== null}
          titulo="Editar conta"
          textoConfirmar="Salvar"
          textoProcessando="Salvando..."
          perigo={false}
          processando={processando}
          aoConfirmar={salvarEdicao}
          aoCancelar={() => setEdicao(null)}
        >
          {edicao && (
            <div className="campos-edicao-conta">
              <label>
                Nome
                <input
                  type="text"
                  name="nome"
                  maxLength={100}
                  autoComplete="off"
                  value={edicao.nome}
                  onChange={alterarEdicao}
                  onKeyDown={(e) => e.key === "Enter" && salvarEdicao()}
                  aria-invalid={errosEdicao.nome ? true : undefined}
                  aria-describedby={errosEdicao.nome ? "erro_edicao_nome" : undefined}
                />
                <ErroCampo id="erro_edicao_nome" mensagem={errosEdicao.nome} />
              </label>
              <label>
                E-mail
                <input
                  type="email"
                  name="email"
                  maxLength={255}
                  autoComplete="off"
                  value={edicao.email}
                  onChange={alterarEdicao}
                  onKeyDown={(e) => e.key === "Enter" && salvarEdicao()}
                  aria-invalid={errosEdicao.email ? true : undefined}
                  aria-describedby={errosEdicao.email ? "erro_edicao_email" : undefined}
                />
                <ErroCampo id="erro_edicao_email" mensagem={errosEdicao.email} />
              </label>
            </div>
          )}
        </Confirmacao>
      </main>
    </>
  );
}
