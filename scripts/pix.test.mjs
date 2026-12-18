import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pixPayload, pixSvg, pixSvgPath, crc16 } from './pix.mjs';
import sharp from 'sharp';
import jsQR from 'jsqr';

// Destino público expressamente aprovado em 18/12/2026. Este é um teste de
// proteção, não outra fonte para renderizar a página. Qualquer troca de destino
// exige atualizar estes valores DE PROPÓSITO, com nova aprovação e revisão.
const approved = Object.freeze({ tipo: 'e-mail', chave: 'igrejakemueliguatu@outlook.com', titular: 'IGREJA EVANGÉLICA KEMUEL', cnpj: '52.476.905/0001-36', cidade: 'IGUATU' });
const checkDestination = pix => { for (const [field, expected] of Object.entries(approved)) assert.equal(pix[field], expected, `PIX oficial alterado: ${field}. Rever autorização e atualizar o teste de propósito.`); };
// Transcrição exata do exemplo publicado pelo BCB, seção 2.6.3, pp. 12–14,
// Manual de Padrões para Iniciação do Pix v2.10.0. Não usa os dados da igreja.
const reference = '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D';
const readPix = () => JSON.parse(readFileSync(new URL('../dados/igreja.json', import.meta.url), 'utf8')).pix;

test('referência oficial BCB: payload completo e CRC 1D3D', () => {
  assert.equal(pixPayload({ chave: '123e4567-e12b-12d1-a456-426655440000', titular: 'Fulano de Tal', cidade: 'BRASILIA' }), reference);
  assert.equal(crc16('123456789'), '29B1'); // vetor de controle CRC-16/CCITT-FALSE
});
test('destino oficial: chave, titular, CNPJ, tipo e cidade não mudam por acidente', () => checkDestination(readPix()));
test('proteção detecta troca em cada um dos cinco dados', () => {
  for (const field of Object.keys(approved)) assert.throws(() => checkDestination({ ...approved, [field]: 'alterado' }), /PIX oficial alterado/);
});
test('limites do padrão e ausência de marcadores', () => {
  assert.throws(() => pixPayload({ ...approved, titular: 'A'.repeat(26) }), /25 caracteres/);
  assert.throws(() => pixPayload({ ...approved, cidade: 'A'.repeat(16) }), /15 caracteres/);
  assert.throws(() => pixPayload({ ...approved, chave: 'x'.repeat(78) }), /Chave PIX/);
  assert.throws(() => pixPayload({ ...approved, chave: '[Chave PIX institucional]' }), /Chave PIX/);
});
test('arquivo do QR muda com o payload para não reutilizar cache de outro destino', () => {
  const payload=pixPayload(readPix());
  assert.match(pixSvgPath(payload), /^assets\/img\/pix-institucional\.[a-f0-9]{12}\.svg$/);
  assert.equal(pixSvgPath(payload), pixSvgPath(payload));
  assert.notEqual(pixSvgPath(payload), pixSvgPath(reference));
});
function parse(text) {
  const fields = {};
  for (let offset=0; offset<text.length;) {
    const id=text.slice(offset,offset+2), length=Number(text.slice(offset+2,offset+4));
    assert.match(id, /^\d{2}$/);assert.ok(length>0 && offset+4+length<=text.length);assert.ok(!(id in fields));
    fields[id]=text.slice(offset+4,offset+4+length);offset+=4+length;
  }
  return fields;
}
test('BR Code real: campos, nome ASCII, cidade, sem valor fixo e CRC íntegros', () => {
  const pix=readPix(), payload=pixPayload(pix), fields=parse(payload), account=parse(fields['26']);
  assert.equal(account['00'], 'br.gov.bcb.pix');assert.equal(account['01'], pix.chave);
  assert.equal(fields['59'], 'IGREJA EVANGELICA KEMUEL');assert.equal(fields['60'], pix.cidade);
  assert.equal(fields['00'], '01');assert.equal(fields['52'], '0000');assert.equal(fields['53'], '986');assert.equal(fields['58'], 'BR');
  assert.equal(parse(fields['62'])['05'], '***');assert.ok(!('54' in fields));assert.ok(!('01' in fields));
  assert.equal(fields['63'], crc16(payload.slice(0,-4)));
});
test('QR SVG gerado é decodificado por leitor independente, na referência e no PIX real', async () => {
  for (const payload of [reference, pixPayload(readPix())]) {
    const svg=await pixSvg(payload);
    assert.ok(!svg.includes('<script') && !svg.includes('<image'));
    const {data,info}=await sharp(Buffer.from(svg)).resize(416,416).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const decoded=jsQR(new Uint8ClampedArray(data),info.width,info.height);
    assert.equal(decoded?.data,payload);
  }
});
