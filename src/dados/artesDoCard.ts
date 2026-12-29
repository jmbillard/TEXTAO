import type { ArteDoCard, ArteEmDuvida, ProducaoAberta, RespostaDoCardAberto } from './armazenamento';
import { comOPrefixo, ehAlteracao } from '../modelo/alteracoes';
import { ehMexida } from '../modelo/copiaDasArtes';
import { chaveDeArte } from '../modelo/diferencas';
import { podeEditarOTexto, podeMexerNaArte } from '../modelo/papeis';
import { porNaArte, tirarDaArte } from '../modelo/designerDaArte';
import { proximoUsoDeIa, type UsoDeIa } from '../modelo/usoDeIa';

/* As Artes do card (#479, a spec #478): o núcleo da Mudança de arte no navegador, sem React. As telas que mostram as
   artes de um card (o card aberto, a lateral da revisão e o Hoje) só pedem e desenham: o núcleo muda a lista na
   hora, põe o pedido na fila do card (o último pedido vence, #289; os da mesma arte vão um depois do outro), aceita a
   Produção que o servidor devolve quando é a do último pedido, tira da lista a mudança recusada (com o aviso pronto, num
   formato só), guarda o desfazer da última mudança desfazível e responde quem pode mexer e quem pode mudar.

   O servidor fica atrás de um adaptador: o HTTP (`artesDoCardNoServidor.ts`, as funções do armazenamento) e o em
   memória daqui (os testes, o tour e o modo sem servidor). */

/** O que as Artes do card pedem ao servidor. */
export type PedidoDasArtes =
  | { tipo: 'arte'; arte: string; acao: 'marcar' | 'desmarcar' | 'apagar' | 'voltar' | 'incluir' }
  | { tipo: 'alteracao'; texto: string }
  | { tipo: 'renomear'; antes: string; depois: string; desfazendo: boolean }
  | { tipo: 'apontar'; duvida: ArteEmDuvida; arte: string; desfazendo: boolean }
  /** o fogo e o uso de IA (#548) vão com o nível: repetir o pedido não sobe de novo */
  | { tipo: 'fogo'; arte: string; nivel: Fogo }
  | { tipo: 'ia'; arte: string; nivel: UsoDeIa }
  /** #541: pôr (`entra`) ou tirar uma pessoa da arte */
  | { tipo: 'designer'; arte: string; designer: string; entra: boolean };

/** O que o servidor responde: a Produção aberta (e o card da tela) de novo e o aviso do Trello que falhou. */
export type RespostaDasArtes = Partial<Pick<RespostaDoCardAberto, 'aberta' | 'producao' | 'aviso'>>;

/** A costura com o servidor: um pedido, a resposta (ou a recusa, um erro com a mensagem). */
export interface AdaptadorDasArtes {
  pedir(pedido: PedidoDasArtes): Promise<RespostaDasArtes>;
  /** a Produção que o card leu (o em memória do modo sem servidor guarda as artes dela) */
  leu?(lista: { artes: readonly ArteDoCard[]; emDuvida: readonly ArteEmDuvida[] }): void;
  /** as artes do card como o servidor as tem: a falha deixa a dúvida se o pedido gravou */
  reler?(): Promise<Pick<ProducaoAberta, 'artesDoCard' | 'artesEmDuvida'>>;
}

/** A última mudança desfazível das artes (a caixinha do desfazer), com a vez dela (o instante). */
export type DesfazerDasArtes = { vez: number } & (
  | { tipo: 'apagou'; arte: ArteDoCard; lugar: number }
  | { tipo: 'renomeou'; antes: string; depois: string }
  | { tipo: 'apontou'; duvida: ArteEmDuvida; arte: string }
  /** a arte ou a alteração marcada pronta (ou desmarcada): `feita` é como ela ficou */
  | { tipo: 'marcou'; nome: string; feita: boolean }
);

export interface EstadoDasArtes {
  /** as artes do card, com as alterações; null antes da primeira leitura */
  artes: readonly ArteDoCard[] | null;
  /** "qual arte é esta?" (#347); null antes da primeira leitura */
  emDuvida: readonly ArteEmDuvida[] | null;
  /** a arte que acabou de ser apagada, enquanto o desfazer dela vale (a lista continua à vista mesmo vazia) */
  apagada: ArteDoCard | null;
  desfazer: DesfazerDasArtes | null;
}

