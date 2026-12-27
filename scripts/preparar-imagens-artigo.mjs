// Uso: node scripts/preparar-imagens-artigo.mjs slug pasta-origem config.json
// JSON: { capa: "arquivo.jpg", capa_foco: "50% 50%", capa_card_recorte: "3:2" (opcional), imagens: [{ nome: "nome", arquivo: "arquivo.jpg" }] }
import { readFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, resolve, basename, extname } from 'node:path';
import sharp from 'sharp';
import { coverBudgetWarnings } from './imagens-politica.mjs';
sharp.cache(false);
const root = resolve(import.meta.dirname, '..');
const [slug, folder, configPath] = process.argv.slice(2);
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug || '') || !folder || !configPath) throw new Error('Uso: preparar-imagens-artigo.mjs slug pasta-origem config.json');
const config = JSON.parse(readFileSync(resolve(configPath), 'utf8'));
const dir = join(root, 'assets/img/blog', slug), originals = join(root, 'assets/img/blog/originais', slug), master = join(root, 'assets/img/blog/originais/mestres', slug);
for (const path of [dir, originals, master]) mkdirSync(path, { recursive: true });
const source = resolve(folder);
const load = async file => {
  const path = resolve(source, file);
  if (!path.startsWith(source + '/') && !path.startsWith(source + '\\')) throw new Error('Imagem fora da pasta de origem.');
  copyFileSync(path, join(originals, basename(path)));
  return sharp(readFileSync(path)).rotate().toBuffer();
};
function crop(width, height, ratio, focus) {
  const available = Math.min(width, Math.floor(height * ratio));
  const w = ratio === 3 / 2 && available >= 3 ? Math.floor(available / 3) * 3 : available;
  const h = Math.min(height, Math.round(w / ratio));
  return { left: Math.round(Math.max(0, Math.min(width - w, focus[0] * width - w / 2))), top: Math.round(Math.max(0, Math.min(height - h, focus[1] * height - h / 2))), width: w, height: h };
}
if (config.capa) {
  const input = await load(config.capa), { width, height } = await sharp(input).metadata();
  const focus = (config.capa_foco || '50% 50%').match(/\d+(?:\.\d+)?/g)?.map(n => Number(n) / 100);
  if (focus?.length !== 2 || focus.some(n => n < 0 || n > 1)) throw new Error('capa_foco deve conter dois percentuais de 0% a 100%.');
  const frame = crop(width, height, 3 / 2, focus), reading = await sharp(input).extract(frame).toBuffer();
  // Cards podem compartilhar o recorte focal para manter rostos no corte central do app.
  const card = config.capa_card_recorte === '3:2' ? reading : input;
  await sharp(card).jpeg({ quality: 100, chromaSubsampling: '4:4:4' }).toFile(join(master, 'capa-card-original.jpg'));
  await sharp(reading).jpeg({ quality: 100, chromaSubsampling: '4:4:4' }).toFile(join(master, 'capa-original.jpg'));
  for (const w of [600, 900, 1400]) await sharp(card).resize({ width: w, withoutEnlargement: true }).webp({ quality: 84, effort: 6 }).toFile(join(dir, `capa-card-${w}.webp`));
  for (const w of [480, 960, 1600]) await sharp(reading).resize({ width: w, withoutEnlargement: true }).webp({ quality: 80, effort: 6 }).toFile(join(dir, `capa-${w}.webp`));
  await sharp(input).extract(crop(width, height, 1200 / 630, focus)).resize({ width: 1200, withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toFile(join(dir, 'og-1200x630.jpg'));
}
for (const image of config.imagens || []) {
  const name = image.nome || basename(image.arquivo, extname(image.arquivo));
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) throw new Error(`Nome de imagem inválido: ${name}`);
  const data = await load(image.arquivo);
  copyFileSync(join(originals, basename(image.arquivo)), join(master, basename(image.arquivo)));
  await sharp(data).resize({ width: 960, withoutEnlargement: true }).webp({ quality: 72, effort: 6 }).toFile(join(dir, `${name}-960.webp`));
}
console.log(`Imagens preparadas só para ${slug}, sem ampliação. Execute otimizar-imagens.mjs --slug=${slug}.`);

for (const warning of coverBudgetWarnings(dir)) console.warn(warning);
