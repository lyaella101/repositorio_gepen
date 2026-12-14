import { useEffect, useState } from "react";
import { requisitar, SemConexao } from "../api.js";
import Cabecalho from "../componentes/Cabecalho.jsx";
import Confirmacao from "../componentes/Confirmacao.jsx";
import ResumoReporte from "../componentes/ResumoReporte.jsx";
import { atualizarResumoReportes } from "../hooks/useResumoReportes.js";
import FormularioRecomendacao from "../componentes/FormularioRecomendacao.jsx";
import Mensagem from "../componentes/Mensagem.jsx";
import VoltarComAviso from "../componentes/VoltarComAviso.jsx";
import { useTitulo } from "../hooks/useTitulo.js";
import { Link } from "../roteador.jsx";

export default function EditarRecomendacao({ id }) {
  useTitulo("Editar recomendação");
  const cardId = Number(id);
  const idValido = Number.isInteger(cardId) && cardId > 0;
  const [inicial, setInicial] = useState(null);
  const [pendente, setPendente] = useState(false);
  // Reportes abertos desta recomendação (para mostrar o que corrigir)
  const [reportes, setReportes] = useState(null);
  const [perguntarResolver, setPerguntarResolver] = useState(false);
  const [resolvendo, setResolvendo] = useState(false);
  const [mensagem, setMensagem] = useState(
    idValido
      ? { tipo: "", texto: "Carregando..." }
      : { tipo: "erro", texto: "Recomendação inválida." },
  );

  useEffect(() => {
    if (!idValido) return;
    requisitar(`/admin/cards/${cardId}`)
      .then(({ ok, status, dados }) => {
        if (status === 401) return;
        if (status === 404) {
          setMensagem({
            tipo: "erro",
            texto: "Esta recomendação não existe ou já foi excluída.",
          });
          return;
        }
        if (!ok) throw new Error();
        setInicial({
          titulo: dados.titulo,
          descricao: dados.descricao,
          url: dados.url,
          tipoId: String(dados.tipo_id),
          categoriaId: String(dados.categoria_id),
          nivelId: String(dados.nivel_id),
          idioma: dados.idioma,
          observacoes: dados.observacoes ?? "",
          tags: dados.tags,
        });
        setMensagem(null);
      })
      .catch(() =>
        setMensagem({
          tipo: "erro",
          texto: "Não foi possível carregar a recomendação.",
        }),
      );
  }, [cardId, idValido]);

  useEffect(() => {
    if (!idValido) return;
    requisitar(`/admin/reportes?situacao=abertos&cardId=${cardId}`)
      .then(({ ok, dados }) => {
        if (ok && Array.isArray(dados)) setReportes(dados[0] ?? null);
      })
      .catch(() => {});
  }, [cardId, idValido]);

  async function resolverReportes() {
    setResolvendo(true);
    try {
      const { ok, dados } = await requisitar(`/admin/reportes/cards/${cardId}`, {
        metodo: "PATCH",
        corpo: { acao: "resolver" },
      });
      if (ok) {
        setReportes(null);
        atualizarResumoReportes();
        setMensagem({ tipo: "sucesso", texto: "Recomendação atualizada e reportes resolvidos." });
      } else {
        setMensagem({ tipo: "erro", texto: dados?.error ?? "Não foi possível resolver os reportes." });
      }
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto: e instanceof SemConexao ? e.message : "Não foi possível resolver os reportes.",
      });
    } finally {
      setResolvendo(false);
      setPerguntarResolver(false);
    }
  }

  async function salvar(dados) {
    setMensagem(null);
    let salvou = false;
    try {
      const {
        ok,
        status,
        dados: resposta,
      } = await requisitar(`/admin/cards/${cardId}`, {
        metodo: "PUT",
        corpo: dados,
      });
      if (status === 401) return false;
      salvou = ok;
      // Salvou e há reportes abertos: pergunta se o problema foi corrigido
      if (ok && reportes) setPerguntarResolver(true);
      setMensagem(
        ok
          ? { tipo: "sucesso", texto: resposta.message }
          : {
              tipo: "erro",
              texto: resposta?.error ?? "Não foi possível salvar.",
            },
      );
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto: e instanceof SemConexao ? e.message : "Erro ao salvar.",
      });
    }
    // Na edição, o formulário continua preenchido depois de salvar.
    return salvou ? "manter" : false;
  }

  return (
    <>
      <Cabecalho area="admin" />
      <main>
        <VoltarComAviso to="/painel" pendente={pendente}>
          Voltar
        </VoltarComAviso>
        <h1>Editar recomendação</h1>
        <p>* campos obrigatórios</p>

        <Mensagem mensagem={mensagem} />

        {mensagem?.tipo === "sucesso" && (
          <p className="acoes-pos-salvar">
            <Link to="/">Ver no catálogo</Link>
            <Link to="/painel">Voltar ao painel</Link>
          </p>
        )}

        {reportes && (
          <section id="reportes_da_recomendacao" aria-labelledby="reportes_da_recomendacao_titulo">
            <h2 id="reportes_da_recomendacao_titulo">
              Reportes abertos ({reportes.total})
            </h2>
            <ResumoReporte grupo={reportes} maximoComentarios={3} />
            <Link to={`/reportes?card=${cardId}`}>Ver na tela Reportes</Link>
          </section>
        )}

        {inicial && (
          <FormularioRecomendacao
            inicial={inicial}
            aoSalvar={salvar}
            aoMudarPendencia={setPendente}
            aoErro={(texto) => setMensagem({ tipo: "erro", texto })}
          />
        )}

        <Confirmacao
          aberta={perguntarResolver}
          titulo="Marcar os reportes como resolvidos?"
          textoConfirmar="Marcar como resolvidos"
          textoProcessando="Salvando..."
          processando={resolvendo}
          perigo={false}
          aoConfirmar={resolverReportes}
          aoCancelar={() => setPerguntarResolver(false)}
        >
          <p>
            Esta recomendação tem {reportes?.total} reporte(s) aberto(s). Se a
            alteração corrigiu o problema, marque como resolvido. Se não, eles
            continuam na tela Reportes.
          </p>
        </Confirmacao>
      </main>
    </>
  );
}
