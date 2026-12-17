import { pode as poder } from '../dados/armazenamento';
import { ehDemonstracao } from '../dados/demonstracao';

/* Quem vê a Correção de grafia. Mora fora da tela para o topo e a Fila decidirem o menu sem puxar a Configuração inteira
   para o pacote inicial (#477). */

/** Quem vê a Correção de grafia (#114): quem tem a manutenção, fora da demonstração (#583: ela lê a pauta do Teable). */
export const haCorrecaoDeGrafia = () => !ehDemonstracao() && poder('manutencao');
