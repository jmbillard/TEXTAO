/* Juntar cards (#495, ADR 0015 item 8; GLOSSARY "Associar e juntar cards"): a regra pura de quem pode ser o card de
   destino. Só a mesma praça (o card tem uma praça só). Primeiro os sugeridos: os da mesma claquete pela key (a chave do
   grupo das Duplicadas, sem a versão e a praça escrita) e os da mesma atração; depois os outros da praça, os mais novos
   antes. O mesmo módulo serve ao servidor e ao navegador: só sintaxe que o Node apaga. */
import { grupoDoCard } from './duplicadas.ts';
import { nomeComparavel } from './ligarPeloNome.ts';
import { pracasRegistradas, type Praca } from './pracas.ts';

/** Um card como a escolha do destino lê. */
export interface CardDoJuntar {
  id: string;
  claquete: string;
  praca: string;
  atracao: string;
  /** ISO; null sem a data */
  entradaEm?: string | null;
}

/** Até quantos cards a escolha mostra fora dos sugeridos. */
export const OUTROS_NO_MAXIMO = 30;

export const mesmaPraca = (a: { praca: string }, b: { praca: string }) => !!nomeComparavel(a.praca) && nomeComparavel(a.praca) === nomeComparavel(b.praca);

/**
 * Os destinos do card `sai`: os da mesma praça, sem ele. `sugeridos` são os da mesma claquete pela key e, depois, os da
 * mesma atração; `outros`, o resto, os que entraram por último antes, até OUTROS_NO_MAXIMO.
 */
export function destinosDoJuntar<C extends CardDoJuntar>(sai: CardDoJuntar, cards: readonly C[], pracas: readonly Praca[] = pracasRegistradas()): { sugeridos: C[]; outros: C[] } {
  const chave = (c: CardDoJuntar) => grupoDoCard({ nome: c.claquete, praca: c.praca }, pracas).chave;
  const daSai = chave(sai);
  const atracao = nomeComparavel(sai.atracao ?? '');
  const naPraca = cards.filter((c) => c.id !== sai.id && mesmaPraca(c, sai));
  const pelaChave = naPraca.filter((c) => !!daSai && chave(c) === daSai);
  const pelaAtracao = naPraca.filter((c) => !pelaChave.includes(c) && !!atracao && nomeComparavel(c.atracao ?? '') === atracao);
  const sugeridos = [...pelaChave, ...pelaAtracao];
  const entrada = (c: CardDoJuntar) => c.entradaEm ?? '';
  const outros = naPraca
    .filter((c) => !sugeridos.includes(c))
    .sort((a, b) => (entrada(a) < entrada(b) ? 1 : entrada(a) > entrada(b) ? -1 : 0))
    .slice(0, OUTROS_NO_MAXIMO);
  return { sugeridos, outros };
}
