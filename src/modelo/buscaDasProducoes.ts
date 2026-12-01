/* A busca das Produções (#161, #350): a regra das palavras, a mesma no servidor (a busca no histórico, servidor/
   producoes.mjs) e no navegador, e a tela na busca: a visualização escolhida (o Kanban e a Lista, por praça, por
   designer ou por atração) só com os cards que batem, mais as entregues antigas que a busca do servidor trouxe. O mesmo
   módulo serve aos dois: só sintaxe que o Node apaga. */
import { nomeComparavel } from './ligarPeloNome.ts';
import { COLUNAS_DO_BLOCO, comOCard, type BlocoDaPraca, type CardDaProducao, type TelaDeProducoes } from './producoesPorPraca.ts';
import type { Praca } from './pracas.ts';

/** As palavras do termo, sem caixa, acento e pontuação. */
export const palavrasDaBusca = (termo: string): string[] => nomeComparavel(termo).split(' ').filter(Boolean);

/** Todas as palavras batem, cada uma pelo começo de uma palavra dos campos. */
export function temAsPalavras(palavras: readonly string[], campos: readonly (string | null | undefined)[]): boolean {
  const onde = ` ${nomeComparavel(campos.filter(Boolean).join(' '))}`;
  return palavras.every((p) => onde.includes(` ${p}`));
}

/** O card bate com o termo: na claquete, na atração, nos designers, no redator e no editor e nas campanhas dele. */
export const bateNaBusca = (c: CardDaProducao, termo: string): boolean => {
  const palavras = palavrasDaBusca(termo);
  return palavras.length > 0 && temAsPalavras(palavras, [c.claquete, c.atracao, ...c.designers, c.redator, c.editor, ...(c.campanhas ?? []).map((x) => x.nome)]);
};

/**
 * A tela na busca (#350): os mesmos blocos e colunas, só com os cards que batem (`bate`, ou achados pelo servidor), e
 * as `achadas` do servidor que a tela não tem (as entregues há mais tempo) no bloco e na coluna delas.
 */
export function telaNaBusca<T extends TelaDeProducoes>(tela: T, bate: (c: CardDaProducao) => boolean, achadas: readonly CardDaProducao[] = [], pracas?: readonly Praca[]): T {
  const doServidor = new Set(achadas.map((c) => c.id));
  const naTela = new Set<string>();
  const blocos = tela.blocos.map((b) => ({
    ...b,
    colunas: Object.fromEntries(
      COLUNAS_DO_BLOCO.map((k) => [
        k,
        b.colunas[k].filter((c) => {
          naTela.add(c.id);
          return doServidor.has(c.id) || bate(c);
        }),
      ]),
    ) as BlocoDaPraca['colunas'],
  }));
  let t: TelaDeProducoes = { ...tela, blocos };
  for (const c of achadas) if (!naTela.has(c.id)) t = comOCard(t, c, pracas);
  return t as T;
}