/** O que cada mudança entrega: deu certo, e o aviso pronto para a tela ('' sem aviso). */
export interface Resultado {
  ok: boolean;
  aviso: string;
}

/** Um pedido de fora das artes na fila do card (o card aberto manda outros: a atração, a campanha…). */
export interface PedidoNaFila {
  /** é o último pedido feito no card (a resposta dele vale) */
  ultimo(): boolean;
  /** o pedido acabou (respondido ou recusado) */
  sair(): void;
}

export interface ArtesDoCard {
  ler(): EstadoDasArtes;
  /** a mudança do estado; devolve o "parar de ouvir" */
  ouvir(f: () => void): () => void;
  /** a resposta do último pedido das artes: a Produção aberta (null quando não é a do último) e o card da tela */
  aoResponder(f: (r: { aberta: ProducaoAberta | null; producao: RespostaDasArtes['producao'] }) => void): () => void;
  /** a Produção lida (ou respondida) fora das artes: a lista passa a ser a dela */
  receber(aberta: Pick<ProducaoAberta, 'artesDoCard' | 'artesEmDuvida'>): void;
  /** um pedido de fora das artes entra na fila do card */
  entrar(): PedidoNaFila;
  /** uma releitura começa: devolve o "ainda vale?" (nenhum pedido feito depois dela nem a caminho). A resposta do pedido
      pode ter saído antes do que a releitura trouxe: a que não vale chama `relerDepois` uma vez, sem pedido a caminho */
  leitura(relerDepois?: () => void): () => boolean;

  marcar(nome: string): Promise<Resultado>;
  /** a arte ou a alteração marcada pronta (ou desmarcada), com o desfazer: o card aberto e a revisão (#234, #480, #565) */
  marcarComDesfazer(nome: string): Promise<Resultado>;
  apagar(nome: string): Promise<Resultado>;
  /** o nome da arte na cópia do card; nada volta ao roteiro (ADR 0014) */
  renomear(antes: string, depois: string): Promise<Resultado>;
  /** "usar a do roteiro" (#487): a arte mexida volta ao nome de origem, uma de cada vez (o renomear, com o desfazer) */
  usarADoRoteiro(nome: string): Promise<Resultado>;
  apontar(duvida: ArteEmDuvida, arte: string): Promise<Resultado>;
  incluir(nome: string): Promise<Resultado>;
  incluirAlteracao(texto: string): Promise<Resultado>;
  subirFogo(nome: string): Promise<Resultado>;
  /** #548: o uso de IA da arte sobe um nível; do 4 volta a sem IA */
  subirIa(nome: string): Promise<Resultado>;
  /** #541: pôr (`entra`) ou tirar uma pessoa da arte */
  designerDaArte(nome: string, designer: string, entra: boolean): Promise<Resultado>;
  /** desfaz a última mudança desfazível (devolver a arte apagada, o nome de antes, a pergunta, a alteração) */
  desfazer(): Promise<Resultado>;
  /** a caixinha fechou (ou outra mudança do card tomou o lugar dela) */
  esquecerDesfazer(): void;
}

export interface Opcoes {
  /** o instante (a vez do desfazer); nos testes, um relógio de mentira */
  agora?: () => number;
  /** quanto tempo a arte apagada fica à vista para o desfazer (ms) */
  prazoDaApagada?: number;
  /** quanto um pedido espera pela resposta antes de contar como sem resposta (ms) */
  prazoDoPedido?: number;
}

const SEM_RESPOSTA = 'o servidor não respondeu.';
const NADA: Resultado = { ok: true, aviso: '' };

type Lista = { artes: readonly ArteDoCard[]; emDuvida: readonly ArteEmDuvida[] };

