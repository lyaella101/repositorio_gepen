// Service worker do Repositório GEPEN (versão React).
//
// - Guarda no cache do navegador o aplicativo e a última lista de
//   recomendações, para o catálogo abrir sem internet.
// - Sempre tenta a rede primeiro; o cache só é usado quando a rede falha.
//   Assim, com internet, o site mostra sempre a versão mais nova.
// - Não guarda nada da área administrativa (/admin/..., login, logout, sessão).
//
// Só é registrado na versão publicada (npm run build + npm start).
// Ao mudar a lista abaixo, troque a VERSAO (ex.: "gepen-react-v2").

const VERSAO = "gepen-react-v3";

const ARQUIVOS_INICIAIS = [
  "/",
  "/manifest.webmanifest",
  "/img/logo-gepen-contorno.svg",
  "/img/app/icone-192.png",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(VERSAO).then((cache) => cache.addAll(ARQUIVOS_INICIAIS)));
  // Uma versão nova fica esperando: só entra quando a pessoa clica em
  // "Atualizar" (aviso no site), para não trocar nada no meio de um trabalho.
});

self.addEventListener("message", (evento) => {
  if (evento.data === "ativar-nova-versao") self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

function semCache(url) {
  return url.pathname.startsWith("/admin/") || url.pathname === "/login" || url.pathname === "/logout" || url.pathname === "/sessao";
}

// Os dados (JSON, como /cards) são guardados com a data em que foram salvos,
// no cabeçalho X-Gepen-Salvo-Em. A resposta que vem da rede não tem esse
// cabeçalho; a que vem do cache tem, e o catálogo avisa que é uma cópia.
// A cópia nunca é apagada por idade: só deixa de ser considerada atual.
async function guardar(cache, chave, resposta) {
  const tipo = resposta.headers.get("content-type") ?? "";
  if (!tipo.includes("application/json")) {
    await cache.put(chave, resposta);
    return;
  }
  const cabecalhos = new Headers(resposta.headers);
  cabecalhos.set("X-Gepen-Salvo-Em", new Date().toISOString());
  const corpo = await resposta.blob();
  await cache.put(
    chave,
    new Response(corpo, { status: resposta.status, statusText: resposta.statusText, headers: cabecalhos }),
  );
}

async function redePrimeiro(pedido, chave = pedido) {
  const cache = await caches.open(VERSAO);
  try {
    const resposta = await fetch(pedido);
    if (resposta.ok || resposta.type === "opaque") await guardar(cache, chave, resposta.clone());
    return resposta;
  } catch (erro) {
    const salva = await cache.match(chave);
    if (salva) return salva;
    throw erro;
  }
}

self.addEventListener("fetch", (evento) => {
  const pedido = evento.request;
  if (pedido.method !== "GET") return;
  const url = new URL(pedido.url);

  // Fontes do Google: guardadas para o visual não mudar offline.
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    evento.respondWith(redePrimeiro(pedido));
    return;
  }

  if (url.origin !== self.location.origin || semCache(url)) return;

  // Navegação (/, /painel, /contas...): todas abrem o mesmo index.html do React.
  if (pedido.mode === "navigate") {
    evento.respondWith(redePrimeiro(pedido, "/"));
    return;
  }

  // JS/CSS do build, imagens e dados públicos (/cards, /tipos...).
  evento.respondWith(redePrimeiro(pedido));
});
