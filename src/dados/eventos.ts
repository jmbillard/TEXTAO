import { armazenamento, parametrosDoTempoReal, versaoDaEntrada } from './armazenamento';
import { largarOsAdiantados } from './adiantado';
import { rodadaDaDemo } from './demonstracao';
import { adiantarAVersaoNova } from './versaoNova';

/* Fila ao vivo: o servidor avisa quando um roteiro chega, muda ou sai, e quem mais está com a fila aberta. */

export type EventoFila =
  | { tipo: 'criado' | 'alterado' | 'apagado'; id: string; por: string }
  | { tipo: 'presenca'; pessoas: { nome: string; email: string }[] }
  /** Quem está com um roteiro aberto agora. Lista vazia: ninguém mais. */
  | { tipo: 'no-roteiro'; id: string; pessoas: { nome: string; email: string }[] }
  /** Ponteiro do mouse de quem está na fila; `saiu` quando ele deixa a tela. */
  | { tipo: 'ponteiro'; por: string; nome: string; ancora?: string; fx?: number; fy?: number; cursor?: string; saiu?: boolean; parado?: boolean }
  /** Alguém trocou a cor de destaque no perfil ('' = voltou para a sorteada). */
  | { tipo: 'cor'; por: string; cor: string }
  /** Alguém deu, trocou ou tirou o apelido de uma claquete (#120): vale reler os apelidos. */
  | { tipo: 'apelido'; por: string }
  /** Os comentários de um roteiro mudaram, ou alguém viu os avisos dele (#192). */
  | { tipo: 'comentarios' | 'avisos'; id: string; por: string }
  /** O aviso do Trello mudou alguma Produção (#322). Fica para as abas abertas antes do #344, que ouvem só ele. */
  | { tipo: 'producoes' }
  /** O que mudou no servidor (#344), venha de onde vier: os ids de cada tipo ('todas' quando são muitas). */
  | Mudou
  /** A resposta ao batimento da aba (#344). */
  | { tipo: 'pong' }
  /** A conexão voltou depois de cair: pode ter perdido avisos, então vale recarregar. */
  | { tipo: 'reconectou' }
  /** A demonstração recomeçou (#586): o aviso antes de as conexões caírem, ou a rodada nova numa conexão que voltou. */
  | { tipo: 'demo-recomecou'; por?: string }
  /** A rodada da demonstração (#586), a cada conexão: outra que a da página é o recomeço que ela perdeu. */
  | { tipo: 'demo-rodada'; rodada: string }
  /** A versão das mudanças quando a conexão abriu: outra que a da entrada é uma mudança que a tela pode não ter lido. */
  | { tipo: 'versao'; versao: number };

/** #586: depois do aviso de que a demonstração recomeçou, nada mais chega às telas: a tela só muda quando a pessoa sai
    do aviso (a página recarrega). */
let demoRecomecou = false;

/** O evento único das mudanças (#344): a versão do servidor e o que mudou, por tipo. */
export interface Mudou {
  tipo: 'mudou';
  versao: number;
  producoes?: readonly string[] | 'todas';
  roteiros?: readonly string[] | 'todas';
  campanhas?: readonly string[] | 'todas';
  /** os dias da pauta publicada (#589): publicar e desfazer */
  pautas?: readonly string[] | 'todas';
}

/** O batimento da escuta em silêncio (#344): sem nada do servidor por este tempo, a conexão é dada como caída. */
const BATIMENTO_MS = 25_000;
const MUDA_MS = 60_000;

export interface Fila {
  parar: () => void;
  /** Manda um aviso meu para quem está na fila (o ponteiro do mouse). Fora do ar, não faz nada. */
  enviar: (dado: object) => void;
}