/**
 * Quem pode nas artes do card (#339, #395), a regra base em `podeMexerNaArte`:
 * - **mexer** (marcar e renomear): quem atribui arte na praça do card (o administrador também) ou o designer do card;
 * - **mudar** (apagar, o fogo, incluir, apontar a dúvida e o resto do card): quem atribui arte e tem a ligação de
 *   designer, ou o designer do card;
 * - **marcas** (a complexidade e o uso de IA de cada arte): como o mexer, em qualquer etapa (a Entregue também);
 * - **editarOTexto** de um item (#605, `podeEditarOTexto`): quem mexe, qualquer um; quem edita chamadas, a alteração
 *   que ele incluiu.
 * @param podeAtribuir a pessoa tem "atribuir arte" na praça do card
 * @param voce o nome de designer de quem usa (a ligação), ou null
 * @param designers os designers do card
 * @param edita a pessoa edita chamadas
 */
export function quemPodeNasArtes({ podeAtribuir, voce = null, designers = [], edita = false }: { podeAtribuir: boolean; voce?: string | null; designers?: readonly string[]; edita?: boolean }): { mexer: boolean; mudar: boolean; marcas: boolean; editarOTexto: (a: ArteDoCard) => boolean } {
  const doCard = podeMexerNaArte({ podeAtribuir: false, voce, designers });
  const mexer = podeAtribuir || doCard;
  return { mexer, mudar: (!!voce && podeAtribuir) || doCard, marcas: mexer, editarOTexto: (a) => podeEditarOTexto({ mexe: mexer, edita, alteracao: ehAlteracao(a.nome), incluiu: !!a.incluidaPorVoce }) };
}

type Fogo = NonNullable<ArteDoCard['fogo']>;
const proximoFogo = (f: ArteDoCard['fogo']): Fogo => (f === 3 ? 1 : ((f + 1) as 2 | 3));
const nova = (nome: string): ArteDoCard => ({ nome, itens: [nome], feita: false, fogo: 1 });
const chavesDe = (a: ArteDoCard) => [a.nome, ...a.itens].map(chaveDeArte);
const temArte = (l: readonly ArteDoCard[], nome: string) => l.some((a) => chavesDe(a).includes(chaveDeArte(nome)));
/** Os nomes de arte de que o pedido trata: o de antes e o de depois. */
function nomesDoPedido(p: PedidoDasArtes): string[] {
  switch (p.tipo) {
    case 'renomear':
      return [p.antes, p.depois];
    case 'apontar':
      return [p.arte, p.duvida.texto];
    case 'alteracao':
      return [comOPrefixo(p.texto)];
    default:
      return [p.arte];
  }
}
/** A arte com a pessoa posta ou tirada (#541); a que fica sem ninguém fica sem a lista. */
const comDesigner = (a: ArteDoCard, designer: string, entra: boolean): ArteDoCard => {
  const designers = entra ? porNaArte(a.designers ?? [], designer) : tirarDaArte(a.designers ?? [], designer);
  const { designers: _, ...sem } = a;
  return designers.length ? { ...sem, designers } : sem;
};

