import { armazenamento, lerArtesDaAberta, lerProducaoAberta, type ArtesDaAberta, type ProducaoAberta } from '../dados/armazenamento';

/* A leitura rápida da Produção adiantada (#497): o dedo que desce no card (o pointerdown) ou o mouse que para sobre ele
   já pede a Produção, antes de o clique terminar. Quem abre o card (a tela e o próprio card aberto) pega a mesma
   promessa: a Produção não é lida duas vezes. A leitura adiantada vale por um instante (VALE_MS); depois, lê de novo.
   #499: junto, a lista das artes leve (só as artes, do banco do servidor, em poucos ms), que o card mostra antes de a
   rápida chegar. */

/** Por quanto tempo a leitura adiantada vale para quem abre o card. */
const VALE_MS = 5000;
/** Quanto o mouse fica parado sobre o card antes de adiantar (passar por cima não lê). */
export const PAUSA_DO_MOUSE_MS = 120;

interface Adiantada<T> {
  quando: number;
  pedido: Promise<T>;
  /** a leitura, quando já chegou */
  lida: T | null;
}

/** As leituras adiantadas de um tipo, por Produção. */
function adiantadas<T>(ler: (id: string) => Promise<T>) {
  const guardadas = new Map<string, Adiantada<T>>();
  const valendo = (id: string) => {
    const a = guardadas.get(id);
    if (a && Date.now() - a.quando < VALE_MS) return a;
    if (a) guardadas.delete(id);
    return null;
  };
  return {
    valendo,
    /** Começa (ou reaproveita) a leitura. A falha só esquece a leitura. */
    adiantar(id: string): Promise<T> {
      const ja = valendo(id);
      if (ja) return ja.pedido;
      for (const [k, a] of guardadas) if (Date.now() - a.quando >= VALE_MS) guardadas.delete(k);
      let pedido: Promise<T>;
      try {
        pedido = ler(id);
      } catch (e) {
        pedido = Promise.reject(e);
      }
      const a: Adiantada<T> = { quando: Date.now(), pedido, lida: null };
      a.pedido.then(
        (l) => (a.lida = l),
        () => guardadas.get(id) === a && guardadas.delete(id),
      );
      guardadas.set(id, a);
      return a.pedido;
    },
    esquecer: (id: string) => void guardadas.delete(id),
    limpar: () => guardadas.clear(),
  };
}

const rapidas = adiantadas<ProducaoAberta>((id) => lerProducaoAberta(id, { rapida: true }));
const leves = adiantadas<ArtesDaAberta>((id) => lerArtesDaAberta(id));

/** Começa (ou reaproveita) a leitura rápida da Produção, e a das artes leve junto. Nunca falha alto: a falha só esquece a
    leitura. */
export function adiantarAProducao(id: string): Promise<ProducaoAberta> {
  void leves.adiantar(id).catch(() => undefined);
  return rapidas.adiantar(id);
}

/** A leitura rápida para o card que abriu: a adiantada (sem ler de novo), ou uma nova. Ela é tomada: o card aberto
    de novo depois lê outra vez (o que mudou com ele aberto vale). */
export function leituraRapida(id: string): Promise<ProducaoAberta> {
  const pedido = rapidas.adiantar(id);
  rapidas.esquecer(id);
  return pedido;
}

/** #499: a lista das artes leve para o card que abriu: a adiantada no toque, ou uma nova; tomada, como a rápida. */
export function artesLeves(id: string): Promise<ArtesDaAberta> {
  const pedido = leves.adiantar(id);
  leves.esquecer(id);
  return pedido;
}

/** O card abriu com a Produção já lida: as leituras adiantadas não valem mais para a próxima vez. */
export function esquecerAAdiantada(id: string) {
  rapidas.esquecer(id);
  leves.esquecer(id);
}

/** A Produção já lida pela leitura adiantada (null enquanto não chegou). */
export const jaLida = (id: string): ProducaoAberta | null => rapidas.valendo(id)?.lida ?? null;

/** Esquece as leituras adiantadas (os testes). */
export function esquecerAsAdiantadas() {
  rapidas.limpar();
  leves.limpar();
}

/** Os eventos do card da tela que adiantam a leitura: o dedo que desce e o mouse que para sobre ele. Sem o servidor
    (os dados no navegador, o protótipo), não há o que ler: nada é pedido.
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
      if (armazenamento.tipo !== 'servidor' || !vale(e)) return;
      void adiantarAProducao(id).catch(() => undefined);
    },
    onPointerEnter: (e: { pointerType: string; buttons?: number }) => {
      // com o botão apertado, é outro card sendo arrastado por cima deste: ninguém vai abri-lo
      if (armazenamento.tipo !== 'servidor' || e.pointerType !== 'mouse' || e.buttons) return;
      parar();
      espera = setTimeout(() => void adiantarAProducao(id).catch(() => undefined), PAUSA_DO_MOUSE_MS);
    },
    onPointerLeave: parar,
  };
}
