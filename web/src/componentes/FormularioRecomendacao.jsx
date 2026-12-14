import { useEffect, useState } from "react";
import { useConexao } from "../hooks/useConexao.js";
import { useOpcoes, useTagsDaCategoria } from "../hooks/useOpcoes.js";
import { NotaSemConexao } from "./AvisoOffline.jsx";
import { IDIOMAS } from "../util.js";
import { semErro, validarFormulario } from "../validacao.js";
import ErroCampo from "./ErroCampo.jsx";
import ListaTags from "./ListaTags.jsx";
import Opcoes from "./Opcoes.jsx";

export const RECOMENDACAO_VAZIA = {
  titulo: "",
  descricao: "",
  url: "",
  tipoId: "",
  categoriaId: "",
  nivelId: "",
  idioma: "",
  observacoes: "",
  tags: [],
};

const MAXIMO_TAGS = 5;

// Formulário usado em "Nova recomendação" e "Editar recomendação".
// "aoSalvar" recebe os dados prontos para enviar ao servidor.
// Os erros de preenchimento aparecem embaixo de cada campo, no lugar dos balões do navegador.
export default function FormularioRecomendacao({
  inicial = RECOMENDACAO_VAZIA,
  aoSalvar,
  aoMudarPendencia,
}) {
  const { tipos, categorias, niveis, erro: erroOpcoes } = useOpcoes();
  const [dados, setDados] = useState(inicial);
  const [erros, setErros] = useState({});
  const [enviando, setEnviando] = useState(false);
  const online = useConexao();
  const tagsDaCategoria = useTagsDaCategoria(dados.categoriaId);
  // Últimos dados salvos (ou os iniciais): diferente deles = alterações pendentes.
  const [salvos, setSalvos] = useState(inicial);
  const pendente = JSON.stringify(dados) !== JSON.stringify(salvos);

  useEffect(() => {
    aoMudarPendencia?.(pendente);
  }, [pendente, aoMudarPendencia]);

  // Fechar ou recarregar a aba com alterações pendentes: aviso padrão do navegador.
  useEffect(() => {
    if (!pendente) return undefined;
    function avisar(evento) {
      evento.preventDefault();
      evento.returnValue = "";
    }
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [pendente]);

  function alterar(evento) {
    const { name, value } = evento.target;
    setDados((atual) =>
      name === "categoriaId"
        ? { ...atual, categoriaId: value, tags: [] } // tags dependem da categoria
        : { ...atual, [name]: value },
    );
    setErros((atuais) => semErro(atuais, name));
  }

  function alterarTags(tags) {
    setDados((atual) => ({ ...atual, tags }));
    setErros((atuais) => semErro(atuais, "tags"));
  }

  // Propriedades de acessibilidade de um campo: marca como inválido
  // e liga à mensagem de erro dele.
  function estadoDoCampo(nome) {
    return erros[nome]
      ? { "aria-invalid": true, "aria-describedby": `erro_${nome}` }
      : {};
  }

  async function enviar(evento) {
    evento.preventDefault();
    const formulario = evento.currentTarget;

    // As regras dos próprios campos (obrigatório, tamanho, link)...
    const encontrados = validarFormulario(formulario);
    // ...e as que só o código conhece: de 1 a 5 tags.
    if (dados.tags.length === 0) {
      encontrados.tags = "Escolha pelo menos uma tag.";
    } else if (dados.tags.length > MAXIMO_TAGS) {
      encontrados.tags = `Escolha no máximo ${MAXIMO_TAGS} tags.`;
    }

    if (Object.keys(encontrados).length > 0) {
      setErros(encontrados);
      // Leva o cursor ao primeiro campo com erro, na ordem do formulário.
      const primeiro = [...formulario.elements].find(
        (campo) => encontrados[campo.name],
      );
      primeiro?.focus();
      return;
    }

    setErros({});
    setEnviando(true);
    // aoSalvar devolve true (salvou e limpa o formulário), "manter" (salvou e
    // continua preenchido, como na edição) ou false (não salvou).
    const resultado = await aoSalvar({
      titulo: dados.titulo,
      descricao: dados.descricao,
      url: dados.url,
      tipoId: Number(dados.tipoId),
      categoriaId: Number(dados.categoriaId),
      nivelId: Number(dados.nivelId),
      idioma: dados.idioma,
      observacoes: dados.observacoes,
      tags: dados.tags,
    });
    setEnviando(false);
    if (resultado === true) {
      setDados(RECOMENDACAO_VAZIA);
      setSalvos(RECOMENDACAO_VAZIA);
    } else if (resultado === "manter") {
      setSalvos(dados);
    }
  }

  return (
    <form id="formulario_card" noValidate onSubmit={enviar}>
      {erroOpcoes && (
        <p>
          Não foi possível carregar o formulário. Recarregue a página e tente
          novamente.
        </p>
      )}

      <label>
        Título *
        <input
          type="text"
          name="titulo"
          required
          maxLength={200}
          value={dados.titulo}
          onChange={alterar}
          {...estadoDoCampo("titulo")}
        />
        <ErroCampo id="erro_titulo" mensagem={erros.titulo} />
      </label>

      <label>
        Descrição *
        <textarea
          name="descricao"
          required
          value={dados.descricao}
          onChange={alterar}
          {...estadoDoCampo("descricao")}
        />
        <ErroCampo id="erro_descricao" mensagem={erros.descricao} />
      </label>

      <label>
        Link do material *
        <input
          type="url"
          name="url"
          required
          maxLength={2048}
          pattern="https?://.+"
          data-erro="O link precisa começar com http:// ou https://."
          value={dados.url}
          onChange={alterar}
          {...estadoDoCampo("url")}
        />
        <ErroCampo id="erro_url" mensagem={erros.url} />
      </label>

      <label>
        Tipo *
        <select
          name="tipoId"
          id="campo_tipo"
          required
          value={dados.tipoId}
          onChange={alterar}
          {...estadoDoCampo("tipoId")}
        >
          <option value="">Selecione</option>
          <Opcoes itens={tipos} />
        </select>
        <ErroCampo id="erro_tipoId" mensagem={erros.tipoId} />
      </label>

      <label>
        Categoria *
        <select
          name="categoriaId"
          id="campo_categoria"
          required
          value={dados.categoriaId}
          onChange={alterar}
          {...estadoDoCampo("categoriaId")}
        >
          <option value="">Selecione</option>
          <Opcoes itens={categorias} />
        </select>
        <ErroCampo id="erro_categoriaId" mensagem={erros.categoriaId} />
      </label>

      <fieldset aria-describedby={erros.tags ? "erro_tags" : undefined}>
        <legend>Tags * (1 a {MAXIMO_TAGS})</legend>
        <ListaTags
          id="lista_tags"
          {...tagsDaCategoria}
          marcadas={dados.tags}
          aoMudar={alterarTags}
          semCategoria={!dados.categoriaId}
          avisoSemCategoria="Escolha uma categoria para ver as tags."
        />
        <ErroCampo id="erro_tags" mensagem={erros.tags} />
      </fieldset>

      <label>
        Nível de Aprendizado *
        <select
          name="nivelId"
          id="campo_nivel"
          required
          value={dados.nivelId}
          onChange={alterar}
          {...estadoDoCampo("nivelId")}
        >
          <option value="">Selecione</option>
          <Opcoes itens={niveis} />
        </select>
        <ErroCampo id="erro_nivelId" mensagem={erros.nivelId} />
      </label>

      <label>
        Idioma do material *
        <select
          name="idioma"
          required
          value={dados.idioma}
          onChange={alterar}
          {...estadoDoCampo("idioma")}
        >
          <option value="">Selecione</option>
          {IDIOMAS.map((idioma) => (
            <option key={idioma}>{idioma}</option>
          ))}
        </select>
        <ErroCampo id="erro_idioma" mensagem={erros.idioma} />
      </label>

      <label>
        Observações do professor (Opcional)
        <textarea
          name="observacoes"
          value={dados.observacoes}
          onChange={alterar}
        />
      </label>

      {!online && <NotaSemConexao />}
      <button type="submit" disabled={enviando || !online}>
        {enviando ? "Salvando..." : "Salvar recomendação"}
      </button>
    </form>
  );
}
