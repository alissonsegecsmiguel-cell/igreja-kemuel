// QR local e estático. Usa a mesma biblioteca já instalada para o PIX.
import QRCode from 'qrcode';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const appInstallUrl = 'https://app.igrejakemuel.com.br/instalar';
export const appQrPath = 'assets/img/app/instalar.svg';

export async function generateAppQr(root) {
  const svg = await QRCode.toString(appInstallUrl, {
    type: 'svg', errorCorrectionLevel: 'M', margin: 4,
    color: { dark: '#000000', light: '#ffffff' }
  });
  const dest = resolve(root, appQrPath);
  mkdirSync(dirname(dest), { recursive: true });
  if (!existsSync(dest) || readFileSync(dest, 'utf8') !== svg) writeFileSync(dest, svg);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await generateAppQr(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
}
