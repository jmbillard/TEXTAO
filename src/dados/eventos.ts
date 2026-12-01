import { armazenamento, parametrosDoPerfil } from './armazenamento';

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
  /** O aviso do Trello mudou alguma Produção (#322): as telas abertas releem. */
  | { tipo: 'producoes' }
  /** A conexão voltou depois de cair: pode ter perdido avisos, então vale recarregar. */
  | { tipo: 'reconectou' };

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

  const abrir = () => {
    const params = new URLSearchParams({ ...parametrosDoPerfil(), ...(so ? { so } : {}) }).toString();
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/eventos${params ? `?${params}` : ''}`);
    ws.onopen = () => {
      espera = 1000;
      if (caiu) aoReceber({ tipo: 'reconectou' });
      caiu = false;
    };
    ws.onmessage = (m) => {
      try {
        aoReceber(JSON.parse(String(m.data)) as EventoFila);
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
      ws?.close();
    },
    enviar: (dado) => {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(dado));
    },
  };
}

/** O que chega a quem escuta em silêncio, sem contar como presença na fila: os avisos dos comentários (#192), o das
    Produções mudadas pelo aviso do Trello (#322) e a volta da conexão. */
export type AvisoEmSilencio = Extract<EventoFila, { tipo: 'comentarios' | 'avisos' | 'producoes' | 'reconectou' }>;

const emSilencio = new Set<(a: AvisoEmSilencio) => void>();
let conexaoEmSilencio: Fila | null = null;

/** Escuta em silêncio; devolve o parar. Uma conexão por página, aberta enquanto alguém escuta. */
export function ouvirEmSilencio(aoReceber: (a: AvisoEmSilencio) => void): () => void {
  if (armazenamento.tipo !== 'servidor' || typeof WebSocket === 'undefined') return () => {};
  emSilencio.add(aoReceber);
  conexaoEmSilencio ??= ouvirFila(
    (e) => {
      if (e.tipo === 'comentarios' || e.tipo === 'avisos' || e.tipo === 'producoes' || e.tipo === 'reconectou') for (const o of [...emSilencio]) o(e);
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

/** As Produções mudaram pelo aviso do Trello (#322), ou a conexão voltou (pode ter perdido avisos): chama `aoMudar`. */
export const ouvirProducoes = (aoMudar: () => void) => ouvirEmSilencio((a) => (a.tipo === 'producoes' || a.tipo === 'reconectou') && aoMudar());
