import { categoryLabel } from '../assets/js/blog-categories.mjs';
import { DOMParser } from '@xmldom/xmldom';
import { existsSync } from 'node:fs';
import { capaUrl } from './capas.mjs';

export const TAGS = new Set('p h2 h3 strong em blockquote figure img figcaption a ul ol li br span'.split(' '));
export const CLASSES = new Set(['k-article__emphasis', 'k-article__separator', 'k-article__figure', 'k-article__figure--natural', 'k-article__credit']);
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export function fragment(html) {
  return new DOMParser({ errorHandler: { warning: m => { throw new Error(`HTML inválido: ${m}`); }, error: m => { throw new Error(m); }, fatalError: m => { throw new Error(m); } } })
    .parseFromString(`<root>${html.replace(/<(img|br)\b([^>]*?)(?:\/)?>/g, '<$1$2/>').replaceAll('&nbsp;', '&#160;')}</root>`, 'text/xml').documentElement;
}
function absolute(value, base) {
  const url = new URL(value, base);
  if (!['https:', 'http:'].includes(url.protocol)) throw new Error(`Feed: URL não permitida ${value}`);
  return url.href;
}
export function appHtml(html, pageUrl) {
  function render(node) {
    if (node.nodeType === 3) return escape(node.data);
    if (node.nodeType !== 1) throw new Error('Feed: comentário ou nó HTML não permitido.');
    const tag = node.nodeName;
    if (!TAGS.has(tag)) throw new Error(`Feed: tag <${tag}> fora da lista permitida em ${pageUrl}.`);
    // Marcação de capitular do site não faz parte do conteúdo/editorial do app.
    if (tag === 'span' && ['k-article__opening-mark', 'k-article__initial'].includes(node.getAttribute('class'))) return Array.from(node.childNodes).map(render).join('');
    const classes = (node.getAttribute('class') || '').split(/\s+/).filter(c => CLASSES.has(c));
    if (tag === 'span' && !classes.includes('k-article__credit')) throw new Error(`Feed: span só é permitido para crédito em ${pageUrl}.`);
    let attrs = classes.length ? ` class="${classes.join(' ')}"` : '';
    const keep = tag === 'img' ? ['src', 'alt', 'width', 'height'] : tag === 'a' ? ['href'] : [];
    for (const name of keep) if (node.hasAttribute(name)) {
      const value = ['src', 'href'].includes(name) ? absolute(node.getAttribute(name), pageUrl) : node.getAttribute(name);
      attrs += ` ${name}="${escape(value)}"`;
    }
    if (['img', 'br'].includes(tag)) return `<${tag}${attrs}>`;
    return `<${tag}${attrs}>${Array.from(node.childNodes).map(render).join('')}</${tag}>`;
  }
  return Array.from(fragment(html).childNodes).map(render).join('').trim();
}
const TAMANHOS = [480, 960, 1600];
// AVIF pesa menos que o WebP. Só entra no feed quando os três tamanhos existem.
function capas(post, tipo, base) {
  const { slug } = post;
  const caminho = size => `assets/img/blog/${slug}/capa-${size}.${tipo}`;
  if (tipo === 'avif' && !TAMANHOS.every(size => existsSync(new URL(`../${caminho(size)}`, import.meta.url)))) return null;
  return Object.fromEntries(TAMANHOS.map(size => [size, capaUrl(post, absolute(`/${caminho(size)}`, base))]));
}
export function artigosApp(posts, church, previous = '') {
  const base = church.site.url.replace(/\/$/, '');
  const artigos = posts.filter(p => p.exemplo === false && p.em_breve !== true)
    .sort((a, b) => b.data.localeCompare(a.data) || a.slug.localeCompare(b.slug)).map(p => {
      const url_site = absolute(`/blog/${p.slug}`, base);
      const avif = p.capa && capas(p, 'avif', base);
      return {
        slug: p.slug, titulo: p.titulo, subtitulo: p.subtitulo || '', resumo: p.resumo || '', categoria: categoryLabel(p),
        temas: p.temas, autor: p.autor, data: p.data, ...(p.atualizado ? { atualizado: p.atualizado } : {}), leitura: p.leitura, url_site,
        capa: p.capa ? { ...capas(p, 'webp', base), ...(avif ? { avif } : {}), legenda: p.capa_legenda || '', credito: p.capa_credito || '' } : null,
        conteudo_html: appHtml(p.html, url_site)
      };
    });
  let existing;
  try { existing = JSON.parse(previous); } catch { /* Primeira geração. */ }
  const gerado_em = existing?.versao === 1 && typeof existing.gerado_em === 'string' && JSON.stringify(existing.artigos) === JSON.stringify(artigos) ? existing.gerado_em : new Date().toISOString();
  return JSON.stringify({ versao: 1, gerado_em, artigos }, null, 2) + '\n';
}
