// A versão muda só a URL pública; consultas ao disco continuam sem query.
export const capaUrl = (post, url) => post.capa_versao === undefined ? url : `${url}?v=${post.capa_versao}`;
