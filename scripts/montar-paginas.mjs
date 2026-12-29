// Aplica partials/ nas páginas .html da raiz e os blocos comuns no manual.
// Rodar antes do commit: node scripts/montar-paginas.mjs
// O resultado é HTML estático; a Vercel não executa este script.
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadData, fillData, fillHead, jsonLd, pageUrl } from './dados-igreja.mjs';
import { loadPosts, postPage, postsIndex, blogFeature } from './blog.mjs';
import { artigosApp } from './artigos-app.mjs';
import { loadVideos, videoSlot, testimonials, closingBackground } from './videos.mjs';
import { loadMaterials, materialsHome, materialsPage, discipleshipDownload, discipleshipMaterial } from './materiais.mjs';
import { turmaNotice, turmaHighlight, turmaOrientation } from './turma.mjs';
import { blogPortal } from './blog-portal.mjs';
import { loadGoals, giveSections } from './contribua.mjs';
import { searchIndex } from './busca.mjs';
import { prepareAssets } from './performance.mjs';
import { loadAuthors, authorCard } from './autores.mjs';
import { generatePix } from './gerar-pix.mjs';
import { generateAppQr } from './gerar-app-qr.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// Falha antes de escrever o site se o destino aprovado do PIX for alterado.
try {
  execFileSync(process.execPath, ['--test', join(root, 'scripts/pix.test.mjs')], { stdio: 'pipe' });
} catch (error) {
  console.error(error.stdout?.toString());
  throw error;
}
await generatePix(root);
await generateAppQr(root);
const optimizeDelivery = await prepareAssets(root);
const read = file => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const partial = name => read(join(root, 'partials', name)).trimEnd();
// Endereço, horários e dados da igreja vêm só de dados/igreja.json.
const church = loadData(root);

function header(page) {
  if (page === 'blog' && church.blog?.independente) return partial('header-blog.html');
  let html = partial('header.html');
  html = html.replace(/^[ \t]*<!-- turma-aviso -->\n/m, page === 'index' && church.turma?.aberta === true ? `    ${turmaNotice(church)}\n` : '');
  // Item ativo: o endereço limpo do menu é o nome do arquivo.
  html = html.replaceAll(`<a href="/${page}">`, `<a href="/${page}" aria-current="page">`);
  // Variante transparente e âncora local só na página principal.
  if (page === 'index') html = html.replace('<header class="k-header">', '<header class="k-header k-header--over">').replaceAll('href="/#visite"', 'href="#visite"');
  return html;
}

// A 404 é servida em qualquer profundidade; as demais ficam na raiz e abrem também por file://.
const icons = page => page === '404' ? partial('head-icons.html').replaceAll('"assets/', '"/assets/') : partial('head-icons.html');

function apply(html, block, content, file) {
  const pattern = new RegExp(`(<!-- ${block}:start -->\\n)[\\s\\S]*?(\\n?[ \\t]*<!-- ${block}:end -->)`);
  if (!pattern.test(html)) throw new Error(`${file}: marcadores de ${block} não encontrados`);
  return html.replace(pattern, (_, start, end) => start + content + end);
}

// Mantém no HTML só os símbolos usados, incluindo o ícone de fechar trocado por ui.js.
// O filtro SVG da água pertence à hero e não faz parte deste sprite de ícones.
function symbols(html, file) {
  const sprite = partial('svg-symbols.html');
  const required = new Set([...html.matchAll(/<use\b[^>]*\bhref="#([^"]+)"/g)].map(match => match[1]));
  if (html.includes('data-menu-label')) required.add('k-close');
  const available = new Set([...sprite.matchAll(/<symbol id="([^"]+)"/g)].map(match => match[1]));
  for (const id of required) {
    if (!available.has(id)) throw new Error(`${file}: símbolo ${id} não encontrado no partial`);
  }
  return sprite.replace(/^[ \t]*<symbol id="([^"]+)"[^\n]+<\/symbol>\n?/gm,
    (symbol, id) => required.has(id) ? symbol : '');
}

