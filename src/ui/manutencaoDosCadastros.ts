import { pode as poder } from '../dados/armazenamento';
import { ehDemonstracao } from '../dados/demonstracao';

/* Quem entra nos Cadastros (#220; os Padeiros saíram para a Configuração, #603). Mora fora da tela para o topo e a Fila decidirem o menu sem puxar a
   tela inteira para o pacote inicial: os Cadastros carregam sob demanda (#477). */

export type AbaDaManutencao = 'duplicadas';

/** Quem vê a tela: quem tem a manutenção (as Duplicadas). Na demonstração (#583), ninguém:
    sem o Teable não há o que manter, e o menu não leva a uma tela sem função. */
export const manutencaoDosCadastros = () => !ehDemonstracao() && poder('manutencao');
/** Quem vê a Correção de grafia (#114): quem tem a manutenção, fora da demonstração (#583: ela lê a pauta do Teable). */
export const haCorrecaoDeGrafia = () => !ehDemonstracao() && poder('manutencao');
/** A aba que abre pelo menu. */
export const abaDaManutencao = (): AbaDaManutencao => 'duplicadas';
