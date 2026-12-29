/* O Novo roteiro abre a folha na hora, e o servidor o cria por trás: assim o que se digita logo depois do Enter já cai no
   editor de verdade, com o acento, o colar e o desfazer dele. O roteiro nasce aqui com o id, a claquete e a sala (o
   documento compartilhado) já com o trecho em branco; a sala só conecta depois que o servidor o criou, e aí grava como a
   de qualquer roteiro escrito (#191). O pedido leva a sala, e o servidor já cria o roteiro com ela preenchida: quem o
   abre em seguida, noutra aba, entra no mesmo documento. Enquanto o servidor não responde, tenta de novo sozinho, sempre
   com o mesmo id: nunca nascem dois. Se ele recusa, espera a pessoa. O que se escreveu fica nesta página até a primeira
   gravação, mesmo com a folha fechada (`nascimentos.ts`). */
import { fromBase64, toBase64 } from 'lib0/buffer';
import { simpleDiffArray, simpleDiffString } from 'lib0/diff';
import * as Y from 'yjs';
import { metaDoNovo, temTexto, tituloLimpo } from '../modelo/escrito';
import { docVazio, novoId, type Meta, type Pessoa, type Roteiro } from '../modelo/tipos';
import { palpiteDoTipo } from '../modelo/trecho';
import { armazenamento, comecarPelaClaquete, descartarRoteiro, type Leitura } from './armazenamento';
import { abrirSala, type Nascimento } from './colaboracao';
import { guardarNascimento, roteiroNascendo, tirarNascimento, type RoteiroNascendo } from './nascimentos';
import { guardarTextoDaEtapa, pegarTexto, recomecarTexto, soltarTexto, textosDaEtapa, tirarTextoDaEtapa, type TextoDaEtapa } from './textoDaEtapa';

const TENTAR_DEPOIS_MS = 5000;
const TENTAR_NO_MAXIMO_MS = 30_000;
/** Acima disto, o pedido vai com a sala do começo, e o texto chega quando ela conecta. */
const SALA_NO_PEDIDO_MAX = 500_000;

/** O servidor respondeu ao pedido e a resposta não muda sozinha: o erro sem status (a rede), o 5xx (o servidor caindo),
    o 408 e o 429 pedem outra tentativa. */
const respondeu = (e: unknown) => {
  const { status = 0 } = e as { status?: number };
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
};

const letrasDo = (trecho: Y.XmlElement) => trecho.toArray().join('');
function novoTrecho(linha: string) {
  // o trecho já com o tipo que a folha daria a ele: mudar o tipo na primeira letra redesenharia o trecho, e o Chromium
  // largaria a composição do acento ("´á")
  const trecho = new Y.XmlElement('paragraph');
  trecho.setAttribute('tipo', palpiteDoTipo(linha));
  // o y-prosemirror guarda o atributo como ele é; o tipo do Yjs só fala de texto
  trecho.setAttribute('confirmado', false as unknown as string);
  if (linha) trecho.insert(0, [new Y.XmlText(linha)]);
  return trecho;
}
/**
 * Leva a folha ao texto só pela diferença, letra a letra dentro do trecho: o que um colega já escreveu nela fica.
 * @param soMinha ninguém mais tem esta folha: o trecho que sobra sai; senão só perde as letras que eram daqui
 */
function porOTexto(folha: Y.XmlFragment, texto: string, soMinha: boolean) {
  const { index, remove, insert } = simpleDiffArray((folha.toArray() as Y.XmlElement[]).map(letrasDo), texto.split('\n'));
  for (let i = 0; i < remove; i++) {
    const trecho = folha.get(index + i) as Y.XmlElement;
    const linha = insert[i] ?? '';
    const letras = simpleDiffString(letrasDo(trecho), linha);
    if (trecho.length) {
      const dentro = trecho.get(0) as Y.XmlText;
      dentro.delete(letras.index, letras.remove);
      dentro.insert(letras.index, letras.insert);
    } else if (linha) trecho.insert(0, [new Y.XmlText(linha)]);
    if (soMinha) trecho.setAttribute('tipo', palpiteDoTipo(linha));
  }
  if (insert.length > remove) folha.insert(index + remove, insert.slice(remove).map(novoTrecho));
  else if (soMinha) folha.delete(index + insert.length, remove - insert.length);
}

/** A claquete da etapa, como o roteiro novo a leva. */
interface ClaqueteDoNovo {
  titulo: string;
  redator: string;
  deFora: Partial<Meta>;
}
const metaDa = ({ titulo, redator, deFora }: ClaqueteDoNovo) => metaDoNovo(tituloLimpo(titulo), redator, deFora);
interface Quem {
  pessoa?: Pessoa;
  aoNascer: () => void;
  aoFalhar: (e: Error) => void;
}

/**
 * Começa um roteiro pela claquete da etapa e devolve o id dele; quem abre a folha o acha em `roteiroNascendo`.
 * @param comeco o que já se escreveu enquanto a folha não chegava, onde o cursor ficou nele, e como está guardado
 * @param aoFalhar a primeira falha, e a de cada tentativa que a pessoa pediu
 */
