import { chaveDaClaqueteNoPadrao } from './vocabularios.ts';
import { alternativa, normalizarPraca, palavrasDoFim, pracaEscritaNoNome, pracasRegistradas, reconhecerPraca, semPracaNoComeco, type Praca } from './pracas.ts';
import { ignorarCard } from './ignorarCard.ts';

/* Claquetes duplicadas: as linhas da produção da arte (ARTE_producao) com a mesma claquete, praça e versão. A regra do
   relatório "PROMO: CLAQUETES DUPLICADAS" do n8n, com a chave da claquete do PROMeiro (`chaveDaClaqueteNoPadrao`, a da
   fórmula do Teable, com o (M) do padrão das versões como o (MES)). Versões diferentes (-2, V2, B, Opção N) não contam
   como duplicadas. Os casos saem só da produção (não do quadro do Trello: um card qualquer do quadro, que não é de
   roteiro, não é caso; e o PROMeiro não lê o Trello, ADR 0006). Módulo puro: o servidor lê a produção e chama daqui. */

/** Uma linha da produção da arte, com o que o agrupamento precisa. */
export interface LinhaDaProducao {
  /** o id da linha no Teable (liga as artes do acervo) */
  registro: string;
  /** o card_ID ('' quando a linha não tem card) */
  card: string;
  claquete: string;
  /** a praça da coluna praca ('' quando a linha não tem): vale só quando a claquete não escreve a praça */
  praca: string;
  /** data_entrada (ISO); sem ela, a linha fica fora do período */
  entrada: string | null;
  /** a coluna arquivado */
  arquivado: boolean;
  /** a linha é de filme (a coluna filme preenchida): não entra */
  filme: boolean;
  status: string[];
  designers: string[];
  entregue: boolean;
  /** data_entrega (ISO), para o caso aberto */
  entrega?: string | null;
  /** artes_quantidade, para o caso aberto */
  artesQuantidade?: number | null;
  /** o Trello respondeu que o card não existe (404): a linha não conta como duplicada */
  cardApagadoNoTrello?: boolean;
}

/** Um card do caso, como sai da linha da produção. */
interface CardDoCaso {
  /** o card_ID */
  id: string;
  arquivado: boolean;
  /** quando entrou na produção (ms) */
  entrada: number;
}

/** A ordem da fila: com arquivado e aberto (o caso de sempre), todos abertos, todos arquivados. */
type SecaoDaDuplicada = 'misto' | 'abertos' | 'arquivados';
const SECOES: SecaoDaDuplicada[] = ['misto', 'abertos', 'arquivados'];

export interface CasoDeDuplicada {
  /** chave + praça + versão: o que identifica o caso */
  id: string;
  chave: string;
  praca: string;
  /** '' para a primeira; '2', 'B', 'OPCAO 2'… */
  versao: string;
  /** os card_IDs, da linha que entrou primeiro à mais nova */
  cards: string[];
  secao: SecaoDaDuplicada;
  /** quando a linha mais nova do caso entrou na produção (ms) */
  recente: number;
}

const semAcentoMaiusculo = (s: string) =>
  s
    .toUpperCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
const DATA = String.raw`\d{1,2}\/\d{1,2}(?:\/\d{2,4})?`;
// as marcas do fim da claquete que não mudam o caso: "(AH)", "(N)", "(DIA)", "(MES)"
const MARCA_NO_FIM = /\s*\((?:[PNAH/+D\s]+|DIA|MES)\)\s*$/;
// a praça escrita no fim do nome: entra pelo campo ou pelo nome, não pela chave
const pracaNoFimDas = new WeakMap<readonly Praca[], RegExp>();
const pracaNoFim = (pracas: readonly Praca[]) => {
  let re = pracaNoFimDas.get(pracas);
  if (!re) pracaNoFimDas.set(pracas, (re = new RegExp(`[\\s_]+(?:${alternativa(palavrasDoFim(pracas)) || '(?!)'})$`, 'i')));
  return re;
};

/**
 * A versão escrita no nome e o nome sem ela: "-2", "V2" e o "2" depois da data são a versão 2; "B", "C"… depois da
 * data são outra versão; "Opção N", em qualquer lugar, também. A versão 1 é a primeira (''). As marcas "(AH)" e a
 * praça no fim saem junto.
 */
export function versaoDaClaquete(nome: string, pracas: readonly Praca[] = pracasRegistradas()): { base: string; versao: string } {
  let s = semAcentoMaiusculo(nome).trim();
  const praca = pracaNoFim(pracas);
  let versao = '';
  const opcao = /\bOPCAO[\s_]*(\d+)\b/.exec(s);
  if (opcao) {
    versao = `OPCAO ${opcao[1]}`;
    s = s.replace(opcao[0], ' ');
  }
  for (let volta = 0; volta < 4; volta++) {
    const antes = s;
    s = s.replace(MARCA_NO_FIM, '').replace(praca, '').trim();
    if (!versao) {
      const hifen = /^(.*?)\s*-\s*(\d)$/.exec(s);
      // "19-1" é uma data, não a versão 1 de "19"
      // o "-V2" colado na data ("5/12-V2") também é versão; o V no meio da palavra, não
      const v = /^(.*?)(?:^|[\s_)]|(?<=\d)-)V(\d{1,2})$/.exec(s);
      const depoisDaData = new RegExp(String.raw`^(.*${DATA})[\s_]+(\d)$`).exec(s);
      const letra = new RegExp(String.raw`^(.*\d)[\s_-]*([B-H])$`).exec(s);
      const achou = hifen && !/(?:^|[^\d/])\d{1,2}$/.test(hifen[1]) ? hifen : v ?? depoisDaData ?? letra;
      if (achou) {
        versao = achou[2] === '1' ? '' : achou[2];
        s = achou[1].trim() || s;
      }
    }
    if (s === antes) break;
  }
  return { base: s, versao };
}

