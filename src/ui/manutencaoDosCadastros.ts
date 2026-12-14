import { pode as poder } from '../dados/armazenamento';
import { ehDemonstracao } from '../dados/demonstracao';

/* Quem entra nos Cadastros e por qual aba (#220). Mora fora da tela para o topo e a Fila decidirem o menu sem puxar a
   tela inteira para o pacote inicial: os Cadastros carregam sob demanda (#477). */

export type AbaDaManutencao = 'duplicadas' | 'padeiros';

/** Quem vê a tela: quem tem a manutenção (as Duplicadas) ou cuida dos cadastros (os Padeiros). Na demonstração (#583), ninguém:
    sem o Teable não há o que manter, e o menu não leva a uma tela sem função. */
export const manutencaoDosCadastros = () => !ehDemonstracao() && (poder('manutencao') || poder('cadastros'));
/** Quem vê a Correção de grafia (#114): quem tem a manutenção, fora da demonstração (#583: ela lê a pauta do Teable). */
export const haCorrecaoDeGrafia = () => !ehDemonstracao() && poder('manutencao');
/** A aba que abre pelo menu: as Duplicadas, para quem tem a manutenção; senão, os Padeiros. */
export const abaDaManutencao = (): AbaDaManutencao => (poder('manutencao') ? 'duplicadas' : 'padeiros');
