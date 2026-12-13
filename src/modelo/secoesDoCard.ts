/* O card aberto universal (#233): um card só para a claquete da Pauta e para a Produção. A função de quem olha (pelo
   papel; quem faz as duas coisas, pela área de trabalho) decide a ordem das seções e o que abre de início; o card guarda, por pessoa, as seções que ela abriu ou fechou (a preferência `card.secoes`, uma por função).
   Regra pura, sem rede; só sintaxe que o Node apaga (o servidor confere a preferência com ela). */

export type FuncaoNoCard = 'designer' | 'editor';
/** #408: 'texto', o texto do roteiro no celular (a seção que recolhe no topo do card; começa recolhida). #441:
    'texto-ao-lado', o roteiro à esquerda no computador e no tablet (encolhido, as seções numa coluna só; começa à vista) */
export type SecaoDoCard = 'artes' | 'alteracoes' | 'anexos' | 'caminhos' | 'roteiro' | 'edicao' | 'descricao' | 'tempo' | 'texto' | 'texto-ao-lado';

export const SECOES_DO_CARD: readonly SecaoDoCard[] = ['artes', 'alteracoes', 'anexos', 'caminhos', 'roteiro', 'edicao', 'descricao', 'tempo', 'texto', 'texto-ao-lado'];
const FUNCOES: readonly FuncaoNoCard[] = ['designer', 'editor'];

/** A preferência da pessoa: { designer: { artes: false, … }, editor: { … } }. */
export const CHAVE_DAS_SECOES = 'card.secoes';

/** A função de quem olha pela área de trabalho: a Editor é a da edição; a Designer e a Redator, a da arte. */
export const funcaoDaArea = (area: string | null | undefined): FuncaoNoCard => (area === 'editor' ? 'editor' : 'designer');

/**
 * A função de quem olha pelo papel (#233: "a prioridade sai do papel"): quem edita chamadas e não mexe nas Produções é
 * da edição; quem mexe nas Produções e não edita, da arte. Quem faz os dois (o administrador, os produtores com as duas)
 * ou nenhum fica com a área em que está.
 */
export function funcaoNoCard({ permissoes, area }: { permissoes: readonly string[]; area: string | null | undefined }): FuncaoNoCard {
  const edita = permissoes.includes('editar');
  const produz = permissoes.includes('producoes');
  if (edita && !produz) return 'editor';
  if (produz && !edita) return 'designer';
  return funcaoDaArea(area);
}

/** As seções do card, na ordem (#441; #459 e #501, os cards aprovados): uma lista só, a mesma nas duas colunas, numa
    coluna e no celular; a ficha fica na cabeça. A Descrição (#253) no topo; depois, o que importa para quem olha. A
    seção 'artes' é o Design (as artes e as alterações juntas; as 'alteracoes' ficam só na preferência guardada). O
    editor não tem a seção Edição: o editor e o prazo de cada versão vão na ficha da cabeça. O 'roteiro' (a linha do
    roteiro sem o texto no card) fica no lugar do Roteiro de cada um. */
export const ORDEM: Record<FuncaoNoCard, readonly SecaoDoCard[]> = {
  designer: ['descricao', 'artes', 'edicao', 'caminhos', 'anexos', 'roteiro'],
  editor: ['descricao', 'roteiro', 'caminhos', 'artes', 'anexos'],
};

/** As abertas de início: as principais (a Descrição também: no topo, com texto, aparece inteira; vazia, é só o
    "+ descrição"); para o designer, também os anexos (na coluna estreita, #260). A linha do tempo começa sempre fechada
    (#349: mesmo para quem a abriu da outra vez). */
const DE_INICIO: Record<FuncaoNoCard, readonly SecaoDoCard[]> = {
  designer: ['descricao', 'artes', 'anexos', 'caminhos', 'texto-ao-lado'],
  editor: ['descricao', 'roteiro', 'caminhos', 'artes', 'texto-ao-lado'],
};

type Escolhas = Partial<Record<FuncaoNoCard, Partial<Record<SecaoDoCard, boolean>>>>;

const ehObjeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Por que o servidor recusa o valor da preferência ('' quando aceita). */
export function recusaDasSecoesDoCard(valor: unknown): string {
  if (!ehObjeto(valor)) return 'As seções do card são um objeto por função.';
  for (const [funcao, secoes] of Object.entries(valor)) {
    if (!FUNCOES.includes(funcao as FuncaoNoCard)) return `A função ${funcao} não existe no card.`;
    if (!ehObjeto(secoes)) return 'As seções de cada função são um objeto.';
    for (const [secao, aberta] of Object.entries(secoes)) {
      if (!SECOES_DO_CARD.includes(secao as SecaoDoCard)) return `A seção ${secao} não existe no card.`;
      if (typeof aberta !== 'boolean') return 'Cada seção está aberta (true) ou fechada (false).';
    }
  }
  return '';
}

const escolhas = (valor: unknown): Escolhas => (recusaDasSecoesDoCard(valor) ? {} : (valor as Escolhas));

/** Se abrir ou fechar a seção fica guardado. #349: a linha do tempo vem sempre recolhida. #575: no celular, o Roteiro
    também, para o Design aparecer sem rolar; fora dele, o Roteiro do editor abre como ficou. */
export const lembraASecao = (secao: SecaoDoCard, { celular = false }: { celular?: boolean } = {}): boolean => secao !== 'tempo' && !(celular && secao === 'texto');

/** As seções abertas para a função: as de início, com o que a pessoa abriu ou fechou por cima. */
export function secoesAbertas(preferencias: Record<string, unknown> | undefined, funcao: FuncaoNoCard, { celular = false }: { celular?: boolean } = {}): Set<SecaoDoCard> {
  const abertas = new Set(DE_INICIO[funcao]);
  for (const [secao, aberta] of Object.entries(escolhas(preferencias?.[CHAVE_DAS_SECOES])[funcao] ?? {})) {
    if (!lembraASecao(secao as SecaoDoCard, { celular })) continue;
    if (aberta) abertas.add(secao as SecaoDoCard);
    else abertas.delete(secao as SecaoDoCard);
  }
  return abertas;
}

/** O valor novo da preferência, com a seção aberta ou fechada na função (as outras escolhas continuam). */
export function comASecao(valor: unknown, funcao: FuncaoNoCard, secao: SecaoDoCard, aberta: boolean): Escolhas {
  const antes = escolhas(valor);
  return { ...antes, [funcao]: { ...(antes[funcao] ?? {}), [secao]: aberta } };
}
