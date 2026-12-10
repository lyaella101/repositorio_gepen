export function semAcentos(texto) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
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
