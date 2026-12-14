import { useState, useEffect } from "react";
import { requisitar, SemConexao } from "../api.js";
import Cabecalho from "../componentes/Cabecalho.jsx";
import ErroCampo from "../componentes/ErroCampo.jsx";
import Mensagem from "../componentes/Mensagem.jsx";
import { useTitulo } from "../hooks/useTitulo.js";
import { Link, useLocalizacao } from "../roteador.jsx";
import {
    atributosDeErro,
    semErro,
    validarFormulario
} from "../validacao.js";

const VAZIO = {
    novaSenha: "",
    confirmarNovaSenha: ""
};

export default function RedefinirSenha() {
    useTitulo("Redefinir senha");

    const { busca } = useLocalizacao();
    const token = new URLSearchParams(busca).get("token");

    const [campos, setCampos] = useState(VAZIO);
    const [erros, setErros] = useState({});
    const [mensagem, setMensagem] = useState(null);
    const [enviando, setEnviando] = useState(false);
    const [concluido, setConcluido] = useState(false);

    const [tokenValido, setTokenValido] = useState(false);
    const [verificando, setVerificando] = useState(true);
    const [erroValidacao, setErroValidacao] = useState("");

    useEffect(() => {
        let cancelado = false;

        async function verificarToken() {
            setVerificando(true);
            setErroValidacao("");
            setTokenValido(false);

            try {
                if (!/^[a-f0-9]{64}$/.test(token ?? "")) {
                    return;
                }

                const { ok, dados } = await requisitar("/validar-token", {
                    metodo: "POST",
                    corpo: { token }
                });

                if (cancelado) return;

                if (!ok) {
                    setErroValidacao("Não foi possível verificar o link. Tente novamente.");
                    return;
                }

                setTokenValido(dados?.valido === true);

            } catch {
                if (!cancelado) {
                    setErroValidacao("Não foi possível conectar ao servidor.");
                }
            } finally {
                if (!cancelado) setVerificando(false);
            }
        }

        verificarToken();

        return () => {
            cancelado = true;
        };
    }, [token]);

    function alterar(evento) {
        const { name, value } = evento.target;

        setCampos((atuais) => ({
            ...atuais,
            [name]: value
        }));

        setErros((atuais) => semErro(atuais, name));
    }

    async function salvar(evento) {
        evento.preventDefault();
        setMensagem(null);

        const formulario = evento.currentTarget;
        const encontrados = validarFormulario(formulario);

        if (!encontrados.novaSenha) {
            if (new TextEncoder().encode(campos.novaSenha).length > 72) {
                encontrados.novaSenha =
                    "A nova senha é muito longa. Use menos caracteres.";
            }
        }

        if (
            !encontrados.confirmarNovaSenha &&
            campos.confirmarNovaSenha !== campos.novaSenha
        ) {
            encontrados.confirmarNovaSenha =
                "As senhas não coincidem.";
        }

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
            const { ok, dados } = await requisitar("/redefinir-senha", {
                metodo: "POST",
                corpo: {
                    token,
                    ...campos
                }
            });

            if (ok) {
                setMensagem({
                    tipo: "sucesso",
                    texto: dados.message
                });

                setCampos(VAZIO);
                setConcluido(true);

                window.history.replaceState(
                    null,
                    "",
                    "/redefinir-senha"
                );
            } else {
                setMensagem({
                    tipo: "erro",
                    texto: dados?.error ?? "Não foi possível redefinir a senha."
                });
            }
        } catch (e) {
            setMensagem({
                tipo: "erro",
                texto: e instanceof SemConexao
                    ? e.message
                    : "Erro ao redefinir a senha."
            });
        } finally {
            setEnviando(false);
        }
    }

    return (
        <>
            <Cabecalho />
            <main>

                <h1>Redefinir senha</h1>

                {verificando && !concluido ? (
                    <p role="status">Verificando link de recuperação...</p>
                ) : erroValidacao && !concluido ? (
                    <>
                        <p role="alert">{erroValidacao}</p>

                        <Link to="/esqueci-senha" className="link-recuperacao">
                            Solicitar novo link
                        </Link>
                    </>
                ) : !tokenValido && !concluido ? (
                    <>
                        <p role="alert">
                            Link de recuperação inválido, expirado ou já utilizado.
                        </p>

                        <Link to="/esqueci-senha" className="link-recuperacao">
                            Solicitar novo link
                        </Link>
                    </>
                ) : !concluido ? (
                    <form
                        id="formulario_senha"
                        noValidate
                        onSubmit={salvar}
                    >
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
                            <ErroCampo
                                id="erro_novaSenha"
                                mensagem={erros.novaSenha}
                            />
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
                            <ErroCampo
                                id="erro_confirmarNovaSenha"
                                mensagem={erros.confirmarNovaSenha}
                            />
                        </label>

                        <button type="submit" disabled={enviando}>
                            {enviando ? "Salvando..." : "Salvar nova senha"}
                        </button>
                    </form>
                ) : (
                    <p>
                        Você já pode acessar sua conta utilizando
                        a nova senha.
                    </p>
                )}

                <Mensagem id="error_message" mensagem={mensagem} />

                {tokenValido && !concluido && (
                    <p>
                        <Link to="/esqueci-senha">
                            Solicitar novo link
                        </Link>
                    </p>
                )}

                <Link to="/entrar">Voltar ao login</Link>
            </main>
        </>
    );
}