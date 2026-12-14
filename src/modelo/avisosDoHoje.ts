/* Os Avisos do Hoje (#270, a spec #268): uma coluna própria com as menções na conversa do card (#246), as alterações
   pedidas (#234) e a versão nova do roteiro (#572: a V2 aprovada, a letra B) nos cards da pessoa, o lugar único do que
   muda no card. O aviso continua ali mesmo quando o card está na tela e só sai no × (o `dispensados`, lembrado por
   pessoa no servidor), com desfazer. As regras sem tela, as mesmas no servidor e no navegador. Só sintaxe que o Node
   apaga. */
import { ehAlteracao, semOPrefixo } from './alteracoes.ts';
import { arquivosEscritos } from './arquivosDaConversa.ts';
import { chaveDeArte } from './diferencas.ts';
import { PRIMEIRA, marcaNaTela } from './letraEVersao.ts';
import { nomeComparavel } from './ligarPeloNome.ts';
import { diaEHoraDoPrazo, diaEscrito, ehPrazo, horaCurta } from './prazo.ts';

/** De quantos dias para trás vêm os avisos: o que é mais velho que isso já não é aviso. */
export const DIAS_DOS_AVISOS = 14;
/** O aviso do pedido avulso chega junto com a alteração (o aviso ao designer, #211): até essa distância, é a mesma. */
const JUNTO_MS = 2 * 60_000;

export type TipoDoAviso = 'mencao' | 'alteracao' | 'versao';
export interface QuemAvisou {
  nome: string;
  email: string;
}

/** Um aviso do Hoje: quem, quando, o que (o comentário ou as alterações) e o card. */
export interface AvisoDoHoje {
  /** `mencao:<comentário>`, `alteracao:<primeiro evento>` ou `versao:<evento>`: a chave do × */
  id: string;
  tipo: TipoDoAviso;
  quem: QuemAvisou;
  quando: string;
  /** o comentário, ou as alterações sem o prefixo ("CHROMA, SELO"), ou a versão nova como vai para a tela ("V2", "B") */
  texto: string;
  /** #526: o que veio junto do comentário ("uma imagem"); sem arquivo, não vem */
  arquivos?: string;
  /** quantas alterações (a menção é 1) */
  n: number;
  producao: string;
  claquete: string;
}

/** A menção na conversa do card, como o servidor lê (o comentário ainda à vista). */
export interface MencaoLida {
  comentario: string;
  producao: string;
  claquete: string;
  autor: QuemAvisou;
  texto: string;
  quando: string;
  /** #526: os arquivos do comentário */
  arquivos?: readonly { nome: string; mime: string; duracao?: number; transcricao?: string }[];
  /** o aviso ao designer do pedido avulso (#211), que chega junto com a alteração */
  doPedido?: boolean;
}

/** A alteração incluída num card da pessoa (o evento "arte-incluida" com o prefixo da alteração). */
export interface AlteracaoLida {
  evento: string;
  producao: string;
  claquete: string;
  quem: QuemAvisou;
  /** o nome no checklist, com o prefixo */
  nome: string;
  quando: string;
}

/** O evento da arte incluída, como a linha do tempo guarda. */
export interface ArteIncluida {
  id: string;
  producao: string;
  nome: string;
  quem: QuemAvisou;
  quando: string;
}

/**
 * As alterações que viram aviso para a pessoa: as incluídas nos cards em que ela é designer, por outra pessoa, e que
 * ainda estão no card (a desfeita, ou a tirada depois, não avisa). Sem o designer ligado, nenhuma.
 */
export function alteracoesParaAvisar(
  eventos: readonly ArteIncluida[],
  { email, designer, producao }: { email: string; designer: string | null; producao: (id: string) => { claquete: string; designers: readonly string[]; artes: readonly string[] } | null },
): AlteracaoLida[] {
  if (!designer) return [];
  const eu = email.trim().toLowerCase();
  const dele = nomeComparavel(designer);
  return eventos.flatMap((e) => {
    if (!ehAlteracao(e.nome)) return [];
    if (e.quem.email.trim().toLowerCase() === eu || nomeComparavel(e.quem.nome) === dele) return [];
    const p = producao(e.producao);
    if (!p || !p.designers.some((d) => nomeComparavel(d) === dele)) return [];
    if (!p.artes.some((a) => chaveDeArte(a) === chaveDeArte(e.nome))) return [];
    return [{ evento: e.id, producao: e.producao, claquete: p.claquete, quem: e.quem, nome: e.nome, quando: e.quando }];
  });
}

/** A versão do roteiro que mudou no card (o evento "versao-do-roteiro", #508), como a linha do tempo guarda. */
export interface VersaoDoRoteiro {
  id: string;
  producao: string;
  /** 'nova' (a versão que ficou com o card) ou 'corrigida' (a resposta da liberação corrigida) */
  campo: string;
  /** a marca guardada ("V2", "B", "B V2") */
  depois: string;
  quem: QuemAvisou;
  quando: string;
}

