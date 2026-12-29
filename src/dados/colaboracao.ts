import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import * as dec from 'lib0/decoding';
import * as cod from 'lib0/encoding';
import { messageYjsUpdate, writeUpdate } from 'y-protocols/sync';
import { abaDoEditor, parametrosDoTempoReal } from './armazenamento';

/* Edição simultânea. Cada roteiro tem um documento compartilhado (Yjs) com duas partes:
   "doc" (o texto, ligado ao editor) e "meta" (os campos do cabeçalho).
   O servidor repassa as alterações entre quem está no roteiro e guarda o resultado. */

export interface Sala {
  doc: Y.Doc;
  provedor: WebsocketProvider;
  meta: Y.Map<unknown>;
  /** Os comentários ao vivo do Roteiro escrito no PROMeiro (#192), num mapa à parte da mesma sala (id → comentário).
      Quem só comenta não escreve pela sala: o comentário entra por uma rota e o servidor o põe aqui (`app.naSala`). */
  comentarios: Y.Map<unknown>;
  /** Avisa quando a sala gravou (só na sala do Roteiro escrito, #191); devolve a função que para de avisar. */
  aoGravar: (avisar: () => void) => () => void;
  /** Avisa logo antes de o texto que chega dos colegas entrar no documento; devolve a função que para de avisar. */
  antesDeReceber: (avisar: () => void) => () => void;
  /** Com `true`, o que os colegas mudam espera fora do documento; com `false`, o que esperava entra, de uma vez. */
  segurar: (sim: boolean) => void;
  /** Põe no documento o que esperava, sem parar de segurar o que ainda vier. */
  entregar: () => void;
  /** Há mudança de colega esperando fora do documento. */
  segurada: () => boolean;
  /** Há o que esta aba mudou e a sala ainda não gravou. */
  pendente: () => boolean;
  /** A sala já gravou tudo até este vetor de estado, de quem quer que seja. */
  gravou: (ate: Map<number, number>) => boolean;
  /** O roteiro desta sala ainda não nasceu no servidor, ou nasceu e a sala ainda não gravou (`roteiroNascendo.ts`):
      quem a conecta é ele, e a tela que sai não a fecha. */
  nascimento?: Nascimento;
}

/** O nascimento do Novo roteiro, para a tela que está com ele aberto. */
export interface Nascimento {
  /** o servidor está criando, não respondeu (e tenta de novo), recusou (e espera a pessoa) ou criou */
  ler(): 'criando' | 'sem-conexao' | 'recusado' | 'nasceu';
  ouvir(f: () => void): () => void;
  /** a sala gravou o que se escreveu aqui e o que veio da página de antes, na retomada (`Sala.pendente` só conta o daqui) */
  gravouTudo(): boolean;
  /** onde o cursor começa no texto */
  cursor: number | 'end';
  /** a tela saiu: `fechar` a sala quando ela tiver gravado; null, a tela voltou */
  aoEntregar(fechar: (() => void) | null): void;
}

/** A mensagem do y-websocket com o texto (e o resto do documento) que os colegas mudaram. */
const MSG_DOCUMENTO = 0;
/** A mensagem da sala do Roteiro escrito (#191): gravou, com o vetor de estado do que gravou e, depois dele, o retrato
    da sala, que diz também o que está apagado (#650; servidor/app.mjs). */
const MSG_GRAVADO = 4;

/** Um pedaço apagado: as letras `de` até `ate` (fora ela) de quem as escreveu, `autor`. */
interface Apagado {
  autor: number;
  de: number;
  ate: number;
}
function estaApagado(ds: Y.Snapshot['ds'], { autor, de, ate }: Apagado) {
  const pedacos = ds.clients.get(autor) ?? [];
  while (de < ate) {
    const pedaco = pedacos.find(({ clock, len }) => clock <= de && de < clock + len);
    if (!pedaco) return false;
    de = pedaco.clock + pedaco.len;
  }
  return true;
}

/** Os trechos sem lugar para o texto (o Y.XmlText), também os de dentro das colunas. */
const trechosSemTexto = (pai: Y.XmlFragment): Y.XmlElement[] =>
  pai.toArray().flatMap((no) => (!(no instanceof Y.XmlElement) ? [] : no.nodeName !== 'paragraph' ? trechosSemTexto(no) : no.length ? [] : [no]));

