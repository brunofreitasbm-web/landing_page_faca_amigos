// Routing Middleware da Vercel (https://vercel.com/docs/routing-middleware).
//
// Substitui a tentativa anterior de usar `has: [{ type: "host", ... }]` em
// rewrites no vercel.json — essa condição NUNCA existiu na API da Vercel
// (o schema documentado só suporta `type: "header"` e `type: "cookie"`),
// então a regra nunca disparava e a raiz sempre caía no comportamento
// padrão (servir index.html) para qualquer host, inclusive o apex.
//
// Decisão de risco: index.html É o hub, e /playground e /circuito são páginas comuns dele
// (cleanUrls). O domínio principal não depende de lógica condicional aqui para servi-las. Só
// o host antigo playground. (redirecionamento) e os subdomínios privados (gestao., clinica.)
// precisam de regra ativa.
//
// Hub de Gestão (gestao.): além de servir /gestao, todo caminho desse host sai com
// X-Robots-Tag noindex e o /robots.txt dele é o robots-gestao.txt (Disallow: /). O try/catch
// abaixo garante que uma falha aqui nunca derrube o site principal.
import { rewrite, next } from "@vercel/functions";

// Roda em todas as rotas, menos nos arquivos estáticos pesados (assets/img/video): o host
// gestao. serve o MESMO deploy do site, então qualquer caminho dele (ex.: /playground)
// também precisa sair com noindex, senão o Google indexaria o site inteiro duplicado ali.
export const config = {
  matcher: "/((?!assets/|img/|video/|_vercel/).*)",
};

// Hub de Gestão é privado (Bruno e Isabella): nunca deve aparecer em buscadores.
const NOINDEX = { "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet, noimageindex" };

const HUB_HOST = "institutofacaamigos.com.br";
const PLAYGROUND_HOST = "playground.institutofacaamigos.com.br";
// Arquivos (llms.txt, sitemap.xml, favicon, .well-known...) passam direto em qualquer host.
const isFile = (path) => /\.[a-z0-9]+$/i.test(path) || path.startsWith("/.well-known/");

export default async function middleware(request) {
  try {
    const host = request.headers.get("host") || "";
    const url = new URL(request.url);
    const path = url.pathname;
    // Playground e Circuito moram no domínio principal (/playground e /circuito). O host antigo
    // playground. só redireciona (308) para lá, mantendo caminho e query (links, QR e anúncios antigos).
    // NUNCA remover o domínio da Vercel/DNS: sem ele esses links quebram.
    if (host === PLAYGROUND_HOST) {
      // Sitemap de transição com as URLs antigas, para o Google enxergar os redirecionamentos.
      if (path === "/sitemap.xml") return rewrite(new URL("/sitemap-playground.xml", request.url));
      if (isFile(path)) return next();
      const destino = path === "/" ? "/playground" : path;
      return Response.redirect(`https://${HUB_HOST}${destino}${url.search}`, 308);
    }
    // Hub de Gestão (privado, Bruno e Isabella) — ver gestao.html.
    if (host === "gestao.institutofacaamigos.com.br") {
      if (path === "/robots.txt") return rewrite(new URL("/robots-gestao.txt", request.url), { headers: NOINDEX });
      // Tela SEO do Hub (hub-seo.js) lê o robots.txt do site principal por aqui, na mesma origem.
      if (path === "/_seo/robots.txt") return rewrite(new URL("/robots.txt", request.url), { headers: NOINDEX });
      if (path === "/hub" || path === "/hub/" || path === "/hub.html") {
        return new Response(null, {
          status: 308,
          headers: { Location: `https://gestao.institutofacaamigos.com.br/${url.search}`, ...NOINDEX },
        });
      }
      if (path === "/") return rewrite(new URL("/gestao", request.url), { headers: NOINDEX });
      return next({ headers: NOINDEX });
    }
  } catch (_) {
    // Nunca derruba o site por causa de uma falha aqui.
  }
  return next();
}