export function criarArtesDoCard(adaptador: AdaptadorDasArtes, { agora = Date.now, prazoDaApagada = 8000 /* o PRAZO_DO_DESFAZER da caixinha */, prazoDoPedido = 110_000 /* depois dos 100 s em que o Cloudflare desiste do servidor */ }: Opcoes = {}): ArtesDoCard {
  let estado: EstadoDasArtes = { artes: null, emDuvida: null, apagada: null, desfazer: null };
  const ouvintes = new Set<() => void>();
  const respostas = new Set<Parameters<ArtesDoCard['aoResponder']>[0]>();
  // a fila do card: a vez do último pedido e quantos estão a caminho
  let ultimo = 0;
  let aCaminho = 0;
  // a tela é o que o servidor disse por último mais os pedidos sem resposta, na ordem: o que falha sai, e o resto fica
  let doServidor: Lista | null = null;
  // (o `naHora` pode passar por cima do que o servidor já fez: fazê-lo de novo não muda nada)
  const pendentes = new Set<{ chaves: readonly string[]; naHora: (l: Lista) => Lista; acabou: Promise<void> }>();
  const porReler = new Set<() => void>();
  const relerSeParou = () => {
    if (aCaminho) return;
    const agora = [...porReler];
    porReler.clear();
    for (const f of agora) f();
  };
  let prazo: ReturnType<typeof setTimeout> | null = null;

  const mudar = (m: Partial<EstadoDasArtes>) => {
    estado = { ...estado, ...m };
    for (const f of [...ouvintes]) f();
  };
  const lista = (): Lista => ({ artes: estado.artes ?? [], emDuvida: estado.emDuvida ?? [] });
  const comArtes = (f: (l: readonly ArteDoCard[]) => ArteDoCard[]) => (l: Lista): Lista => ({ ...l, artes: f(l.artes) });
  const base = (): Lista => doServidor ?? { artes: [], emDuvida: [] };
  const mostrar = () => {
    if (!doServidor && !pendentes.size) return mudar({ artes: null, emDuvida: null });
    mudar([...pendentes].reduce((l, p) => p.naHora(l), base()));
  };

  const entrar = (): PedidoNaFila & { vez: number } => {
    const vez = ++ultimo;
    aCaminho += 1;
    let saiu = false;
    return {
      vez,
      ultimo: () => vez === ultimo,
      sair: () => {
        if (saiu) return;
        saiu = true;
        aCaminho -= 1;
        relerSeParou();
      },
    };
  };

  const leitura = (relerDepois?: () => void) => {
    const vez = ultimo;
    return () => {
      const vale = vez === ultimo && !aCaminho;
      if (!vale && relerDepois) {
        porReler.add(relerDepois);
        relerSeParou();
      }
      return vale;
    };
  };
  const receber = (l: Pick<ProducaoAberta, 'artesDoCard' | 'artesEmDuvida'>) => {
    doServidor = { artes: l.artesDoCard ?? [], emDuvida: l.artesEmDuvida ?? [] };
    adaptador.leu?.(doServidor);
    mostrar();
  };
  /** Lê as artes do servidor, quando os pedidos a caminho acabarem. Sem rede, as telas releem quando ela volta. */
  const conferir = () => {
    if (!adaptador.reler) return;
    const vale = leitura(conferir);
    adaptador.reler().then(
      (l) => vale() && receber(l),
      () => {},
    );
  };

  /** O pedido ao servidor; passado o prazo, conta como sem resposta (o pendurado não prende os da mesma arte). */
  const pedir = async (pedido: PedidoDasArtes): Promise<RespostaDasArtes> => {
    let relogio: ReturnType<typeof setTimeout> | undefined;
    const passou = new Promise<never>((_, falha) => (relogio = setTimeout(() => falha(new Error(SEM_RESPOSTA)), prazoDoPedido)));
    try {
      return await Promise.race([adaptador.pedir(pedido), passou]);
    } finally {
      clearTimeout(relogio);
    }
  };

  /** Uma mudança: na hora na tela, e o pedido, depois dos que já mexem na mesma arte (os das outras seguem juntos). A
      recusa tira só ela da tela. `jaExiste`: a arte incluída já está no card, e a lista é a dele. */
  const agir = async (oQue: string, pedido: PedidoDasArtes, naHora: (l: Lista) => Lista): Promise<Resultado & { jaExiste?: boolean }> => {
    const nomes = nomesDoPedido(pedido);
    const chaves = [...nomes.map(chaveDeArte), ...lista().artes.filter((a) => nomes.includes(a.nome)).flatMap(chavesDe)];
    const antes = [...pendentes].filter((p) => p.chaves.some((k) => chaves.includes(k))).map((p) => p.acabou);
    let acabar = () => {};
    const este = { chaves, naHora, acabou: new Promise<void>((ok) => (acabar = ok)) };
    const vez = entrar();
    pendentes.add(este);
    mostrar();
    /** O servidor respondeu: a lista dele vale se o pedido é o último, e as telas ficam sabendo. */
    const chegou = (r: RespostaDasArtes) => {
      const daUltimo = vez.ultimo();
      pendentes.delete(este);
      doServidor = r.aberta && daUltimo ? { artes: r.aberta.artesDoCard ?? [], emDuvida: r.aberta.artesEmDuvida ?? [] } : naHora(base());
      // a resposta do último chegou antes desta: pode não ter o que esta gravou
      if (!daUltimo && aCaminho === 1) porReler.add(conferir);
      mostrar();
      if ((r.aberta && daUltimo) || r.producao) for (const f of [...respostas]) f({ aberta: daUltimo ? (r.aberta ?? null) : null, producao: r.producao });
    };
    try {
      if (antes.length) await Promise.all(antes);
      const r = await pedir(pedido);
      chegou(r);
      return { ok: true, aviso: r.aviso ?? '' };
    } catch (e) {
      const { status, corpo } = e as { status?: number; corpo?: RespostaDasArtes | null };
      const jaExiste = status === 409 && !!corpo?.aberta;
      if (jaExiste) chegou(corpo);
      else {
        pendentes.delete(este);
        porReler.add(conferir);
        mostrar();
      }
      return { ok: false, jaExiste, aviso: `Não ${oQue}: ${e instanceof Error && e.message ? e.message : SEM_RESPOSTA}` };
    } finally {
      acabar();
      vez.sair();
    }
  };
  const so = ({ ok, aviso }: Resultado): Resultado => ({ ok, aviso });

  /** Inclui uma arte ou uma alteração. A que já está no card e a tela não mostrava (a resposta do incluir de antes se
      perdeu, ou outra pessoa a pôs) vale como incluída. */
  const porNoCard = async (oQue: string, pedido: PedidoDasArtes, nome: string): Promise<Resultado> => {
    const jaVia = temArte(lista().artes, nome);
    const r = await agir(oQue, pedido, comArtes((l) => (temArte(l, nome) ? [...l] : [...l, nova(nome)])));
    return r.jaExiste && !jaVia ? NADA : so(r);
  };

  const guardar = (d: DesfazerDasArtes | null) => mudar({ desfazer: d });
  /** a recusa tira o desfazer da mudança recusada (não o de uma mudança feita depois) */
  const esquecerSe = (d: DesfazerDasArtes) => estado.desfazer === d && guardar(null);
  const largarApagada = () => {
    if (prazo) clearTimeout(prazo);
    prazo = null;
    if (estado.apagada) mudar({ apagada: null });
  };

  const marcarComo = (nome: string, feita: boolean) =>
    agir(feita ? 'marcou a arte' : 'desmarcou a arte', { tipo: 'arte', arte: nome, acao: feita ? 'marcar' : 'desmarcar' }, comArtes((l) => l.map((x) => (x.nome === nome ? { ...x, feita } : x)))).then(so);
  const feitaAgora = (nome: string) => !!lista().artes.find((a) => a.nome === nome)?.feita;

  const renomear = async (antes: string, depois: string, desfazendo: boolean): Promise<Resultado> => {
    let d: DesfazerDasArtes | null = null;
    if (desfazendo) guardar(null);
    else guardar((d = { tipo: 'renomeou', antes, depois, vez: agora() }));
    // o nome de origem fica com a arte (ADR 0014): é ele que diz se a cópia do card está mexida
    const r = await agir(desfazendo ? 'devolveu o nome da arte' : 'mudou o texto da arte', { tipo: 'renomear', antes, depois, desfazendo }, comArtes((l) => l.map((x) => (x.nome === antes && !l.some((o) => o !== x && chavesDe(o).includes(chaveDeArte(depois))) ? { ...x, nome: depois, itens: x.itens.length > 1 ? x.itens : [depois] } : x))));
    if (d && !r.ok) esquecerSe(d);
    return so(r);
  };

  const apontar = async (duvida: ArteEmDuvida, arte: string, desfazendo: boolean): Promise<Resultado> => {
    let d: DesfazerDasArtes | null = null;
    if (desfazendo) guardar(null);
    else guardar((d = { tipo: 'apontou', duvida, arte, vez: agora() }));
    const naHora = (l: Lista): Lista =>
      desfazendo
        ? { emDuvida: [...l.emDuvida.filter((x) => x.texto !== duvida.texto), duvida], artes: l.artes.map((x) => (x.nome === duvida.texto ? { ...x, nome: arte, itens: [arte] } : x)) }
        : { emDuvida: l.emDuvida.filter((x) => x.texto !== duvida.texto), artes: l.artes.map((x) => (x.nome === arte ? { ...x, nome: duvida.texto, itens: [duvida.texto] } : x)) };
    const r = await agir(desfazendo ? 'devolveu o nome da arte' : 'apontou a arte', { tipo: 'apontar', duvida, arte, desfazendo }, naHora);
    if (d && !r.ok) esquecerSe(d);
    return so(r);
  };

  const devolver = (d: Extract<DesfazerDasArtes, { tipo: 'apagou' }>) => {
    largarApagada();
    guardar(null);
    // incluída de novo depois de apagada: já está no card
    if (temArte(lista().artes, d.arte.nome)) return Promise.resolve(NADA);
    return agir('devolveu a arte', { tipo: 'arte', arte: d.arte.nome, acao: 'voltar' }, comArtes((l) => (temArte(l, d.arte.nome) ? [...l] : [...l.slice(0, d.lugar), d.arte, ...l.slice(d.lugar)]))).then(so);
  };

  return {
    ler: () => estado,
    ouvir(f) {
      ouvintes.add(f);
      return () => void ouvintes.delete(f);
    },
    aoResponder(f) {
      respostas.add(f);
      return () => void respostas.delete(f);
    },
    receber,
    entrar: () => {
      const { ultimo: u, sair } = entrar();
      return { ultimo: u, sair };
    },
    leitura,

    marcar: (nome) => marcarComo(nome, !feitaAgora(nome)),
    marcarComDesfazer(nome) {
      const feita = !feitaAgora(nome);
      const d: DesfazerDasArtes = { tipo: 'marcou', nome, feita, vez: agora() };
      guardar(d);
      return marcarComo(nome, feita);
    },
    async apagar(nome) {
      const artes = lista().artes;
      const lugar = artes.findIndex((x) => x.nome === nome);
      if (lugar < 0) return NADA;
      const d: DesfazerDasArtes = { tipo: 'apagou', arte: artes[lugar], lugar, vez: agora() };
      if (prazo) clearTimeout(prazo);
      mudar({ apagada: d.arte, desfazer: d });
      prazo = setTimeout(largarApagada, prazoDaApagada);
      const r = await agir('apagou a arte', { tipo: 'arte', arte: nome, acao: 'apagar' }, comArtes((l) => l.filter((x) => x.nome !== nome)));
      if (!r.ok && estado.desfazer === d) {
        largarApagada();
        guardar(null);
      }
      return so(r);
    },
    renomear: (antes, depois) => renomear(antes, depois, false),
    async usarADoRoteiro(nome) {
      const a = lista().artes.find((x) => x.nome === nome);
      if (!a || !ehMexida(a)) return NADA;
      return renomear(nome, a.origem!, false);
    },
    apontar: (duvida, arte) => apontar(duvida, arte, false),
    async incluir(nome) {
      const n = nome.trim();
      if (!n) return NADA;
      return porNoCard('incluiu a arte', { tipo: 'arte', arte: n, acao: 'incluir' }, n);
    },
    async incluirAlteracao(texto) {
      const t = texto.trim();
      if (!t) return NADA;
      return porNoCard('incluiu a alteração', { tipo: 'alteracao', texto: t }, comOPrefixo(t));
    },
    subirFogo(nome) {
      const nivel = proximoFogo(lista().artes.find((x) => x.nome === nome)?.fogo ?? 1);
      return agir('mudou o fogo', { tipo: 'fogo', arte: nome, nivel }, comArtes((l) => l.map((x) => (x.nome === nome ? { ...x, fogo: nivel } : x)))).then(so);
    },
    subirIa(nome) {
      const nivel = proximoUsoDeIa(lista().artes.find((x) => x.nome === nome)?.ia ?? 0);
      return agir('mudou o uso de IA', { tipo: 'ia', arte: nome, nivel }, comArtes((l) => l.map((x) => (x.nome === nome ? { ...x, ia: nivel } : x)))).then(so);
    },
    designerDaArte: (nome, designer, entra) =>
      agir(entra ? `pôs ${designer} na arte` : `tirou ${designer} da arte`, { tipo: 'designer', arte: nome, designer, entra }, comArtes((l) => l.map((x) => (x.nome === nome ? comDesigner(x, designer, entra) : x)))).then(so),
    async desfazer() {
      const d = estado.desfazer;
      if (!d) return NADA;
      switch (d.tipo) {
        case 'apagou':
          return devolver(d);
        case 'renomeou':
          return renomear(d.depois, d.antes, true);
        case 'apontou':
          return apontar(d.duvida, d.arte, true);
        case 'marcou':
          guardar(null);
          return marcarComo(d.nome, !d.feita);
      }
    },
    esquecerDesfazer: () => estado.desfazer && guardar(null),
  };
}

