// BR Code estático, sem valor fixo: Manual de Padrões para Iniciação do Pix,
// seção 2.6.3 (exemplo CRC 1D3D), e Manual BR Code, campos 59 (25) e 60 (15).
// https://www.bcb.gov.br/content/estabilidadefinanceira/pix/Regulamento_Pix/II_ManualdePadroesparaIniciacaodoPix.pdf
// https://www.bcb.gov.br/content/estabilidadefinanceira/spb_docs/ManualBRCode.pdf
import QRCode from 'qrcode';
import { createHash } from 'node:crypto';

// As imagens usam cache immutable de um ano. Cada payload tem arquivo próprio.
export const pixSvgPath = payload => `assets/img/pix-institucional.${createHash('sha256').update(payload).digest('hex').slice(0,12)}.svg`;

export function crc16(text) {
  let crc = 0xFFFF;
  for (const byte of Buffer.from(text, 'utf8')) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) crc = ((crc & 0x8000) ? (crc << 1) ^ 0x1021 : crc << 1) & 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function tlv(id, value) {
  const length = Buffer.byteLength(value, 'utf8');
  if (length < 1 || length > 99) throw new Error(`Campo BR Code ${id} fora do limite de tamanho`);
  return id + String(length).padStart(2, '0') + value;
}

function merchantText(text, maximum, field) {
  if (typeof text !== 'string') throw new Error(`${field} ausente`);
  // O nome completo com acento permanece no JSON e na página. Só o BR Code usa ASCII.
  const value = text.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ');
  if (!/^[\x20-\x7E]+$/.test(value) || value.length > maximum) throw new Error(`${field} deve ter 1 a ${maximum} caracteres ASCII`);
  return value;
}

export function pixPayload(pix) {
  const key = pix?.chave;
  if (typeof key !== 'string' || !/^[\x21-\x7E]{1,77}$/.test(key) || /[<>\[\]]/.test(key)) throw new Error('Chave PIX ausente, inválida ou ainda como marcador');
  const name = merchantText(pix.titular, 25, 'Nome do recebedor');
  const city = merchantText(pix.cidade, 15, 'Cidade do recebedor');
  const payload = tlv('00', '01')
    + tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', key))
    + tlv('52', '0000') + tlv('53', '986') + tlv('58', 'BR')
    + tlv('59', name) + tlv('60', city) + tlv('62', tlv('05', '***')) + '6304';
  return payload + crc16(payload);
}

export async function pixSvg(payload) {
  // Gerado localmente, sem serviço externo, marca sobreposta ou imagem de referência.
  // Quiet zone de quatro módulos e correção M; preto/branco para leitura bancária.
  return QRCode.toString(payload, { type: 'svg', errorCorrectionLevel: 'M', margin: 4, width: 512, color: { dark: '#000000ff', light: '#ffffffff' } });
}
