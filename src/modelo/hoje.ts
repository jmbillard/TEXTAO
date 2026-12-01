/* O Hoje (#269, a spec #268): a tela inicial de todos, montada por blocos. Cada bloco aparece pelas permissões da
   pessoa (nunca pelo nome do papel): um papel novo ganha os blocos certos sozinho, e quem tem mais de um papel (os
   Produtores, pela herança) junta os blocos de todos. As regras sem tela, as mesmas no servidor e no navegador. Só
   sintaxe que o Node apaga. */
import { nomeComparavel } from './ligarPeloNome.ts';
import { diaEHoraDoPrazo, diaEscrito, ehPrazo, horaCurta } from './prazo.ts';
import type { Area } from './areas.ts';
import type { Turno } from './pauta.ts';
import type { Permissao } from './papeis.ts';
import type { CardDaProducao } from './producoesPorPraca.ts';

/** Os blocos do Hoje. Os Avisos (#270) moram na coluna da direita, antes da Fila. Os do Editor (#272): o Recado do dia,
    a Minha pauta e os Próximos dias. */
export type IdDoBloco = 'meus' | 'chegou' | 'recado' | 'pauta' | 'proximos' | 'avisos' | 'fila';

/** A mesa do Hoje: as duas colunas dos blocos de trabalho e a coluna da direita (no celular, os Avisos vêm primeiro,
    depois as colunas e a Fila no fim). */
export interface BlocosDoHoje {
  colunas: [IdDoBloco[], IdDoBloco[]];
  lateral: IdDoBloco[];
}

/**
 * Os blocos de quem tem estas permissões. Os do Designer (Meus cards e Chegou) são de quem atribui arte (`producoes`);
 * os do Editor (#272: o Recado do dia e a Minha pauta numa coluna, os Próximos dias na outra), de quem edita (`editar`);
 * quem tem as duas junta os dois, os do Designer em cima. A Fila é de quem revisa a arte (`revisar` com `producoes`, a
 * mesma regra do convite do tour, #266); os Avisos, de todos.
 */
export function blocosDoHoje(permissoes: readonly Permissao[]): BlocosDoHoje {
  const tem = (p: Permissao) => permissoes.includes(p);
  const arte = tem('producoes');
  const edita = tem('editar');
  return {
    colunas: [
      [...(arte ? (['meus'] as const) : []), ...(edita ? (['recado', 'pauta'] as const) : [])],
      [...(arte ? (['chegou'] as const) : []), ...(edita ? (['proximos'] as const) : [])],
    ],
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

/** Quantos dias depois de hoje os Próximos dias do Editor olham (#272): a semana que vem, como as Produções da edição. */
export const DIAS_DOS_PROXIMOS = 6;

/** Uma posição da pauta já ligada à Produção da claquete (a da praça dela, `producaoDaLinha` das Produções da edição). */
export interface PosicaoDoEditor {
  producao: string;
  dia: string;
  editor: string;
  turno: Turno | null;
}

/** Um card dos Próximos dias: o dia dele e de onde o dia vem (a pauta, ou o dia em que vai ao ar). */
export interface ProximoDoEditor {
  card: CardDaProducao;
  dia: string;
  de: 'pauta' | 'exibe';
}

/** Os blocos do Editor no Hoje (#272): o hoje dele, os Próximos dias e o turno de hoje (da pauta). */
export interface PautaDoEditor {
  hoje: { card: CardDaProducao }[];
  proximos: ProximoDoEditor[];
  turno: Turno | null;
}

const somarDias = (dia: string, n: number) => new Date(Date.parse(`${dia}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/**
 * O "hoje" do Editor (#272, a spec #268): a **união** da pauta do dia (as posições dele hoje, na ordem da pauta) com as
 * Produções em que ele é o editor gravado (o do Roteiro ligado, `c.editor`), sem repetir o card. A Produção só com o
 * nome dele entra pelo dia em que vai ao ar: hoje, no hoje; nos próximos `DIAS_DOS_PROXIMOS` dias, nos Próximos dias;
 * sem o dia ou num dia que passou, no hoje enquanto a arte não foi entregue (a atrasada), e fora depois. Os Próximos
 * dias são as posições dele nesses dias e as Produções que vão ao ar neles, pelo dia (o da pauta vale sobre o de ir ao
 * ar), sem o que já está no hoje. O hoje: a pauta primeiro, depois as do nome, pelo prazo. O card que já está noutro
 * bloco da pessoa (`fora`: os Meus cards de quem também é designer) não entra; a posição sem card (apagado, arquivado)
 * também não. Sem o editor ligado, nada.
 */
export function pautaDoEditor({ posicoes, cards, editor, hoje, fora = new Set() }: { posicoes: readonly PosicaoDoEditor[]; cards: readonly CardDaProducao[]; editor: string | null; hoje: string; fora?: ReadonlySet<string> }): PautaDoEditor {
  if (!editor) return { hoje: [], proximos: [], turno: null };
  const dele = (nome: string | undefined) => !!nome && nomeComparavel(nome) === nomeComparavel(editor);
  const ate = somarDias(hoje, DIAS_DOS_PROXIMOS);
  const porId = new Map(cards.map((c) => [c.id, c]));
  const minhas = posicoes.filter((p) => dele(p.editor) && p.dia >= hoje && p.dia <= ate && porId.has(p.producao) && !fora.has(p.producao));
  const noHoje = new Map<string, CardDaProducao>();
  for (const p of minhas) if (p.dia === hoje && !noHoje.has(p.producao)) noHoje.set(p.producao, porId.get(p.producao)!);
  const proximos = new Map<string, ProximoDoEditor>();
  for (const p of minhas) if (p.dia > hoje && !noHoje.has(p.producao) && !proximos.has(p.producao)) proximos.set(p.producao, { card: porId.get(p.producao)!, dia: p.dia, de: 'pauta' });
  const gravadas: CardDaProducao[] = [];
  for (const c of cards) {
    if (!dele(c.editor) || fora.has(c.id) || noHoje.has(c.id) || proximos.has(c.id)) continue;
    const dia = c.exibe ?? '';
    if (dia > hoje) {
      if (dia <= ate) proximos.set(c.id, { card: c, dia, de: 'exibe' });
    } else if (dia === hoje || c.etapa !== 'entregue') gravadas.push(c);
  }
  // os próximos pelo dia; no mesmo dia, a ordem da pauta e depois a das Produções
  const ordem = [...proximos.values()];
  return {
    hoje: [...noHoje.values(), ...peloPrazo(gravadas)].map((card) => ({ card })),
    proximos: ordem.map((p, i) => ({ p, i })).sort((a, b) => a.p.dia.localeCompare(b.p.dia) || a.i - b.i).map(({ p }) => p),
    turno: minhas.find((p) => p.dia === hoje && p.turno)?.turno ?? null,
  };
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
