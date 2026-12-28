import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import jsQR from 'jsqr';
import { appInstallUrl, appQrPath } from './gerar-app-qr.mjs';

test('QR local do app decodifica o destino exato inclusive no tamanho exibido', async () => {
  const svg = readFileSync(new URL(`../${appQrPath}`, import.meta.url));
  assert.ok(!/<script|<image/.test(svg.toString()));
  for (const size of [208, 416]) {
    const { data, info } = await sharp(svg).resize(size, size).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data, 'https://app.igrejakemuel.com.br/instalar');
  }
});

test('todos os links de instalação usam o mesmo destino e avisam sobre nova aba', () => {
  for (const file of ['app-convite', 'header', 'header-blog', 'footer', 'footer-blog']) {
    const html = readFileSync(new URL(`../partials/${file}.html`, import.meta.url), 'utf8');
    const links = [...html.matchAll(/<a\b[^>]*href="https:\/\/app\.igrejakemuel\.com\.br[^>]*>[\s\S]*?<\/a>/g)];
    assert.ok(links.length, file);
    for (const [link] of links) {
      assert.ok(link.includes(`href="${appInstallUrl}"`), file);
      assert.match(link, /target="_blank"/);
      assert.match(link, /rel="noopener noreferrer"/);
      assert.match(link, /<span class="k-sr-only"> \(abre em nova aba\)<\/span>/);
    }
  }
});
