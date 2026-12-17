import { useEffect, useState, useSyncExternalStore } from 'react';
import { PRODUCOES_MUDARAM, useAoMudar } from './aoVivo';
import { apagarProducao, apagarProducaoDaDuplicada, devolverProducao, devolverProducaoDaDuplicada } from '../dados/armazenamento';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';

/* Apagar no card aberto (#297), do lado da tela: a Produção apagada some na hora de todas as telas (as Produções, o
   Hoje, a Pauta, as contagens), antes de o servidor responder, e a caixinha do desfazer (60 s, a mesma de sempre com o
   prazo mais longo) fica no App, por cima de tudo: o card aberto fecha ao apagar, e a caixinha continua. Desfazer
   devolve a Produção (o servidor tira a marca) e as telas releem. Com "apagar também no Trello", é o servidor que apaga
   lá depois do prazo: a tela não precisa esperar. A lixeira das Duplicadas usa o mesmo caminho e a mesma caixinha, com
   as rotas dela (quem vê as Duplicadas apaga e desfaz), e sempre apaga também no Trello. */

/** O prazo da caixinha do apagar (o servidor espera um pouco mais para apagar no Trello). */
export const PRAZO_DO_APAGAR = 60_000;
export { PRODUCOES_MUDARAM };

const apagadas = new Set<string>();
let fotografia: ReadonlySet<string> = new Set();
const ouvintes = new Set<() => void>();
const avisar = () => {
  fotografia = new Set(apagadas);
  for (const f of ouvintes) f();
};
const ouvir = (f: () => void) => (ouvintes.add(f), () => void ouvintes.delete(f));

/** As Produções apagadas agora nesta janela (para tirar das listas na hora). */
export const useApagadas = (): ReadonlySet<string> => useSyncExternalStore(ouvir, () => fotografia, () => fotografia);

/** Relê as telas das Produções (as Produções, o Hoje, a Pauta) quando o apagar volta atrás (a recusa, o desfazer) e
    quando qualquer Produção, Roteiro ou dia da pauta publicada muda no servidor (#344: o evento único "mudou", também o
    do aviso do Trello; #589: a pauta publicada). */
export const useRelerQuandoMudar = (reler: () => void) => useAoMudar({ producoes: true, roteiros: true, pautas: true }, reler);

interface Caixinha {
  id: number;
  producao: string;
  claquete: string;
  trello: boolean;
  /** apagada pela lixeira das Duplicadas: o desfazer vai pela rota delas */
  daDuplicada?: boolean;
  /** o código do card apagado pelas Pendências (#594): a caixinha diz que ele sai do Trello ao fim do desfazer */
  codigo?: string;
  desfazendo?: boolean;
  erro?: string;
}
let caixinha: Caixinha | null = null;
const ouvintesDaCaixinha = new Set<(c: Caixinha | null) => void>();
const mostrar = (c: Caixinha | null) => {
  caixinha = c;
  for (const f of ouvintesDaCaixinha) f(c);
};
const mudouNoServidor = () => window.dispatchEvent(new Event(PRODUCOES_MUDARAM));

/**
 * Apaga a Produção: some na hora, abre a caixinha e vai ao servidor. Recusado, volta e lança (o card aberto diz o
 * porquê).
 */
export async function apagarOCard(producao: string, claquete: string, trello: boolean, duplicada?: { fica: string | null; codigo?: string }): Promise<void> {
  apagadas.add(producao);
  avisar();
  try {
    const r = duplicada ? await apagarProducaoDaDuplicada(producao, duplicada.fica) : await apagarProducao(producao, trello);
    mostrar({ id: Date.now(), producao, claquete, trello: r.trello, daDuplicada: !!duplicada, ...(duplicada?.codigo ? { codigo: duplicada.codigo } : {}) });
    mudouNoServidor();
  } catch (e) {
    apagadas.delete(producao);
    avisar();
    throw e;
  }
}

async function desfazer(c: Caixinha) {
  mostrar({ ...c, desfazendo: true });
  try {
    await (c.daDuplicada ? devolverProducaoDaDuplicada : devolverProducao)(c.producao);
    apagadas.delete(c.producao);
    avisar();
    mostrar(null);
    mudouNoServidor();
  } catch (e) {
    mostrar({ ...c, id: Date.now(), desfazendo: false, erro: e instanceof Error ? e.message : 'o servidor não respondeu.' });
  }
}

/** A caixinha do apagar à vista agora (o id dela), para a tela guardar o lugar dela no pé (as Pendências, #594). */
export function useCaixinhaDoApagar(): number | null {
  const [id, setId] = useState<number | null>(caixinha?.id ?? null);
  useEffect(() => {
    const ouvir = (c: Caixinha | null) => setId(c?.id ?? null);
    ouvintesDaCaixinha.add(ouvir);
    return () => void ouvintesDaCaixinha.delete(ouvir);
  }, []);
  return id;
}

/** A caixinha do apagar, uma só no App (sobrevive ao card aberto que fechou). */
export function CaixinhaDoApagar() {
  const [c, setC] = useState<Caixinha | null>(caixinha);
  useEffect(() => {
    ouvintesDaCaixinha.add(setC);
    return () => void ouvintesDaCaixinha.delete(setC);
  }, []);
  const d: Desfazivel | null = c && {
    id: c.id,
    texto: c.erro ? (
      <>
        Não desfez: {c.erro}
      </>
    ) : c.codigo ? (
      <>
        Apagou o card <b>{c.codigo}</b>. Ele sai do Trello ao fim do Desfazer.
      </>
    ) : (
      <>
        Apagou <b>{c.claquete || 'o card'}</b>
        {c.trello ? ' aqui e no Trello' : ''}
      </>
    ),
    desfazer: () => void desfazer(c),
    fechar: () => mostrar(null),
    ocupado: !!c.desfazendo,
    prazo: PRAZO_DO_APAGAR,
  };
  return <CaixinhaDoDesfazer caixinha={d} />;
}
