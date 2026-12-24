/* As contas que a tela de montar, a conferência e o dia publicado dividem. */
import { lerDemanda } from '../base/montar';
import type { PosicaoDaEscala } from '../../src/modelo/escala';

export const quantas = (n: number, uma: string, varias: string) => `${n} ${n === 1 ? uma : varias}`;

/** As claquetes de um turno ou do dia: o que o número ao lado do título conta, aqui e na Pauta da edição. */
export const quantasClaquetes = (posicoes: readonly PosicaoDaEscala[], dia: string) => posicoes.flatMap((p) => p.demandas).filter((d) => lerDemanda(d.texto, dia).tipo === 'claquete').length;
