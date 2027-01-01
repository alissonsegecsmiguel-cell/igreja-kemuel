import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadPosts } from './blog.mjs';
import { artigosApp, appHtml, fragment, CLASSES, TAGS } from './artigos-app.mjs';
const root = join(import.meta.dirname, '..'), church = JSON.parse(readFileSync(join(root, 'dados/igreja.json')));
const posts = await loadPosts(root);
const feed = JSON.parse(readFileSync(join(root, 'dados/artigos-app.json')));
const plain = html => fragment(html).textContent.replace(/\s+/g, ' ').trim();
test('feed publicado: artigos reais em ordem, URLs absolutas e corpo igual ao site', () => {
  assert.equal(feed.versao, 1);
  assert.ok(Number.isFinite(Date.parse(feed.gerado_em)));
  assert.deepEqual(feed.artigos.map(a => a.slug), posts.filter(p => p.exemplo === false && p.em_breve !== true).map(p => p.slug));
  for (const a of feed.artigos) {
    assert.equal(a.url_site, `https://www.igrejakemuel.com.br/blog/${a.slug}`);
    assert.equal(typeof a.leitura, 'number');
    assert.ok(a.leitura > 0);
    if (a.capa) for (const size of [480, 960, 1600]) {
      const version = posts.find(p => p.slug === a.slug).capa_versao;
      assert.equal(a.capa[size], `https://www.igrejakemuel.com.br/assets/img/blog/${a.slug}/capa-${size}.webp${version === undefined ? '' : `?v=${version}`}`);
      assert.ok(existsSync(join(root, new URL(a.capa[size]).pathname)));
      if (a.capa.avif) {
        assert.equal(a.capa.avif[size], a.capa[size].replace('.webp', '.avif'));
        assert.ok(existsSync(join(root, new URL(a.capa.avif[size]).pathname)));
      }
    }
    const html = readFileSync(join(root, 'blog', `${a.slug}.html`), 'utf8');
    const body = html.match(/<div class="k-article__body">([\s\S]*?)<\/div>/)[1].trim();
    assert.equal(plain(a.conteudo_html), plain(body));
    assert.equal(a.conteudo_html, appHtml(body, a.url_site));
    for (const node of Array.from(fragment(a.conteudo_html).getElementsByTagName('*'))) {
      assert.ok(TAGS.has(node.nodeName));
      for (const cls of (node.getAttribute('class') || '').split(/\s+/).filter(Boolean)) assert.ok(CLASSES.has(cls));
      for (const attr of ['src', 'href']) if (node.hasAttribute(attr)) assert.match(node.getAttribute(attr), /^https?:\/\//);
    }
  }
});
test('feed exclui exemplos, em breve e posts sem exemplo:false; preserva timestamp', () => {
  const p = posts[0];
  const mixed = [{ ...p, slug: 'exemplo', exemplo: true }, { ...p, slug: 'futuro', em_breve: true }, { ...p, slug: 'indefinido', exemplo: undefined }, p];
  const first = artigosApp(mixed, church);
  assert.deepEqual(JSON.parse(first).artigos.map(p => p.slug), [p.slug]);
  const previous = JSON.stringify({ ...JSON.parse(first), gerado_em: '2000-01-01T00:00:00.000Z' });
  assert.equal(JSON.parse(artigosApp(mixed, church, previous)).gerado_em, '2000-01-01T00:00:00.000Z');
  assert.notEqual(JSON.parse(artigosApp([{ ...p, titulo: 'Mudou' }], church, previous)).gerado_em, '2000-01-01T00:00:00.000Z');
});
test('feed falha claramente em tags não permitidas e spans fora de créditos', () => {
  for (const html of ['<script>x</script>', '<div>x</div>', '<table><tr><td>x</td></tr></table>', '<span>x</span>']) assert.throws(() => appHtml(html, church.site.url), /Feed:/);
  assert.equal(appHtml('<p class="estranha"><strong class="k-article__emphasis outra">A</strong><br><a href="/blog">B</a></p>', church.site.url), '<p><strong class="k-article__emphasis">A</strong><br><a href="https://www.igrejakemuel.com.br/blog">B</a></p>');
});
