import { useState } from "react";
import { Link, navegar } from "../roteador.jsx";
import Confirmacao from "./Confirmacao.jsx";

// Link "Voltar" dos formulários. Com alterações não salvas, pergunta antes
// de sair; sem alterações, volta direto.
export default function VoltarComAviso({ to, pendente, children }) {
  const [perguntando, setPerguntando] = useState(false);

  function aoClicar(evento) {
    if (!pendente) return;
    evento.preventDefault();
    setPerguntando(true);
  }

  return (
    <>
      <Link to={to} onClick={aoClicar}>
        {children}
      </Link>
      <Confirmacao
        aberta={perguntando}
        titulo="Descartar alterações?"
        textoConfirmar="Descartar"
        textoCancelar="Continuar editando"
        precisaConexao={false}
        aoConfirmar={() => {
          setPerguntando(false);
          navegar(to);
        }}
        aoCancelar={() => setPerguntando(false)}
      >
        <p>
          Você fez alterações que ainda não foram salvas. Se sair agora, elas serão
          perdidas.
        </p>
      </Confirmacao>
    </>
  );
}
