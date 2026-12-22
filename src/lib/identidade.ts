// Missão, visão e valores. Texto em src/data/identidade.json, estilo em src/styles/identidade.css.
// Devolve HTML em string para caber tanto em página Astro quanto nos fragmentos de src/data/paginas (ver avaliacoes.ts).
import d from '../data/identidade.json';

export const identidadeHtml = () => `<section class="identidade" id="missao" aria-labelledby="missao-t" data-section="missao">
  <div class="wrap">
    <h2 id="missao-t">Nossa missão</h2>
    <p class="id-missao">${d.missao}</p>
    <div class="id-grid">
      <div class="id-visao">
        <h3>Nossa visão</h3>
        <p>${d.visao}</p>
      </div>
      <div>
        <h3>Nossos valores</h3>
        <dl class="id-valores">
          ${d.valores.map((v) => `<div><dt>${v.nome}</dt><dd>${v.texto}</dd></div>`).join('\n          ')}
        </dl>
      </div>
    </div>
  </div>
</section>`;