export const comecarRoteiroNascendo = ({ comeco, ...claquete }: ClaqueteDoNovo & { comeco?: { texto: string; cursor: number; guardado?: TextoDaEtapa | null } }, quem: Quem) => nascer(claquete, comeco, quem);

/**
 * @param seguida ao retomar: a claquete com que a pessoa tinha seguido (dela para a de agora, só o que mudou entra) e o
 * roteiro, se ele já existe no servidor
 */
function nascer(claquete: ClaqueteDoNovo | undefined, comeco: { texto: string; cursor: number; guardado?: TextoDaEtapa | null } | undefined, { pessoa, aoNascer, aoFalhar }: Quem, seguida?: { claquete?: ClaqueteDoNovo; existente?: Roteiro }): string {
  const guardado = comeco?.guardado;
  const id = guardado?.id ?? novoId();
  const agora = new Date().toISOString();
  const daClaquete = claquete && metaDa(claquete);
  const deAntes = seguida?.claquete && metaDa(seguida.claquete);
  const sala = abrirSala(id, 0);
  const texto = comeco?.texto ?? '';
  if (guardado?.sala) Y.applyUpdate(sala.doc, fromBase64(guardado.sala));
  sala.doc.transact(() => {
    porOTexto(sala.doc.getXmlFragment('doc'), texto, !seguida?.existente);
    if (!daClaquete || (seguida && !deAntes)) return;
    for (const k of new Set([...Object.keys(daClaquete), ...Object.keys(deAntes ?? {})]) as Set<keyof Meta>)
      if (!deAntes || JSON.stringify(daClaquete[k]) !== JSON.stringify(deAntes[k])) sala.meta.set(k, daClaquete[k] ?? '');
  });

  const meta = { ...metaDoNovo('', ''), ...(sala.meta.toJSON() as Partial<Meta>) };
  let roteiro: Roteiro = seguida?.existente ?? { id, meta, doc: docVazio(meta.layout), revisao: 1, criadoEm: agora, atualizadoEm: agora, criadoPor: pessoa, publico: true, meu: true, podeEditar: true, compartilhadoCom: [], escrito: 'sendo-escrito', aprovacao: null, troca: 0 };
  const salaDoComeco = Y.encodeStateAsUpdate(sala.doc);
  const email = pessoa?.email ?? '';
  const ateOComeco = Y.decodeStateVector(Y.encodeStateVector(sala.doc));
  if (guardado) guardarTextoDaEtapa(email, { ...guardado, texto, sala: toBase64(salaDoComeco), falta: guardado.falta && 'juntar' });

  let estado: ReturnType<Nascimento['ler']> = 'criando';
  let recusa = '';
  // um pedido saiu e a resposta não chegou: o roteiro pode existir no servidor
  let semResposta = false;
  let espera = TENTAR_DEPOIS_MS;
  let prazo: ReturnType<typeof setTimeout> | undefined;
  let tentando = false;
  let desistiu = false;
  let avisarAFalha = true;
  let fechar: (() => void) | null = null;
  const ouvintes = new Set<() => void>();
  let resolver: () => void;
  const nasceu = new Promise<void>((ok) => (resolver = ok));
  const mudar = (novo: typeof estado) => {
    estado = novo;
    ouvintes.forEach((f) => f());
  };

  const destruir = () => {
    sala.provedor.destroy();
    sala.doc.destroy();
  };
  // a sala retomada traz o que outra página escreveu: também tem de estar gravado
  const gravouTudo = () => !sala.pendente() && sala.gravou(ateOComeco);
  const entregou = () => {
    if (sala.nascimento !== este) return;
    sala.nascimento = undefined;
    if (gravouTudo()) tirarTextoDaEtapa(email, id);
    else soltarTexto(id);
    tirarNascimento(id);
    fechar?.();
  };
  /** Apaga o que o servidor pode ter criado para quem saiu em branco, até ele responder. */
  const descartar = (depois = TENTAR_DEPOIS_MS): void =>
    void descartarRoteiro(id, { emBranco: true }).catch((e) => respondeu(e) || setTimeout(descartar, depois, Math.min(depois * 2, TENTAR_NO_MAXIMO_MS)));
  const criar = async () => {
    clearTimeout(prazo);
    tentando = true;
    try {
      // a claquete de agora: quem voltou à etapa com o servidor fora do ar pode tê-la mudado
      const { titulo: t = '', ...resto } = sala.meta.toJSON() as Partial<Meta>;
      const agoraNaSala = Y.encodeStateAsUpdate(sala.doc);
      const criado = await comecarPelaClaquete(id, t, resto, { de: pessoa?.email, sala: toBase64(agoraNaSala.length > SALA_NO_PEDIDO_MAX ? salaDoComeco : agoraNaSala) });
      if (desistiu) return descartar();
      roteiro = { ...criado, troca: roteiro.troca };
      sala.provedor.params = { ...sala.provedor.params, lido: criado.atualizadoEm };
      sala.aoGravar(() => gravouTudo() && entregou());
      sala.provedor.on('closed', entregou);
      sala.provedor.connect();
      aoNascer();
      mudar('nasceu');
      resolver();
    } catch (e) {
      const recusou = respondeu(e);
      semResposta ||= !recusou;
      if (desistiu) return void (semResposta && descartar());
      const erro = e as Error;
      recusa = recusou ? erro.message : '';
      // a recusa fica escrita na folha
      if (avisarAFalha && !recusou) aoFalhar(erro);
      avisarAFalha = false;
      mudar(recusou ? 'recusado' : 'sem-conexao');
      if (recusou) return;
      prazo = setTimeout(criar, espera);
      espera = Math.min(espera * 2, TENTAR_NO_MAXIMO_MS);
    } finally {
      tentando = false;
    }
  };

  const este: RoteiroNascendo = {
    roteiro: () => roteiro,
    sala,
    nasceu,
    ler: () => estado,
    recusa: () => (estado === 'recusado' ? recusa : ''),
    // cada quebra de linha antes do cursor vale duas posições no documento: o fim de um trecho e o começo do outro
    cursor: comeco && comeco.cursor < texto.length ? 1 + comeco.cursor + (texto.slice(0, comeco.cursor).split('\n').length - 1) : 'end',
    ouvir: (f) => {
      ouvintes.add(f);
      return () => void ouvintes.delete(f);
    },
    gravouTudo,
    aoEntregar: (f) => void (fechar = f),
    tentarJa: () => {
      if (estado === 'nasceu' || tentando) return;
      avisarAFalha = true;
      mudar('criando');
      void criar();
    },
    desistir: () => {
      desistiu = true;
      clearTimeout(prazo);
      tirarTextoDaEtapa(email, id);
      tirarNascimento(id);
      destruir();
      if (semResposta && !tentando) descartar();
    },
  };
  sala.nascimento = este;
  guardarNascimento(id, este);
  void criar();
  return id;
}

