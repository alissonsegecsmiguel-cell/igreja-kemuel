// Uso: node scripts/conferir-artigo.mjs arquivo.docx slug [--omitir-finais '["linha", "linha"]']
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readDocx } from './docx-literal.mjs';
import { fragment } from './artigos-app.mjs';
function normalized(chars) {
  const out = [];
  for (const item of chars) {
    if (/\s/u.test(item.char)) { if (out.length && out.at(-1).char !== ' ') out.push({ ...item, char: ' ' }); }
    else out.push(item);
  }
  if (out.at(-1)?.char === ' ') out.pop();
  return out;
}
export function htmlCharacters(html) {
  const chars = [];
  function walk(node, bold = false, heading = false) {
    if (node.nodeType === 3) { chars.push(...Array.from(node.data, char => ({ char, bold: heading ? null : bold }))); return; }
    if (node.nodeType !== 1 || node.nodeName === 'figure') return;
    const tag = node.nodeName, block = ['p', 'h2', 'h3', 'li', 'blockquote', 'ul', 'ol', 'br'].includes(tag);
    if (block) chars.push({ char: ' ', bold: null });
    for (const child of Array.from(node.childNodes)) walk(child, bold || ['strong', 'b'].includes(tag), heading || ['h2', 'h3'].includes(tag));
    if (block) chars.push({ char: ' ', bold: null });
  }
  walk(fragment(html));
  return normalized(chars);
}
export function compareCharacters(expected, actual) {
  for (let i = 0; i < Math.max(expected.length, actual.length); i++) {
    const a = expected[i], b = actual[i];
    const context = expected.slice(Math.max(0, i - 24), i + 40).map(c => c.char).join('');
    if (a?.char !== b?.char) throw new Error(`Texto diverge no caractere ${i + 1}: Word=${JSON.stringify(a?.char)} HTML=${JSON.stringify(b?.char)}. Contexto: ${context}`);
    if (a.char !== ' ' && a.bold !== null && a.bold !== b.bold) throw new Error(`Negrito diverge no caractere ${i + 1}: Word=${a.bold} HTML=${b.bold}. Contexto: ${context}`);
  }
}
export async function checkArticle(docx, html, options = {}) {
  const source = await readDocx(docx, options);
  const title = html.match(/<h1\b[^>]*id="post-titulo"[^>]*>([\s\S]*?)<\/h1>/)?.[1];
  if (!title || fragment(title).textContent !== source.title) throw new Error('Título do HTML diferente do Word.');
  const body = html.match(/<div class="k-article__body">([\s\S]*?)<\/div>/)?.[1];
  if (!body) throw new Error('Corpo k-article__body ausente.');
  const actual = htmlCharacters(body);
  // Subtítulos presentes na página têm o texto conferido, sem comparar seu peso visual.
  const headings = new Set(Array.from(fragment(body).getElementsByTagName('h2')).map(h => h.textContent));
  const expected = normalized(source.blocks.flatMap(b => [...b.runs.flatMap(r => Array.from(r.text, char => ({ char, bold: b.heading || headings.has(b.text.trim()) ? null : r.bold }))), { char: ' ', bold: null }]));
  compareCharacters(expected, actual);
  return { caracteres: expected.length, negritos: expected.filter(c => c.bold && c.char !== ' ').length, subtitulos: headings.size };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const args = process.argv.slice(2), i = args.indexOf('--omitir-finais');
    if (!args[0] || !args[1]) throw new Error('Uso: conferir-artigo.mjs arquivo.docx slug [--omitir-finais linha1 linha2]');
    const html = readFileSync(args[1].endsWith('.html') ? resolve(args[1]) : join(import.meta.dirname, '..', 'blog', `${args[1]}.html`), 'utf8');
    const result = await checkArticle(args[0], html, { omitir_finais: i >= 0 ? (args[i + 1].startsWith('[') ? JSON.parse(args[i + 1]) : args.slice(i + 1)) : [] });
    console.log(`Texto e negrito idênticos ao DOCX: ${JSON.stringify(result)}.`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