/**
 * O trecho criado vazio já nasce com o lugar do texto, vazio também (#649). O y-prosemirror só o criaria na primeira
 * letra: duas pessoas que começassem o mesmo trecho criavam um lugar cada uma, e a junção dos dois repetia letras.
 */
function nascerComOTexto(doc: Y.Doc) {
  doc.on('beforeObserverCalls', (tr: Y.Transaction) => {
    // o desfazer devolve o trecho com o que ele tinha
    if (!tr.local || tr.origin instanceof Y.UndoManager) return;
    const daqui = tr.beforeState.get(doc.clientID) ?? 0;
    const novos = [...tr.changed.keys()]
      .flatMap((tipo) => (tipo instanceof Y.XmlFragment ? trechosSemTexto(tipo) : []))
      .filter(({ _item: item }) => item?.id.client === doc.clientID && item.id.clock >= daqui);
    // com a mesma origem, fica no mesmo passo do desfazer
    if (novos.length) doc.transact(() => novos.forEach((trecho) => !trecho.length && trecho.insert(0, [new Y.XmlText()])), tr.origin);
  });
}

/**
 * @param troca a do roteiro que a tela leu (`Roteiro.troca`): com outra, o servidor encerra a sala, e a tela lê de novo
 * @param lido a hora do roteiro que a tela leu (`atualizadoEm`): sem o documento guardado, diz ao servidor se ele mudou
 */
export function abrirSala(id: string, troca?: number, lido?: string): Sala {
  const doc = new Y.Doc();
  nascerComOTexto(doc);
  const base = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/colab`;
  const provedor = new WebsocketProvider(base, id, doc, { connect: false, params: { ...parametrosDoTempoReal(), aba: abaDoEditor(), ...(troca === undefined ? {} : { troca: String(troca) }), ...(lido ? { lido } : {}) } });
  // as abas deste navegador trocam o texto direto, sem o servidor: a que está com outro texto não entra na conversa
  if (troca !== undefined) provedor.bcChannel += `#${troca}`;
  let gravado = new Map<number, number>();
  // apagar não muda o vetor de estado (#650): o que se apagou aqui espera à parte, até o servidor dizer que gravou
  let porApagar: Apagado[] = [];
  doc.on('afterTransaction', (tr: Y.Transaction) => {
    if (tr.origin === provedor) return;
    for (const [autor, pedacos] of tr.deleteSet.clients) for (const { clock, len } of pedacos) porApagar.push({ autor, de: clock, ate: clock + len });
  });
  const ouvintes = new Set<() => void>();
  provedor.messageHandlers[MSG_GRAVADO] = (_e, d) => {
    gravado = Y.decodeStateVector(dec.readVarUint8Array(d));
    // o servidor de uma versão anterior não diz o que está apagado: vale a gravação
    const ds = dec.hasContent(d) ? Y.decodeSnapshot(dec.readVarUint8Array(d)).ds : null;
    porApagar = ds ? porApagar.filter((a) => !estaApagado(ds, a)) : [];
    ouvintes.forEach((f) => f());
  };
  const recebendo = new Set<() => void>();
  const receber = provedor.messageHandlers[MSG_DOCUMENTO];
  let segurando = false;
  const seguradas: Uint8Array[] = [];
  const entregar = () => {
    if (!seguradas.length) return;
    recebendo.forEach((f) => f());
    let mudancas = seguradas.splice(0);
    try {
      // juntas, o editor redesenha uma vez só
      mudancas = [Y.mergeUpdates(mudancas)];
    } catch {
      // uma veio corrompida: vão uma a uma, e só ela se perde
    }
    for (const mudanca of mudancas) {
      const mensagem = cod.createEncoder();
      writeUpdate(mensagem, mudanca);
      receber(cod.createEncoder(), dec.createDecoder(cod.toUint8Array(mensagem)), provedor, false, MSG_DOCUMENTO);
    }
  };
  provedor.messageHandlers[MSG_DOCUMENTO] = (...mensagem) => {
    // só a mudança espera: a sincronização passa, porque é ela que pede e entrega o que se escreveu aqui sem conexão
    if (segurando && dec.peekVarUint(mensagem[1]) === messageYjsUpdate) {
      dec.readVarUint(mensagem[1]);
      return void seguradas.push(dec.readVarUint8Array(mensagem[1]));
    }
    recebendo.forEach((f) => f());
    receber(...mensagem);
  };
  const meu = () => Y.decodeStateVector(Y.encodeStateVector(doc)).get(doc.clientID) ?? 0;
  return {
    doc,
    provedor,
    meta: doc.getMap('meta'),
    comentarios: doc.getMap('comentarios'),
    aoGravar: (avisar) => {
      ouvintes.add(avisar);
      return () => void ouvintes.delete(avisar);
    },
    antesDeReceber: (avisar) => {
      recebendo.add(avisar);
      return () => void recebendo.delete(avisar);
    },
    segurar: (sim) => {
      segurando = sim;
      if (!sim) entregar();
    },
    entregar,
    segurada: () => seguradas.length > 0,
    pendente: () => porApagar.length > 0 || meu() > (gravado.get(doc.clientID) ?? 0),
    gravou: (ate) => [...ate].every(([quem, n]) => (gravado.get(quem) ?? 0) >= n),
  };
}

