// Piso editorial de WebP. Arquivo acima da meta continua publicado e gera aviso.
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
export const MIN_WEBP_QUALITY = 62;
export const imageTarget = width => (width < 700 ? 70 : width < 1100 ? 120 : 200) * 1024;
export async function budgetWebp(resize, width, start = 72) {
  if (!Number.isInteger(start) || start < MIN_WEBP_QUALITY || start > 100) throw new Error('Qualidade WebP deve ficar entre 62 e 100.');
  for (let quality = start; ; quality = Math.max(MIN_WEBP_QUALITY, quality - 2)) {
    const data = await resize().webp({ quality, effort: 6 }).toBuffer();
    if (data.length <= imageTarget(width) || quality === MIN_WEBP_QUALITY) return { quality, data };
  }
}
export function coverBudgetWarnings(dir) {
  return [['capa-1600.webp', 1600], ['capa-card-1400.webp', 1400]].flatMap(([file, width]) => {
    const path = join(dir, file);
    if (!existsSync(path) || statSync(path).size <= imageTarget(width)) return [];
    return [`${file}: ${Math.round(statSync(path).size / 1024)} KB acima da meta de ${imageTarget(width) / 1024} KB; somente aviso, nunca reduzir WebP abaixo de q${MIN_WEBP_QUALITY}.`];
  });
}