/* ---------- o adaptador em memória ---------- */

export interface AdaptadorEmMemoria extends AdaptadorDasArtes {
  /** os pedidos que chegaram, em ordem */
  readonly pedidos: PedidoDasArtes[];
  /** as artes como o "servidor" em memória as tem agora */
  ler(): Lista;
  /** os próximos pedidos esperam o `soltar` para responder (o servidor já os aplicou, na ordem em que chegaram) */
  segurar(): void;
  /** responde os pedidos que esperam (só o de índice `i` na ordem de chegada, ou todos) e para de segurar */
  soltar(i?: number): Promise<void>;
  /** o próximo pedido é recusado com essa mensagem */
  recusar(motivo: string): void;
  /** o próximo pedido responde com esse aviso (o Trello que falhou) */
  avisar(aviso: string): void;
}

/**
 * O servidor de mentira das Artes do card: guarda as artes, aplica cada pedido quando ele chega e responde com a
 * Produção aberta de novo. Serve aos testes, ao tour e ao modo sem servidor.
 * @param inicial as artes e as dúvidas que o "servidor" já tem
 * @param guardaALeitura o modo sem servidor: as artes que o card leu passam a ser as do "servidor" (nos testes, o
 * "servidor" fica com as dele, para a resposta poder trazer outra lista)
 */
