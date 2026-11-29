// Importação literal de artigo aprovado: Pandoc lê os runs; XML identifica subtítulos diretos.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import JSZip from 'jszip';

const esc = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const inline = nodes => nodes.map(node => {
  if (node.t === 'Str') return esc(node.c);
  if (['Space', 'SoftBreak'].includes(node.t)) return ' ';
  if (node.t === 'LineBreak') return '<br>';
  if (node.t === 'Strong') return `<strong>${inline(node.c)}</strong>`;
  if (node.t === 'Emph') return `<em>${inline(node.c)}</em>`;
  if (node.t === 'Span') return inline(node.c[1]);
  throw new Error(`Formatação não contemplada: ${node.t}; revisar antes de converter.`);
}).join('');

export async function convertLiteral(root, args) {
  const file = resolve(args[1]);
  const metadata = JSON.parse(readFileSync(resolve(args[args.indexOf('--metadata') + 1]), 'utf8'));
  const pandoc = args[args.indexOf('--pandoc') + 1];
  if (!pandoc || !args.includes('--metadata')) throw new Error('Informe --metadata arquivo.json --pandoc caminho/pandoc.exe');
  const ast = JSON.parse(execFileSync(pandoc, [file, '-t', 'json', '--wrap=none'], { encoding: 'utf8' }));
  const zip = await JSZip.loadAsync(readFileSync(file));
  const xml = await zip.file('word/document.xml').async('string');
  const paragraphs = [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map(m => m[0]).filter(p => [...p.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map(m => m[1]).join('').trim());
  if (paragraphs.length !== ast.blocks.length) throw new Error('Quantidade de parágrafos XML/Pandoc diverge.');
  // Este estilo de caractere é o mesmo nos subtítulos aprovados e no quinto subtítulo final.
  const headingStyle = paragraphs.find(p => p.includes('ANTES DE TUDO, AME.'))?.match(/<w:rStyle w:val="([^"]+)"/)?.[1];
  if (!headingStyle) throw new Error('Estilo de subtítulo não identificado no XML.');
  const body = ast.blocks.map((block, i) => {
    if (block.t !== 'Para') throw new Error(`Bloco ${block.t}: não converter automaticamente em parágrafo.`);
    const text = inline(block.c);
    if (i === 0) {
      if (text.replace(/<[^>]+>/g, '') !== metadata.titulo) throw new Error('Título diferente do documento aprovado.');
      return '';
    }
    const tag = paragraphs[i].includes(`<w:rStyle w:val="${headingStyle}"`) ? 'h2' : 'p';
    return `<${tag}>${text}</${tag}>`;
  }).filter(Boolean).join('\n\n');
  if (!/^[a-z0-9-]+$/.test(metadata.slug)) throw new Error('Slug inválido.');
  mkdirSync(join(root, 'conteudo/blog'), { recursive: true });
  writeFileSync(join(root, `conteudo/blog/${metadata.slug}.md`), '---\n' + Object.entries(metadata).map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join('\n') + '\n---\n\n' + body + '\n');
  console.log(`Conversão literal: ${ast.blocks.length} blocos, estilo de subtítulo ${headingStyle}.`);
}
