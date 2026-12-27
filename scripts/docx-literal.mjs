// DOCX literal: texto e propriedades dos runs, sem conversor externo.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import JSZip from 'jszip';
import { DOMParser } from '@xmldom/xmldom';
export const esc = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const children = node => Array.from(node?.childNodes || []).filter(n => n.nodeType === 1);
const child = (node, name) => children(node).find(n => n.nodeName === `w:${name}`);
const val = node => node?.getAttribute('w:val');
const parseXml = xml => new DOMParser({ errorHandler: { warning: () => {}, error: m => { throw new Error(m); }, fatalError: m => { throw new Error(m); } } }).parseFromString(xml, 'text/xml');
const all = (node, name) => Array.from(node.getElementsByTagName(`w:${name}`));
const textOf = runs => runs.map(r => r.text).join('');
function merge(runs) {
  const out = [];
  for (const run of runs) {
    const prev = out.at(-1);
    if (prev && prev.bold === run.bold && prev.italic === run.italic) prev.text += run.text;
    else out.push({ ...run });
  }
  return out;
}
function properties(node, base = {}, toggle = false) {
  const result = { ...base };
  for (const [key, tag] of [['bold', 'b'], ['italic', 'i']]) {
    const prop = child(node, tag);
    if (prop) {
      const on = !['0', 'false', 'off'].includes(val(prop));
      result[key] = toggle && on ? !result[key] : on;
    }
  }
  return result;
}
export async function readDocx(file, { subtitulos_extras = [], omitir_finais = [] } = {}) {
  for (const [name, list] of Object.entries({ subtitulos_extras, omitir_finais })) if (!Array.isArray(list) || list.some(line => typeof line !== 'string')) throw new Error(`DOCX: ${name} deve ser uma lista de linhas.`);
  const zip = await JSZip.loadAsync(readFileSync(file));
  const xml = await zip.file('word/document.xml')?.async('string');
  if (!xml) throw new Error('DOCX sem word/document.xml.');
  const doc = parseXml(xml);
  for (const tag of ['tbl', 'drawing', 'pict', 'object', 'footnoteReference', 'endnoteReference', 'hyperlink', 'fldSimple', 'fldChar', 'instrText', 'altChunk', 'ins', 'del', 'sdt', 'oMath', 'sym']) {
    if (doc.getElementsByTagName(`w:${tag}`).length || doc.getElementsByTagName(`m:${tag}`).length) throw new Error(`DOCX: formatação não contemplada <${tag}> (tabela, imagem, nota, hiperlink, campo ou revisão). Revise antes de converter.`);
  }
  const stylesXml = await zip.file('word/styles.xml')?.async('string');
  const styles = stylesXml ? parseXml(stylesXml) : null;
  const styleMap = new Map(styles ? all(styles, 'style').map(s => [s.getAttribute('w:styleId'), s]) : []);
  const defaults = properties(child(styles ? all(styles, 'rPrDefault')[0] : null, 'rPr'), { bold: false, italic: false });
  const defaultStyle = [...styleMap.values()].find(s => s.getAttribute('w:type') === 'paragraph' && s.getAttribute('w:default') === '1')?.getAttribute('w:styleId');
  function styleProps(id, base = defaults, seen = new Set()) {
    if (!id) return base;
    if (seen.has(id)) throw new Error(`DOCX: ciclo no estilo ${id}.`);
    const s = styleMap.get(id);
    if (!s) throw new Error(`DOCX: estilo desconhecido ${id}.`);
    seen.add(id);
    return properties(child(s, 'rPr'), styleProps(val(child(s, 'basedOn')), base, seen), true);
  }
  function isHeading(id, seen = new Set()) {
    if (!id || seen.has(id)) return false;
    seen.add(id);
    const s = styleMap.get(id), name = val(child(s, 'name')) || id;
    return /^(heading|title|t[íi]tulo)(\s*\d+)?$/i.test(name) || !!child(child(s, 'pPr'), 'outlineLvl') || isHeading(val(child(s, 'basedOn')), seen);
  }
  const numberingXml = await zip.file('word/numbering.xml')?.async('string');
  const numbering = numberingXml ? parseXml(numberingXml) : null;
  function listOf(pPr, styleId) {
    let numPr = child(pPr, 'numPr');
    const seen = new Set();
    while (!numPr && styleId && !seen.has(styleId)) {
      seen.add(styleId);
      const s = styleMap.get(styleId);
      numPr = child(child(s, 'pPr'), 'numPr');
      styleId = val(child(s, 'basedOn'));
    }
    if (!numPr || val(child(numPr, 'numId')) === '0') return null;
    const id = val(child(numPr, 'numId')), level = Number(val(child(numPr, 'ilvl')) || 0);
    const num = numbering && all(numbering, 'num').find(n => n.getAttribute('w:numId') === id);
    const abstract = num && all(numbering, 'abstractNum').find(n => n.getAttribute('w:abstractNumId') === val(child(num, 'abstractNumId')));
    const override = children(num).find(n => n.nodeName === 'w:lvlOverride' && Number(n.getAttribute('w:ilvl')) === level);
    const lvl = child(override, 'lvl') || children(abstract).find(n => n.nodeName === 'w:lvl' && Number(n.getAttribute('w:ilvl')) === level);
    const fmt = val(child(lvl, 'numFmt'));
    if (!['bullet', 'decimal'].includes(fmt)) throw new Error(`DOCX: numeração ${id}/${level} (${fmt || 'ausente'}) não contemplada.`);
    const start = Number(val(child(override, 'startOverride')) || val(child(lvl, 'start')) || 1);
    if (fmt === 'decimal' && start !== 1) throw new Error('DOCX: lista numerada que não começa em 1 requer revisão.');
    return { id, level, tag: fmt === 'bullet' ? 'ul' : 'ol' };
  }
  const blocks = [];
  for (const p of children(all(doc, 'body')[0])) {
    if (p.nodeName === 'w:sectPr') continue;
    if (p.nodeName !== 'w:p') throw new Error(`DOCX: bloco ${p.nodeName} não contemplado.`);
    const pPr = child(p, 'pPr'), styleId = val(child(pPr, 'pStyle')) || defaultStyle;
    const base = styleProps(styleId), runs = [];
    for (const r of children(p)) {
      if (['w:pPr', 'w:bookmarkStart', 'w:bookmarkEnd', 'w:proofErr', 'w:commentRangeStart', 'w:commentRangeEnd'].includes(r.nodeName)) continue;
      if (r.nodeName !== 'w:r') throw new Error(`DOCX: conteúdo ${r.nodeName} não contemplado.`);
      const rPr = child(r, 'rPr');
      for (const tag of ['strike', 'dstrike', 'vertAlign', 'vanish']) if (child(rPr, tag) && !['0', 'false', 'off', 'baseline'].includes(val(child(rPr, tag)))) throw new Error(`DOCX: formatação ${tag} não contemplada.`);
      const format = properties(rPr, styleProps(val(child(rPr, 'rStyle')), base));
      for (const n of children(r)) {
        if (['w:rPr', 'w:lastRenderedPageBreak'].includes(n.nodeName)) continue;
        let text;
        if (n.nodeName === 'w:t') text = n.textContent;
        else if (n.nodeName === 'w:tab') text = '\t';
        else if (['w:br', 'w:cr'].includes(n.nodeName)) {
          if (n.getAttribute('w:type') && n.getAttribute('w:type') !== 'textWrapping') throw new Error('DOCX: quebra de página/coluna requer revisão.');
          text = '\n';
        } else if (n.nodeName === 'w:noBreakHyphen') text = '\u2011';
        else if (n.nodeName === 'w:softHyphen') text = '\u00ad';
        else throw new Error(`DOCX: run ${n.nodeName} não contemplado.`);
        runs.push({ text, ...format });
      }
    }
    const chars = runs.flatMap(r => Array.from(r.text, text => ({ ...r, text })));
    let part = [];
    const flush = () => {
      if (textOf(part).trim()) {
        const joined = merge(part), text = textOf(joined), letters = joined.filter(r => r.text.trim());
        const heading = isHeading(styleId) || subtitulos_extras.includes(text.trim()) || (letters.every(r => r.bold) && /\p{L}/u.test(text) && text === text.toLocaleUpperCase('pt-BR'));
        blocks.push({ text, runs: joined, heading, list: listOf(pPr, styleId) });
      }
      part = [];
    };
    for (let i = 0; i < chars.length; i++) {
      if (chars[i].text === '\n' && chars[i + 1]?.text === '\n') { flush(); while (chars[i + 1]?.text === '\n') i++; }
      else part.push(chars[i]);
    }
    flush();
  }
  if (!blocks.length) throw new Error('DOCX vazio.');
  const title = blocks.shift().text;
  if (omitir_finais.length) {
    const ending = blocks.slice(-omitir_finais.length).map(b => b.text.trim());
    if (JSON.stringify(ending) !== JSON.stringify(omitir_finais)) throw new Error(`DOCX: omitir_finais não corresponde às últimas linhas: ${JSON.stringify(ending)}.`);
    blocks.splice(-omitir_finais.length);
  }
  return { title, blocks };
}
export function renderBlocks(blocks) {
  const inline = (runs, heading) => runs.map(r => {
    let text = esc(r.text).replaceAll('\n', '<br>');
    if (r.italic) text = `<em>${text}</em>`;
    if (r.bold && !heading) text = `<strong>${text}</strong>`;
    return text;
  }).join('');
  let html = '', stack = [];
  const close = () => { const item = stack.pop(); html += `</li></${item.tag}>\n`; };
  for (const block of blocks) {
    if (!block.list) {
      while (stack.length) close();
      const tag = block.heading ? 'h2' : 'p';
      html += `<${tag}>${inline(block.runs, block.heading)}</${tag}>\n\n`;
      continue;
    }
    const { level, id, tag } = block.list;
    if (level > stack.length) throw new Error('DOCX: salto de nível de lista sem item pai.');
    while (stack.length > level + 1) close();
    if (stack[level] && (stack[level].id !== id || stack[level].tag !== tag)) close();
    if (stack[level]) html += '</li>\n<li>';
    else { html += `<${tag}>\n<li>`; stack.push({ id, tag }); }
    html += inline(block.runs, block.heading);
  }
  while (stack.length) close();
  return html.trim();
}
export async function convertLiteral(root, args) {
  const arg = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
  if (!arg('--literal-docx') || !arg('--metadata')) throw new Error('Uso: --literal-docx arquivo.docx --metadata arquivo.json [--forcar]');
  const metadata = JSON.parse(readFileSync(resolve(arg('--metadata')), 'utf8'));
  const { subtitulos_extras = [], omitir_finais = [], ...front } = metadata;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(front.slug)) throw new Error('Slug inválido.');
  const output = join(root, `conteudo/blog/${front.slug}.md`);
  if (existsSync(output) && !args.includes('--forcar')) throw new Error(`${output} já existe. Use --forcar para sobrescrever deliberadamente.`);
  const { title, blocks } = await readDocx(resolve(arg('--literal-docx')), { subtitulos_extras, omitir_finais });
  if (title !== metadata.titulo) throw new Error(`Título diferente do documento: ${JSON.stringify(title)}.`);
  mkdirSync(join(root, 'conteudo/blog'), { recursive: true });
  writeFileSync(output, '---\n' + Object.entries(front).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join('\n') + '\n---\n\n' + renderBlocks(blocks) + '\n');
  console.log(`Conversão literal: ${blocks.length} blocos; ${blocks.filter(b => b.heading).length} subtítulos. ${output}`);
}
