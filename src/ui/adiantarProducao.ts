import { lerProducaoAberta, type ProducaoAberta } from '../dados/armazenamento';

/* A leitura rápida da Produção adiantada (#497): o dedo que desce no card (o pointerdown) ou o mouse que para sobre ele
   já pede a Produção, antes de o clique terminar. Quem abre o card (a tela e o próprio card aberto) pega a mesma
   promessa: a Produção não é lida duas vezes. A leitura adiantada vale por um instante (VALE_MS); depois, lê de novo. */

/** Por quanto tempo a leitura adiantada vale para quem abre o card. */
const VALE_MS = 5000;
/** Quanto o mouse fica parado sobre o card antes de adiantar (passar por cima não lê). */
export const PAUSA_DO_MOUSE_MS = 120;

interface Adiantada {
  quando: number;
  pedido: Promise<ProducaoAberta>;
  /** a Produção, quando a leitura já chegou */
  lida: ProducaoAberta | null;
}
const adiantadas = new Map<string, Adiantada>();

const valendo = (id: string) => {
  const a = adiantadas.get(id);
  if (a && Date.now() - a.quando < VALE_MS) return a;
  if (a) adiantadas.delete(id);
  return null;
};

/** Começa (ou reaproveita) a leitura rápida da Produção. Nunca falha alto: a falha só esquece a leitura. */
export function adiantarAProducao(id: string): Promise<ProducaoAberta> {
  const ja = valendo(id);
  if (ja) return ja.pedido;
  for (const [k, a] of adiantadas) if (Date.now() - a.quando >= VALE_MS) adiantadas.delete(k);
  const a: Adiantada = { quando: Date.now(), pedido: lerProducaoAberta(id, { rapida: true }), lida: null };
  a.pedido.then(
    (l) => (a.lida = l),
    () => adiantadas.get(id) === a && adiantadas.delete(id),
  );
  adiantadas.set(id, a);
  return a.pedido;
}

/** A leitura rápida para o card que abriu: a adiantada (sem ler de novo), ou uma nova. Ela é tomada: o card aberto
    de novo depois lê outra vez (o que mudou com ele aberto vale). */
export function leituraRapida(id: string): Promise<ProducaoAberta> {
  const pedido = adiantarAProducao(id);
  adiantadas.delete(id);
  return pedido;
}

/** O card abriu com a Produção já lida: a leitura adiantada não vale mais para a próxima vez. */
export function esquecerAAdiantada(id: string) {
  adiantadas.delete(id);
}

/** A Produção já lida pela leitura adiantada (null enquanto não chegou). */
export const jaLida = (id: string): ProducaoAberta | null => valendo(id)?.lida ?? null;

/** Esquece as leituras adiantadas (os testes). */
export function esquecerAsAdiantadas() {
  adiantadas.clear();
}

/** Os eventos do card da tela que adiantam a leitura: o dedo que desce e o mouse que para sobre ele.
    @param vale o toque que abre o card (fora dos botões dele); sem ele, qualquer toque */
export function adiantarNoCard(id: string, vale: (e: { target: EventTarget }) => boolean = () => true) {
  let espera: ReturnType<typeof setTimeout> | null = null;
  const parar = () => {
    if (espera) clearTimeout(espera);
    espera = null;
  };
  return {
    onPointerDown: (e: { target: EventTarget }) => {
      parar();
      if (!vale(e)) return;
      void adiantarAProducao(id).catch(() => undefined);
    },
    onPointerEnter: (e: { pointerType: string }) => {
      if (e.pointerType !== 'mouse') return;
      parar();
      espera = setTimeout(() => void adiantarAProducao(id).catch(() => undefined), PAUSA_DO_MOUSE_MS);
    },
    onPointerLeave: parar,
  };
}
