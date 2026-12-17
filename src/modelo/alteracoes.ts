/* As alterações (#234): no card aberto universal, uma lista própria, "Alterações", separada das artes do pedido. O dado
   é do PROMeiro; no checklist das artes do card do Trello (nada novo no Trello), a alteração é um item com
   "ALTERAÇÃO: " na frente, e é por esse prefixo que a leitura de volta (o checklist que o n8n traz para a produção da
   arte) a mantém na lista das alterações. A alteração não tem ligação com a arte alterada. Regra pura, sem rede; só
   sintaxe que o Node apaga (o servidor e a API das Produções usam). */

export const PREFIXO_DA_ALTERACAO = 'ALTERAÇÃO: ';

/** O prefixo como o checklist pode trazer de volta: com ou sem acento, em qualquer caixa, com o espaço que for. */
const PREFIXO = /^\s*altera[cç][aã]o\s*:\s*/i;

/** O item do checklist é uma alteração? */
export const ehAlteracao = (nome: string | null | undefined): boolean => PREFIXO.test(String(nome ?? ''));

/** O nome sem o prefixo (o que o card mostra); o que não é alteração fica como está. */
export const semOPrefixo = (nome: string): string => nome.replace(PREFIXO, '').trim();

/** O nome da alteração como vai ao checklist: o prefixo uma vez só e o texto na caixa em que foi escrito (#605). */
export const comOPrefixo = (texto: string): string => `${PREFIXO_DA_ALTERACAO}${semOPrefixo(texto)}`;

/** O nome do item com os espaços sobrando tirados (o que a lista e o servidor comparam e guardam). */
export const semEspacoSobrando = (nome: string): string => nome.replace(/\s+/g, ' ').trim();

/** Um tipo de item do card: como a tela o chama, o tamanho máximo do texto e a caixa em que ele fica. */
export interface TipoDoItem {
  nome: string;
  maximo: number;
  naCaixa: (texto: string) => string;
}

/**
 * Os itens do card (#605), um descritor por tipo, o mesmo no navegador e no servidor. A arte vai em maiúsculas, com até
 * 120 letras (o checklist do card e a coluna das artes do Teable). A alteração fica na caixa em que foi escrita, em todo
 * caminho (o card, a revisão e o Pedido avulso), com até 100 letras sem o prefixo: o nome inteiro cabe nas 120.
 */
export const ITEM_ARTE: TipoDoItem = { nome: 'o nome da arte', maximo: 120, naCaixa: (texto) => texto.toUpperCase() };
export const ITEM_ALTERACAO: TipoDoItem = { nome: 'o texto da alteração', maximo: 100, naCaixa: (texto) => texto };

/** O tipo do item pelo nome no checklist (a alteração tem o prefixo). */
export const tipoDoItem = (nome: string): TipoDoItem => (ehAlteracao(nome) ? ITEM_ALTERACAO : ITEM_ARTE);

/** O nome grande demais: a recusa ("O texto da alteração tem no máximo 100 letras."), ou null. A alteração conta sem o
    prefixo. */
export function recusaDoTamanho(nome: string): string | null {
  const tipo = tipoDoItem(nome);
  const texto = semOPrefixo(semEspacoSobrando(nome));
  if (texto.length <= tipo.maximo) return null;
  const frase = `${tipo.nome[0].toUpperCase()}${tipo.nome.slice(1)}`;
  return `${frase} tem no máximo ${tipo.maximo} letras.`;
}

/** As artes do pedido e as alterações, cada uma na ordem em que veio. */
export function separarAsAlteracoes<T extends { nome?: string }>(artes: readonly T[]): { artes: T[]; alteracoes: T[] } {
  return { artes: artes.filter((a) => !ehAlteracao(a.nome)), alteracoes: artes.filter((a) => ehAlteracao(a.nome)) };
}

/** Os itens mudados de uma vez, como a linha do tempo escreve: as artes pelo nome, e as alterações sem o prefixo, à parte
    ("HOJE e a alteração B"). */
