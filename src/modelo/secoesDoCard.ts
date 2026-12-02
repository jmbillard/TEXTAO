/* O card aberto universal (#233): um card só para a claquete da Pauta e para a Produção. A função de quem olha (pelo
   papel; quem faz as duas coisas, pela área de trabalho) decide o que vai na coluna larga e o que abre de
   início; o card guarda, por pessoa, as seções que ela abriu ou fechou (a preferência `card.secoes`, uma por função).
   Regra pura, sem rede; só sintaxe que o Node apaga (o servidor confere a preferência com ela). */

export type FuncaoNoCard = 'designer' | 'editor';
/** #408: 'texto', o texto do roteiro no celular (a seção que recolhe no topo do card; começa recolhida) */
export type SecaoDoCard = 'artes' | 'alteracoes' | 'anexos' | 'caminhos' | 'roteiro' | 'edicao' | 'descricao' | 'tempo' | 'texto';

export const SECOES_DO_CARD: readonly SecaoDoCard[] = ['artes', 'alteracoes', 'anexos', 'caminhos', 'roteiro', 'edicao', 'descricao', 'tempo', 'texto'];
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

/** O que vai na coluna larga, na ordem: o que importa para quem olha. */
export const PRINCIPAL: Record<FuncaoNoCard, readonly SecaoDoCard[]> = {
  // a Descrição (#253) no topo da coluna larga, a mesma nas duas funções (no celular, a primeira seção); os Caminhos na
  // larga também para o designer, como no editor (#260)
  designer: ['descricao', 'artes', 'alteracoes', 'caminhos'],
  editor: ['descricao', 'edicao', 'caminhos', 'roteiro'],
};
/** O resto, na coluna estreita, embaixo da ficha (no celular, depois das principais). */
export const LADO: Record<FuncaoNoCard, readonly SecaoDoCard[]> = {
  // #260: os Anexos na estreita, em lista (o roteiro primeiro), nas duas funções
  designer: ['anexos', 'roteiro', 'edicao'],
  editor: ['artes', 'alteracoes', 'anexos'],
};

/** As abertas de início: as principais (a Descrição também: no topo, com texto, aparece inteira; vazia, é só o
    "+ descrição"); para o designer, também os anexos (na coluna estreita, #260). A linha do tempo começa sempre fechada
    (#349: mesmo para quem a abriu da outra vez). */
const DE_INICIO: Record<FuncaoNoCard, readonly SecaoDoCard[]> = {
  designer: ['descricao', 'artes', 'alteracoes', 'anexos', 'caminhos'],
  editor: ['descricao', 'edicao', 'caminhos', 'roteiro'],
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

/** As seções abertas para a função: as de início, com o que a pessoa abriu ou fechou por cima. */
export function secoesAbertas(preferencias: Record<string, unknown> | undefined, funcao: FuncaoNoCard): Set<SecaoDoCard> {
  const abertas = new Set(DE_INICIO[funcao]);
  for (const [secao, aberta] of Object.entries(escolhas(preferencias?.[CHAVE_DAS_SECOES])[funcao] ?? {})) {
    // #349: a linha do tempo vem sempre recolhida (a escolha de antes não vale para ela)
    if (secao === 'tempo') continue;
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
