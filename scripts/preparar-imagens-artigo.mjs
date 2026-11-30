// Imagens licenciadas: descritores e originais fora do deploy; sem material gerado por IA.
import { readFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
sharp.cache(false);
const root = resolve(import.meta.dirname, '..');
const slug = 'por-que-deus-permite-mal-no-mundo';
const dir = join(root, 'assets/img/blog', slug);
const originals = join(root, 'assets/img/blog/originais', slug);
mkdirSync(dir, { recursive: true });mkdirSync(originals, { recursive: true });
const source = resolve(process.argv[2]);
const input = readFileSync(join(source, 'blake-job.jpg'));
copyFileSync(join(source, 'blake-job.jpg'), join(originals, 'blake-job.jpg'));
// Fonte inteira para cards; capa de leitura e Open Graph seguem os recortes existentes.
const master = join(root, 'assets/img/blog/originais/mestres', slug);
mkdirSync(master, { recursive: true });
copyFileSync(join(source, 'blake-job.jpg'), join(master, 'capa-card-original.jpg'));
for (const width of [600, 900, 1400]) await sharp(input).resize({ width, withoutEnlargement: true }).webp({ quality: 84, effort: 6 }).toFile(join(dir, `capa-card-${width}.webp`));
for (const width of [480, 960, 1600]) await sharp(input).resize({ width, height: Math.round(width * 2 / 3), fit: 'cover' }).webp({ quality: 80, effort: 6 }).toFile(join(dir, `capa-${width}.webp`));
await sharp(input).resize({ width: 1200, height: 630, fit: 'cover' }).jpeg({ quality: 82, mozjpeg: true }).toFile(join(dir, 'og-1200x630.jpg'));
for (const name of ['adao-e-eva', 'arvore-frutifera-blake', 'cosmos']) {
  const data = readFileSync(join(source, name + '.jpg'));
  copyFileSync(join(source, name + '.jpg'), join(originals, name + '.jpg'));
  await sharp(data).resize({ width: 960, withoutEnlargement: true }).webp({ quality: 72, effort: 6 }).toFile(join(dir, name + '-960.webp'));
}
console.log('Capa, cards, OG e três imagens de corpo preparadas. Execute otimizar-imagens.mjs.');
