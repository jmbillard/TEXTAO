/* O servidor de mentira do `AppDeMentira`, na memória da página: as respostas da API são as da cena, a sala ao vivo do
   roteiro aceita e "grava" tudo, e o relógio parte de AGORA. Nada sai do navegador. Vem antes de qualquer módulo do app,
   que já nasce com o relógio e o `fetch` da cena. */
import * as Y from 'yjs';
import * as cod from 'lib0/encoding';
import * as dec from 'lib0/decoding';
import { Awareness, encodeAwarenessUpdate } from 'y-protocols/awareness';
import { readSyncMessage, writeSyncStep1 } from 'y-protocols/sync';

const AGORA = Date.parse('2026-12-28T15:00:00Z');
const DE_VERDADE = Date;
const abriuEm = DE_VERDADE.now();
class RelogioDaCena extends DE_VERDADE {
  constructor(...x: unknown[]) {
    if (x.length) super(...(x as [number]));
    else super(RelogioDaCena.now());
  }
  static override now = () => AGORA + (DE_VERDADE.now() - abriuEm);
}

/** As respostas de uma cena: "GET /api/…" (com ou sem a busca do endereço) → o corpo, ou a função que o dá a partir do
    endereço e do que foi enviado (a mudança que a tela lê de volta). */
export type Respostas = Record<string, unknown>;
let respostas: Respostas = {};
/** Quem mais está na sala do roteiro (as bolinhas do topo), além de quem usa. */
export interface PessoaNaSala {
  name: string;
  email: string;
  color: string;
}
let naSala: PessoaNaSala[] = [];
export const responderCom = (novas: Respostas, pessoas: PessoaNaSala[] = []) => {
  respostas = novas;
  naSala = pessoas;
};

const responder = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } });

const buscarDeMentira: typeof fetch = async (pedido, init) => {
  const endereco = typeof pedido === 'string' ? pedido : pedido instanceof URL ? pedido.href : pedido.url;
  const metodo = init?.method ?? 'GET';
  const [caminho] = endereco.split('?');
  const corpo = respostas[`${metodo} ${endereco}`] ?? respostas[`${metodo} ${caminho}`];
  if (corpo !== undefined) return responder(typeof corpo === 'function' ? corpo(new URL(endereco, 'http://cena'), init?.body ? JSON.parse(String(init.body)) : null) : corpo);
  return metodo === 'GET' ? responder({ erro: 'fora da cena' }, 404) : responder({ ok: true });
};

/** A mensagem da sala que diz o que foi gravado (veja `MSG_GRAVADO` em src/dados/colaboracao.ts). */
const MSG_GRAVADO = 4;
const MSG_PRESENCA = 1;

const presencaDe = (user: PessoaNaSala) => {
  const dela = new Awareness(new Y.Doc());
  dela.setLocalState({ user });
  const aviso = encodeAwarenessUpdate(dela, [dela.clientID]);
  dela.destroy();
  return aviso;
};

class ConexaoDeMentira extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  // o y-websocket compara com a constante do próprio soquete
  readonly OPEN = 1;
  readyState = 0;
  binaryType = 'arraybuffer';
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: ((e: { code: number; wasClean: boolean }) => void) | null = null;
  onerror: (() => void) | null = null;
  private readonly doc: Y.Doc | null;
  constructor(url: string) {
    super();
    this.doc = url.includes('/api/colab/') ? new Y.Doc() : null;
    setTimeout(() => {
      if (this.readyState !== 0) return;
      this.readyState = 1;
      this.onopen?.();
      if (!this.doc) return;
      this.mandar((m) => writeSyncStep1(m, this.doc!));
      for (const pessoa of naSala) this.mandar((m) => cod.writeVarUint8Array(m, presencaDe(pessoa)), MSG_PRESENCA);
    });
  }
  private mandar(escrever: (m: cod.Encoder) => void, tipo = 0) {
    const m = cod.createEncoder();
    cod.writeVarUint(m, tipo);
    escrever(m);
    const data = cod.toUint8Array(m).slice().buffer;
    setTimeout(() => this.readyState === 1 && this.onmessage?.({ data }));
  }
  send(dado: string | ArrayBuffer | Uint8Array) {
    if (!this.doc || typeof dado === 'string') return;
    const d = dec.createDecoder(new Uint8Array(dado as ArrayBuffer));
    if (dec.readVarUint(d) !== 0) return;
    const m = cod.createEncoder();
    cod.writeVarUint(m, 0);
    readSyncMessage(d, m, this.doc, 'cena');
    if (cod.length(m) > 1) {
      const data = cod.toUint8Array(m).slice().buffer;
      setTimeout(() => this.readyState === 1 && this.onmessage?.({ data }));
    }
    this.mandar((g) => cod.writeVarUint8Array(g, Y.encodeStateVector(this.doc!)), MSG_GRAVADO);
  }
  close() {
    this.readyState = 3;
    setTimeout(() => {
      this.onclose?.({ code: 1000, wasClean: true });
      this.dispatchEvent(Object.assign(new Event('close'), { code: 1000, wasClean: true }));
    });
  }
}

window.Date = RelogioDaCena as unknown as DateConstructor;
window.fetch = buscarDeMentira;
window.WebSocket = ConexaoDeMentira as unknown as typeof WebSocket;
