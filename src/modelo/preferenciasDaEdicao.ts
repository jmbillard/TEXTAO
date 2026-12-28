/* As preferências das Produções da edição (#236): as mesmas das Produções da arte (o layout, os filtros, o quadro, as
   colunas recolhidas, a ordem dos cards e as praças desligadas), cada uma na chave própria da edição, para a escolha de
   uma tela não mexer na outra. */
import { CHAVE_DOS_FILTROS } from './filmesEVts.ts';
import { CHAVE_DAS_PRACAS_DESLIGADAS, type ColunaDoBloco } from './producoesPorPraca.ts';
import { CHAVE_DAS_COLUNAS_RECOLHIDAS, CHAVE_DA_ORDEM_DOS_CARDS, CHAVE_DO_QUADRO, QUADRO_DE_FABRICA, escolherOSubgrupo, type EscolhaDoQuadro } from './quadroDasProducoes.ts';
import { CHAVE_DA_VISAO, visaoDe } from './visoesDasProducoes.ts';

type Preferencias = Record<string, unknown>;

const CHAVES = [CHAVE_DA_VISAO, CHAVE_DOS_FILTROS, CHAVE_DO_QUADRO, CHAVE_DAS_COLUNAS_RECOLHIDAS, CHAVE_DA_ORDEM_DOS_CARDS, CHAVE_DAS_PRACAS_DESLIGADAS];

/** A chave da edição: 'producoes.quadro' → 'producoes.edicao.quadro'. */
export const chaveNaEdicao = (chave: string) => chave.replace(/^producoes\./, 'producoes.edicao.');

/** A chave das Produções da arte que valida esta: a da edição tem o mesmo formato; as outras, elas mesmas. */
export const chaveQueValida = (chave: string) => CHAVES.find((c) => chaveNaEdicao(c) === chave) ?? chave;

/** As preferências da edição, com os nomes de sempre: quem lê as da arte lê estas. */
export const preferenciasDaEdicao = (p: Preferencias | undefined): Preferencias => Object.fromEntries(CHAVES.map((c) => [c, p?.[chaveNaEdicao(c)]]));

/** O que a pessoa tinha escolhido quando a edição dividia as chaves com a arte, para guardar uma vez nas chaves da
    edição: o layout, os filtros e o agrupamento por atração (agora o subgrupo das três colunas). A escolha que a edição já
    tem não muda. */
export function daArteParaAEdicao(p: Preferencias): Preferencias {
  const porAtracao = visaoDe(p).agrupamento === 'atracao';
  const colunas: ColunaDoBloco[] = ['entrada', 'produzindo', 'entregue'];
  const quadro: EscolhaDoQuadro | undefined = porAtracao ? colunas.reduce((q, k) => escolherOSubgrupo(q, 'promeiro:pracas', k, 'atracao'), QUADRO_DE_FABRICA) : undefined;
  const novas = { [CHAVE_DA_VISAO]: p[CHAVE_DA_VISAO], [CHAVE_DOS_FILTROS]: p[CHAVE_DOS_FILTROS], [CHAVE_DO_QUADRO]: quadro };
  return Object.fromEntries(Object.entries(novas).flatMap(([c, v]) => (v === undefined || p[chaveNaEdicao(c)] !== undefined ? [] : [[chaveNaEdicao(c), v]])));
}
