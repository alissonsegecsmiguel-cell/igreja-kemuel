import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { turmaNotice, turmaHighlight, turmaOrientation, closedOrientation } from './turma.mjs';
import { discipleshipMaterial, loadMaterials } from './materiais.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const open = { turma: { aberta: true, nome: 'Discipulado 2027', link: '/turma' } };
const closed = { turma: { ...open.turma, aberta: false } };

test('turma aberta oferece o grupo local; fechada retira faixa e destaque e mantém a âncora', () => {
  assert.match(turmaNotice(open), /href="\/discipulado#participar"/);
  assert.match(turmaNotice(open), /aria-label="Fechar aviso"/);
  assert.match(turmaNotice(open), /data-turma-key="kemuel:turma:Discipulado 2027:aviso-fechado"/);
  assert.notEqual(turmaNotice(open), turmaNotice({ turma: { ...open.turma, nome: 'Discipulado 2028' } }));
  assert.match(turmaHighlight(open), /href="\/turma" target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(turmaHighlight(open), /wa\.me|chat\.whatsapp/);
  assert.equal(turmaNotice(closed), '');
  assert.doesNotMatch(turmaHighlight(closed), /k-turma-card|<img|href="\/turma"/);
  assert.match(turmaHighlight(closed), /id="participar"/);
  assert.equal(turmaOrientation(closed), closedOrientation);
  assert.equal(turmaOrientation(open), 'Entre no grupo do Discipulado 2027. As datas serão avisadas por lá.');
  assert.throws(() => turmaHighlight({ turma: { ...open.turma, link: 'https://invalid.test' } }), /deve ser \/turma/);
});

test('apostila usa somente os metadados, a capa e o PDF do catálogo', () => {
  const materials = loadMaterials(root);
  const item = materials.find(m => m.pagina === '/discipulado');
  const html = discipleshipMaterial(materials);
  for (const value of [item.imagem_640, item.arquivo, item.nome_download, `${item.paginas} páginas`, item.tamanho]) assert.ok(html.includes(value));
  assert.match(html, />Ler a apostila<span/);
  assert.match(html, />Baixar<svg/);
  assert.equal((html.match(/href="[^"]+\.pdf\?v=4\.4"/g) || []).length, 2);
});

test('backlog é a página original integral e não entra na montagem nem no deploy', () => {
  const archived = readFileSync(new URL('../backlog/discipulado-completa.html', import.meta.url));
  // Conferido contra a página anterior em 29/12/2026; independe dos próximos commits.
  const normalized = archived.subarray(archived.indexOf(10) + 1).toString().replaceAll('\r\n', '\n');
  assert.equal(createHash('sha256').update(normalized).digest('hex'), 'ee2831fb99b675d049e15425a893445d05841ee7007d73df5caae23dff246e3b');
  assert.match(read('.vercelignore'), /^backlog\/$/m);
  assert.match(read('scripts/montar-paginas.mjs'), /readdirSync\(root\)\.filter/);
});

test('montagem real testa os dois estados, restaura aberta e é idempotente', { timeout: 45000 }, () => {
  const dataPath = new URL('../dados/igreja.json', import.meta.url);
  const before = readFileSync(dataPath);
  const data = JSON.parse(before);
  const build = () => execFileSync(process.execPath, ['scripts/montar-paginas.mjs'], { cwd: root, encoding: 'utf8', timeout: 15000 });
  build();
  const pages = ['index.html', 'discipulado.html', 'assets/design_system.html'];
  const initial = pages.map(read);
  try {
    data.turma.aberta = true;
    writeFileSync(dataPath, JSON.stringify(data, null, 2) + '\n');
    build();
    assert.match(read('index.html'), /data-turma-notice/);
    assert.match(read('discipulado.html'), /k-turma-card/);
    assert.match(read('discipulado.html'), /href="\/turma"/);
    data.turma.aberta = false;
    writeFileSync(dataPath, JSON.stringify(data, null, 2) + '\n');
    build();
    const home = read('index.html'), page = read('discipulado.html');
    assert.doesNotMatch(home, /data-turma-notice/);
    assert.doesNotMatch(page, /k-turma-card|href="\/turma"|Inscrições abertas/);
    assert.match(page, /id="participar"/);
    assert.equal((page.match(/Fale com o pastor para abertura da próxima turma\./g) || []).length, 3);
    assert.doesNotMatch(page, /Entre no grupo do Discipulado 2027/);
  } finally {
    writeFileSync(dataPath, before);
    build();
  }
  assert.deepEqual(pages.map(read), initial);
  assert.doesNotMatch(build(), /^alterada/m);
  const page = read('discipulado.html');
  assert.doesNotMatch(page, /\[|\]|exemplo|Número provisório|data-counter|data-video/i);
  assert.equal((page.match(/<details /g) || []).length, 5);
  assert.doesNotMatch(page, /<details[^>]*\bopen/);
  const ids = [...page.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'IDs únicos');
  for (const id of ['participar', 'apostila', 'apostila-titulo', 'licoes', 'licoes-titulo', 'como-funciona', 'jornada-titulo', 'perguntas', 'duvidas-titulo', 'o-que-e-titulo']) assert.ok(ids.includes(id), id);
});

test('parágrafos definitivos, nove lições e respostas são literais da página guardada', () => {
  const old = read('backlog/discipulado-completa.html');
  const page = read('discipulado.html');
  const plain = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const actual = plain(page);
  const blocks = [
    old.match(/<div class="k-discipleship-reading">([\s\S]*?)<\/div>/)[1],
    old.match(/<ol class="k-journey__steps"[^>]*>([\s\S]*?)<\/ol>/)[1],
    old.match(/<ol class="k-lesson-list[^>]*>([\s\S]*?)<\/ol>/)[1],
    ...[...old.matchAll(/<details class="k-faq"[^>]*>([\s\S]*?)<\/details>/g)].map(m => m[1]),
  ];
  for (const block of blocks) for (const [, paragraph] of block.matchAll(/<(?:p|h3)\b[^>]*>([\s\S]*?)<\/(?:p|h3)>/g)) {
    const expected = plain(paragraph).replaceAll(closedOrientation, turmaOrientation(JSON.parse(read('dados/igreja.json'))));
    assert.ok(actual.includes(expected), expected);
  }
  assert.equal((page.match(/class="k-lesson-list__number"/g) || []).length, 9);
});
