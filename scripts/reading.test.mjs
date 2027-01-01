import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { articleOpening, bindReadingDashes, loadPosts, postPage } from './blog.mjs';
import { appHtml, fragment } from './artigos-app.mjs';

const root = join(import.meta.dirname, '..');
const read = path => readFileSync(join(root, path), 'utf8');
const script = read('assets/js/reading.js');

function environment({ stored, blocked = false, article = true } = {}) {
  class Element extends EventTarget {
    dataset = {}; hidden = true; attributes = {}; textContent = '';
    setAttribute(key, value) { this.attributes[key] = value; }
    getAttribute(key) { return this.attributes[key]; }
    focus() { document.activeElement = this; }
    contains(el) { return this === el || this.children?.includes(el); }
  }
  const toggle = new Element(), panel = new Element(), close = new Element(), status = new Element();
  toggle.setAttribute('aria-controls', 'ajustes-leitura');
  toggle.setAttribute('aria-expanded', 'false');
  const sizes = [0, 1, 2, 3].map(size => Object.assign(new Element(), { dataset: { readingSizeChoice: String(size) } }));
  const themes = ['light', 'night'].map(theme => Object.assign(new Element(), { dataset: { readingThemeChoice: theme } }));
  const settings = new Element();
  settings.children = [toggle, panel, close, ...sizes, ...themes];
  settings.querySelector = selector => ({ '[data-reading-toggle]': toggle, '[data-reading-close]': close, '[data-reading-storage-status]': status })[selector];
  settings.querySelectorAll = selector => selector.includes('size-choice') ? sizes : themes;
  const document = new EventTarget();
  document.documentElement = { dataset: {}, hasAttribute: () => article };
  document.readyState = 'loading';
  document.querySelector = selector => selector === '[data-reading-settings]' ? settings : null;
  document.getElementById = () => panel;
  let saved = stored;
  const storage = { getItem() { if (blocked) throw Error('bloqueado'); return saved; }, setItem(key, value) { assert.equal(key, 'kemuel-leitura'); if (blocked) throw Error('bloqueado'); saved = value; } };
  runInNewContext(script, { document, localStorage: storage, Event });
  const beforeInit = { ...document.documentElement.dataset };
  document.dispatchEvent(new Event('DOMContentLoaded'));
  return { document, beforeInit, toggle, panel, close, sizes, themes, status, settings, preference: () => JSON.parse(saved) };
}

test('travessão fica unido às palavras anterior e seguinte no HTML e no feed, sem alterar atributos', () => {
  const html = '<p>— Olá — <strong>mundo</strong>. —  Sim.</p><a title="— literal > aqui" href="/a">— Fim</a><p>Antes — depois; antes\t—\tdepois.</p>';
  const bound = bindReadingDashes(html);
  assert.equal(bound, '<p>—\u00a0Olá\u00a0—\u00a0<strong>mundo</strong>.\u00a0—\u00a0Sim.</p><a title="— literal > aqui" href="/a">—\u00a0Fim</a><p>Antes\u00a0—\u00a0depois; antes\u00a0—\u00a0depois.</p>');
  assert.equal(bindReadingDashes(bound), bound);
  assert.equal(fragment(bound).textContent.replaceAll('\u00a0', ' '), fragment(html).textContent.replace(/[ \t]+/g, ' '));
  assert.match(appHtml(bound, 'https://www.igrejakemuel.com.br/blog/teste'), /Olá\u00a0—\u00a0<strong>mundo/);
});

test('preferência validada é aplicada antes do DOM; tela fora do artigo permanece intacta', () => {
  const env = environment({ stored: '{"size":3,"theme":"night"}' });
  assert.deepEqual(env.beforeInit, { readingSize: '3', readingTheme: 'night' });
  const outside = environment({ stored: '{"size":3,"theme":"night"}', article: false });
  assert.deepEqual(outside.beforeInit, {});
  assert.equal(outside.settings.hidden, true);
  for (const stored of ['{', 'null', '[]', '{"size":-1,"theme":"pink"}', '{"size":4}', '{"size":"2"}']) {
    assert.deepEqual(environment({ stored }).beforeInit, { readingSize: '1', readingTheme: 'light' });
  }
});

