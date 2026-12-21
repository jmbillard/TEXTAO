/* As miniaturas dos Arquivos da escrita (21/12/2026): só o popup do arquivo mostra, e ele lê o roteiro aberto. A lista
   de roteiros não as leva (eram uns 15 KB por arquivo, em até 2000 roteiros a cada carga da Biblioteca).

   - A migração: as antigas, em data URL dentro da meta, viram anexos (tipo 'miniatura') e a meta fica com a referência.
     Quem faz é o servidor, sem autor e sem mexer no `atualizado_em`: ao abrir a sala (antes de alguém sincronizar) e
     na rotina da manutenção, para os roteiros sem sala aberta. Só o valor `miniatura` de cada item muda.
   - A limpeza: a miniatura que nenhum roteiro, nenhuma versão e nenhuma sala aberta cita sai, depois de um dia (a
     recém-subida ainda não chegou à meta). */
import { bytesDaMiniaturaAntiga, ehMiniaturaAntiga, LIMITE_DA_MINIATURA, tipoDaMiniatura } from '../src/modelo/miniaturaDoArquivo.ts';

/** A meta como a lista de roteiros manda: os `arquivos` sem a `miniatura` de cada um; o resto igual. */
export function metaSemAsMiniaturas(meta) {
  const arquivos = meta?.arquivos;
  if (!arquivos || typeof arquivos !== 'object') return meta;
  const sem = (d) => {
    if (!d || typeof d !== 'object') return d;
    const { miniatura: _, ...resto } = d;
    return resto;
  };
  return { ...meta, arquivos: Object.fromEntries(Object.entries(arquivos).map(([chave, d]) => [chave, sem(d)])) };
}

/** A referência da miniatura antiga, guardada por `guardar({ mime, dados })`; null quando o conteúdo não é JPEG nem
    PNG de verdade (fica como está). */
function referenciaDa(antiga, guardar) {
  const { dados } = bytesDaMiniaturaAntiga(antiga);
  const mime = tipoDaMiniatura(dados);
  return mime && dados.length <= LIMITE_DA_MINIATURA ? guardar({ mime, dados }) : null;
}

/**
 * Os arquivos com cada miniatura antiga trocada pela referência. Só o valor `miniatura` muda; as chaves, a ordem e o
 * resto de cada item ficam iguais.
 * @returns os arquivos novos, ou null quando não há o que trocar
 */
export function arquivosComAsReferencias(arquivos, guardar) {
  if (!arquivos || typeof arquivos !== 'object') return null;
  let trocou = false;
  const novos = Object.fromEntries(
    Object.entries(arquivos).map(([chave, d]) => {
      const referencia = ehMiniaturaAntiga(d?.miniatura) ? referenciaDa(d.miniatura, guardar) : null;
      if (!referencia) return [chave, d];
      trocou = true;
      return [chave, { ...d, miniatura: referencia }];
    }),
  );
  return trocou ? novos : null;
}

/** O cliente com que a migração escreve no documento compartilhado: o menor. Quando alguém muda os `arquivos` ao mesmo
    tempo (registra um arquivo antes de receber a troca), o Yjs fica com a escrita do cliente maior, a da pessoa; a troca
    perdida volta na próxima passada. */
const CLIENTE_DA_MIGRACAO = 0;
/** A origem das mudanças da migração no documento (não é de ninguém na sala: não assina a gravação). */
export const ORIGEM_DA_MIGRACAO = 'miniaturas';

/**
 * Troca as miniaturas antigas no mapa "meta" do documento compartilhado (a sala aberta ou o estado guardado), lendo os
 * `arquivos` de agora do próprio documento.
 * @returns se trocou alguma
 */
export function trocarNoDocumento(doc, guardar) {
  const mapa = doc.getMap('meta');
  const novos = arquivosComAsReferencias(mapa.get('arquivos'), guardar);
  if (!novos) return false;
  const proprio = doc.clientID;
  doc.clientID = CLIENTE_DA_MIGRACAO;
  try {
    doc.transact(() => mapa.set('arquivos', novos), ORIGEM_DA_MIGRACAO);
  } finally {
    doc.clientID = proprio;
  }
  return true;
}

/** A miniatura citada num texto (a meta em JSON): o id do anexo. */
const CITADA = /\/api\/anexos\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/miniatura\.(?:jpg|png)/g;
/** Quanto a miniatura sem citação espera antes de sair: a que acabou de subir só chega à meta no Gravar do popup. */
export const CARENCIA_DA_MINIATURA_MS = 24 * 60 * 60 * 1000;

/**
 * Apaga as miniaturas que ninguém cita: nem a meta de um roteiro (a cópia da Fila é um roteiro), nem a de uma versão,
 * nem `outras` (a meta das salas abertas, em JSON). Só o tipo 'miniatura', e só a guardada antes da carência.
 * Lê a coluna `meta` de cada roteiro e de cada versão que cita uma miniatura (o LIKE varre as duas tabelas).
 * @returns quantas saíram
 */
export function apagarMiniaturasOrfas(db, { agora = new Date(), outras = [] } = {}) {
  const citadas = new Set();
  const citar = (texto) => {
    for (const [, id] of String(texto ?? '').matchAll(CITADA)) citadas.add(id);
  };
  for (const tabela of ['roteiros', 'versoes']) for (const l of db.prepare(`SELECT meta FROM ${tabela} WHERE meta LIKE '%/miniatura.%'`).all()) citar(l.meta);
  for (const texto of outras) citar(texto);
  const antes = new Date(agora.getTime() - CARENCIA_DA_MINIATURA_MS).toISOString();
  const apagar = db.prepare("DELETE FROM anexos WHERE tipo = 'miniatura' AND id = ?");
  let n = 0;
  for (const { id } of db.prepare("SELECT id FROM anexos WHERE tipo = 'miniatura' AND em < ?").all(antes)) if (!citadas.has(id)) n += Number(apagar.run(id).changes ?? 0);
  return n;
}
