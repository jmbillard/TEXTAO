/* As etiquetas do card aberto universal (#237). Na arte, as do card da Produção no Trello (só as que já existem no
   quadro: o PROMeiro não cria etiqueta), que o PROMeiro guarda e espelha; na edição, as do PROMeiro, por claquete e
   posição da Pauta, de uma lista que a Configuração › Edição edita. Algumas são automáticas: aparecem e somem
   pela regra daqui, não se tiram à mão e não entram na escolha. Regra pura, sem rede; só sintaxe que o Node apaga. */

import { contaAsProntas, ehAlteracao } from './alteracoes.ts';

export interface EtiquetaNoCard {
  nome: string;
  automatica: boolean;
}
/** Uma etiqueta da lista da edição: `cor` é um dos dez tons da paleta (os seis das campanhas e mais quatro). */
export interface EtiquetaDaEdicao {
  id: string;
  nome: string;
  cor: number;
  automatica?: true;
}

/** O nome para comparar: sem acento, sem caixa, sem espaço repetido. */
export const etiquetaComparavel = (nome: string) =>
  String(nome ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();

export const ALTERACAO = 'Alteração';
export const EM_APROVACAO = 'Em aprovação';
export const AGUARDANDO_ARTE = 'Aguardando arte';

/** As etiquetas do quadro que não são escolha: o IGNORAR (a regra de sempre), as da etapa e a de todo card de filme
    (FILME e, #366, FILMES: a etiqueta que faz o card de filme, #365). */
const FORA_DA_ESCOLHA = new Set(['IGNORAR', 'ENTRADA', 'PRODUZINDO', 'FINALIZADO', 'FILME', 'FILMES']);
/** As automáticas da arte (e as formas antigas delas no quadro): seguem a regra, não a escolha. */
const AUTOMATICAS_DA_ARTE = new Set([ALTERACAO, EM_APROVACAO, 'Pedido de alteração'].map(etiquetaComparavel));

/** O status do Teable (o que o n8n traz das etiquetas do card) por extenso, como o card mostra. */
const POR_EXTENSO: Record<string, string> = { 'AGUARDANDO MATERIAL': 'Aguardando material', 'EM APROVACAO': EM_APROVACAO, 'PEDIDO DE ALTERACAO': 'Pedido de alteração', ALTERACAO, CAIU: 'Caiu' };
const porExtenso = (s: string) => POR_EXTENSO[etiquetaComparavel(s)] ?? (s === s.toUpperCase() ? s[0] + s.slice(1).toLowerCase() : s);

/**
 * As automáticas da arte: "Alteração" enquanto alguma alteração (#234) não está pronta; "Em aprovação" com todas as
 * artes e alterações marcadas, antes da Entregue. #391: seguem o contador (#382, `contaAsProntas`): no card Entregue,
 * tudo conta como pronto e nenhuma aparece (na tela e no card do Trello).
 */
export function automaticasDaArte({ artes, etapa }: { artes: readonly { nome: string; feita: boolean }[]; etapa: string }): string[] {
  if (!contaAsProntas(etapa)) return [];
  if (artes.some((a) => ehAlteracao(a.nome) && !a.feita)) return [ALTERACAO];
  if (artes.length && artes.every((a) => a.feita) && etapa !== 'entregue' && etapa !== 'arquivada') return [EM_APROVACAO];
  return [];
}

/** As automáticas da edição: "Aguardando arte" enquanto alguma arte da Produção não está marcada; "Alteração" enquanto
    alguma alteração não está pronta. #391: com a Produção da arte entregue (`etapa`, #382), nenhuma. */
export function automaticasDaEdicao({ artes, etapa }: { artes: readonly { nome: string; feita: boolean }[]; etapa?: string | null }): string[] {
  if (!contaAsProntas(etapa)) return [];
  return [artes.some((a) => !a.feita) && AGUARDANDO_ARTE, artes.some((a) => ehAlteracao(a.nome) && !a.feita) && ALTERACAO].filter((x): x is string => !!x);
}

/**
 * As etiquetas da arte no card: as do Trello (o status lido), mais as postas no PROMeiro, menos as tiradas nele, e as
 * automáticas no fim (a automática manda: a do Trello com o mesmo nome não repete). As da etapa não aparecem.
 */
export function etiquetasDaArte({ status, postas, tiradas, automaticas }: { status: readonly string[]; postas: readonly string[]; tiradas: readonly string[]; automaticas: readonly string[] }): EtiquetaNoCard[] {
  const fora = new Set([...tiradas, ...automaticas].map(etiquetaComparavel));
  const vistas = new Set<string>();
  const saida: EtiquetaNoCard[] = [];
  for (const nome of [...status.map(porExtenso), ...postas]) {
    const c = etiquetaComparavel(nome);
    if (!c || FORA_DA_ESCOLHA.has(c) || fora.has(c) || vistas.has(c)) continue;
    vistas.add(c);
    saida.push({ nome, automatica: false });
  }
  return [...saida, ...automaticas.map((nome) => ({ nome, automatica: true }))];
}

/** As escolhas da arte: as etiquetas do quadro, sem as de fora da escolha e sem as automáticas. */
export function escolhasDaArte<T extends { nome: string }>(doQuadro: readonly T[]): T[] {
  return doQuadro.filter((e) => {
    const c = etiquetaComparavel(e.nome);
    return c && !FORA_DA_ESCOLHA.has(c) && !AUTOMATICAS_DA_ARTE.has(c);
  });
}

/** A cor do Trello no tom mais perto da paleta do app (os seis das campanhas); sem cor, nenhum. */
export function tomDaCorDoTrello(cor: string | null | undefined): number | null {
  const c = String(cor ?? '').replace(/_(dark|light)$/, '');
  const tons: Record<string, number> = { orange: 0, red: 0, blue: 1, sky: 1, green: 2, lime: 2, pink: 3, yellow: 4, purple: 5, black: 5 };
  return c in tons ? tons[c] : null;
}

/** A lista inicial das etiquetas da edição: as duas automáticas e as duas de pôr à mão. */
export const ETIQUETAS_DA_EDICAO_INICIAIS: readonly EtiquetaDaEdicao[] = [
  { id: 'aguardando-arte', nome: AGUARDANDO_ARTE, cor: 4, automatica: true },
  { id: 'aguardando-locucao', nome: 'Aguardando locução', cor: 1 },
  { id: 'em-aprovacao', nome: EM_APROVACAO, cor: 5 },
  { id: 'alteracao', nome: ALTERACAO, cor: 0, automatica: true },
];
/** Os tons que a etiqueta escolhe: os seis das campanhas e mais quatro (`--campanha-6` … `--campanha-9`). */
export const TONS = 10;

/** Por que a Configuração recusa a lista ('' quando aceita): o nome vazio ou repetido, a cor fora da paleta, e as
    automáticas, que ficam (a regra depende delas). */
export function recusaDaListaDaEdicao(lista: readonly Partial<EtiquetaDaEdicao>[]): string {
  if (!Array.isArray(lista) || lista.length > 40) return 'A lista das etiquetas é de no máximo 40.';
  const nomes = new Set<string>();
  for (const e of lista) {
    const n = etiquetaComparavel(e?.nome ?? '');
    if (!n || !e?.id) return 'Toda etiqueta tem nome.';
    if (String(e.nome).trim().length > 40) return 'O nome da etiqueta tem no máximo 40 letras.';
    if (nomes.has(n)) return `A etiqueta ${e.nome} está repetida.`;
    nomes.add(n);
    if (!Number.isInteger(e.cor) || (e.cor as number) < 0 || (e.cor as number) >= TONS) return `A cor de ${e.nome} não é da paleta.`;
  }
  for (const a of ETIQUETAS_DA_EDICAO_INICIAIS.filter((x) => x.automatica)) if (!lista.some((e) => e.id === a.id)) return `A ${a.nome} é automática: fica na lista.`;
  return '';
}
