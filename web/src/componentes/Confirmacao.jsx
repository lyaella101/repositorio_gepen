import { useEffect, useId, useRef } from "react";
import { useConexao } from "../hooks/useConexao.js";
import { NotaSemConexao } from "./AvisoOffline.jsx";

export default function Confirmacao({
  aberta,
  titulo,
  children,
  textoConfirmar = "Confirmar",
  textoCancelar = "Cancelar",
  textoProcessando = "Aguarde...",
  processando = false,
  aoConfirmar,
  aoCancelar,
  perigo = true, // false para ações que não apagam nada (ex.: "Resolver")
  precisaConexao = true, // false quando confirmar não fala com o servidor
}) {
  const janela = useRef(null);
  // Id próprio: uma tela pode ter mais de uma janela de confirmação.
  const idTitulo = useId();
  const online = useConexao();
  const bloqueada = precisaConexao && !online;

  useEffect(() => {
    const dialogo = janela.current;
    if (aberta && !dialogo.open) dialogo.showModal();
    if (!aberta && dialogo.open) dialogo.close();
  }, [aberta]);

  return (
    <dialog
      ref={janela}
      className="confirmacao"
      aria-labelledby={idTitulo}
      onClose={aoCancelar}
      onCancel={(evento) => {
        if (processando) evento.preventDefault();
      }}
      onClick={(evento) => {
        if (evento.target === janela.current && !processando) janela.current.close();
      }}
    >
      <h2 id={idTitulo}>{titulo}</h2>
      {children}
      {bloqueada && <NotaSemConexao />}

      <div className="confirmacao-acoes">
        <button type="button" disabled={processando} onClick={() => janela.current.close()}>
          {textoCancelar}
        </button>
        <button
          type="button"
          className={perigo ? "botao-perigo" : "botao-confirmar"}
          disabled={processando || bloqueada}
          onClick={aoConfirmar}
        >
          {processando ? textoProcessando : textoConfirmar}
        </button>
      </div>
    </dialog>
  );
}