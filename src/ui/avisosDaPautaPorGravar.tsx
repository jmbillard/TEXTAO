import { useEffect, useState, useSyncExternalStore } from 'react';
import { diasQueNaoGravaram, ouvirAsAcoes, ouvirOsDias, retomarOsDias, type AcaoQueNaoFoi } from '../dados/pautaPorGravar';
import type { Desfazivel } from './desfazer';
import { dataPorExtenso } from './util';

/**
 * As caixinhas do que o Montar a pauta não gravou, para quem já saiu dele: o dia guardado, que tenta de novo sozinho, e a
 * ação que caiu, que a pessoa refaz. Ficam até gravar ou até o ×, que só fecha o aviso.
 * @param abrir abre o dia no Montar
 */
export function useAvisosDaPautaPorGravar(pronto: boolean, email: string, abrir: (dia: string) => void): Desfazivel[] {
  const dias = useSyncExternalStore(ouvirOsDias, diasQueNaoGravaram);
  const [fechados, setFechados] = useState<ReadonlySet<string>>(new Set());
  const [acoes, setAcoes] = useState<(AcaoQueNaoFoi & { id: number })[]>([]);
  // o que ficou de antes de a página recarregar ou fechar
  useEffect(() => {
    if (pronto) void retomarOsDias(email);
  }, [pronto, email]);
  useEffect(() => ouvirAsAcoes((a) => setAcoes((l) => [...l, { ...a, id: Date.now() + l.length }])), []);
  // o dia que gravou e falhou de novo avisa de novo
  useEffect(() => setFechados((x) => (x.size ? new Set(dias.map((r) => r.dia).filter((dia) => x.has(dia))) : x)), [dias]);
  return [
    ...dias
      .filter((r) => !fechados.has(r.dia))
      .map((r) => ({
        id: `por-gravar-${r.dia}`,
        texto: <>Não consegui gravar {dataPorExtenso(r.dia)}. O que você mudou está guardado neste navegador, e eu tento de novo.</>,
        acao: { rotulo: 'Abrir o dia', fazer: () => abrir(r.dia) },
        prazo: Infinity,
        fechar: () => setFechados((x) => new Set([...x, r.dia])),
      })),
    ...acoes.map(({ id, dia, porque }) => {
      const fechar = () => setAcoes((l) => l.filter((x) => x.id !== id));
      return { id: `acao-${id}`, texto: <>{dataPorExtenso(dia)}: a última mudança não foi gravada. {porque}</>, acao: { rotulo: 'Abrir o dia', fazer: () => (fechar(), abrir(dia)) }, prazo: Infinity, fechar };
    }),
  ];
}
