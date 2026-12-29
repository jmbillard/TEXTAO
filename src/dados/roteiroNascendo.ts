/* O Novo roteiro abre a folha na hora, e o servidor o cria por trás: assim o que se digita logo depois do Enter já cai no
   editor de verdade, com o acento, o colar e o desfazer dele. O roteiro nasce aqui com o id, a claquete e a sala (o
   documento compartilhado) já com o trecho em branco; a sala só conecta depois que o servidor o criou, e aí grava como a
   de qualquer roteiro escrito (#191). O pedido leva a sala, e o servidor já cria o roteiro com ela preenchida: quem o
   abre em seguida, noutra aba, entra no mesmo documento. Enquanto o servidor não responde, tenta de novo sozinho, sempre
   com o mesmo id: nunca nascem dois. Se ele recusa, espera a pessoa. O que se escreveu fica nesta página até a primeira
   gravação, mesmo com a folha fechada (`nascimentos.ts`). */
import { toBase64 } from 'lib0/buffer';
import * as Y from 'yjs';
import { metaDoNovo, tituloLimpo } from '../modelo/escrito';
import { docVazio, novoId, type Meta, type Pessoa, type Roteiro } from '../modelo/tipos';
import { palpiteDoTipo } from '../modelo/trecho';
import { comecarPelaClaquete, descartarRoteiro } from './armazenamento';
import { abrirSala, type Nascimento } from './colaboracao';
import { guardarNascimento, tirarNascimento, type RoteiroNascendo } from './nascimentos';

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

/**
 * Começa um roteiro pela claquete da etapa e devolve o id dele; quem abre a folha o acha em `roteiroNascendo`.
 * @param comeco o que já se escreveu enquanto a folha não chegava, e onde o cursor ficou nele
 * @param aoFalhar a primeira falha, e a de cada tentativa que a pessoa pediu
 */
export function comecarRoteiroNascendo({ titulo, redator, deFora, comeco }: { titulo: string; redator: string; deFora: Partial<Meta>; comeco?: { texto: string; cursor: number } }, { pessoa, aoNascer, aoFalhar }: { pessoa?: Pessoa; aoNascer: () => void; aoFalhar: (e: Error) => void }): string {
  const id = novoId();
  const agora = new Date().toISOString();
  const meta = metaDoNovo(tituloLimpo(titulo), redator, deFora);
  let roteiro: Roteiro = { id, meta, doc: docVazio(meta.layout), revisao: 1, criadoEm: agora, atualizadoEm: agora, criadoPor: pessoa, publico: true, meu: true, podeEditar: true, compartilhadoCom: [], escrito: 'sendo-escrito', aprovacao: null, troca: 0 };
  const sala = abrirSala(id, roteiro.troca);
  const texto = comeco?.texto ?? '';
  sala.doc.transact(() => {
    const trechos = texto.split('\n').map((linha) => {
      // o trecho já com o tipo que a folha daria a ele: mudar o tipo na primeira letra redesenharia o trecho, e o Chromium
      // largaria a composição do acento ("´á")
      const trecho = new Y.XmlElement('paragraph');
      trecho.setAttribute('tipo', palpiteDoTipo(linha));
      // o y-prosemirror guarda o atributo como ele é; o tipo do Yjs só fala de texto
      trecho.setAttribute('confirmado', false as unknown as string);
      if (linha) trecho.insert(0, [new Y.XmlText(linha)]);
      return trecho;
    });
    sala.doc.getXmlFragment('doc').insert(0, trechos);
    for (const [k, v] of Object.entries(meta)) sala.meta.set(k, v);
  });

  const salaDoComeco = Y.encodeStateAsUpdate(sala.doc);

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
  const entregou = () => {
    if (sala.nascimento !== este) return;
    sala.nascimento = undefined;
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
      sala.aoGravar(() => sala.pendente() || entregou());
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
