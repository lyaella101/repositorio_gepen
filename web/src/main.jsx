import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
// Fontes hospedadas no próprio site (pacotes @fontsource), sem depender do
// Google Fonts. Cada fonte vem dividida por alfabeto: o navegador só baixa os
// pedaços que a página usa (o japonês só carrega quando há texto em japonês).
import "@fontsource/dela-gothic-one/400.css";
import "@fontsource/zen-maru-gothic/500.css";
import "@fontsource/zen-maru-gothic/700.css";
import "@fontsource/zen-maru-gothic/900.css";
import "./style.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Aplicativo instalável (PWA): o service worker só é registrado na versão
// publicada, para não guardar arquivos antigos durante o desenvolvimento.
if (import.meta.env?.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then(observarNovaVersao)
      .catch((erro) => {
        console.error("Não foi possível registrar o service worker:", erro);
      });
  });
}

// Nova versão do site: o service worker novo fica esperando e o aviso
// "Nova versão disponível" aparece (componente AvisoAtualizacao).
function observarNovaVersao(registro) {
  if (!registro) return;
  const avisar = () =>
    window.dispatchEvent(new CustomEvent("gepen:nova-versao", { detail: registro }));

  // Só existe "versão anterior" se a página já é controlada por um service worker.
  if (registro.waiting && navigator.serviceWorker.controller) avisar();

  registro.addEventListener("updatefound", () => {
    const novo = registro.installing;
    novo?.addEventListener("statechange", () => {
      if (novo.state === "installed" && navigator.serviceWorker.controller) avisar();
    });
  });

  // Quem deixa o site aberto por muito tempo também fica sabendo.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") registro.update().catch(() => {});
  });
}
