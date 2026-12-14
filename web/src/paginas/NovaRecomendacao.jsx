import { useState } from "react";
import { requisitar, SemConexao } from "../api.js";
import Cabecalho from "../componentes/Cabecalho.jsx";
import FormularioRecomendacao from "../componentes/FormularioRecomendacao.jsx";
import Mensagem from "../componentes/Mensagem.jsx";
import VoltarComAviso from "../componentes/VoltarComAviso.jsx";
import { useSessao } from "../hooks/useSessao.js";
import { useTitulo } from "../hooks/useTitulo.js";
import { Link } from "../roteador.jsx";

export default function NovaRecomendacao() {
  useTitulo("Nova recomendação");
  useSessao();
  const [mensagem, setMensagem] = useState(null);
  const [pendente, setPendente] = useState(false);

  async function salvar(dados) {
    setMensagem(null);
    try {
      const {
        ok,
        status,
        dados: resposta,
      } = await requisitar("/admin/cards", { metodo: "POST", corpo: dados });
      if (status === 401) return false;
      if (ok) {
        setMensagem({ tipo: "sucesso", texto: resposta.message });
        return true;
      }
      setMensagem({
        tipo: "erro",
        texto: resposta?.error ?? "Não foi possível salvar.",
      });
    } catch (e) {
      setMensagem({
        tipo: "erro",
        texto: e instanceof SemConexao ? e.message : "Erro ao salvar.",
      });
    }
    return false;
  }

  return (
    <>
      <Cabecalho area="admin" />
      <main>
        <VoltarComAviso to="/painel" pendente={pendente}>
          Voltar
        </VoltarComAviso>
        <h1>Nova recomendação</h1>
        <p>* campos obrigatórios</p>

        <Mensagem mensagem={mensagem} />

        {mensagem?.tipo === "sucesso" && (
          <p className="acoes-pos-salvar">
            <Link to="/">Ver no catálogo</Link>
            <Link to="/painel">Voltar ao painel</Link>
          </p>
        )}

        <FormularioRecomendacao
          aoSalvar={salvar}
          aoMudarPendencia={setPendente}
          aoErro={(texto) => setMensagem({ tipo: "erro", texto })}
        />
      </main>
    </>
  );
}
