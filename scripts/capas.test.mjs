import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadPosts, postPage, postsIndex, blogFeature } from './blog.mjs';
import { blogPortal } from './blog-portal.mjs';
import { artigosApp } from './artigos-app.mjs';
import { prepareAssets } from './performance.mjs';

const root = join(import.meta.dirname, '..');
const posts = await loadPosts(root);
const church = JSON.parse(readFileSync(join(root, 'dados/igreja.json')));
const verse = { texto: 'Verso', referencia: 'Livro', traducao: 'ARC' };
const optimize = await prepareAssets(root);
const urls = text => [...text.matchAll(/(?:\.\.\/|\/|assets\/)[^\s"<>]*\/(?:capa-(?:card-)?\d+\.(?:webp|avif)|og-1200x630\.jpg)(?:\?v=\d+)?/g)].map(m => m[0]);

test('as três capas aprovadas saem versionadas em todos os arquivos publicados', () => {
  for (const [slug, versao] of [['o-que-quer-dizer-deus-me-atraiu', 3], ['por-que-deus-permite-mal-no-mundo', 3], ['o-menino-que-descobriu-o-livro', 1]]) {
    const post = posts.find(p => p.slug === slug);
    assert.equal(post.capa_versao ?? 1, versao);
    assert.ok(post.capa_legenda);
    assert.equal(post.capa_credito, 'Ilustração original criada com inteligência artificial para a Igreja Kemuel.');
    for (const file of [`blog/${slug}.html`, 'blog.html', 'index.html', 'dados/posts.json', 'dados/artigos-app.json']) {
      const covers = urls(readFileSync(join(root, file), 'utf8')).filter(url => url.includes(`/${slug}/`));
      assert.ok(covers.length > 0, file);
      for (const url of covers) assert.equal(new URL(url, church.site.url).search, versao > 1 ? `?v=${versao}` : '', `${file}: ${url}`);
    }
  }
});

test('capas com e sem versão: post, SEO, portal, home, índice e feed', () => {
  for (const version of [undefined, 2, 3]) {
    const samples = posts.map(p => ({ ...p, capa_versao: version }));
    const suffix = version === undefined ? '' : `?v=${version}`;
    const htmls = samples.map(p => optimize(postPage(p, samples, church), `blog/${p.slug}.html`));
    const portal = optimize(blogPortal(samples, verse, 'assets/', church), 'blog.html');
    const home = optimize(blogFeature(samples), 'index.html');
    const index = postsIndex(samples), feed = artigosApp(samples, church);
    for (const output of [...htmls, portal, home, index, feed]) {
      const covers = urls(output);
      assert.ok(covers.length > 0);
      for (const url of covers) assert.equal(new URL(url, church.site.url).search, suffix, url);
    }
    for (const [i, p] of samples.entries()) {
      const html = htmls[i];
      assert.ok(html.includes(`og-1200x630.jpg${suffix}`));
      assert.match(html, /<source type="image\/avif"/);
      assert.ok(html.includes(`capa-1600.avif${suffix} 1600w`));
      const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
      assert.deepEqual(ld.image, [`${church.site.url}/assets/img/blog/${p.slug}/capa-1600.webp${suffix}`, `${church.site.url}/assets/img/blog/${p.slug}/og-1200x630.jpg${suffix}`]);
      assert.equal(optimize(html, `blog/${p.slug}.html`), html);
      // As figuras do corpo mantêm os endereços anteriores, sem a versão da capa.
      const body = html.match(/<div class="k-article__body">([\s\S]*?)<\/div>/)[1];
      assert.doesNotMatch(body, /\?v=/);
    }
    assert.ok(home.includes(`capa-card-1400.webp${suffix}`));
    const article = JSON.parse(feed).artigos[0];
    assert.equal(new URL(article.capa.avif[960]).search, suffix);
    // Fallback da home sem família de cards também recebe a versão.
    const fallback = blogFeature(samples.map(p => ({ ...p, cardCover: null })));
    for (const url of urls(fallback)) assert.equal(new URL(url, church.site.url).search, suffix);
  }
});

test('front matter aceita só capa_versao inteira positiva, opcional', async t => {
  const fixture = mkdtempSync(join(tmpdir(), 'kemuel-capas-versao-'));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));
  mkdirSync(join(fixture, 'conteudo/blog'), { recursive: true });
  const path = join(fixture, 'conteudo/blog/teste.md');
  const write = value => writeFileSync(path, `---\ntitulo: "Teste"\ntemas: ["fé", "amor"]\n${value === undefined ? '' : `capa_versao: ${value}\n`}---\nTexto.\n`);
  for (const value of [undefined, '1', '2']) {
    write(value);
    assert.equal((await loadPosts(fixture))[0].capa_versao, value === undefined ? undefined : Number(value));
  }
  for (const value of ['0', '-1', '1.5', '"2"', 'null', 'true', '9007199254740992']) {
    write(value);
    await assert.rejects(loadPosts(fixture), /capa_versao deve ser um inteiro positivo/);
  }
});

test('AVIF preserva query sem srcset e fallback de marca não recebe versão', () => {
  const img = '<img src="assets/img/blog/o-que-quer-dizer-deus-me-atraiu/capa-480.webp?v=7" alt="Cena">';
  const html = optimize(img, 'index.html');
  assert.ok(html.includes('srcset="assets/img/blog/o-que-quer-dizer-deus-me-atraiu/capa-480.avif?v=7"'));
  assert.equal(optimize(html, 'index.html'), html);
  const post = { ...posts[0], capa: '', og: false, capa_versao: 2 };
  assert.doesNotMatch(postPage(post, [post], church), /og-igreja-kemuel\.png\?v=/);
});
