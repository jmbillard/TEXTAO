import { useRef, useState, type ReactNode } from 'react';
import { desfazerOEnvio, desfazerNaAprovacao, lerOEnvio, temConector } from '../dados/armazenamento';
import { avisoDoEnvio } from '../modelo/botaoDaRevisao';
import type { Desfazivel } from './desfazer';

/* O Desfazer do Enviar, do Mandar para aprovar e do Reprovar (#645). Mora no App: quem mandou já está no próximo roteiro
   ou de volta ao Hoje, a caixinha continua à vista, e o Desfazer leva de volta ao roteiro dela. Duas mandadas seguidas,
   duas caixinhas. O Enviar espera no servidor (servidor/envio-segurado.mjs) e só sai depois do prazo; o Mandar para
   aprovar e o Reprovar já valeram, e o servidor tira o passo. */

/** O que a tela oferece desfazer: o roteiro, o nome dele e o que foi feito. */
export interface Mandado {
  id: string;
  nome: string;
  oque: 'envio' | 'aprovacao' | 'reprovacao';
  /** mandado pela ficha, sem abrir o roteiro: o Desfazer volta para a Fila */
  pelaFicha?: boolean;
}

const OLHAR_MS = 1500;
/** O Trello lento: passado isto, o estado fica só na Fila. */
const DESISTIR_MS = 120_000;

const fezO = (oque: Mandado['oque']): string => (oque === 'aprovacao' ? 'foi para aprovação' : oque === 'reprovacao' ? 'voltou para corrigir' : temConector('trello') ? 'vai para o Trello' : 'vai para a Produção');

/** Acompanha o envio até ele sair e conta só o que pede atenção: o erro, a claquete repetida e os avisos do Trello. */
async function contarOEnvio({ id, nome }: Mandado, avisar: (t: string) => void) {
  for (const desde = Date.now(); Date.now() - desde < DESISTIR_MS; ) {
    await new Promise((ok) => setTimeout(ok, OLHAR_MS));
    const e = await lerOEnvio(id).catch(() => undefined);
    if (e === undefined || e?.estado === 'enviando') continue;
    if (!e) return;
    const trello = temConector('trello');
    if (e.estado === 'erro') avisar(`${nome}: ${avisoDoEnvio({ erro: e.erro || 'o servidor não respondeu' }, trello)}`);
    else if (e.estado === 'duplicado' || e.volta?.avisos?.length) avisar(`${nome}: ${avisoDoEnvio(e.volta ?? e, trello)}`);
    return;
  }
}

/**
 * @param voltarAo abre de novo o roteiro do que foi desfeito
 * @returns `oferecer`, para a tela que mandou, e as `caixinhas`, para a pilha do App
 */
export function useDesfazerOMandar({ avisar, voltarAo }: { avisar: (t: string) => void; voltarAo: (m: Mandado) => void }) {
  const [abertas, setAbertas] = useState<(Mandado & { n: number; ocupado?: boolean })[]>([]);
  const vez = useRef(0);
  const [oferecer] = useState(() => (m: Mandado) => setAbertas((l) => [...l.filter((x) => x.id !== m.id), { ...m, n: ++vez.current }]));
  const tirar = (n: number) => setAbertas((l) => l.filter((x) => x.n !== n));
  const caixinhas = abertas.map((m): Desfazivel => {
    const fechar = () => {
      tirar(m.n);
      if (m.oque === 'envio') void contarOEnvio(m, avisar);
    };
    const desfazer = async () => {
      setAbertas((l) => l.map((x) => (x.n === m.n ? { ...x, ocupado: true } : x)));
      try {
        await (m.oque === 'envio' ? desfazerOEnvio(m.id) : desfazerNaAprovacao(m.id));
      } catch (e) {
        avisar(e instanceof Error ? e.message : 'Não consegui desfazer: o servidor não respondeu.');
        return fechar();
      }
      tirar(m.n);
      voltarAo(m);
    };
    const texto: ReactNode = (
      <>
        <b className={m.oque === 'envio' ? 'mono' : undefined}>{m.nome}</b> {fezO(m.oque)}.
      </>
    );
    return { id: `mandado-${m.n}`, texto, desfazer: () => void desfazer(), fechar, ocupado: m.ocupado };
  });
  return { oferecer, caixinhas };
}
