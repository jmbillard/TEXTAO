import type { ArteDoCard, ArteEmDuvida, ProducaoAberta, RespostaDoCardAberto } from './armazenamento';
import { comOPrefixo } from '../modelo/alteracoes';
import { podeMexerNaArte } from '../modelo/papeis';

/* As Artes do card (#479, a spec #478): o núcleo da Mudança de arte no navegador, sem React. As telas que mostram as
   artes de um card (o card aberto, a lateral da revisão e o Hoje) só pedem e desenham: o núcleo muda a lista na
   hora, põe o pedido na fila do card (o último pedido vence, #289), aceita a Produção que o servidor devolve quando é a
   do último pedido, volta a lista ao que era na recusa (com o aviso pronto, num formato só), guarda o desfazer da última
   mudança desfazível e responde quem pode mexer e quem pode mudar.

   O servidor fica atrás de um adaptador: o HTTP (`artesDoCardNoServidor.ts`, as funções do armazenamento) e o em
   memória daqui (os testes, o tour e o modo sem servidor). */

/** O que as Artes do card pedem ao servidor. */
export type PedidoDasArtes =
  | { tipo: 'arte'; arte: string; acao: 'marcar' | 'desmarcar' | 'apagar' | 'voltar' | 'incluir' }
  | { tipo: 'alteracao'; texto: string }
  /** `daRevisao` (#364): a lista da própria revisão, que não deixa a marca "mudou no card" */
  | { tipo: 'renomear'; antes: string; depois: string; desfazendo: boolean; daRevisao?: true }
  | { tipo: 'apontar'; duvida: ArteEmDuvida; arte: string; desfazendo: boolean }
  | { tipo: 'fogo'; arte: string };

/** O que o servidor responde: a Produção aberta (e o card da tela) de novo, o aviso do Trello que falhou e, no renomear,
    se a arte não está no texto do roteiro. */
export type RespostaDasArtes = Partial<Pick<RespostaDoCardAberto, 'aberta' | 'producao' | 'aviso' | 'soNoCard'>>;

/** A costura com o servidor: um pedido, a resposta (ou a recusa, um erro com a mensagem). */
export interface AdaptadorDasArtes {
  pedir(pedido: PedidoDasArtes): Promise<RespostaDasArtes>;
  /** a Produção que o card leu (o em memória do modo sem servidor guarda as artes dela) */
  leu?(lista: { artes: readonly ArteDoCard[]; emDuvida: readonly ArteEmDuvida[] }): void;
}

/** A última mudança desfazível das artes (a caixinha do desfazer), com a vez dela (o instante). */
export type DesfazerDasArtes = { vez: number } & (
  | { tipo: 'apagou'; arte: ArteDoCard; lugar: number }
  | { tipo: 'renomeou'; antes: string; depois: string; soNoCard: boolean; daRevisao?: true }
  | { tipo: 'apontou'; duvida: ArteEmDuvida; arte: string }
  /** a alteração marcada pronta (ou desmarcada): `feita` é como ela ficou */
  | { tipo: 'alteracao'; nome: string; feita: boolean }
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
  /** o renomear (ou o desfazer dele) que deu certo: o nome que virou qual e se a arte não está no texto do roteiro
      (#364; a que está fica riscada no texto da revisão, #371) */
  renomeou?: { antes: string; depois: string; soNoCard: boolean };
}

/** O renomear de uma tela: a lateral da revisão vai marcada (#364). */
export interface ComoRenomear {
  daRevisao?: boolean;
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
  /** uma releitura começa: devolve o "ainda vale?" (nenhum pedido feito depois dela nem a caminho) */
  leitura(): () => boolean;

  marcar(nome: string): Promise<Resultado>;
  /** a alteração marcada pronta (ou desmarcada), com o desfazer */
  marcarAlteracao(nome: string): Promise<Resultado>;
  apagar(nome: string): Promise<Resultado>;
  renomear(antes: string, depois: string, como?: ComoRenomear): Promise<Resultado>;
  apontar(duvida: ArteEmDuvida, arte: string): Promise<Resultado>;
  incluir(nome: string): Promise<Resultado>;
  incluirAlteracao(texto: string): Promise<Resultado>;
  subirFogo(nome: string): Promise<Resultado>;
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
}

const SEM_RESPOSTA = 'o servidor não respondeu.';
const NADA: Resultado = { ok: true, aviso: '' };

type Lista = { artes: readonly ArteDoCard[]; emDuvida: readonly ArteEmDuvida[] };

