/* As miniaturas dos Arquivos da escrita (21/12/2026): só o diálogo do arquivo mostra, e ele lê o roteiro aberto. A lista
   de roteiros não as leva (eram uns 15 KB por arquivo, em até 2000 roteiros a cada carga da Biblioteca).

   - A migração: as antigas, em data URL dentro da meta, viram anexos (tipo 'miniatura') e a meta fica com a referência.
     Quem faz é o servidor, sem autor e sem mexer no `atualizado_em`: ao abrir a sala (antes de alguém sincronizar) e
     na rotina da manutenção, para os roteiros sem sala aberta. Só o valor `miniatura` de cada item muda.
   - A limpeza: a miniatura que nenhum roteiro, nenhuma versão e nenhuma sala aberta cita sai, depois de um dia (a
     recém-subida ainda não chegou à meta). */
import { json } from './http.mjs';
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
/** Quanto a miniatura sem citação espera antes de sair: a que acabou de subir só chega à meta no Gravar do diálogo. */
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

/** A miniatura antiga (em data URL) na meta guardada em JSON. */
const MINIATURA_ANTIGA_NA_META = '"miniatura":"data:image/';
/** Quantas miniaturas cada pessoa envia por minuto. */
const PEDIDOS_DE_MINIATURA_POR_MINUTO = 60;

/**
 * As miniaturas dos roteiros no app: a migração das antigas (na meta guardada e no documento compartilhado) e a rota
 * do envio (`POST /api/miniaturas`).
 * @param {object} p
 * @param {import('node:sqlite').DatabaseSync} p.db o banco
 * @param {typeof import('yjs')} p.Y o Yjs do app
 * @param {RegExp} p.idValido o id de roteiro que se aceita
 * @param {{ guardarMiniatura: (m: { mime: string, dados: Buffer }) => string }} p.anexos onde a miniatura fica guardada
 * @param {(id: string, eu: object) => { linha: unknown, editar: boolean }} p.acesso quem mexe no roteiro
 * @param {(req: import('node:http').IncomingMessage, limite: number) => Promise<Buffer>} p.lerBinario o corpo do pedido
 * @param {(porMinuto: number) => { conta: () => { vale: boolean, espera: number } }} p.criarLimite o limite de pedidos de uma pessoa
 */
export function criarMiniaturasDoApp({ db, Y, idValido, anexos, acesso, lerBinario, criarLimite }) {
  const q = {
    um: db.prepare('SELECT meta, ydoc IS NOT NULL AS tem_ydoc FROM roteiros WHERE id = ?'),
    ydoc: db.prepare('SELECT ydoc FROM roteiros WHERE id = ?'),
    salvarYdoc: db.prepare('UPDATE roteiros SET ydoc = ? WHERE id = ?'),
    // a meta muda sem o `atualizado_em` (ninguém escreveu)
    meta: db.prepare('UPDATE roteiros SET meta = ? WHERE id = ?'),
    comAntiga: db.prepare(`SELECT id FROM roteiros WHERE meta LIKE '%${MINIATURA_ANTIGA_NA_META}%'`),
  };
  // os pedidos de cada pessoa, por minuto
  const limites = new Map();

  /**
   * As miniaturas antigas do roteiro viram referências na meta e no documento compartilhado: `doc` é o da sala que está
   * abrindo; sem ele, o estado guardado. O autor e o `atualizado_em` ficam como estão. A falha vai para o log e não
   * impede a sala de abrir.
   * @returns se trocou alguma
   */
  function migrar(id, doc = null) {
    try {
      const linha = q.um.get(id);
      if (!linha) return false;
      let meta = null;
      try {
        meta = JSON.parse(linha.meta);
      } catch {
        // a meta que não se lê fica como está
      }
      const arquivos = arquivosComAsReferencias(meta?.arquivos, anexos.guardarMiniatura);
      if (arquivos) q.meta.run(JSON.stringify({ ...meta, arquivos }), id);
      const guardado = doc ? null : linha.tem_ydoc && q.ydoc.get(id).ydoc;
      const documento = doc ?? (guardado ? new Y.Doc() : null);
      if (guardado) Y.applyUpdate(documento, guardado);
      const noDocumento = !!documento && trocarNoDocumento(documento, anexos.guardarMiniatura);
      if (noDocumento) q.salvarYdoc.run(Y.encodeStateAsUpdate(documento), id);
      if (guardado) documento.destroy();
      return !!arquivos || noDocumento;
    } catch (e) {
      console.error(`miniaturas: a migração do roteiro ${id} falhou:`, e.message);
      return false;
    }
  }

  /**
   * `POST /api/miniaturas`: o JPEG que o navegador fez sobe e volta a referência que a meta do roteiro guarda; a mesma
   * imagem, a mesma referência. Sobe para um roteiro (x-roteiro): só quem pode editar aquele roteiro envia a miniatura
   * dele, e cada pessoa tem um limite de pedidos por minuto.
   */
  async function receber(req, res, eu) {
    const doRoteiro = String(req.headers['x-roteiro'] ?? '');
    if (!idValido.test(doRoteiro)) return json(res, 400, { erro: 'Diga de qual roteiro é a miniatura.' });
    const { linha: dono, editar: mexe } = acesso(doRoteiro, eu);
    if (!dono) return json(res, 404, { erro: 'Roteiro não encontrado.' });
    if (!mexe) return json(res, 403, { erro: 'Só quem pode editar o roteiro envia a miniatura dele.' });
    let limiteDaPessoa = limites.get(eu.email);
    if (!limiteDaPessoa) limites.set(eu.email, (limiteDaPessoa = criarLimite(PEDIDOS_DE_MINIATURA_POR_MINUTO)));
    const conta = limiteDaPessoa.conta();
    if (!conta.vale) {
      res.setHeader('retry-after', String(conta.espera));
      return json(res, 429, { erro: `Miniaturas demais neste minuto: tente de novo em ${conta.espera} s.` });
    }
    let dados;
    try {
      dados = await lerBinario(req, LIMITE_DA_MINIATURA);
    } catch (e) {
      if (e?.status === 413) return json(res, 413, { erro: `A miniatura passa do tamanho (até ${Math.round(LIMITE_DA_MINIATURA / 1024)} KB).` });
      throw e;
    }
    const mime = tipoDaMiniatura(dados);
    if (!mime) return json(res, 400, { erro: 'A miniatura tem de ser uma imagem JPEG ou PNG.' });
    return json(res, 201, { miniatura: anexos.guardarMiniatura({ mime, dados }) });
  }

  return {
    migrar,
    receber,
    /** Se a meta guardada (o JSON) ainda tem miniatura antiga. */
    temAntiga: (metaGuardada) => metaGuardada.includes(MINIATURA_ANTIGA_NA_META),
    /** Os roteiros com miniatura antiga na meta guardada. */
    comAntiga: () => q.comAntiga.all().map(({ id }) => id),
  };
}
