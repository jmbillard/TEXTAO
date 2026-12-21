/* A miniatura de um arquivo dos Arquivos da escrita (21/12/2026): um JPEG pequeno (um quadro do vídeo ou a imagem) que
   fica no banco do PROMeiro, pela chave do conteúdo. A meta do roteiro guarda só a referência (o caminho do anexo); as
   antigas, em data URL dentro da meta, ainda abrem e sobem quando quem escreve abre a folha. Sem rede. */

/** O tamanho máximo de uma miniatura que sobe (a de 320 px em JPEG fica perto de 15 KB). */
export const LIMITE_DA_MINIATURA = 120 * 1024;

const REFERENCIA = /^\/api\/anexos\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/miniatura\.(?:jpg|png)$/;
const DATA_URL = /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/;

/** A referência de uma miniatura guardada no PROMeiro (o caminho do anexo, sem o servidor). */
export const ehReferenciaDaMiniatura = (m?: string): m is string => !!m && REFERENCIA.test(m);

/** A miniatura antiga, em data URL dentro da meta (JPEG ou PNG, até 120 000 caracteres): abre e sobe na migração. */
export const ehMiniaturaAntiga = (m?: string): m is string => !!m && m.length <= 120_000 && DATA_URL.test(m);

/** A miniatura guardada na meta que pode abrir: a referência ou a antiga. Um endereço de fora (um pixel de rastreio, a
    revisão de 19/12) ou uma imagem enorme não abrem. */
export const miniaturaGuardadaValida = (m?: string): m is string => ehReferenciaDaMiniatura(m) || ehMiniaturaAntiga(m);

/** O tipo da miniatura pelos primeiros bytes: JPEG ou PNG; o resto (o SVG, o HTML) não é miniatura. */
export function tipoDaMiniatura(dados: Uint8Array): 'image/jpeg' | 'image/png' | null {
  if (dados.length > 3 && dados[0] === 0xff && dados[1] === 0xd8 && dados[2] === 0xff) return 'image/jpeg';
  if (dados.length > 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((b, i) => dados[i] === b)) return 'image/png';
  return null;
}

/** Os bytes de uma miniatura antiga (a data URL), para subir. */
export function bytesDaMiniaturaAntiga(m: string): { tipo: string; dados: Uint8Array<ArrayBuffer> } {
  const [cabeca, base64] = m.split(',');
  const bin = atob(base64);
  const dados = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) dados[i] = bin.charCodeAt(i);
  return { tipo: cabeca.slice(5, cabeca.indexOf(';')), dados };
}
