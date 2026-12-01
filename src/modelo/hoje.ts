/* O Hoje (#269, a spec #268): a tela inicial de todos, montada por blocos. Cada bloco aparece pelas permissões da
   pessoa (nunca pelo nome do papel): um papel novo ganha os blocos certos sozinho, e quem tem mais de um papel (os
   Produtores, pela herança) junta os blocos de todos. As regras sem tela, as mesmas no servidor e no navegador. Só
   sintaxe que o Node apaga. */
import { nomeComparavel } from './ligarPeloNome.ts';
import { diaEHoraDoPrazo, diaEscrito, ehPrazo, horaCurta } from './prazo.ts';
import type { Area } from './areas.ts';
import type { Permissao } from './papeis.ts';
import type { CardDaProducao } from './producoesPorPraca.ts';

/** Os blocos do Hoje. Os Avisos (#270) moram na coluna da direita, antes da Fila. */
export type IdDoBloco = 'meus' | 'chegou' | 'avisos' | 'fila';

/** A mesa do Hoje: as duas colunas dos blocos de trabalho e a coluna da direita (no celular, os Avisos vêm primeiro,
    depois as colunas e a Fila no fim). */
export interface BlocosDoHoje {
  colunas: [IdDoBloco[], IdDoBloco[]];
  lateral: IdDoBloco[];
}

/**
 * Os blocos de quem tem estas permissões. Os do Designer (Meus cards e Chegou) são de quem atribui arte (`producoes`);
 * a Fila, de quem revisa a arte (`revisar` com `producoes`, a mesma regra do convite do tour, #266); os Avisos, de todos.
 */
export function blocosDoHoje(permissoes: readonly Permissao[]): BlocosDoHoje {
  const tem = (p: Permissao) => permissoes.includes(p);
  const arte = tem('producoes');
  return {
    colunas: [arte ? ['meus'] : [], arte ? ['chegou'] : []],
    lateral: ['avisos', ...(arte && tem('revisar') ? (['fila'] as const) : [])],
  };
}

/** Os caminhos do topo, pela ordem fixa (#168, #238): o Hoje (#269) primeiro. */
export type IdDoCaminho = 'hoje' | 'agenda' | 'producoes' | 'campanhas' | 'filmes' | 'roteiros' | 'pauta';

/**
 * Os caminhos que o papel usa no dia (o topo do celular, #269, que cabe sem rolar de lado): o Hoje sempre; a Fila para
 * quem revisa a arte; as Produções para quem atribui arte ou edita (as Produções da edição); os Roteiros para quem
 * escreve; a Pauta para quem edita, monta a pauta ou escreve. Filmes e Campanhas ficam no computador. O Montar a
 * pauta não é caminho do topo (#286): entra pela Pauta.
 */
export function caminhosDoPapel(permissoes: readonly Permissao[]): IdDoCaminho[] {
  const tem = (p: Permissao) => permissoes.includes(p);
  const usa: Record<IdDoCaminho, boolean> = {
    hoje: true,
    agenda: tem('revisar') && tem('producoes'),
    producoes: tem('producoes') || tem('editar'),
    filmes: false,
    campanhas: false,
    roteiros: tem('escrever'),
    pauta: tem('editar') || tem('pauta') || tem('escrever'),
  };
  return (Object.keys(usa) as IdDoCaminho[]).filter((id) => usa[id]);
}

/** Os cards do Designer no Hoje: os dele por entregar e o que chegou sem designer. */
export interface CardsDoHoje {
  meus: CardDaProducao[];
  chegou: CardDaProducao[];
}

/** O prazo primeiro (o mais perto antes), sem prazo no fim; no mesmo prazo, a ordem de antes. */
const peloPrazo = (lista: readonly CardDaProducao[]) => [...lista].sort((a, b) => (a.prazo ?? '￿').localeCompare(b.prazo ?? '￿'));

const ehDele = (c: CardDaProducao, designer: string) => c.designers.some((d) => nomeComparavel(d) === nomeComparavel(designer));

/** Onde o card fica: nos Meus cards (é dele e não foi entregue), no Chegou (na Entrada, sem designer, numa praça em
    que ele pega) ou fora. */
function lugarDoCard(c: CardDaProducao, designer: string, pega: (praca: string) => boolean): keyof CardsDoHoje | null {
  if (ehDele(c, designer)) return c.etapa === 'entregue' ? null : 'meus';
  return c.etapa === 'entrada' && !c.designers.length && pega(c.praca) ? 'chegou' : null;
}

/**
 * Os blocos do Designer (#269): Meus cards (os cards em que ele é designer, ainda por entregar) e Chegou (a Entrada sem
 * designer, só nas praças em que ele pega, `pega`), cada um pelo prazo. Sem o designer ligado, nada.
 */