function shared(html, file) {
  if (html.includes('<!-- apostila-topo:start -->')) html = apply(html, 'apostila-topo', discipleshipMaterial(materials), file);
  if (html.includes('<!-- turma-destaque:start -->')) html = apply(html, 'turma-destaque', turmaHighlight(church), file);
  if (html.includes('<!-- turma-aviso-demo:start -->')) html = apply(html, 'turma-aviso-demo', turmaNotice(church, true), file);
  if (html.includes('<!-- turma-destaque-demo:start -->')) html = apply(html, 'turma-destaque-demo', turmaHighlight(church, '', 'demo-participar'), file);
  html = html.replace(/(<span data-turma-orientacao>)[\s\S]*?(<\/span>)/g, (_, start, end) => start + turmaOrientation(church) + end);
  if (html.includes('<!-- author-demo:start -->')) html = apply(html, 'author-demo', authorCard(authors['alisson-segecs']), file);
  if (html.includes('<!-- blog-navigation-demo:start -->')) html = apply(html, 'blog-navigation-demo', partial('header-blog.html').replace('k-header--blog', 'k-header--blog k-header--demo').replaceAll('menu-blog', 'menu-blog-demo') + '\n' + partial('footer-blog.html'), file);
  // Vídeos do discipulado: dados/videos.json; sem youtube_id, player de exemplo sem requisições externas.
  const video = videos.discipulado || {};
  if (html.includes('<!-- video-explicacao:start -->')) html = apply(html, 'video-explicacao', videoSlot(video.explicacao, 'explicacao'), file);
  if (html.includes('<!-- video-depoimentos:start -->')) html = apply(html, 'video-depoimentos', testimonials(video.depoimentos), file);
  if (html.includes('<!-- video-fundo:start -->')) html = apply(html, 'video-fundo', closingBackground(video.fundo_batismo), file);
  if (html.includes('<!-- give-section:start -->')) html = apply(html, 'give-section', giveSections(goals, church, file.startsWith('assets/') ? '' : 'assets/', file.startsWith('assets/') ? 'demo-give' : 'contribua', file === 'contribua.html' ? 1 : 2), file);
  if (html.includes('<!-- blog-portal:start -->')) html = apply(html, 'blog-portal', blogPortal(posts, verse, file.startsWith('assets/') ? '' : 'assets/', church), file);
  if (html.includes('<!-- materiais-catalogo:start -->')) html = apply(html, 'materiais-catalogo', materialsPage(materials, '', 2, 'demo-materiais'), file);
  if (html.includes('<!-- apostila-download:start -->')) html = apply(html, 'apostila-download', discipleshipDownload(materials, file.startsWith('assets/') ? '' : 'assets/'), file);
  if (html.includes('<!-- materiais-home:start -->')) html = apply(html, 'materiais-home', materialsHome(materials), file);
  if (html.includes('<!-- materiais-pagina:start -->')) html = apply(html, 'materiais-pagina', materialsPage(materials), file);
  // Dobra de blog gerada a partir dos posts; no manual, os caminhos partem de assets/.
  if (html.includes('<!-- blog-destaque:start -->')) html = apply(html, 'blog-destaque', file.startsWith('assets/') ? blogFeature(posts, '', 'demo-blog') : blogFeature(posts), file);
  // Visita: livro, cultos e mapa têm fonte única no partial.
  if (html.includes('<!-- bible-visit:start -->')) html = apply(html, 'bible-visit', partial('bible-visit.html'), file);
  // Convite estático para o app: uma fonte na home e no catálogo.
  if (html.includes('<!-- app-convite:start -->')) {
    const app = partial('app-convite.html');
    html = apply(html, 'app-convite', file.startsWith('assets/') ? app.replaceAll('src="assets/', 'src="').replaceAll('id="app', 'id="demo-app').replaceAll('aria-labelledby="app-', 'aria-labelledby="demo-app-') : app, file);
  }
  // História: o manual e a home compartilham o painel e os capítulos.
  if (html.includes('<!-- timeline:start -->')) html = apply(html, 'timeline', partial('timeline.html'), file);
  // As cenas têm fonte única; templates inertes evitam montar SVGs fora da dobra.
  if (html.includes('<!-- story-scenes:start -->')) html = apply(html, 'story-scenes', partial('story-scenes.html'), file);
  html = apply(html, 'symbols', symbols(html, file), file);
  // Posts não têm o botão flutuante: o bloco só entra onde houver marcador.
  if (html.includes('<!-- whatsapp:start -->')) html = apply(html, 'whatsapp', partial('whatsapp.html'), file);
  // Sem número oficial, o botão não aparece no site; o manual mantém o exemplo.
  if (!file.startsWith('assets/') && church.contato.whatsapp.exemplo) html = html.replace(/<!-- whatsapp:start -->[\s\S]*?<!-- whatsapp:end -->/, '<!-- whatsapp:start -->\n<!-- whatsapp:end -->');
  html = apply(html, 'toast', partial('toast.html'), file);
  return fillData(html, church, file);
}