export function adaptadorEmMemoria(inicial: { artes?: readonly ArteDoCard[]; emDuvida?: readonly ArteEmDuvida[] } = {}, { guardaALeitura = false } = {}): AdaptadorEmMemoria {
  let artes: ArteDoCard[] = [...(inicial.artes ?? [])];
  let emDuvida: ArteEmDuvida[] = [...(inicial.emDuvida ?? [])];
  const apagadas = new Map<string, { arte: ArteDoCard; lugar: number }>();
  const pedidos: PedidoDasArtes[] = [];
  let segurando = false;
  let esperando: { soltar: () => void }[] = [];
  let recusa: string | null = null;
  let aviso = '';

  const achar = (nome: string) => {
    const i = artes.findIndex((a) => a.nome === nome);
    if (i < 0) throw new Error(`a arte ${nome} não está no card.`);
    return i;
  };
  const aplicar = (p: PedidoDasArtes) => {
    switch (p.tipo) {
      case 'arte': {
        if (p.acao === 'incluir') artes = [...artes, nova(p.arte)];
        else if (p.acao === 'voltar') {
          const a = apagadas.get(p.arte);
          if (!a) throw new Error(`a arte ${p.arte} não foi apagada.`);
          apagadas.delete(p.arte);
          artes = [...artes.slice(0, a.lugar), a.arte, ...artes.slice(a.lugar)];
        } else {
          const i = achar(p.arte);
          if (p.acao === 'apagar') {
            apagadas.set(p.arte, { arte: artes[i], lugar: i });
            artes = artes.filter((_, j) => j !== i);
          } else artes = artes.map((a, j) => (j === i ? { ...a, feita: p.acao === 'marcar' } : a));
        }
        return;
      }
      case 'alteracao':
        artes = [...artes, nova(comOPrefixo(p.texto))];
        return;
      case 'fogo': {
        const i = achar(p.arte);
        artes = artes.map((a, j) => (j === i ? { ...a, fogo: p.nivel } : a));
        return;
      }
      case 'ia': {
        const i = achar(p.arte);
        artes = artes.map((a, j) => (j === i ? { ...a, ia: p.nivel } : a));
        return;
      }
      case 'designer': {
        const i = achar(p.arte);
        artes = artes.map((a, j) => (j === i ? comDesigner(a, p.designer, p.entra) : a));
        return;
      }
      case 'renomear': {
        const i = achar(p.antes);
        artes = artes.map((a, j) => (j === i ? { ...a, nome: p.depois, itens: a.itens.length > 1 ? a.itens : [p.depois] } : a));
        return;
      }
      case 'apontar': {
        const de = p.desfazendo ? p.duvida.texto : p.arte;
        const para = p.desfazendo ? p.arte : p.duvida.texto;
        const i = achar(de);
        artes = artes.map((a, j) => (j === i ? { ...a, nome: para, itens: [para] } : a));
        emDuvida = p.desfazendo ? [...emDuvida, p.duvida] : emDuvida.filter((d) => d.texto !== p.duvida.texto);
        return;
      }
    }
  };

  return {
    pedidos,
    ler: () => ({ artes, emDuvida }),
    leu(l) {
      if (!guardaALeitura) return;
      artes = [...l.artes];
      emDuvida = [...l.emDuvida];
    },
    segurar: () => void (segurando = true),
    async soltar(i) {
      const vao = i === undefined ? esperando : [esperando[i]];
      if (i === undefined) {
        esperando = [];
        segurando = false;
      } else esperando = esperando.map((e, j) => (j === i ? { soltar: () => {} } : e));
      for (const e of vao) e.soltar();
      // as respostas chegam a quem pediu antes de o teste seguir
      await new Promise((ok) => setTimeout(ok, 0));
    },
    recusar: (motivo) => void (recusa = motivo),
    avisar: (a) => void (aviso = a),
    pedir(p) {
      pedidos.push(structuredClone(p));
      const recusado = recusa;
      recusa = null;
      let resposta: RespostaDasArtes;
      let erro: Error | null = recusado !== null ? new Error(recusado) : null;
      if (!erro)
        try {
          aplicar(p);
        } catch (e) {
          erro = e as Error;
        }
      if (erro) resposta = {};
      else {
        resposta = { aberta: { artesDoCard: [...artes], artesEmDuvida: [...emDuvida] } as unknown as ProducaoAberta, producao: null, ...(aviso ? { aviso } : {}) };
        aviso = '';
      }
      const responder = () => (erro ? Promise.reject(erro) : Promise.resolve(resposta));
      if (!segurando) return responder();
      return new Promise((ok, falha) => esperando.push({ soltar: () => void responder().then(ok, falha) }));
    },
  };
}

