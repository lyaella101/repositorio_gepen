import { useEffect, useState } from "react";

// Aviso "Nova versão disponível" (componente "Aviso com ação · Atualização"
// do protótipo). A versão nova só entra quando a pessoa clica em "Atualizar".
export default function AvisoAtualizacao() {
  const [registro, setRegistro] = useState(null);

  useEffect(() => {
    const aoTerNovaVersao = (evento) => setRegistro(evento.detail);
    window.addEventListener("gepen:nova-versao", aoTerNovaVersao);
    return () => window.removeEventListener("gepen:nova-versao", aoTerNovaVersao);
  }, []);

  if (!registro) return null;

  function atualizar() {
    // Quando o service worker novo assumir, a página recarrega uma vez.
    // (Só depois do clique: na primeira visita não há nada para recarregar.)
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => window.location.reload(),
      { once: true },
    );
    registro.waiting?.postMessage("ativar-nova-versao");
  }

  return (
    <div className="aviso-atualizacao" role="status">
      <span className="aviso-atualizacao-icone" aria-hidden="true"></span>
      <p>Nova versão disponível.</p>
      <button type="button" onClick={atualizar}>
        Atualizar
      </button>
    </div>
  );
}
