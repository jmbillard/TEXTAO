import { useSyncExternalStore, type ReactNode } from 'react';
import { PRODUCOES_MUDARAM, useAoMudar, type OpcoesDoAoMudar } from './aoVivo';
import { apagarProducao, devolverProducao } from '../dados/armazenamento';
import { apagarProducaoPelasPendencias, desfazerPassoDasPendencias } from '../dados/pendencias';
import type { IdDaListaAResolver } from '../modelo/pendencias';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';

/* Apagar no card aberto (#297), do lado da tela: a Produção apagada some na hora de todas as telas (as Produções, o
   Hoje, a Pauta, as contagens), antes de o servidor responder, e a caixinha do desfazer (60 s, a mesma de sempre com o
   prazo mais longo) fica no App, por cima de tudo: o card aberto fecha ao apagar, e a caixinha continua. Desfazer
   devolve a Produção (o servidor tira a marca) e as telas releem. Com "apagar também no Trello", é o servidor que apaga
   lá depois do prazo: a tela não precisa esperar. A lixeira das Duplicadas e o apagar da Manutenção, nas Pendências,
   usam o mesmo caminho: o apagar vira um passo dos Resolvidos, e o Desfazer da caixinha desfaz o passo (#604). Cada
   apagar tem a sua caixinha (a pilha da `CaixinhaDoDesfazer`, #594): o segundo apagar não tira o Desfazer do
   primeiro. Cada caixinha leva o próprio desfazer: quem tira o card com outra ação (o Juntar cards, #495) usa o
   `sairComCaixinha` com o desfazer dela. */

/** O prazo da caixinha do apagar (o servidor espera um pouco mais para apagar no Trello). */
export const PRAZO_DO_APAGAR = 60_000;
export { PRODUCOES_MUDARAM };

/** Um conjunto que a tela assina (`useSyncExternalStore`): muda, avisa. */
function guardado<T>(inicial: T) {
  let valor = inicial;
  const ouvintes = new Set<() => void>();
  return {
    ler: () => valor,
    mudar: (f: (v: T) => T) => {
      valor = f(valor);
      for (const o of ouvintes) o();
    },
    ouvir: (o: () => void) => (ouvintes.add(o), () => void ouvintes.delete(o)),
  };
}

const apagadas = guardado<ReadonlySet<string>>(new Set());
const semEla = (producao: string) => (s: ReadonlySet<string>) => new Set([...s].filter((p) => p !== producao));

/** As Produções apagadas agora nesta janela (para tirar das listas na hora). */
export const useApagadas = (): ReadonlySet<string> => useSyncExternalStore(apagadas.ouvir, apagadas.ler, apagadas.ler);

/** Relê as telas das Produções (as Produções, o Hoje, a Pauta) quando o apagar volta atrás (a recusa, o desfazer) e
    quando qualquer Produção, Roteiro ou dia da pauta publicada muda no servidor (#344: o evento único "mudou", também o
    do aviso do Trello; #589: a pauta publicada). */
export const useRelerQuandoMudar = (reler: () => unknown, opcoes?: OpcoesDoAoMudar) => useAoMudar({ producoes: true, roteiros: true, pautas: true }, reler, opcoes);

interface Caixinha {
  /** novo a cada abertura (o prazo recomeça) */
  vez: number;
  producao: string;
  texto: ReactNode;
  /** o desfazer da ação que tirou o card (devolver a Produção, desfazer o passo dos Resolvidos, desfazer a junção) */
  desfazer: () => Promise<unknown>;
  desfazendo?: boolean;
  erro?: string;
}
const caixinhas = guardado<readonly Caixinha[]>([]);
let vezes = 0;
const por = (producao: string, c: Caixinha | null) => (l: readonly Caixinha[]) => (c ? l.map((x) => (x.producao === producao ? c : x)) : l.filter((x) => x.producao !== producao));
const mudouNoServidor = () => window.dispatchEvent(new Event(PRODUCOES_MUDARAM));

/** A frase de sempre da caixinha: "Apagou X" e, quando sai do Trello, "aqui e no Trello". */
export function fraseDoApagar(claquete: string) {
  return function frase(noTrello: boolean): ReactNode {
    return (
      <>
        Apagou <b className={claquete ? 'mono' : undefined}>{claquete || 'o card'}</b>
        {noTrello ? ' aqui e no Trello' : ''}
      </>
    );
  };
}

