import { useEffect, useState } from "react";

// Convite para instalar o app (PWA), mostrado no catálogo.
// - Android e computador (Chrome, Edge): o navegador avisa que o site pode ser
//   instalado (evento "beforeinstallprompt") e o botão "Instalar" abre a
//   janela oficial de instalação.
// - iPhone e iPad: o Safari não tem esse evento, então o convite explica o
//   caminho: Compartilhar > Adicionar à Tela de Início.
// Não aparece para quem já está usando o app instalado. "Agora não" esconde
// o convite por 30 dias (guardado só neste aparelho).

const CHAVE = "gepen:convite-instalar";
const ESPERA_MS = 30 * 24 * 60 * 60 * 1000;

function jaInstalado() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function ehIos() {
  const ua = window.navigator.userAgent;
  // iPadOS se apresenta como Mac, mas tem tela de toque.
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

function dispensadoRecentemente() {
  try {
    const quando = Number(localStorage.getItem(CHAVE));
    return quando > 0 && Date.now() - quando < ESPERA_MS;
  } catch {
    return false;
  }
}

function lembrarDispensa() {
  try {
    localStorage.setItem(CHAVE, String(Date.now()));
  } catch {
    // Sem armazenamento (ex.: navegação privada): só esconde nesta visita.
  }
}

export default function ConviteInstalar() {
  // "android": tem o evento de instalação; "ios": mostra o passo a passo.
  const [modo, setModo] = useState(null);
  const [eventoInstalacao, setEventoInstalacao] = useState(null);

  useEffect(() => {
    if (jaInstalado() || dispensadoRecentemente()) return undefined;

    if (ehIos()) {
      setModo("ios");
      return undefined;
    }

    function aoPoderInstalar(evento) {
      // Troca a barrinha automática do navegador por este convite.
      evento.preventDefault();
      setEventoInstalacao(evento);
      setModo("android");
    }
    function aoInstalar() {
      setModo(null);
      setEventoInstalacao(null);
    }

    window.addEventListener("beforeinstallprompt", aoPoderInstalar);
    window.addEventListener("appinstalled", aoInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", aoPoderInstalar);
      window.removeEventListener("appinstalled", aoInstalar);
    };
  }, []);

  if (!modo) return null;

  function agoraNao() {
    lembrarDispensa();
    setModo(null);
  }

  async function instalar() {
    if (!eventoInstalacao) return;
    eventoInstalacao.prompt();
    const { outcome } = await eventoInstalacao.userChoice;
    // O evento só pode ser usado uma vez. Se a pessoa recusou na janela do
    // navegador, vale como "Agora não".
    if (outcome !== "accepted") lembrarDispensa();
    setEventoInstalacao(null);
    setModo(null);
  }

  return (
    <section className="convite-instalar" aria-labelledby="convite_instalar_titulo">
      <span className="convite-instalar-icone" aria-hidden="true"></span>
      <div className="convite-instalar-texto">
        <h2 id="convite_instalar_titulo">Instale o Repositório GEPEN</h2>
        {modo === "android" ? (
          <p>Abra o catálogo direto da tela inicial, inclusive sem internet.</p>
        ) : (
          <p>
            No Safari, toque em <strong>Compartilhar</strong>{" "}
            <span className="convite-instalar-compartilhar" aria-hidden="true"></span> e depois em{" "}
            <strong>Adicionar à Tela de Início</strong>.
          </p>
        )}
      </div>
      <div className="convite-instalar-acoes">
        {modo === "android" ? (
          <>
            <button type="button" className="botao-fantasma" onClick={agoraNao}>
              Agora não
            </button>
            <button type="button" className="botao-confirmar botao-instalar" onClick={instalar}>
              Instalar
            </button>
          </>
        ) : (
          <button type="button" className="botao-fantasma" onClick={agoraNao}>
            Entendi
          </button>
        )}
      </div>
    </section>
  );
}
