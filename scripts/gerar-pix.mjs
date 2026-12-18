import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pixPayload, pixSvg, pixSvgPath } from './pix.mjs';

export async function generatePix(root) {
  const { pix } = JSON.parse(readFileSync(resolve(root, 'dados/igreja.json'), 'utf8'));
  const payload = pixPayload(pix);
  const svg = await pixSvg(payload);
  const dest = resolve(root, pixSvgPath(payload));
  mkdirSync(dirname(dest), { recursive: true });
  if (!existsSync(dest) || readFileSync(dest, 'utf8') !== svg) writeFileSync(dest, svg);
  return payload;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  console.log(await generatePix(root));
}
