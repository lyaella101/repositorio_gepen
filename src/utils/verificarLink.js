// Testa se o link de uma recomendação ainda abre.
//
// Usado quando alguém reporta "o link não abre" e pelo script
// scripts/verificar_links.js. Devolve { situacao, detalhe }:
//   - "quebrado": a página não existe (404, 410), o servidor deu erro (5xx)
//                 ou o domínio não existe
//   - "ok": a página respondeu normalmente
//   - "indeterminado": não dá para saber (o site bloqueia robôs, pede login,
//                      demorou demais...)
//
// Segurança (SSRF): o servidor só acessa endereços http(s) públicos. Antes de
// cada conexão, o nome do site é resolvido e, se apontar para a rede interna
// (localhost, 10.x, 192.168.x, 169.254.x...), o acesso é recusado. A checagem
// acontece no próprio momento da conexão (opção "lookup"), então um site não
// consegue trocar de endereço entre a checagem e o acesso.
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";

const TEMPO_LIMITE_MS = 5000;
const MAXIMO_REDIRECIONAMENTOS = 3;

export class EnderecoProibido extends Error {}

// Faixas de IPv4 que não são internet pública
const FAIXAS_IPV4_PRIVADAS = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

function ipv4ParaNumero(ip) {
  return ip.split(".").reduce((total, parte) => total * 256 + Number(parte), 0);
}

function ipv4Privado(ip) {
  const numero = ipv4ParaNumero(ip);
  return FAIXAS_IPV4_PRIVADAS.some(([base, bits]) => {
    const tamanho = 2 ** (32 - bits);
    const inicio = ipv4ParaNumero(base);
    return numero >= inicio && numero < inicio + tamanho;
  });
}

export function ipPrivado(ip) {
  if (net.isIPv4(ip)) return ipv4Privado(ip);
  if (!net.isIPv6(ip)) return true;

  const minusculo = ip.toLowerCase();
  // IPv4 escrito como IPv6 (::ffff:10.0.0.1)
  const mapeado = minusculo.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapeado) return ipv4Privado(mapeado[1]);

  return (
    minusculo === "::" ||
    minusculo === "::1" ||
    minusculo.startsWith("fc") || // fc00::/7 (rede local)
    minusculo.startsWith("fd") ||
    /^fe[89ab]/.test(minusculo) || // fe80::/10 (link local)
    minusculo.startsWith("ff") // multicast
  );
}

// Substitui a resolução de nomes do Node: só deixa conectar em IP público.
function resolverSomentePublico(nome, opcoes, callback) {
  dns.lookup(nome, { ...opcoes, all: true }, (erro, enderecos) => {
    if (erro) return callback(erro);
    const proibido = enderecos.find((item) => ipPrivado(item.address));
    if (proibido) {
      return callback(new EnderecoProibido("Endereço da rede interna"));
    }
    if (opcoes.all) return callback(null, enderecos);
    callback(null, enderecos[0].address, enderecos[0].family);
  });
}

// Faz um pedido e devolve só o código de resposta e o "Location"
function pedir(url, metodo) {
  return new Promise((resolver, rejeitar) => {
    const biblioteca = url.protocol === "https:" ? https : http;
    const pedido = biblioteca.request(
      url,
      {
        method: metodo,
        lookup: resolverSomentePublico,
        timeout: TEMPO_LIMITE_MS,
        headers: {
          "User-Agent": "RepositorioGEPEN-verificador-de-links/1.0",
          Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
        },
      },
      (resposta) => {
        resposta.destroy(); // o conteúdo não interessa, só o código
        resolver({ status: resposta.statusCode, location: resposta.headers.location });
      },
    );
    pedido.on("timeout", () => pedido.destroy(new Error("TEMPO_ESGOTADO")));
    pedido.on("error", rejeitar);
    pedido.end();
  });
}

function urlPermitida(texto) {
  let url;
  try {
    url = new URL(texto);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  // IP escrito direto no link: confere aqui mesmo
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) && ipPrivado(host)) return null;
  if (host === "localhost" || host.endsWith(".localhost")) return null;
  return url;
}

function classificar(status) {
  if (status >= 200 && status < 400) return { situacao: "ok", detalhe: `HTTP ${status}` };
  if (status === 404 || status === 410 || status >= 500) {
    return { situacao: "quebrado", detalhe: `HTTP ${status}` };
  }
  // 401, 403, 429...: o site existe, mas não deixou o verificador entrar
  return { situacao: "indeterminado", detalhe: `HTTP ${status}` };
}

export async function verificarLink(endereco) {
  let url = urlPermitida(endereco);
  if (!url) return { situacao: "indeterminado", detalhe: "Endereço não verificável" };

  try {
    for (let salto = 0; salto <= MAXIMO_REDIRECIONAMENTOS; salto++) {
      let { status, location } = await pedir(url, "HEAD");
      // Alguns sites não aceitam HEAD: tenta de novo com GET
      if (status === 405 || status === 501 || status === 403) {
        ({ status, location } = await pedir(url, "GET"));
      }

      if (status >= 300 && status < 400 && location) {
        const proxima = urlPermitida(new URL(location, url).href);
        if (!proxima) {
          return { situacao: "indeterminado", detalhe: "Redireciona para endereço não verificável" };
        }
        url = proxima;
        continue;
      }
      return classificar(status);
    }
    return { situacao: "indeterminado", detalhe: "Redirecionamentos demais" };
  } catch (erro) {
    if (erro instanceof EnderecoProibido) {
      return { situacao: "indeterminado", detalhe: "Endereço não verificável" };
    }
    if (erro.code === "ENOTFOUND") return { situacao: "quebrado", detalhe: "Domínio não encontrado" };
    if (erro.code === "ECONNREFUSED") return { situacao: "quebrado", detalhe: "Conexão recusada" };
    if (erro.message === "TEMPO_ESGOTADO" || erro.code === "ETIMEDOUT") {
      return { situacao: "indeterminado", detalhe: "O site demorou demais para responder" };
    }
    if (erro.code === "EAI_AGAIN") {
      return { situacao: "indeterminado", detalhe: "Falha temporária de DNS" };
    }
    return { situacao: "indeterminado", detalhe: String(erro.code || "Erro de conexão").slice(0, 120) };
  }
}
