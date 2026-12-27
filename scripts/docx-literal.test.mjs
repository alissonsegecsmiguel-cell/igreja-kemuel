import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import JSZip from 'jszip';
import { readDocx, renderBlocks, convertLiteral } from './docx-literal.mjs';
import { checkArticle, htmlCharacters, compareCharacters } from './conferir-artigo.mjs';
const tmp = mkdtempSync(join(tmpdir(), 'kemuel-docx-'));
const r = (t, props = '') => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${t}</w:t></w:r>`;
const p = (runs, props = '') => `<w:p>${props ? `<w:pPr>${props}</w:pPr>` : ''}${runs}</w:p>`;
async function fixture(name, body, extra = {}) {
  const zip = new JSZip();
  zip.file('word/document.xml', `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${p(r('TITLE'))}${body}</w:body></w:document>`);
  for (const [key, value] of Object.entries(extra)) zip.file(`word/${key}.xml`, value);
  const file = join(tmp, name + '.docx');
  writeFileSync(file, await zip.generateAsync({ type: 'nodebuffer' }));
  return file;
}
test('runs vizinhos, negrito/italico, quebra dupla, h2 e finais autorizados', async () => {
  const file = await fixture('runs', p(r('One', '<w:b/>') + r(' two', '<w:b/>') + r(' three', '<w:i/>') + '<w:r><w:br/><w:br/></w:r>' + r('Next')) + p(r('SECTION', '<w:b/>')) + p(r('End')));
  const doc = await readDocx(file, { omitir_finais: ['End'] });
  assert.equal(doc.blocks.length, 3);
  assert.equal(doc.blocks[0].runs.length, 2);
  assert.equal(renderBlocks(doc.blocks), '<p><strong>One two</strong><em> three</em></p>\n\n<p>Next</p>\n\n<h2>SECTION</h2>');
  await assert.rejects(readDocx(file, { omitir_finais: ['Wrong'] }), /omitir_finais/);
});
test('listas bullet e decimal e estilo Word herdado', async () => {
  const num = id => `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${id}"/></w:numPr>`;
  const file = await fixture('lists', p(r('A'), num(1)) + p(r('B'), num(1)) + p(r('C'), num(2)) + p(r('Mixed Case'), '<w:pStyle w:val="Heading2"/>'), {
    numbering: '<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="2"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="2"/></w:num></w:numbering>',
    styles: '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:styleId="Heading2"><w:name w:val="heading 2"/><w:rPr><w:b/></w:rPr></w:style></w:styles>'
  });
  const html = renderBlocks((await readDocx(file)).blocks);
  assert.match(html, /<ul>\n<li>A<\/li>\n<li>B<\/li><\/ul>/);
  assert.match(html, /<ol>\n<li>C<\/li><\/ol>/);
  assert.match(html, /<h2>Mixed Case<\/h2>/);
});
test('formatacao relevante desconhecida falha, sem perder conteudo', async () => {
  for (const tag of ['tbl', 'drawing', 'footnoteReference', 'hyperlink']) {
    const file = await fixture(tag, `<w:${tag}/>`);
    await assert.rejects(readDocx(file), new RegExp(tag));
  }
});
test('sobrescrita exige --forcar; opcoes editoriais nao entram no front matter', async () => {
  const file = await fixture('overwrite', p(r('Extra'))), metadata = join(tmp, 'metadata.json');
  writeFileSync(metadata, JSON.stringify({ titulo: 'TITLE', slug: 'test', subtitulos_extras: ['Extra'], omitir_finais: [] }));
  const args = ['--literal-docx', file, '--metadata', metadata];
  await convertLiteral(tmp, args);
  const md = readFileSync(join(tmp, 'conteudo/blog/test.md'), 'utf8');
  assert.ok(!md.includes('subtitulos_extras:') && !md.includes('omitir_finais:'));
  assert.match(md, /<h2>Extra<\/h2>/);
  await assert.rejects(convertLiteral(tmp, args), /--forcar/);
  await convertLiteral(tmp, [...args, '--forcar']);
});
test('comparador detecta primeiro caractere e peso divergentes', () => {
  const a = htmlCharacters('<p>Alpha <strong>Beta</strong></p>');
  assert.throws(() => compareCharacters(a, htmlCharacters('<p>Alpha <strong>Beto</strong></p>')), /Texto diverge/);
  assert.throws(() => compareCharacters(a, htmlCharacters('<p>Alpha Beta</p>')), /Negrito diverge/);
  assert.doesNotThrow(() => compareCharacters(a, htmlCharacters('<p>Alpha  <strong>Beta</strong></p>')));
});