const posts = await loadPosts(root);
const authors = loadAuthors(root);
const videos = loadVideos(root);
const materials = loadMaterials(root);
const verse = JSON.parse(read(join(root, 'dados', 'versiculos.json'))).blog;
const goals = loadGoals(root);
const pages = readdirSync(root).filter(file => file.endsWith('.html'));
const outputs = [];
for (const file of pages) {
  const page = file.replace(/\.html$/, '');
  const before = read(join(root, file));
  let html = apply(before, 'icons', icons(page), file);
  html = apply(html, 'header', header(page), file);
  html = apply(html, 'footer', partial(page === 'blog' && church.blog?.independente ? 'footer-blog.html' : 'footer.html'), file);
  html = fillHead(html, church, page, file);
  if (html.includes('<!-- jsonld:start -->')) html = apply(html, 'jsonld', jsonLd(church), file);
  outputs.push({ file, before, html: shared(html, file) });
}
// O manual tem navegação própria; compartilha apenas ícones, WhatsApp e toast.
const manual = 'assets/design_system.html';
const before = read(join(root, manual));
outputs.push({ file: manual, before, html: shared(before, manual) });

// Posts: conteudo/blog/*.md → blog/[slug].html, com os mesmos partials; ícones com caminho ../ por estarem numa pasta.
for (const post of posts.filter(post => post.em_breve !== true)) {
  const file = `blog/${post.slug}.html`;
  const before = existsSync(join(root, file)) ? read(join(root, file)) : '';
  let html = apply(postPage(post, posts, church, authors), 'icons', partial('head-icons.html').replaceAll('"assets/', '"../assets/'), file);
  html = apply(html, 'header', header('blog'), file);
  html = apply(html, 'footer', partial(church.blog?.independente ? 'footer-blog.html' : 'footer.html'), file);
  outputs.push({ file, before, html: shared(html, file) });
}
const index = 'dados/posts.json';
outputs.push({ file: index, before: existsSync(join(root, index)) ? read(join(root, index)) : '', html: postsIndex(posts) });
const searchFile = 'dados/busca.json';
outputs.push({ file: searchFile, before: existsSync(join(root, searchFile)) ? read(join(root, searchFile)) : '', html: searchIndex(posts) });
const appFile = 'dados/artigos-app.json';
const appBefore = existsSync(join(root, appFile)) ? read(join(root, appFile)) : '';
outputs.push({ file: appFile, before: appBefore, html: artigosApp(posts, church, appBefore) });
mkdirSync(join(root, 'blog'), { recursive: true });
for (const output of outputs) {
  if (output.file.endsWith('.html')) output.html = optimizeDelivery(output.html, output.file).replace(/^[ \t]+$/gm, '');
}

// robots.txt libera tudo: quem esconde página é o meta robots (o Google precisa ler a página para ver o noindex).
outputs.push({ file: 'robots.txt', before: existsSync(join(root, 'robots.txt')) ? read(join(root, 'robots.txt')) : '', html: `User-agent: *\nAllow: /\n\nSitemap: ${church.site.url}/sitemap.xml\n` });
// lastmod: data do último commit da página; se o build mudou a página, a data de hoje (em Fortaleza).
const today = new Intl.DateTimeFormat('en-CA', { timeZone: church.fuso || 'America/Fortaleza' }).format(new Date());
const git = args => { try { return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };
const lastmod = ({ file, html }) => git(['show', `HEAD:${file}`]).replace(/\r\n/g, '\n') === html ? git(['log', '-1', '--format=%cs', '--', file]).trim() || today : today;
const listed = outputs.filter(o => /^[^/]+\.html$/.test(o.file) && o.file !== '404.html' && (o.file === 'blog.html' ? (church.blog?.indexar ?? church.site.indexar) : church.site.indexar))
  .sort((a, b) => Number(b.file === 'index.html') - Number(a.file === 'index.html'))
  .map(o => ({ loc: pageUrl(church, o.file.replace(/\.html$/, '')), lastmod: lastmod(o) }))
  .concat(posts.filter(post => (church.blog?.indexar ?? church.site.indexar) && post.em_breve !== true && post.exemplo !== true).map(post => ({ loc: `${church.site.url}${post.url}`, lastmod: post.atualizado || post.data })));
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.map(u => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod></url>`).join('\n')}\n</urlset>\n`;
outputs.push({ file: 'sitemap.xml', before: existsSync(join(root, 'sitemap.xml')) ? read(join(root, 'sitemap.xml')) : '', html: sitemap });

// Valida todos os marcadores antes de escrever qualquer página.
for (const { file, before, html } of outputs) {
  if (html !== before) writeFileSync(join(root, file), html);
  console.log(`${html === before ? 'igual   ' : 'alterada'} ${file}`);
}
