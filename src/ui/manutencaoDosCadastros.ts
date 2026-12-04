import { pode as poder } from '../dados/armazenamento';

/* Quem entra nos Cadastros e por qual aba (#220). Mora fora da tela para o topo e a Fila decidirem o menu sem puxar a
   tela inteira para o pacote inicial: os Cadastros carregam sob demanda (#477). */

export type AbaDaManutencao = 'duplicadas' | 'padeiros';

/** Quem vê a tela: quem tem a manutenção (as Duplicadas) ou cuida dos cadastros (os Padeiros). */
export const manutencaoDosCadastros = () => poder('manutencao') || poder('cadastros');
/** A aba que abre pelo menu: as Duplicadas, para quem tem a manutenção; senão, os Padeiros. */
export const abaDaManutencao = (): AbaDaManutencao => (poder('manutencao') ? 'duplicadas' : 'padeiros');
