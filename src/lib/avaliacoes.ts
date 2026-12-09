// Avaliações do Google por unidade (Clínica e Playground SEPARADAS). Fonte: src/data/avaliacoes-google.json.
// Regras (brief SEO/GEO 09/12/2026, seção 8): só dado real, só da unidade certa, sempre com link para o Google.
// - total 0: nenhuma nota, nenhum card; só o convite (se houver) ou nada.
// - nota: a média real que o Google mostra, com 1 casa decimal; nunca arredondar para 5,0.
// - Os dados são estáticos (entram no build); não há chamada ao Google a cada visita.
import dados from '../data/avaliacoes-google.json';

export type Unidade = 'clinica' | 'playground-parque' | 'playground-grao-para';
type Avaliacao = { autor: string; nota: number; data: string; texto: string; url?: string };
type Bloco = { titulo: string; googleUrl: string; avaliarUrl: string; convite: string; schemaId: string; nota: number | null; total: number; avaliacoes: Avaliacao[] };

const blocos = dados as unknown as Record<Unidade, Bloco>;
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const virgula = (n: number) => n.toFixed(1).replace('.', ',');
const mesAno = (iso: string) => { const [a, m] = iso.split('-').map(Number); return `${MESES[m - 1]} de ${a}`; };
const ESTRELA = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z"/></svg>';
const estrelas = (n: number) => ESTRELA.repeat(Math.round(n));

export const dadosAvaliacoes = (u: Unidade) => blocos[u];
const temAvaliacoes = (b: Bloco) => b.total > 0 && b.nota != null && b.avaliacoes.length > 0;

// HTML da seção (string, para caber tanto em componente Astro quanto nos fragmentos de src/data/paginas).
export function avaliacoesHtml(u: Unidade, opts: { titulo?: string; max?: number; nivel?: 2 | 3; id?: string } = {}): string {
  const b = blocos[u];
  const titulo = opts.titulo ?? b.titulo;
  const max = opts.max ?? 3;
  const h = `h${opts.nivel ?? 2}`;
  const id = opts.id ?? `avaliacoes-google-${u}`;
  const link = b.avaliarUrl || b.googleUrl;
  if (!temAvaliacoes(b)) {
    if (!b.convite || !link) return '';
    return `<section class="avaliacoes-google" id="${id}" aria-labelledby="${id}-t" data-section="avaliacoes-google" data-unidade="${u}">
  <${h} id="${id}-t" class="ag-titulo">${esc(titulo)}</${h}>
  <p class="ag-convite"><a href="${esc(link)}" target="_blank" rel="noopener">${esc(b.convite)}</a></p>
</section>`;
  }
  const itens = [...b.avaliacoes].sort((x, y) => y.data.localeCompare(x.data)).slice(0, max).map((a) => `
    <li class="ag-item">
      <p class="ag-autor">${esc(a.autor)} · ${mesAno(a.data)}</p>
      <p class="ag-estrelas" role="img" aria-label="Avaliação ${a.nota} de 5">${estrelas(a.nota)}</p>
      <blockquote><p>${esc(a.texto)}</p></blockquote>
      <a class="ag-ver" href="${esc(a.url || b.googleUrl)}" target="_blank" rel="noopener">Ver avaliação no Google</a>
    </li>`).join('');
  return `<section class="avaliacoes-google" id="${id}" aria-labelledby="${id}-t" data-section="avaliacoes-google" data-unidade="${u}">
  <${h} id="${id}-t" class="ag-titulo">${esc(titulo)}</${h}>
  <p class="ag-resumo"><span class="ag-estrelas" role="img" aria-label="Avaliação média ${virgula(b.nota!)} de 5">${estrelas(b.nota!)}</span>
    <strong>${virgula(b.nota!)}</strong> · ${b.total} ${b.total === 1 ? 'avaliação' : 'avaliações'} no Google ·
    <a href="${esc(b.googleUrl)}" target="_blank" rel="noopener">Ver todas no Google →</a></p>
  <ul class="ag-lista">${itens}
  </ul>
</section>`;
}

// AggregateRating + Review para o nó schema.org da unidade. Vazio enquanto não houver avaliação real.
export function avaliacoesLd(u: Unidade): Record<string, unknown> {
  const b = blocos[u];
  if (!temAvaliacoes(b)) return {};
  return {
    aggregateRating: { '@type': 'AggregateRating', ratingValue: b.nota!.toFixed(1), reviewCount: String(b.total), bestRating: '5' },
    review: [...b.avaliacoes].sort((x, y) => y.data.localeCompare(x.data)).slice(0, 5).map((a) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: a.autor },
      datePublished: a.data,
      reviewRating: { '@type': 'Rating', ratingValue: String(a.nota), bestRating: '5' },
      reviewBody: a.texto,
    })),
  };
}

// Junta AggregateRating/Review no nó certo de um grafo JSON-LD (pelo @id da unidade).
export function comAvaliacoes(grafo: Record<string, any>[]): Record<string, any>[] {
  const porId = new Map((Object.keys(blocos) as Unidade[]).filter((u) => blocos[u].schemaId).map((u) => [blocos[u].schemaId, u]));
  return grafo.map((no) => (no?.['@id'] && porId.has(no['@id']) ? { ...no, ...avaliacoesLd(porId.get(no['@id'])!) } : no));
}