/** Como apagar: pelo card aberto (`trello`: também no Trello) ou pelas Pendências (`lista`: a lista do item, onde o
    apagar vira um passo dos Resolvidos; `fica`: nas Duplicadas, a Produção que fica no caso; na Manutenção, #602, a
    Produção fora do Trello sai só do PROMeiro). */
export type ComoApagar = { trello: boolean } | { fica: string | null; lista: IdDaListaAResolver };

/** O que a ação que tirou o card devolve: a frase da caixinha e o desfazer dela. */
export interface Saida {
  texto: ReactNode;
  desfazer: () => Promise<unknown>;
}

/**
 * Tira o card da tela com uma ação (`fazer`, no servidor): some na hora e, feito, abre a caixinha dele com a frase e o
 * desfazer que a ação devolve. Recusado, volta e lança (quem pediu diz o porquê).
 */
export async function sairComCaixinha(producao: string, fazer: () => Promise<Saida>): Promise<void> {
  apagadas.mudar((s) => new Set([...s, producao]));
  try {
    const { texto, desfazer } = await fazer();
    caixinhas.mudar((l) => [...por(producao, null)(l), { vez: ++vezes, producao, texto, desfazer }]);
    mudouNoServidor();
  } catch (e) {
    apagadas.mudar(semEla(producao));
    throw e;
  }
}

/**
 * Apaga a Produção pelo `sairComCaixinha`, com a `frase` (que sabe se o card sai do Trello). Pelas Pendências, o
 * desfazer é o do passo dos Resolvidos; pelo card aberto, devolver a Produção.
 */
export function apagarOCard(producao: string, frase: (noTrello: boolean) => ReactNode, como: ComoApagar): Promise<void> {
  return sairComCaixinha(producao, async () => {
    if ('lista' in como) {
      const r = await apagarProducaoPelasPendencias(producao, como.fica, como.lista);
      // a lixeira que apagou sem conferir os cards no Trello (fora do ar) diz isso junto
      return { texto: r.aviso ? <>{frase(r.trello)} {r.aviso}</> : frase(r.trello), desfazer: () => desfazerPassoDasPendencias(r.passo) };
    }
    const r = await apagarProducao(producao, como.trello);
    return { texto: frase(r.trello), desfazer: () => devolverProducao(producao) };
  });
}

async function desfazer(c: Caixinha) {
  caixinhas.mudar(por(c.producao, { ...c, desfazendo: true }));
  try {
    await c.desfazer();
    apagadas.mudar(semEla(c.producao));
    caixinhas.mudar(por(c.producao, null));
    mudouNoServidor();
  } catch (e) {
    caixinhas.mudar(por(c.producao, { ...c, vez: ++vezes, desfazendo: false, erro: e instanceof Error ? e.message : 'o servidor não respondeu.' }));
  }
}

/** As Produções que voltaram por fora da caixinha (o desfazer dos Resolvidos das Pendências, #596): saem das apagadas
    desta janela e perdem a caixinha; as telas releem. */
export function voltaram(producoes: readonly string[]) {
  for (const p of producoes) {
    apagadas.mudar(semEla(p));
    caixinhas.mudar(por(p, null));
  }
  mudouNoServidor();
}

/** As caixinhas do apagar, no App (sobrevivem ao card aberto que fechou): uma por apagar, até o prazo de cada uma. */
export function CaixinhaDoApagar() {
  const lista = useSyncExternalStore(caixinhas.ouvir, caixinhas.ler, caixinhas.ler);
  const d = lista.map(
    (c): Desfazivel => ({
      id: c.vez,
      chave: c.producao,
      texto: c.erro ? <>Não desfez: {c.erro}</> : c.texto,
      desfazer: () => void desfazer(c),
      fechar: () => caixinhas.mudar(por(c.producao, null)),
      ocupado: !!c.desfazendo,
      prazo: PRAZO_DO_APAGAR,
    }),
  );
  return <CaixinhaDoDesfazer caixinhas={d} />;
}