/** A versão nova que vira aviso para a pessoa, já com a claquete. */
export interface VersaoLida {
  evento: string;
  producao: string;
  claquete: string;
  quem: QuemAvisou;
  /** a marca como vai para a tela ("V2", "B", "B V2") */
  marca: string;
  quando: string;
}

/**
 * As versões novas do roteiro que viram aviso para a pessoa (#572): a V2 aprovada (ou a letra B) que ficou com um card
 * em que ela é designer, por outra pessoa. A resposta da liberação corrigida não avisa, e a primeira versão nunca é
 * aviso. Sem o designer ligado, nenhuma.
 */
export function versoesParaAvisar(
  eventos: readonly VersaoDoRoteiro[],
  { email, designer, producao }: { email: string; designer: string | null; producao: (id: string) => { claquete: string; designers: readonly string[] } | null },
): VersaoLida[] {
  if (!designer) return [];
  const eu = email.trim().toLowerCase();
  const dele = nomeComparavel(designer);
  return eventos.flatMap((e) => {
    const marca = marcaNaTela(e.depois);
    if (e.campo !== 'nova' || marca === PRIMEIRA) return [];
    if (e.quem.email.trim().toLowerCase() === eu || nomeComparavel(e.quem.nome) === dele) return [];
    const p = producao(e.producao);
    if (!p || !p.designers.some((d) => nomeComparavel(d) === dele)) return [];
    return [{ evento: e.id, producao: e.producao, claquete: p.claquete, quem: e.quem, marca, quando: e.quando }];
  });
}

const mesmaPessoa = (a: QuemAvisou, b: QuemAvisou) => (a.email && b.email ? a.email.toLowerCase() === b.email.toLowerCase() : nomeComparavel(a.nome) === nomeComparavel(b.nome));

/**
 * Os avisos da pessoa, o mais novo primeiro: as menções, as versões novas do roteiro e as alterações (as pedidas de uma
 * vez, no mesmo card, pela mesma pessoa e no mesmo instante, num aviso só), sem o aviso do pedido avulso que é a própria
 * alteração e sem os tirados no ×.
 */
export function avisosDoHoje({ mencoes, alteracoes, versoes = [], dispensados }: { mencoes: readonly MencaoLida[]; alteracoes: readonly AlteracaoLida[]; versoes?: readonly VersaoLida[]; dispensados: readonly string[] }): AvisoDoHoje[] {
  const grupos = new Map<string, AvisoDoHoje>();
  for (const a of alteracoes) {
    const chave = `${a.producao}|${a.quem.email.toLowerCase() || nomeComparavel(a.quem.nome)}|${a.quando}`;
    const g = grupos.get(chave);
    if (g) {
      g.texto += `, ${semOPrefixo(a.nome)}`;
      g.n++;
    } else grupos.set(chave, { id: `alteracao:${a.evento}`, tipo: 'alteracao', quem: a.quem, quando: a.quando, texto: semOPrefixo(a.nome), n: 1, producao: a.producao, claquete: a.claquete });
  }
  const dasAlteracoes = [...grupos.values()];
  const daAlteracao = (m: MencaoLida) => !!m.doPedido && dasAlteracoes.some((a) => a.producao === m.producao && mesmaPessoa(a.quem, m.autor) && Math.abs(Date.parse(a.quando) - Date.parse(m.quando)) <= JUNTO_MS);
  const dasMencoes: AvisoDoHoje[] = mencoes
    .filter((m) => !daAlteracao(m))
    .map((m) => {
      const arquivos = arquivosEscritos(m.arquivos ?? []);
      return { id: `mencao:${m.comentario}`, tipo: 'mencao', quem: m.autor, quando: m.quando, texto: m.texto, n: 1, producao: m.producao, claquete: m.claquete, ...(arquivos ? { arquivos } : {}) };
    });
  const dasVersoes: AvisoDoHoje[] = versoes.map((v) => ({ id: `versao:${v.evento}`, tipo: 'versao', quem: v.quem, quando: v.quando, texto: v.marca, n: 1, producao: v.producao, claquete: v.claquete }));
  const fora = new Set(dispensados);
  return [...dasMencoes, ...dasAlteracoes, ...dasVersoes].filter((a) => !fora.has(a.id)).sort((a, b) => b.quando.localeCompare(a.quando));
}

/** "citou você", "pediu uma alteração", "pediu 2 alterações", "passou o roteiro para a V2": o que a pessoa fez, depois
    do nome. */
export function oQueFez(a: Pick<AvisoDoHoje, 'tipo' | 'n' | 'texto'>): string {
  if (a.tipo === 'mencao') return 'citou você';
  if (a.tipo === 'versao') return `passou o roteiro para a ${a.texto}`;
  return a.n === 1 ? 'pediu uma alteração' : `pediu ${a.n} alterações`;
}

/** "9h58" (hoje), "ontem, 16h", "sex 27/11, 11h": quando o aviso chegou; '' sem o instante. */
export function quandoDoAviso(quando: string, hoje: string): string {
  if (!quando || !ehPrazo(quando)) return '';
  const { dia, hora } = diaEHoraDoPrazo(quando);
  return dia === hoje ? horaCurta(hora) : `${diaEscrito(dia, hoje)}, ${horaCurta(hora)}`;
}
