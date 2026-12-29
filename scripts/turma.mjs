// Inscrições: uma única decisão editorial em dados/igreja.json.
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export const closedOrientation = 'Fale com o pastor para abertura da próxima turma.';
const arrow = '<svg class="k-icon k-icon--small" aria-hidden="true"><use href="#k-arrow"/></svg>';
export function turmaOrientation(church) {
  return church.turma?.aberta === true
    ? `Entre no grupo do ${escape(church.turma.nome)}. As datas serão avisadas por lá.`
    : closedOrientation;
}
export function turmaNotice(church, demo = false) {
  if (church.turma?.aberta !== true) return '';
  const name = escape(church.turma.nome);
  const key = escape(`kemuel:turma:${church.turma.nome}:aviso-fechado`);
  return `<aside class="k-turma-notice" aria-label="Inscrições do discipulado"${demo ? '' : ` data-turma-notice data-turma-key="${key}"`}><div class="k-container k-turma-notice__inner"><a class="k-turma-notice__link" href="/discipulado#participar"><span>Inscrições abertas: ${name}</span><span class="k-turma-notice__action">Participar ${arrow}</span></a><button class="k-turma-notice__close" type="button" aria-label="Fechar aviso"${demo ? ' disabled' : ' data-turma-close'}><svg class="k-icon" aria-hidden="true"><use href="#k-close"/></svg></button></div></aside>`;
}
export function turmaHighlight(church, prefix = 'assets/', id = 'participar') {
  if (church.turma?.aberta !== true) return `<p id="${id}" class="k-muted">${closedOrientation}</p>`;
  // O HTML só pode apontar ao redirecionamento local aprovado.
  if (church.turma.link !== '/turma') throw new Error('turma.link deve ser /turma');
  return `<section class="k-turma-card" id="${id}" aria-labelledby="${id}-titulo"><img class="k-turma-card__image" src="${prefix}img/discipulado/turma-640.webp" srcset="${prefix}img/discipulado/turma-640.webp 640w, ${prefix}img/discipulado/turma-1200.webp 1200w" sizes="(min-width: 56.25rem) 46rem, 100vw" width="1200" height="676" alt="" loading="lazy" decoding="async"><div class="k-turma-card__body k-stack"><p class="k-eyebrow">Inscrições abertas</p><h2 id="${id}-titulo">${escape(church.turma.nome)}</h2><p>Entre no próximo grupo de discipulado. É gratuito, e as datas serão avisadas por lá.</p><a class="k-button" href="/turma" target="_blank" rel="noopener noreferrer">Entrar no grupo do WhatsApp${arrow}<span class="k-sr-only"> (abre em nova aba)</span></a><p class="k-body-sm k-muted">Seu pedido passa por aprovação de um administrador.</p></div></section>`;
}