/** A sala ainda não recebeu nada: nem texto, nem metadados (ninguém a preencheu). */
export const salaVazia = (sala: Sala) => sala.doc.getXmlFragment('doc').length === 0 && sala.meta.size === 0;

// as cores e os nomes de quem está junto moram em cores.ts (sem o Yjs, #477); ficam exportados daqui também
export { PALETA, registrarCores, corDe, corSorteada, primeiroNome, iniciais, nomesCurtos, type Presente } from './cores';
import type { Presente } from './cores';

/** Ponteiros do mouse de quem mais está no roteiro. */
export function ponteirosDaSala(sala: Sala, euEmail: string): { email: string; nome: string; cor: string; cursor?: string; p: { ancora: string; fx: number; fy: number; pos?: number; dx?: number; dy?: number } }[] {
  const vistos = new Map<string, ReturnType<typeof ponteirosDaSala>[number]>();
  sala.provedor.awareness.getStates().forEach((estado, cliente) => {
    const { user: u, ponteiro: p } = estado as { user?: { name?: string; email?: string; color?: string }; ponteiro?: { ancora?: string; fx?: number; fy?: number; cursor?: string } | null };
    if (!u?.email || !p?.ancora || u.email === euEmail || cliente === sala.doc.clientID) return;
    vistos.set(u.email, { email: u.email, nome: u.name ?? u.email, cor: u.color ?? '#5f5b53', cursor: p.cursor, p: p as { ancora: string; fx: number; fy: number } });
  });
  return [...vistos.values()];
}

/** Quem mais está com o roteiro aberto agora (sem repetir a pessoa que abriu em duas abas). */
export function presentes(sala: Sala, euEmail: string): Presente[] {
  const vistos = new Map<string, Presente>();
  sala.provedor.awareness.getStates().forEach((estado, cliente) => {
    const u = (estado as { user?: { name?: string; email?: string; color?: string } }).user;
    if (!u?.email || u.email === euEmail || cliente === sala.doc.clientID) return;
    vistos.set(u.email, { nome: u.name ?? u.email, email: u.email, cor: u.color ?? '#5f5b53' });
  });
  return [...vistos.values()];
}

/** A sala em memória (os testes do Roteiro aberto, #482): o documento compartilhado sem a conexão. Um colega é outra
    sala em memória ligada a esta com `juntar`. */
export function salaEmMemoria(): { doc: Y.Doc; meta: Y.Map<unknown> } {
  const doc = new Y.Doc();
  return { doc, meta: doc.getMap('meta') };
}

/** Liga duas salas em memória: o que muda numa chega à outra, como pelo servidor. */
export function juntar(a: { doc: Y.Doc }, b: { doc: Y.Doc }): void {
  Y.applyUpdate(b.doc, Y.encodeStateAsUpdate(a.doc), 'sala');
  Y.applyUpdate(a.doc, Y.encodeStateAsUpdate(b.doc), 'sala');
  a.doc.on('update', (u: Uint8Array, origem: unknown) => origem !== 'sala' && Y.applyUpdate(b.doc, u, 'sala'));
  b.doc.on('update', (u: Uint8Array, origem: unknown) => origem !== 'sala' && Y.applyUpdate(a.doc, u, 'sala'));
}