export function cardsDoHoje(cards: readonly CardDaProducao[], { designer, pega }: { designer: string | null; pega: (praca: string) => boolean }): CardsDoHoje {
  if (!designer) return { meus: [], chegou: [] };
  const lugar = (c: CardDaProducao) => lugarDoCard(c, designer, pega);
  return { meus: peloPrazo(cards.filter((c) => lugar(c) === 'meus')), chegou: peloPrazo(cards.filter((c) => lugar(c) === 'chegou')) };
}

/**
 * O card que mudou (o Produzir, o Entregar, o desfazer, a releitura de um só) no bloco certo: no mesmo lugar quando fica
 * no mesmo bloco; o que entra num bloco vai para o fim dele e o bloco volta à ordem do prazo; o que não é mais de bloco
 * nenhum sai. A praça do que chega já foi conferida quando ele estava na tela.
 */
export function comOCardNoHoje(hoje: CardsDoHoje, card: CardDaProducao, designer: string): CardsDoHoje {
  const lugar = lugarDoCard(card, designer, () => true);
  const em = (k: keyof CardsDoHoje) => {
    const lista = hoje[k];
    const i = lista.findIndex((c) => c.id === card.id);
    if (lugar !== k) return i < 0 ? lista : lista.filter((c) => c.id !== card.id);
    return i < 0 ? peloPrazo([...lista, card]) : peloPrazo(lista.map((c) => (c.id === card.id ? card : c)));
  };
  return { meus: em('meus'), chegou: em('chegou') };
}

/** "chegou hoje, 9h40", "chegou ontem, 16h", "chegou sex 27/11, 11h": quando o card entrou, no item do Chegou; '' sem
    a entrada. */
export function quandoChegou(entradaEm: string | null | undefined, hoje: string): string {
  if (!entradaEm || !ehPrazo(entradaEm)) return '';
  const { dia, hora } = diaEHoraDoPrazo(entradaEm);
  return `chegou ${diaEscrito(dia, hoje)}, ${horaCurta(hora)}`;
}

/** Os cards com prazo hoje (o dia do prazo em São Paulo), para o resumo do Hoje. */
export const comPrazoHoje = <T extends { prazo: string | null }>(cards: readonly T[], hoje: string): T[] => cards.filter((c) => !!c.prazo && ehPrazo(c.prazo) && diaEHoraDoPrazo(c.prazo).dia === hoje);

/** A área cuja barra do topo o Hoje usa: a da arte para quem atribui arte, a do Editor para quem edita, a do Redator
    para quem escreve; sem nenhuma, a da Designer (a de todo mundo, #101). */
export function areaDoHoje(permissoes: readonly Permissao[]): Area {
  if (permissoes.includes('producoes')) return 'designer';
  if (permissoes.includes('editar')) return 'editor';
  return permissoes.includes('escrever') ? 'redator' : 'designer';
}

/** Uma mudança na linha do tempo do card, como o servidor lê: quem (null na releitura da produção da arte), quando o
    PROMeiro ficou sabendo e o tipo do evento. */
export interface MudancaDoCard {
  producao: string;
  quem: { email: string; nome: string } | null;
  quando: string;
  tipo: string;
}

/** O que não muda o card: abrir o projeto no After (#147) é só a pessoa trabalhando nele. */
const NAO_MUDA_O_CARD = new Set(['abriu-o-projeto']);

/**
 * A marca "mudou" (#271): os cards que outra pessoa (ou a releitura da produção da arte) mudou depois da última vez que
 * a pessoa os abriu (`abertos`, o instante por card). O card que ela nunca abriu não tem marca; o que ela mesma mudou
 * (pelo e-mail ou por um dos nomes dela, como o Trello grava) não conta. Cada card uma vez, na ordem das mudanças.
 */
export function cardsQueMudaram(mudancas: readonly MudancaDoCard[], { abertos, eu }: { abertos: Readonly<Record<string, string>>; eu: { email: string; nomes: readonly string[] } }): string[] {
  const email = eu.email.trim().toLowerCase();
  const nomes = new Set(eu.nomes.filter(Boolean).map(nomeComparavel));
  const minha = (q: MudancaDoCard['quem']) => !!q && ((!!q.email && q.email.trim().toLowerCase() === email) || (!!q.nome && nomes.has(nomeComparavel(q.nome))));
  const mudou = new Set<string>();
  for (const m of mudancas) {
    const aberto = abertos[m.producao];
    if (!aberto || NAO_MUDA_O_CARD.has(m.tipo) || minha(m.quem) || Date.parse(m.quando) <= Date.parse(aberto)) continue;
    mudou.add(m.producao);
  }
  return [...mudou];
}