/** O grupo do card: a chave da claquete (sem a versão, a praça do fim e a do começo, "RIO"), a praça e a versão. */
export function grupoDoCard(card: { nome: string; praca: string }, pracas: readonly Praca[] = pracasRegistradas()): { id: string; chave: string; praca: string; versao: string } {
  const { base, versao } = versaoDaClaquete(card.nome, pracas);
  // o (M) do padrão (#118) é a mesma versão da chamada que o (MES)
  const chave = semPracaNoComeco(chaveDaClaqueteNoPadrao(base), pracas);
  // a praça escrita no nome separa o caso; sem ela, vale a da coluna, e por fim a padrão
  const escrita = pracaEscritaNoNome(card.nome, pracas);
  const praca = escrita ?? (card.praca ? normalizarPraca(card.praca, pracas) : reconhecerPraca(card.nome, pracas));
  return { id: `${chave}|${praca}|${versao}`, chave, praca, versao };
}

const quando = (iso: string | null) => (iso ? Date.parse(iso) : NaN);

const cardDaLinha = (l: LinhaDaProducao): CardDoCaso => ({ id: l.card, arquivado: l.arquivado, entrada: quando(l.entrada) });

/** As linhas que contam: com card que ainda existe no Trello, que não são de filme e que entraram desde `desde`; uma por
    card (a primeira). */
export function linhasDoPeriodo(linhas: LinhaDaProducao[], desde: number): LinhaDaProducao[] {
  const vistos = new Set<string>();
  return linhas.filter((l) => {
    // o card que só separa (#214) não é duplicada de nada
    if (!l.card || l.cardApagadoNoTrello || l.filme || ignorarCard({ claquete: l.claquete }) || vistos.has(l.card) || !(quando(l.entrada) >= desde)) return false;
    vistos.add(l.card);
    return true;
  });
}

/**
 * Os casos de duplicada da produção da arte: as linhas com card, que não são de filme e que entraram desde `desde`,
 * com o mesmo grupo (chave + praça + versão), duas ou mais. Em ordem: as seções (com arquivado e aberto, todos
 * abertos, todos arquivados) e, em cada uma, o caso mais recente primeiro.
 */
export function duplicadasDaProducao(linhas: LinhaDaProducao[], { desde, pracas = pracasRegistradas() }: { desde: number; pracas?: readonly Praca[] }): CasoDeDuplicada[] {
  const porGrupo = new Map<string, { grupo: ReturnType<typeof grupoDoCard>; linhas: LinhaDaProducao[] }>();
  for (const l of linhasDoPeriodo(linhas, desde)) {
    const grupo = grupoDoCard({ nome: l.claquete, praca: l.praca }, pracas);
    if (!grupo.chave) continue;
    const ja = porGrupo.get(grupo.id);
    if (ja) ja.linhas.push(l);
    else porGrupo.set(grupo.id, { grupo, linhas: [l] });
  }
  const casos: CasoDeDuplicada[] = [];
  for (const { grupo, linhas: doGrupo } of porGrupo.values()) {
    if (doGrupo.length < 2) continue;
    const ordem = doGrupo.map(cardDaLinha).sort((a, b) => a.entrada - b.entrada || a.id.localeCompare(b.id));
    const arquivados = ordem.filter((c) => c.arquivado).length;
    casos.push({
      ...grupo,
      cards: ordem.map((c) => c.id),
      secao: arquivados === 0 ? 'abertos' : arquivados === ordem.length ? 'arquivados' : 'misto',
      recente: ordem[ordem.length - 1].entrada,
    });
  }
  return casos.sort((a, b) => SECOES.indexOf(a.secao) - SECOES.indexOf(b.secao) || b.recente - a.recente);
}

/* ---------- o card apagado (#67) e o recriar (#68) ---------- */

/** O código do card, que a confirmação pede para digitar: os 4 últimos caracteres do card_ID (o fim do link do card).
    Sai do id, sem ler o Trello (o número do card só o Trello tem, ADR 0006). */
export const codigoDoCard = (id: string) => String(id ?? '').trim().slice(-4).toLowerCase();

/** O card apagado que se recria da cópia (#68), como a confirmação do Recriar mostra: o que volta e para onde. */
export interface CardParaRecriar {
  /** o código do card apagado */
  codigo: string;
  claquete: string;
  praca: string;
  /** o card que ficou no lugar dele (o id), quando ficou um */
  fica: string | null;
  /** quantas artes do acervo e roteiros passaram para o card que ficou, e quantos PDFs do roteiro estão guardados */
  religadas: number;
  roteiros: number;
  pdfs: number;
}