export function itensDaLinhaDoTempo(nomes: readonly string[]): string {
  const s = separarAsAlteracoes(nomes.map((nome) => ({ nome })));
  const artes = s.artes.map((a) => a.nome).join(', ');
  const alteracoes = s.alteracoes.length ? `a alteração ${s.alteracoes.map((a) => semOPrefixo(a.nome)).join(', ')}` : '';
  return [artes, alteracoes].filter(Boolean).join(' e ');
}

/** #382: Entregue vale como pronto. A contagem das prontas aparece só enquanto o card não foi entregue (em todo lugar:
    o card, a revisão, o Hoje, as Produções e a Pauta); o card que sai de Entregue conta de novo o que foi marcado. #395: a
    Arquivada também vale como pronto. */
export const contaAsProntas = (etapa: string | null | undefined): boolean => etapa !== 'entregue' && etapa !== 'arquivada';

/** A conta das artes (#248, #569). */
export interface ContaDasArtes {
  prontas: number;
  total: number;
  /** o número: "3 de 5"; no card entregue, só o total ("5"); '' sem nenhuma */
  numero: string;
  /** a palavra que concorda com o total: "arte" ou "artes" */
  palavra: string;
  /** o texto inteiro: "3 de 5" ou, com a opção `palavra`, "3 de 5 artes"; no entregue, '' (ou "5 artes"); sem nenhuma,
      "nenhuma arte" */
  texto: string;
}

/** A conta das artes (#248, #569): um número só em toda tela, com as artes do pedido e as alterações juntas, escrito
    sempre "N de M" (as prontas de todas). Com `palavra`, a palavra vem junto e concorda com o total: "3 de 5 artes",
    "0 de 1 arte". Sem nenhuma, "nenhuma arte". No card entregue (#382, Entregue vale como pronto), todas prontas e sem a
    conta: o texto vazio, ou, com `palavra`, só o total ("5 artes"). A única que escreve a conta; as telas usam esta (a
    que desenha o número e a palavra em separado usa `numero` e `palavra`). */
export function contaDasArtes(prontas: number, total: number, etapa?: string | null, { palavra: comPalavra = false }: { palavra?: boolean } = {}): ContaDasArtes {
  const palavra = total === 1 ? 'arte' : 'artes';
  if (!total) return { prontas: 0, total: 0, numero: '', palavra, texto: contaAsProntas(etapa) || comPalavra ? 'nenhuma arte' : '' };
  if (!contaAsProntas(etapa)) return { prontas: total, total, numero: String(total), palavra, texto: comPalavra ? `${total} ${palavra}` : '' };
  const feitas = Math.min(Math.max(prontas, 0), total);
  const numero = `${feitas} de ${total}`;
  return { prontas: feitas, total, numero, palavra, texto: comPalavra ? `${numero} ${palavra}` : numero };
}

/** A conta de uma lista de artes (a feita, riscada, é a pronta): a `contaDasArtes` da lista. */
export const contaDasProntas = (artes: readonly { feita: boolean }[], etapa?: string | null, opcoes?: { palavra?: boolean }) =>
  contaDasArtes(artes.filter((a) => a.feita).length, artes.length, etapa, opcoes);

/** #566: o que ficou sem marcar na hora da entrega, as artes do pedido e as alterações à parte (a feita é a marca de
    pronta de cada uma, a mesma do contador). */
export function oQueFaltava(artes: readonly { nome: string; feita: boolean }[]): { artes: number; alteracoes: number } {
  const s = separarAsAlteracoes(artes.filter((a) => !a.feita));
  return { artes: s.artes.length, alteracoes: s.alteracoes.length };
}

/** #566: o aviso da caixinha do Entregar: "2 artes e 1 alteração sem marcar"; com tudo marcado, nada. */
export function textoDoQueFaltava({ artes, alteracoes }: { artes: number; alteracoes: number }): string {
  const partes = [artes ? `${artes} ${artes === 1 ? 'arte' : 'artes'}` : '', alteracoes ? `${alteracoes} ${alteracoes === 1 ? 'alteração' : 'alterações'}` : ''].filter(Boolean);
  return partes.length ? `${partes.join(' e ')} sem marcar` : '';
}