/** A sala guardada ainda abre: o navegador pode ter guardado pela metade. */
function salaAbre(sala: string) {
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, fromBase64(sala));
    return doc.getXmlFragment('doc').length > 0;
  } catch {
    return false;
  } finally {
    doc.destroy();
  }
}

/** `abrir`: o roteiro existe ou está nascendo. `texto`: a pessoa decide se segue de novo com ele, e o `aviso` diz por quê. */
export type Retomada = { abrir: string } | { texto: TextoDaEtapa | null; aviso?: string } | { erro: string };
/**
 * Retoma o Seguir que ficou no meio, com o mesmo id e a mesma sala.
 * @param l o que o servidor disse do roteiro agora
 * @param claquete a de agora e a de quando a pessoa seguiu, se ela mexeu na etapa
 */
export function retomarRoteiro(t: TextoDaEtapa, l: Leitura, claquete: { agora: ClaqueteDoNovo; antes?: ClaqueteDoNovo } | undefined, quem: Quem): Retomada {
  const email = quem.pessoa?.email ?? '';
  if (l.estado === 'erro') return { erro: l.mensagem };
  if (l.estado === 'sem-permissao') return { erro: 'Você não tem acesso a este roteiro.' };
  if (l.estado === 'apagado') return { texto: recomecarTexto(email, t), aviso: 'O roteiro deste texto foi apagado.' };
  const existente = l.estado === 'ok' ? l.roteiro : undefined;
  const mudou = !!t.falta || JSON.stringify(claquete?.agora) !== JSON.stringify(claquete?.antes);
  if (existente && !mudou && (existente.troca || temTexto(existente.doc))) {
    tirarTextoDaEtapa(email, t.id);
    return { abrir: t.id };
  }
  if (existente?.troca) return { texto: recomecarTexto(email, t), aviso: 'O texto deste roteiro foi trocado. O que você escreveu está aqui.' };
  if ((!existente && !t.texto.trim()) || !salaAbre(t.sala!)) return { texto: recomecarTexto(email, t) };
  const guardado = mudou ? { ...t, falta: 'juntar' as const } : t;
  return { abrir: nascer(claquete?.agora, { texto: t.texto, cursor: t.texto.length, guardado }, quem, { claquete: claquete?.antes, existente }) };
}

/** Completa por trás, sem abrir a folha, os roteiros que ficaram no meio e que nenhuma página segura; sem o servidor, eles
    continuam guardados. */
export async function completarRoteiros(pessoa: Pessoa | undefined, aoNascer: (t: TextoDaEtapa) => void) {
  const email = pessoa?.email ?? '';
  for (const { id, sala } of textosDaEtapa(email)) {
    if (!sala || roteiroNascendo(id) || !(await pegarTexto(email, id))) continue;
    const l = await armazenamento.ler(id);
    const t = textosDaEtapa(email).find((x) => x.id === id);
    const r = t && retomarRoteiro(t, l, undefined, { pessoa, aoNascer: () => aoNascer(t), aoFalhar: () => {} });
    const nascendo = roteiroNascendo(id);
    nascendo?.aoEntregar(() => {
      nascendo.sala.provedor.destroy();
      nascendo.sala.doc.destroy();
    });
    if (!nascendo) soltarTexto(r && 'texto' in r && r.texto ? r.texto.id : id);
  }
}
