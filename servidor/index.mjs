/* A partida do servidor. Com DEMO=1, sobe a instância de demonstração (#428, ADR 0013: o PROMeiro sem conectores, com
   os dados fictícios e o banco à parte); senão, o PROMeiro de sempre (servidor/partida.mjs). */
import { ehDemonstracao } from './demonstracao.mjs';

await import(ehDemonstracao(process.env) ? './demonstracao-partida.mjs' : './partida.mjs');
