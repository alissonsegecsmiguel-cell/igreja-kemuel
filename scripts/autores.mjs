import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function loadAuthors(root) {
  const authors = JSON.parse(readFileSync(join(root, 'dados/autores.json'), 'utf8'));
  for (const author of Object.values(authors)) {
    if (!author.nome?.trim()) throw new Error('Autor sem nome em dados/autores.json');
    if (author.foto && (!/^assets\/img\/autores\/[a-z0-9-]+\.webp$/.test(author.foto) || !existsSync(join(root, author.foto)))) throw new Error(`Foto ausente ou caminho inválido: ${author.foto}`);
  }
  return authors;
}

export function authorCard(author, prefix = '../') {
  if (!author) return '';
  const initials = author.nome.trim().split(/\s+/).map(word => word[0]).slice(0, 2).join('').toUpperCase();
  const avatar = author.foto
    ? `<img src="${prefix}${esc(author.foto)}" alt="" width="64" height="64" loading="lazy" decoding="async">`
    : esc(initials);
  return `<div class="k-author"><span class="k-author__avatar" aria-hidden="true">${avatar}</span><div><p class="k-author__label">Escrito por</p><p class="k-author__name">${esc(author.nome)}</p></div></div>`;
}
