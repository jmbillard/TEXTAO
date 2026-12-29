/**
 * A falha do banco de dados (o Teable): a frase que a tela mostra e a linha do log. Recusa (o banco respondeu que não) não
 * se resolve repetindo; sem resposta (a rede, o tempo esgotado, o 5xx, o 429) passa, e a frase manda tentar de novo.
 */
const recusou = (status) => status >= 400 && status < 500 && status !== 408 && status !== 429;

export function erroDoBanco(status) {
  const recusa = recusou(status);
  return Object.assign(new Error(recusa ? 'o banco de dados não aceitou a gravação, fale com o administrador' : 'o banco de dados não respondeu, tente de novo em instantes'), { recusa });
}

/** O texto que vai para o log, sem chave nem endereço com credencial. */
function semSegredo(texto, chave) {
  const limpo = chave ? texto.split(chave).join('***') : texto;
  return limpo
    .replace(/(\/\/)[^\s/"']*@/g, '$1***@')
    .replace(/(bearer\s+|basic\s+|teable_|access_token=)[\w.+/=%-]+/gi, '$1***')
    .replace(/("token"\s*:\s*")[^"]*/gi, '$1***')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '***')
    .slice(0, 200);
}

/** O status e o texto de uma resposta com erro, para o log. */
export async function respostaParaOLog(r, chave = '') {
  return `${r.status}: ${semSegredo(String((await r.text?.().catch(() => '')) ?? ''), chave)}`;
}

/** O pedido ao banco: a resposta, qualquer que seja; a com erro vai para o log, e a falta de resposta vira `erroDoBanco`. */
export async function pedirAoBanco(buscar, url, init, rotulo, { registrar404 = false } = {}) {
  const chave = String(init.headers?.authorization ?? '').replace(/^Bearer\s+/i, '');
  let r;
  try {
    r = await buscar(url, init);
  } catch (e) {
    const causa = e?.cause?.code ? ` (${e.cause.code})` : '';
    console.warn(`${rotulo} o Teable não respondeu: ${semSegredo(e instanceof Error ? e.message : String(e), chave)}${causa}`);
    throw erroDoBanco(0);
  }
  if (!r.ok && (r.status !== 404 || registrar404)) console.warn(`${rotulo} o Teable respondeu ${await respostaParaOLog(r.clone?.() ?? r, chave)}`);
  return r;
}