/** `so: 'comentarios'`: só os avisos dos comentários (#192), sem contar como presença na fila. */
export function ouvirFila(aoReceber: (e: EventoFila) => void, { so }: { so?: 'comentarios' } = {}): Fila {
  if (armazenamento.tipo !== 'servidor' || typeof WebSocket === 'undefined') return { parar: () => {}, enviar: () => {} };
  let ws: WebSocket | null = null;
  let parar = false;
  let espera = 1000;
  let caiu = false;
  let prazo: ReturnType<typeof setTimeout> | undefined;
  let batimento: ReturnType<typeof setInterval> | undefined;
  let ultima = Date.now();
  /** A conexão que caiu sem avisar (o notebook que dormiu, a rede trocada) fica muda: fechada, reconecta e relê. */
  const conferir = () => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    if (Date.now() - ultima > MUDA_MS) return ws.close();
    ws.send('{"tipo":"ping"}');
  };
  const voltouAVista = (e?: Event) => {
    // a rede que volta (o notebook que acordou, o Wi-Fi trocado) confere sempre; a aba que volta à vista, se andou calada
    if (e?.type !== 'online' && (document.visibilityState !== 'visible' || Date.now() - ultima < BATIMENTO_MS)) return;
    if (e?.type === 'online' && ws?.readyState !== WebSocket.OPEN) {
      // a conexão já caiu: reconecta agora, sem esperar a espera crescente
      clearTimeout(prazo);
      espera = 1000;
      if (!parar && ws?.readyState === WebSocket.CLOSED) abrir();
      return;
    }
    conferir();
    // sem resposta em 5 s, caiu
    const antes = ultima;
    setTimeout(() => ultima === antes && ws?.readyState === WebSocket.OPEN && ws.close(), 5000);
  };
  const comDocumento = typeof document !== 'undefined';
  if (so) {
    batimento = setInterval(conferir, BATIMENTO_MS);
    if (comDocumento) {
      document.addEventListener('visibilitychange', voltouAVista);
      window.addEventListener('online', voltouAVista);
    }
  }

  // #586: na demonstração, a conexão que volta espera a rodada antes de reler (outra rodada é o aviso, não a releitura)
  let esperaARodada = false;
  let primeira = true;
  const receber = (e: EventoFila) => {
    if (demoRecomecou) return;
    if (e.tipo === 'versao') {
      const mudou = primeira && versaoDaEntrada >= 0 && e.versao !== versaoDaEntrada;
      primeira = false;
      return void (mudou && receber({ tipo: 'reconectou' }));
    }
    if (e.tipo === 'demo-rodada') {
      if (e.rodada !== rodadaDaDemo()) return receber({ tipo: 'demo-recomecou' });
      if (esperaARodada) aoReceber({ tipo: 'reconectou' });
      esperaARodada = false;
      return;
    }
    if (e.tipo === 'demo-recomecou') demoRecomecou = true;
    if (e.tipo === 'mudou' || e.tipo === 'reconectou') largarOsAdiantados();
    aoReceber(e);
  };

  const abrir = () => {
    const params = new URLSearchParams({ ...parametrosDoTempoReal(), ...(so ? { so } : {}) }).toString();
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/eventos${params ? `?${params}` : ''}`);
    ws.onopen = () => {
      espera = 1000;
      ultima = Date.now();
      if (caiu) void adiantarAVersaoNova();
      if (caiu && rodadaDaDemo()) esperaARodada = true;
      else if (caiu) receber({ tipo: 'reconectou' });
      caiu = false;
    };
    ws.onmessage = (m) => {
      ultima = Date.now();
      try {
        receber(JSON.parse(String(m.data)) as EventoFila);
      } catch {
        /* aviso ilegível: ignora */
      }
    };
    ws.onclose = () => {
      if (parar) return;
      caiu = true;
      prazo = setTimeout(abrir, espera);
      espera = Math.min(espera * 2, 30_000);
    };
  };
  abrir();
  return {
    parar: () => {
      parar = true;
      clearTimeout(prazo);
      clearInterval(batimento);
      if (so && comDocumento) {
        document.removeEventListener('visibilitychange', voltouAVista);
        window.removeEventListener('online', voltouAVista);
      }
      // fechar a conexão que ainda está abrindo avisa no console (o modo estrito do React monta, desmonta e monta de
      // novo os efeitos): ela fecha assim que abrir
      const w = ws;
      if (w?.readyState === WebSocket.CONNECTING) {
        w.onmessage = null;
        w.onopen = () => w.close();
      } else w?.close();
    },
    enviar: (dado) => {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(dado));
    },
  };
}

/** O que chega a quem escuta em silêncio, sem contar como presença na fila: os avisos dos comentários (#192), o que
    mudou no servidor (#344) e a volta da conexão. */
export type AvisoEmSilencio = Extract<EventoFila, { tipo: 'comentarios' | 'avisos' | 'mudou' | 'reconectou' | 'demo-recomecou' }>;

const emSilencio = new Set<(a: AvisoEmSilencio) => void>();
let conexaoEmSilencio: Fila | null = null;

/** Escuta em silêncio; devolve o parar. Uma conexão por página, aberta enquanto alguém escuta. */
export function ouvirEmSilencio(aoReceber: (a: AvisoEmSilencio) => void): () => void {
  if (armazenamento.tipo !== 'servidor' || typeof WebSocket === 'undefined') return () => {};
  emSilencio.add(aoReceber);
  conexaoEmSilencio ??= ouvirFila(
    (e) => {
      if (e.tipo === 'comentarios' || e.tipo === 'avisos' || e.tipo === 'mudou' || e.tipo === 'reconectou' || e.tipo === 'demo-recomecou') for (const o of [...emSilencio]) o(e);
    },
    { so: 'comentarios' },
  );
  return () => {
    emSilencio.delete(aoReceber);
    if (!emSilencio.size) {
      conexaoEmSilencio?.parar();
      conexaoEmSilencio = null;
    }
  };
}

/** O que um dado da tela mostra (#344): todas as Produções (true), uma ou algumas pelo id; o mesmo para os Roteiros e as
    campanhas. */
export interface Interesse {
  producoes?: boolean | string | readonly string[];
  roteiros?: boolean | string | readonly string[];
  campanhas?: boolean | string | readonly string[];
  /** os dias da pauta publicada (#589) */
  pautas?: boolean | string | readonly string[];
}

/** A mudança toca o que o dado mostra? */
export function tocaEm(interesse: Interesse, m: Mudou): boolean {
  const toca = (quer: Interesse['producoes'], mudou: Mudou['producoes']) => {
    if (!quer || !mudou || (Array.isArray(quer) && !quer.length)) return false;
    if (quer === true || mudou === 'todas') return true;
    const ids = typeof quer === 'string' ? [quer] : (quer as readonly string[]);
    return ids.some((id) => mudou.includes(id));
  };
  return toca(interesse.producoes, m.producoes) || toca(interesse.roteiros, m.roteiros) || toca(interesse.campanhas, m.campanhas) || toca(interesse.pautas, m.pautas);
}

/**
 * O canal único das telas ao vivo (#344): `aoMudar` é chamado quando o servidor diz que mudou algo de que o dado
 * depende (o `interesse`), e quando a conexão volta (pode ter perdido avisos). Devolve o parar.
 */
export const ouvirMudancas = (interesse: Interesse, aoMudar: () => void) =>
  ouvirEmSilencio((a) => {
    if (a.tipo === 'reconectou') return aoMudar();
    if (a.tipo === 'mudou' && tocaEm(interesse, a)) aoMudar();
  });

/** As Produções mudaram (qualquer uma), ou a conexão voltou: chama `aoMudar`. */
export const ouvirProducoes = (aoMudar: () => void) => ouvirMudancas({ producoes: true }, aoMudar);
