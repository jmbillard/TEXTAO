/* Os pôsteres das prévias postos à mão no PROMeiro: o administrador sobe, pela Configuração (a seção Filmes), o pacote
   com o pôster de cada filme (o registro do filme no Teable → a imagem). O navegador abre o pacote, mostra a prévia e
   manda em lotes; aqui cada pôster é conferido e vira a cópia do PROMeiro (guardarPoster), com a origem "previa", no
   lugar da que existia. Nada vai ao Teable: a gravação de lá é outro caminho. */

export const ROTA_DOS_POSTERES = '/api/filmes/posteres';
/** Um lote de até 40 pôsteres de até 4 MB cada (em base64, o corpo cresce um terço). */
export const POSTERES_POR_LOTE = 40;
export const LIMITE_DO_POSTER = 4 * 1024 * 1024;
export const LIMITE_DO_LOTE = 64 * 1024 * 1024;

const REGISTRO = /^rec[A-Za-z0-9]{6,32}$/;
/** O tipo de cada imagem aceita e a assinatura do arquivo (os primeiros bytes). */
const ASSINATURAS = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
};

export const ehRegistroDeFilme = (rec) => REGISTRO.test(String(rec ?? ''));

/** O motivo de recusar o pôster, ou '' quando ele pode ser guardado (também o pôster trocado na ficha, #216). */
export function motivoDeRecusaDoPoster(rec, mime, dados) {
  if (!ehRegistroDeFilme(rec)) return 'não é o registro de um filme';
  return motivoDeRecusaDaImagem(mime, dados);
}

/** O motivo de recusar a imagem de um pôster (o tipo, o tamanho e a assinatura), ou '': o do filme e o da campanha
    (#256) passam pela mesma conferência. */
export function motivoDeRecusaDaImagem(mime, dados) {
  const confere = ASSINATURAS[mime];
  if (!confere) return `o tipo ${mime || '(vazio)'} não é JPEG, PNG nem WebP`;
  if (!dados.length) return 'a imagem veio vazia';
  if (dados.length > LIMITE_DO_POSTER) return 'a imagem passa de 4 MB';
  if (!confere(dados)) return `o arquivo não é ${mime.split('/')[1].toUpperCase()}`;
  return '';
}

/**
 * Guarda os pôsteres do lote, um por um: o que não passa na conferência é recusado com o motivo, e o resto é gravado.
 * @param corpo { posteres: [{ rec, mime, dados (base64) }] }
 * @returns { gravados: rec[], recusados: [{ rec, motivo }] } | null (o pacote veio mal formado)
 */
export function receberPosteres(anexos, corpo) {
  const lista = corpo?.posteres;
  if (!Array.isArray(lista) || !lista.length || lista.length > POSTERES_POR_LOTE) return null;
  const gravados = [];
  const recusados = [];
  for (const p of lista) {
    const rec = String(p?.rec ?? '');
    const mime = String(p?.mime ?? '').toLowerCase();
    const dados = typeof p?.dados === 'string' ? Buffer.from(p.dados, 'base64') : Buffer.alloc(0);
    const motivo = motivoDeRecusaDoPoster(rec, mime, dados);
    if (motivo) recusados.push({ rec: rec.slice(0, 40), motivo });
    else if (anexos.guardarPoster(rec, { mime, dados, origem: 'previa' })) gravados.push(rec);
    else recusados.push({ rec, motivo: 'não deu para guardar' });
  }
  return { gravados, recusados };
}

/**
 * A prévia da gravação: quais filmes do pacote já têm uma cópia no PROMeiro (a do pacote toma o lugar dela) e quais
 * registros não são de filme.
 * @param corpo { recs: rec[] }
 * @returns { jaTem, invalidos } | null
 */
export function conferirPosteres(anexos, corpo) {
  const recs = corpo?.recs;
  if (!Array.isArray(recs) || recs.length > 5000) return null;
  const validos = recs.map(String).filter(ehRegistroDeFilme);
  return { jaTem: validos.filter((r) => anexos.temPoster(r)), invalidos: recs.map(String).filter((r) => !ehRegistroDeFilme(r)) };
}
