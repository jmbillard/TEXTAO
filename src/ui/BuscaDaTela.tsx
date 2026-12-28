import { createContext, useCallback, useContext, useId, useLayoutEffect, useMemo, useState } from 'react';
import { LugarDosAtalhos } from './Atalhos';
import { BuscaNaLupa } from './BuscaNaLupa';

/*
 * A busca da tela (#209). A lupa mora na barra do topo do app (a `LupaDoTopo`, à esquerda do perfil), sempre no mesmo
 * lugar, e busca na tela em que a pessoa está. Por dentro:
 * - a tela guarda o texto da busca com `useBuscaDaTela()` (no lugar do `useState('')`): o texto mora no provedor, para
 *   a lupa do topo e a tela lerem o mesmo valor, sem atraso;
 * - no ponto em que a tela tinha a `BuscaNaLupa`, ela põe a `BuscaDaTela` (a dica, o rótulo e quando o "/" vale): é o
 *   que acende a lupa do topo. Sem a `BuscaDaTela` à vista (a tela sem busca, ou ainda lendo), a lupa some e o lugar
 *   dela fica guardado, para nada pular;
 * - o resultado continua na tela, como antes (a `ListaDeAchados`, o esmaecer do Montar etc.).
 * Sem o provedor (um teste que monta só a tela), tudo volta ao de antes: o texto fica na tela e a lupa aparece no
 * lugar da `BuscaDaTela`.
 */

/** O que a tela diz da busca dela: o mesmo da `BuscaNaLupa`, sem o valor. */
export interface OpcoesDaBusca {
  dica?: string;
  rotulo?: string;
  /** o "/" vale (a tela está à vista, sem nada por cima) */
  ativa: boolean;
}

interface EstadoDaBusca {
  /** a tela dona do texto (o `useId` do `useBuscaDaTela`) */
  dono: string;
  valor: string;
  opcoes: OpcoesDaBusca | null;
}

interface Contexto extends EstadoDaBusca {
  tomar: (dono: string, inicial: string) => void;
  soltar: (dono: string) => void;
  mudar: (dono: string, valor: string) => void;
  acender: (opcoes: OpcoesDaBusca | null) => void;
}

const BuscaCtx = createContext<Contexto | null>(null);

const SEM_DONO: EstadoDaBusca = { dono: '', valor: '', opcoes: null };

/** O provedor da busca da tela: fica em volta de todas as telas (App). */
export function ProvedorDaBuscaDaTela({ children }: { children: React.ReactNode }) {
  const [estado, setEstado] = useState<EstadoDaBusca>(SEM_DONO);
  const tomar = useCallback((dono: string, inicial: string) => setEstado((e) => ({ ...e, dono, valor: inicial })), []);
  const soltar = useCallback((dono: string) => setEstado((e) => (e.dono === dono ? { ...e, dono: '', valor: '' } : e)), []);
  const mudar = useCallback((dono: string, valor: string) => setEstado((e) => (e.dono === dono ? { ...e, valor } : e)), []);
  const acender = useCallback((opcoes: OpcoesDaBusca | null) => setEstado((e) => ({ ...e, opcoes })), []);
  const valor = useMemo(() => ({ ...estado, tomar, soltar, mudar, acender }), [estado, tomar, soltar, mudar, acender]);
  return <BuscaCtx.Provider value={valor}>{children}</BuscaCtx.Provider>;
}

/**
 * O texto da busca da tela (o `useState` da busca). A tela que monta toma a busca (começa em `inicial`); a que sai a
 * solta, limpa.
 */
export function useBuscaDaTela(inicial = ''): [string, (v: string) => void] {
  const ctx = useContext(BuscaCtx);
  const dono = useId();
  const [local, setLocal] = useState(inicial);
  const tomar = ctx?.tomar;
  const soltar = ctx?.soltar;
  useLayoutEffect(() => {
    if (!tomar || !soltar) return;
    tomar(dono, inicial);
    return () => soltar(dono);
    // o `inicial` só vale ao montar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tomar, soltar, dono]);
  const mudarNoCtx = ctx?.mudar;
  const mudar = useCallback((v: string) => (mudarNoCtx ? mudarNoCtx(dono, v) : setLocal(v)), [mudarNoCtx, dono]);
  if (!ctx) return [local, mudar];
  return [ctx.dono === dono ? ctx.valor : inicial, mudar];
}

/**
 * A busca da tela, no ponto em que a tela a oferece: acende a lupa do topo com a dica, o rótulo e quando o "/" vale.
 * Não desenha nada (sem o provedor, desenha a `BuscaNaLupa` ali mesmo).
 */
export function BuscaDaTela({ valor, mudar, ativa, dica, rotulo }: OpcoesDaBusca & { valor: string; mudar: (v: string) => void }) {
  const ctx = useContext(BuscaCtx);
  const acender = ctx?.acender;
  useLayoutEffect(() => {
    if (!acender) return;
    acender({ ativa, dica, rotulo });
  }, [acender, ativa, dica, rotulo]);
  useLayoutEffect(() => {
    if (!acender) return;
    return () => acender(null);
  }, [acender]);
  if (ctx) return null;
  return <BuscaNaLupa className="lupa-da-cabeca" valor={valor} mudar={mudar} ativa={ativa} dica={dica} rotulo={rotulo} />;
}

/**
 * A lupa da barra do topo (#209): à esquerda do perfil, sempre no mesmo lugar. Busca na tela em que a pessoa está;
 * na tela sem busca, some e guarda o lugar.
 */
export function LupaDoTopo() {
  const ctx = useContext(BuscaCtx);
  const opcoes = ctx?.opcoes;
  return (
    <>
      {opcoes && <LugarDosAtalhos />}
      <span className={`lupa-do-topo${opcoes ? '' : ' sem-busca'}`}>
        {ctx && opcoes ? <BuscaNaLupa className="lupa-da-barra" valor={ctx.valor} mudar={(v) => ctx.mudar(ctx.dono, v)} ativa={opcoes.ativa} dica={opcoes.dica} rotulo={opcoes.rotulo} /> : <LugarDosAtalhos />}
      </span>
    </>
  );
}