/* ---------- uma instância por card ---------- */

/**
 * As Artes do card de cada card (pelo id), compartilhadas entre as telas: quem abre pega a que já existe. A instância
 * sai quando nenhuma tela a usa (a resposta que chega depois vai para a antiga, que ninguém mais olha).
 * @param fabrica o adaptador do card (o HTTP com servidor, o em memória sem ele)
 */
export function registroDasArtes(fabrica: (producao: string) => AdaptadorDasArtes, opcoes: Opcoes = {}) {
  const vivas = new Map<string, { artes: ArtesDoCard; usos: number }>();
  return {
    /** a instância do card (a mesma para todas as telas) */
    de(producao: string): ArtesDoCard {
      let v = vivas.get(producao);
      if (!v) vivas.set(producao, (v = { artes: criarArtesDoCard(fabrica(producao), opcoes), usos: 0 }));
      return v.artes;
    },
    /** uma tela passa a usar a instância; devolve o "largar" (a última que larga leva a instância embora) */
    usar(producao: string): () => void {
      this.de(producao);
      const v = vivas.get(producao)!;
      v.usos += 1;
      return () => {
        v.usos -= 1;
        // depois da vez: a tela que larga e pega de novo na mesma hora (o modo estrito do React) fica com a mesma
        queueMicrotask(() => v.usos <= 0 && vivas.get(producao) === v && vivas.delete(producao));
      };
    },
    /**
     * Uma releitura de vários cards começa (o Hoje, #481): devolve o "chegou", que passa a Produção lida de um card à
     * instância dele, só quando a leitura ainda vale para ela (nenhum pedido no card desde o começo, nem a caminho).
     * O card sem instância viva fica sem (nada nasce para cada card da leitura), e a instância que nasceu depois de a
     * releitura começar fica com o que a tela dela leu.
     */
    releitura(): (producao: string, lida: Pick<ProducaoAberta, 'artesDoCard' | 'artesEmDuvida'>) => void {
      const vales = new Map([...vivas].map(([id, v]) => [id, { artes: v.artes, vale: v.artes.leitura() }]));
      return (producao, lida) => {
        const v = vivas.get(producao);
        const antes = vales.get(producao);
        if (v && antes?.artes === v.artes && antes.vale()) v.artes.receber(lida);
      };
    },
  };
}
