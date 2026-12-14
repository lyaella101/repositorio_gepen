export function semAcentos(texto) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

// ---------- Busca ----------
// A busca procura em título, descrição, tags, categoria, tipo, nível, idioma e
// observações. Cada palavra digitada precisa aparecer em algum desses campos
// (não precisam estar juntas): "saudações n5" acha os cards com a tag
// Saudações e o nível N5. Acentos e maiúsculas não importam, e o singular
// acha o plural (e vice-versa) nos casos comuns: "saudação" acha "Saudações".

// Reduz a palavra a uma forma comum ao singular e ao plural.
// Palavras de até 3 letras ficam como estão ("as", "n5", "app").
function radical(palavra) {
  if (palavra.length <= 3) return palavra;
  return palavra
    .replace(/(oes|aes)$/, "ao") // saudações, pães → saudação, pão
    .replace(/ais$/, "al") // gerais → geral
    .replace(/eis$/, "el") // níveis → nível
    .replace(/ns$/, "m") // imagens → imagem
    .replace(/(r|z)es$/, "$1") // professores, vozes → professor, voz
    .replace(/s$/, ""); // frases → frase
}

export function normalizarBusca(texto) {
  return semAcentos(texto ?? "")
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .map(radical);
}

// Texto pesquisável de cada card, calculado uma vez por card.
const textoDoCard = new WeakMap();

function textoPesquisavel(card) {
  if (!textoDoCard.has(card)) {
    const campos = [
      card.titulo,
      card.descricao,
      card.categoria,
      card.tipo,
      card.nivel,
      card.idioma,
      card.observacoes,
      ...(card.tags ?? []).map((tag) => tag.nome),
    ];
    textoDoCard.set(card, ` ${normalizarBusca(campos.join(" ")).join(" ")} `);
  }
  return textoDoCard.get(card);
}

// true se o card tem todas as palavras da busca (busca vazia: todos).
export function cardCombinaComBusca(card, termos) {
  if (termos.length === 0) return true;
  const texto = textoPesquisavel(card);
  return termos.every((termo) => texto.includes(termo));
}

// ---------- Níveis nos filtros ----------
// "Todos os Níveis" é um nível das recomendações (o material serve para
// qualquer nível) e fica ao lado do "Todos" dos filtros, que quer dizer "sem
// filtro". Só nos filtros, o nome ganha uma explicação para não confundir.
// O banco e o formulário de cadastro continuam com o nome original.
export function niveisDoFiltro(niveis) {
  return niveis.map((nivel) =>
    semAcentos(nivel.nome).trim() === "todos os niveis"
      ? { ...nivel, nome: `${nivel.nome} (para qualquer nível)` }
      : nivel,
  );
}

export function formatarData(data) {
  return new Date(data).toLocaleDateString("pt-BR");
}

export function classificacao(card) {
  return `${card.tipo} · ${card.categoria} · ${card.nivel}`;
}

export function nomesDasTags(card) {
  return card.tags.map((tag) => tag.nome).join(", ");
}

export const IDIOMAS = ["Japonês", "Português", "Inglês", "Outro"];

// Aspectos que dá para reportar numa recomendação.
// "sugestao" diz que tipo de valor correto a pessoa pode sugerir.
export const ASPECTOS_REPORTE = [
  { aspecto: "link", rotulo: "Link", descricao: "Não abre ou leva a outro conteúdo", sugestao: "url" },
  { aspecto: "tipo", rotulo: "Tipo de material", sugestao: "tipo" },
  { aspecto: "categoria", rotulo: "Categoria", sugestao: "categoria" },
  { aspecto: "tags", rotulo: "Tags", sugestao: "tags" },
  { aspecto: "nivel", rotulo: "Nível de aprendizado", sugestao: "nivel" },
  { aspecto: "idioma", rotulo: "Idioma do material", sugestao: "idioma" },
  { aspecto: "texto", rotulo: "Título ou descrição", descricao: "Conte no comentário o que está errado" },
  { aspecto: "inadequado", rotulo: "Conteúdo inadequado ou ofensivo" },
  { aspecto: "outro", rotulo: "Outro problema", descricao: "Conte no comentário qual é o problema" },
];

export function rotuloDoAspecto(aspecto) {
  return ASPECTOS_REPORTE.find((item) => item.aspecto === aspecto)?.rotulo ?? aspecto;
}

// Lembra, neste aparelho, das recomendações já reportadas nas últimas 24 horas.
// É só conforto (evita reportar duas vezes sem querer); a proteção de verdade
// fica no servidor. O armazenamento do navegador pode não existir ou falhar.
const CHAVE_REPORTADOS = "gepen:reportados";
const UM_DIA_MS = 24 * 60 * 60 * 1000;

function lerReportados() {
  try {
    const salvos = JSON.parse(localStorage.getItem(CHAVE_REPORTADOS) || "{}");
    const agora = Date.now();
    return Object.fromEntries(
      Object.entries(salvos).filter(([, quando]) => agora - quando < UM_DIA_MS),
    );
  } catch {
    return {};
  }
}

export function jaReportou(cardId) {
  return Boolean(lerReportados()[cardId]);
}

export function marcarReportado(cardId) {
  try {
    const salvos = lerReportados();
    salvos[cardId] = Date.now();
    localStorage.setItem(CHAVE_REPORTADOS, JSON.stringify(salvos));
  } catch {
    // sem armazenamento: tudo bem, o servidor ignora repetidos
  }
}
