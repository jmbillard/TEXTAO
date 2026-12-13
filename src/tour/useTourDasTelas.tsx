import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { marcarTourDaTelaVisto, pode } from '../dados/armazenamento';
import { ehDemonstracao } from '../dados/demonstracao';
import { TourDaTela } from './TourDaTela';
import { TOURS_DAS_TELAS, comecaSozinho, passosDaTela, telaDoTourDe, tourQueReabre, type TelaDoTour } from './telas';

/* O tour de cada tela (#434) no app: qual é o da tela em que a pessoa está, quando ele começa sozinho (só na
   demonstração, na primeira visita de cada pessoa a cada tela) e o "Tour desta tela" que o reabre: um botão só (#436),
   no "?" (o `Atalhos`) e no menu do perfil (o `Perfil`, que também vale no celular, onde o "?" não aparece). Os dois
   leem o contexto. */

/** O "Tour desta tela" do cartão de atalhos e do menu do perfil: a função que abre o tour (o da tela ou, na Fila e na
    revisão do computador, o da revisão de sempre), ou null quando a tela não tem tour. */
export const TourDestaTela = createContext<(() => void) | null>(null);

/** O card aberto das Produções está na tela? Ele tem o tour dele. Só olha enquanto `ligado` (nas Produções). */
function useCardAberto(ligado: boolean): boolean {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    if (!ligado) return setAberto(false);
    const ver = () => setAberto(!!document.querySelector('.card-aberto'));
    ver();
    const o = new MutationObserver(ver);
    o.observe(document.body, { childList: true, subtree: true });
    return () => o.disconnect();
  }, [ligado]);
  return aberto;
}

interface Opcoes {
  /** A tela do app (o `Tela` do App). */
  tela: { t: string; id?: string; envio?: boolean; area?: string; roteiro?: string };
  /** A sessão já chegou (quem é a pessoa e o que ela já viu). */
  pronto: boolean;
  /** As telas cujo tour a pessoa já viu, como o servidor disse na entrada. */
  vistosNaEntrada: readonly string[] | undefined;
  /** O tour da revisão está na frente: o da tela não começa por cima dele. */
  ocupado: boolean;
  /** O "Tour desta tela" foi pedido com o tour da revisão aberto: ele sai. */
  desocupar: () => void;
  /** Muda quando o papel visto muda (o "ver como"): os passos seguem o papel. */
  papel: string;
  /** A tela é de celular (lida na entrada): nela, o tour da revisão não existe. */
  celular: boolean;
  /** Recomeça o tour da revisão de sempre: é o que o "Tour desta tela" abre na Fila e na revisão, no computador. */
  daRevisao: () => void;
}

/**
 * @returns `tourDaTela`: o tour aberto, para desenhar (ou null); `abrir`: o que o "Tour desta tela" chama (null na tela
 * sem tour).
 */
export function useTourDasTelas({ tela, pronto, vistosNaEntrada, ocupado, desocupar, papel, celular, daRevisao }: Opcoes): { tourDaTela: ReactNode; abrir: (() => void) | null } {
  const cardAberto = useCardAberto(tela.t === 'producoes');
  const qual = pronto ? telaDoTourDe(tela, { cardAberto }) : null;
  // o que a pessoa já viu: o que o servidor disse na entrada e o que ela viu desde então
  const [vistosAqui, setVistosAqui] = useState<string[]>([]);
  const vistos = useMemo(() => [...(vistosNaEntrada ?? []), ...vistosAqui], [vistosNaEntrada, vistosAqui]);
  // o tour aberto: a tela dele e a vez (abrir de novo recomeça do primeiro passo)
  const [aberto, setAberto] = useState<{ tela: TelaDoTour; vez: number } | null>(null);
  const vez = useRef(0);
  const abrirO = useCallback((t: TelaDoTour) => setAberto({ tela: t, vez: ++vez.current }), []);

  // a pessoa mudou de tela: o tour da tela de antes sai
  useEffect(() => setAberto((a) => (a && a.tela !== qual ? null : a)), [qual]);
  // na demonstração, a primeira visita da pessoa à tela começa o tour
  const sabeOQueViu = vistosNaEntrada !== undefined;
  useEffect(() => {
    if (sabeOQueViu && comecaSozinho(qual, { demo: ehDemonstracao(), vistos, ocupado })) abrirO(qual!);
  }, [qual, vistos, ocupado, sabeOQueViu, abrirO]);

  const viu = useCallback((t: TelaDoTour) => {
    setVistosAqui((v) => (v.includes(t) ? v : [...v, t]));
    void marcarTourDaTelaVisto(t).catch(() => {});
  }, []);
  const reabre = tourQueReabre(qual, { celular });
  const abrir = useMemo(
    () =>
      reabre === 'revisao'
        ? daRevisao
        : reabre && qual
          ? () => {
              desocupar();
              abrirO(qual);
            }
          : null,
    [reabre, qual, desocupar, abrirO, daRevisao],
  );
  // os passos do papel de quem olha (o "ver como" muda o papel, e os passos vão junto)
  const passos = useMemo(() => (aberto ? passosDaTela(aberto.tela, { pode, demo: ehDemonstracao() }) : []), [aberto, papel]); // eslint-disable-line react-hooks/exhaustive-deps
  const tourDaTela =
    aberto && aberto.tela === qual && !ocupado ? (
      <TourDaTela key={`${aberto.tela}-${aberto.vez}`} nome={TOURS_DAS_TELAS[aberto.tela].nome} focoAoSair={TOURS_DAS_TELAS[aberto.tela].focoAoSair} passos={passos} aoMostrar={() => viu(aberto.tela)} sair={() => setAberto(null)} />
    ) : null;
  return { tourDaTela, abrir };
}