test('capitular com aspas e travessão mantém pontuação pequena, texto e marcação de negrito', () => {
  for (const source of ['<p>“Assim começa.”</p>', '<p>—\u00a0Assim começa.</p>', '<p>—\u00a0<strong>Assim</strong> começa.</p>', '<p><strong>“Assim”</strong> começa.</p>']) {
    const html = articleOpening(source);
    assert.equal(fragment(html).textContent, fragment(source).textContent);
    assert.match(html, /class="k-article__initial">A<\/span>/);
    assert.equal(appHtml(html, 'https://www.igrejakemuel.com.br'), source);
    assert.equal(articleOpening(html), html);
    assert.equal(fragment(html).getElementsByTagName('strong').item(0)?.textContent, fragment(source).getElementsByTagName('strong').item(0)?.textContent);
  }
  for (const source of ['<p>Assim começa.</p>', '<h2>Começo</h2><p>“Assim começa.”</p>']) assert.equal(articleOpening(source), source);
});

test('quatro tamanhos diretos com seleção exclusiva, armazenamento e foco com Esc e ×', () => {
  const env = environment();
  assert.equal(env.settings.hidden, false);
  env.toggle.dispatchEvent(new Event('click'));
  assert.equal(env.panel.hidden, false);
  assert.equal(env.toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(env.document.activeElement, env.sizes[1]);
  let changes = 0;
  env.document.addEventListener('kemuel:reading-change', () => changes++);
  for (const size of [3, 0, 2, 1, 0]) {
    env.sizes[size].dispatchEvent(new Event('click'));
    assert.equal(env.document.documentElement.dataset.readingSize, String(size));
    assert.deepEqual(env.preference(), { size, theme: 'light' });
    assert.deepEqual(env.sizes.map(button => button.getAttribute('aria-pressed')), [0, 1, 2, 3].map(n => String(n === size)));
  }
  assert.equal(changes, 5);
  assert.equal(env.status.textContent, '');
  env.themes[1].dispatchEvent(new Event('click'));
  assert.deepEqual(env.preference(), { size: 0, theme: 'night' });
  assert.equal(env.themes[0].getAttribute('aria-pressed'), 'false');
  assert.equal(env.themes[1].getAttribute('aria-pressed'), 'true');
  const escape = new Event('keydown'); Object.defineProperty(escape, 'key', { value: 'Escape' });
  env.document.dispatchEvent(escape);
  assert.equal(env.panel.hidden, true);
  assert.equal(env.toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(env.document.activeElement, env.toggle);
  env.toggle.dispatchEvent(new Event('click')); env.close.dispatchEvent(new Event('click'));
  assert.equal(env.panel.hidden, true);
  assert.equal(env.document.activeElement, env.toggle);
});

test('sem armazenamento ainda permite abrir, ajustar e fechar', () => {
  const env = environment({ blocked: true });
  env.toggle.dispatchEvent(new Event('click'));
  env.sizes[2].dispatchEvent(new Event('click'));
  env.themes[1].dispatchEvent(new Event('click'));
  assert.deepEqual({ ...env.document.documentElement.dataset }, { readingSize: '2', readingTheme: 'night' });
  assert.match(env.status.textContent, /não puderam ser guardados/);
  env.close.dispatchEvent(new Event('click'));
  assert.equal(env.panel.hidden, true);
});

test('clique fora e saída por Tab fecham sem roubar o foco; preferência é restaurada', () => {
  const env = environment();
  env.toggle.dispatchEvent(new Event('click'));
  env.sizes[3].dispatchEvent(new Event('click'));
  env.themes[1].dispatchEvent(new Event('click'));
  const outside = {};
  env.document.activeElement = outside;
  const focusout = new Event('focusout');
  Object.defineProperty(focusout, 'relatedTarget', { value: outside });
  env.settings.dispatchEvent(focusout);
  assert.equal(env.panel.hidden, true);
  assert.equal(env.document.activeElement, outside);
  env.toggle.dispatchEvent(new Event('click'));
  env.document.activeElement = outside;
  env.document.dispatchEvent(new Event('click'));
  assert.equal(env.panel.hidden, true);
  assert.equal(env.document.activeElement, outside);
  const restored = environment({ stored: JSON.stringify(env.preference()) });
  assert.deepEqual(restored.beforeInit, { readingSize: '3', readingTheme: 'night' });
  restored.toggle.dispatchEvent(new Event('click'));
  assert.equal(restored.document.activeElement, restored.sizes[3]);
});

test('escala proporcional e paleta noturna do app mantêm contraste AA', () => {
  const tokens = read('assets/css/tokens.css');
  for (const [size, expression] of [[0, 'calc(var(--article-size) * .875)'], [1, 'var(--article-size)'], [2, 'calc(var(--article-size) * 1.125)'], [3, 'calc(var(--article-size) * 1.25)']]) {
    assert.ok(tokens.includes(`--reading-size-${size}: ${expression};`));
  }
  const colors = { paper: '#191b20', text: '#f1eee7', muted: '#c2beb6', rule: '#8d9099', accent: '#ff9da4', selection: '#383c48' };
  for (const [name, color] of Object.entries(colors)) assert.ok(tokens.includes(`--reading-night-${name}: ${color};`));
  const luminance = hex => hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);
  for (const background of [colors.paper, colors.selection]) {
    for (const foreground of [colors.text, colors.muted, colors.accent]) assert.ok(contrast(foreground, background) >= 4.5, `${foreground}/${background}`);
    assert.ok(contrast(colors.rule, background) >= 3);
  }
});

test('artigos incluem controles ocultos e script local antes do CSS sem afrouxar CSP', async () => {
  const posts = await loadPosts(root), church = JSON.parse(read('dados/igreja.json'));
  for (const post of posts.filter(p => !p.em_breve)) {
    const html = postPage(post, posts, church);
    assert.match(html, /<html lang="pt-BR" data-reading-page>/);
    assert.match(html, /data-reading-settings hidden/);
    assert.ok(html.indexOf('assets/js/reading.js') < html.indexOf('rel="stylesheet"'));
    assert.match(html, /script-src 'self';/);
    assert.doesNotMatch(html, /unsafe-inline/);
    assert.equal((html.match(/aria-pressed="true"/g) || []).length, 2);
    const controls = fragment((html.match(/<button\b[^>]*data-reading-size-choice[^>]*>A<\/button>/g) || []).join('')).getElementsByTagName('button');
    const sizes = Array.from(controls).filter(b => b.hasAttribute('data-reading-size-choice'));
    assert.deepEqual(sizes.map(b => b.getAttribute('aria-label')), ['Menor', 'Padrão', 'Maior', 'Máximo']);
    assert.ok(sizes.every(b => b.textContent === 'A'));
    assert.match(html, /<div class="k-article__meta-row">\s*<p class="k-article__byline">/);
    assert.match(html, /data-reading-close aria-label="Fechar ajustes de leitura">×<\/button>/);
    assert.doesNotMatch(html, /data-reading-size-change|data-reading-size-status|>Fechar ajustes</);
    const body = html.match(/<div class="k-article__body">([\s\S]*?)<\/div>/)[1];
    assert.doesNotMatch(body, /— /);
    assert.match(appHtml(body, church.site.url), /./);
  }
  const headers = JSON.parse(read('vercel.json')).headers;
  assert.ok(headers.some(rule => rule.source.includes('ui|blog-search|reading')));
});

test('partial compartilhado preserva o cabeçalho transparente da home e isola o comportamento de leitura', () => {
  assert.match(read('index.html'), /<header class="k-header k-header--over" data-reading-header>/);
  for (const file of ['index.html', 'blog.html', 'materiais.html', 'contribua.html', 'discipulado.html', '404.html']) {
    const html = read(file);
    assert.doesNotMatch(html, /<html[^>]*data-reading-page/);
    assert.doesNotMatch(html, /src="[^"]*reading[.\da-f]*\.min\.js"/);
  }
  assert.match(read('partials/header-blog.html'), /k-reading-logo--night[^>]*logo-horizontal-claro.svg/);
});
