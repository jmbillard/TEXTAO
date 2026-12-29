/* O Novo roteiro abre a folha na hora, e o servidor o cria por trás: assim o que se digita logo depois do Enter já cai no
   editor de verdade, com o acento, o colar e o desfazer dele. O roteiro nasce aqui com o id, a claquete e a sala (o
   documento compartilhado) já com o trecho em branco; a sala só conecta depois que o servidor o criou, e aí grava como a
   de qualquer roteiro escrito (#191). Enquanto o servidor não responde ou recusa, tenta de novo sozinho, sempre com o
   mesmo id: nunca nascem dois. O que se escreveu fica nesta página até a primeira gravação, mesmo com a folha fechada. */
import * as Y from 'yjs';
import { metaDoNovo, tituloLimpo } from '../modelo/escrito';
import { docVazio, novoId, type Meta, type Pessoa, type Roteiro } from '../modelo/tipos';
import { palpiteDoTipo } from '../modelo/trecho';
import { comecarPelaClaquete, descartarRoteiro } from './armazenamento';
import { abrirSala, type Nascimento, type Sala } from './colaboracao';

export interface RoteiroNascendo extends Nascimento {
  /** o roteiro: o montado aqui, ou o do servidor depois que nasceu */
  roteiro(): Roteiro;
  sala: Sala;
  /** resolve quando o servidor cria o roteiro */
  nasceu: Promise<void>;
  /** tenta criar já, sem esperar a próxima vez (o Ctrl+S, o Seguir de novo) */
  tentarJa(): void;
  /** a pessoa saiu da folha em branco: o roteiro não chega a nascer, ou some se já estava a caminho */
  desistir(): void;
}

const TENTAR_DEPOIS_MS = 5000;
const TENTAR_NO_MAXIMO_MS = 30_000;

/** Os que o servidor ainda não criou, ou criou e ainda não têm a primeira gravação da sala. */
const nascendo = new Map<string, RoteiroNascendo>();

export const roteiroNascendo = (id: string): RoteiroNascendo | null => nascendo.get(id) ?? null;
export const haRoteiroPorNascer = () => [...nascendo.values()].some((n) => n.ler() !== 'nasceu');

/**
 * Começa um roteiro pela claquete da etapa e devolve o id dele; quem abre a folha o acha em `roteiroNascendo`.
 * @param aoFalhar a primeira falha, e a de cada tentativa que a pessoa pediu
 */
export function comecarRoteiroNascendo({ titulo, redator, deFora }: { titulo: string; redator: string; deFora: Partial<Meta> }, { pessoa, aoNascer, aoFalhar }: { pessoa?: Pessoa; aoNascer: () => void; aoFalhar: (e: Error) => void }): string {
  const id = novoId();
  const agora = new Date().toISOString();
  const meta = metaDoNovo(tituloLimpo(titulo), redator, deFora);
  let roteiro: Roteiro = { id, meta, doc: docVazio(meta.layout), revisao: 1, criadoEm: agora, atualizadoEm: agora, criadoPor: pessoa, publico: true, meu: true, podeEditar: true, compartilhadoCom: [], escrito: 'sendo-escrito', aprovacao: null, troca: 0 };
  const sala = abrirSala(id, roteiro.troca);
  sala.doc.transact(() => {
    // o trecho já com o tipo que a folha daria a ele em branco: mudar o tipo na primeira letra redesenharia o trecho, e o
    // Chromium largaria a composição do acento ("´á")
    const trecho = new Y.XmlElement('paragraph');
    trecho.setAttribute('tipo', palpiteDoTipo(''));
    // o y-prosemirror guarda o atributo como ele é; o tipo do Yjs só fala de texto
    trecho.setAttribute('confirmado', false as unknown as string);
    sala.doc.getXmlFragment('doc').insert(0, [trecho]);
    for (const [k, v] of Object.entries(meta)) sala.meta.set(k, v);
  });

  let estado: ReturnType<Nascimento['ler']> = 'criando';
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
    nascendo.delete(id);
    fechar?.();
  };
  const criar = async () => {
    clearTimeout(prazo);
    tentando = true;
    try {
      // a claquete de agora: quem voltou à etapa com o servidor fora do ar pode tê-la mudado
      const { titulo: t = '', ...resto } = sala.meta.toJSON() as Partial<Meta>;
      const criado = await comecarPelaClaquete(id, t, resto);
      if (desistiu) return void descartarRoteiro(id, { emBranco: true }).catch(() => {});
      roteiro = { ...criado, troca: roteiro.troca };
      sala.provedor.params = { ...sala.provedor.params, lido: criado.atualizadoEm };
      sala.aoGravar(() => sala.pendente() || entregou());
      sala.provedor.on('closed', entregou);
      sala.provedor.connect();
      aoNascer();
      mudar('nasceu');
      resolver();
    } catch (e) {
      if (desistiu) return;
      const erro = e as Error & { status?: number };
      if (avisarAFalha) aoFalhar(erro);
      avisarAFalha = false;
      mudar(erro.status ? 'recusado' : 'sem-conexao');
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
    ouvir: (f) => {
      ouvintes.add(f);
      return () => void ouvintes.delete(f);
    },
    aoEntregar: (f) => void (fechar = f),
    tentarJa: () => {
      if (estado === 'nasceu' || tentando) return;
      avisarAFalha = true;
      void criar();
    },
    desistir: () => {
      desistiu = true;
      clearTimeout(prazo);
      nascendo.delete(id);
      destruir();
    },
  };
  sala.nascimento = este;
  nascendo.set(id, este);
  void criar();
  return id;
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => nascendo.forEach((n) => n.tentarJa()));
  // o texto do roteiro que o servidor ainda não criou só existe nesta página: o navegador pergunta antes de fechar
  window.addEventListener('beforeunload', (e) => {
    if (haRoteiroPorNascer()) e.preventDefault();
  });
}