/**
 * Quem pode nas artes do card (#339, #395), a regra base em `podeMexerNaArte`:
 * - **mexer** (marcar e renomear): quem atribui arte na praça do card (o administrador também) ou o designer do card;
 * - **mudar** (apagar, o fogo, incluir, apontar a dúvida e o resto do card): quem atribui arte e tem a ligação de
 *   designer, ou o designer do card.
 * @param podeAtribuir a pessoa tem "atribuir arte" na praça do card
 * @param voce o nome de designer de quem usa (a ligação), ou null
 * @param designers os designers do card
 */
export function quemPodeNasArtes({ podeAtribuir, voce = null, designers = [] }: { podeAtribuir: boolean; voce?: string | null; designers?: readonly string[] }): { mexer: boolean; mudar: boolean } {
  const doCard = podeMexerNaArte({ podeAtribuir: false, voce, designers });
  return { mexer: podeAtribuir || doCard, mudar: (!!voce && podeAtribuir) || doCard };
}

const proximoFogo = (f: ArteDoCard['fogo']): ArteDoCard['fogo'] => (f === 3 ? 1 : ((f + 1) as 2 | 3));
const nova = (nome: string): ArteDoCard => ({ nome, itens: [nome], feita: false, fogo: 1 });

export function criarArtesDoCard(adaptador: AdaptadorDasArtes, { agora = Date.now, prazoDaApagada = 8000 /* o PRAZO_DO_DESFAZER da caixinha */ }: Opcoes = {}): ArtesDoCard {
  let estado: EstadoDasArtes = { artes: null, emDuvida: null, apagada: null, desfazer: null };
  const ouvintes = new Set<() => void>();
  const respostas = new Set<Parameters<ArtesDoCard['aoResponder']>[0]>();
  // a fila do card: a vez do último pedido e quantos estão a caminho
  let ultimo = 0;
  let aCaminho = 0;
  let prazo: ReturnType<typeof setTimeout> | null = null;

  const mudar = (m: Partial<EstadoDasArtes>) => {
    estado = { ...estado, ...m };
    for (const f of [...ouvintes]) f();
  };
  const lista = (): Lista => ({ artes: estado.artes ?? [], emDuvida: estado.emDuvida ?? [] });
  const comArtes = (f: (l: readonly ArteDoCard[]) => ArteDoCard[]) => (l: Lista): Lista => ({ ...l, artes: f(l.artes) });
  const tomar = (l: Lista) => mudar({ artes: l.artes, emDuvida: l.emDuvida });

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
      },
    };
  };

  /** Uma mudança: na hora, o pedido na fila e a resposta (ou a recusa, que volta a lista ao que era). */
  const agir = async (oQue: string, pedido: PedidoDasArtes, naHora?: (l: Lista) => Lista): Promise<Resultado & { resposta?: RespostaDasArtes }> => {
    const antes = lista();
    const vez = entrar();
    if (naHora) tomar(naHora(antes));
    try {
      const r = await adaptador.pedir(pedido);
      const daUltimo = vez.ultimo();
      if (r.aberta && daUltimo) tomar({ artes: r.aberta.artesDoCard ?? [], emDuvida: r.aberta.artesEmDuvida ?? [] });
      if ((r.aberta && daUltimo) || r.producao) for (const f of [...respostas]) f({ aberta: daUltimo ? (r.aberta ?? null) : null, producao: r.producao });
      return { ok: true, aviso: r.aviso ?? '', resposta: r };
    } catch (e) {
      tomar(antes);
      return { ok: false, aviso: `Não ${oQue}: ${e instanceof Error && e.message ? e.message : SEM_RESPOSTA}` };
    } finally {
      vez.sair();
    }
  };
  const so = ({ ok, aviso }: Resultado): Resultado => ({ ok, aviso });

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

  const renomear = async (antes: string, depois: string, desfazendo: boolean, { daRevisao = false }: ComoRenomear = {}): Promise<Resultado> => {
    const marca = daRevisao ? { daRevisao: true as const } : {};
    let d: DesfazerDasArtes | null = null;
    if (desfazendo) guardar(null);
    else guardar((d = { tipo: 'renomeou', antes, depois, soNoCard: false, ...marca, vez: agora() }));
    const r = await agir(desfazendo ? 'devolveu o nome da arte' : 'mudou o texto da arte', { tipo: 'renomear', antes, depois, desfazendo, ...marca }, comArtes((l) => l.map((x) => (x.nome === antes ? { ...x, nome: depois, itens: x.itens.length > 1 ? x.itens : [depois] } : x))));
    const soNoCard = !!r.resposta?.soNoCard;
    if (d && !r.ok) esquecerSe(d);
    // #364: a arte que não está no texto do roteiro (só no card, ou na dúvida): a caixinha avisa
    else if (d && soNoCard && estado.desfazer === d) guardar({ ...d, soNoCard: true });
    return r.ok ? { ...so(r), renomeou: { antes, depois, soNoCard } } : so(r);
  };

  const apontar = async (duvida: ArteEmDuvida, arte: string, desfazendo: boolean): Promise<Resultado> => {
    let d: DesfazerDasArtes | null = null;
    if (desfazendo) guardar(null);
    else guardar((d = { tipo: 'apontou', duvida, arte, vez: agora() }));
    const naHora = (l: Lista): Lista =>
      desfazendo
        ? { emDuvida: [...l.emDuvida, duvida], artes: l.artes.map((x) => (x.nome === duvida.texto ? { ...x, nome: arte, itens: [arte] } : x)) }
        : { emDuvida: l.emDuvida.filter((x) => x.texto !== duvida.texto), artes: l.artes.map((x) => (x.nome === arte ? { ...x, nome: duvida.texto, itens: [duvida.texto] } : x)) };
    const r = await agir(desfazendo ? 'devolveu o nome da arte' : 'apontou a arte', { tipo: 'apontar', duvida, arte, desfazendo }, naHora);
    if (d && !r.ok) esquecerSe(d);
    return so(r);
  };

  const devolver = (d: Extract<DesfazerDasArtes, { tipo: 'apagou' }>) => {
    largarApagada();
    guardar(null);
    return agir('devolveu a arte', { tipo: 'arte', arte: d.arte.nome, acao: 'voltar' }, comArtes((l) => [...l.slice(0, d.lugar), d.arte, ...l.slice(d.lugar)])).then(so);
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
    receber(l) {
      const lida = { artes: l.artesDoCard ?? [], emDuvida: l.artesEmDuvida ?? [] };
      adaptador.leu?.(lida);
      tomar(lida);
    },
    entrar: () => {
      const { ultimo: u, sair } = entrar();
      return { ultimo: u, sair };
    },
    leitura() {
      const vez = ultimo;
      return () => vez === ultimo && !aCaminho;
    },

    marcar: (nome) => marcarComo(nome, !feitaAgora(nome)),
    marcarAlteracao(nome) {
      const feita = !feitaAgora(nome);
      const d: DesfazerDasArtes = { tipo: 'alteracao', nome, feita, vez: agora() };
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
    renomear: (antes, depois, como) => renomear(antes, depois, false, como),
    apontar: (duvida, arte) => apontar(duvida, arte, false),
    async incluir(nome) {
      const n = nome.trim();
      if (!n) return NADA;
      return so(await agir('incluiu a arte', { tipo: 'arte', arte: n, acao: 'incluir' }, comArtes((l) => [...l, nova(n)])));
    },
    async incluirAlteracao(texto) {
      const t = texto.trim();
      if (!t) return NADA;
      return so(await agir('incluiu a alteração', { tipo: 'alteracao', texto: t }, comArtes((l) => [...l, nova(comOPrefixo(t))])));
    },
    subirFogo: (nome) => agir('mudou o fogo', { tipo: 'fogo', arte: nome }, comArtes((l) => l.map((x) => (x.nome === nome ? { ...x, fogo: proximoFogo(x.fogo) } : x)))).then(so),
    async desfazer() {
      const d = estado.desfazer;
      if (!d) return NADA;
      switch (d.tipo) {
        case 'apagou':
          return devolver(d);
        case 'renomeou':
          return renomear(d.depois, d.antes, true, { daRevisao: !!d.daRevisao });
        case 'apontou':
          return apontar(d.duvida, d.arte, true);
        case 'alteracao':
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
  /** o próximo renomear responde que a arte não está no texto do roteiro */
  soNoCard(): void;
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
  let foraDoTexto = false;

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
        artes = artes.map((a, j) => (j === i ? { ...a, fogo: proximoFogo(a.fogo) } : a));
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
    soNoCard: () => void (foraDoTexto = true),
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
        resposta = { aberta: { artesDoCard: [...artes], artesEmDuvida: [...emDuvida] } as unknown as ProducaoAberta, producao: null, ...(aviso ? { aviso } : {}), ...(p.tipo === 'renomear' && foraDoTexto ? { soNoCard: true } : {}) };
        aviso = '';
        if (p.tipo === 'renomear') foraDoTexto = false;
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
