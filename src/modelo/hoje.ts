/* O Hoje (#269, a spec #268): a tela inicial de todos, montada por blocos. Cada bloco aparece pelas permissões da
   pessoa (nunca pelo nome do papel): um papel novo ganha os blocos certos sozinho, e quem tem mais de um papel (os
   Produtores, pela herança) junta os blocos de todos. As regras sem tela, as mesmas no servidor e no navegador. Só
   sintaxe que o Node apaga. */
import { ehAlteracao, semOPrefixo } from './alteracoes.ts';
import { chaveDeArte } from './diferencas.ts';
import { nomeComparavel } from './ligarPeloNome.ts';
import { atrasou, diaEHoraDoPrazo, diaEscrito, ehPrazo, horaCurta } from './prazo.ts';
import { DIA_SEM_HORARIO, turnoDaArteNoDia, type EscalaDaArte, type NoDiaDaArte } from './escalaDaArte.ts';
import { cargaDosCards, type CargaDosCards } from './visoesDasProducoes.ts';
import type { TurnoDaEscala } from './escala.ts';
import type { DiaNaEscala } from './minhaEscala.ts';
import type { Area } from './areas.ts';
import type { EstadoDoCiclo } from './cicloDoRoteiro.ts';
import { ondeProduz } from './conectores.ts';
import type { Turno } from './pauta.ts';
import type { Ausencia } from './ausencias.ts';
import type { Permissao } from './papeis.ts';
import { veOMotivoDaAusencia } from './permissoesDoMontar.ts';
import type { CardDaProducao } from './producoesPorPraca.ts';
import type { IdDaListaAResolver, ListaComPendencias } from './pendencias.ts';

/** Os blocos do Hoje. Os Avisos (#270) moram na coluna da direita, antes da Fila. Os do Editor (#272): o Recado do dia,
    a Minha pauta e os Próximos dias. Os do Redator (#273): Escrevendo, Voltou para você e O resto do ciclo. Os do
    Produtor do design (#274): o Panorama, A equipe hoje e o Sem designer. Os do Produtor da edição (#275): Hoje na
    edição, Amanhã e as Ausências. O do Administrador (#276, #595): o bloco Pendências; o do Convidado liberado: o No ar hoje. */
export type IdDoBloco = 'pendencias' | 'noar' | 'meus' | 'chegou' | 'panorama' | 'equipe' | 'semdesigner' | 'recado' | 'pauta' | 'escalar' | 'edicao' | 'amanha' | 'ausencias' | 'proximos' | 'escrevendo' | 'voltou' | 'ciclo' | 'aprovar' | 'avisos' | 'escala';

/** Os blocos do Hoje em colunas (hoje-colunas): na primeira, o trabalho da pessoa; na segunda, o que chega para ela; no
    lado, os Avisos. No computador e no tablet, os da equipe passam para a primeira (`comAEquipeNaPrimeira`). A escala (#320) não vira grupo: é a Sua semana, na data do título. A Fila não mora no corpo: é o
    número na aba "Fila" do topo. */
export interface BlocosDoHoje {
  colunas: [IdDoBloco[], IdDoBloco[]];
  lateral: IdDoBloco[];
}

/**
 * Os blocos de quem tem estas permissões. Os do Designer (Meus cards e Chegou) são de quem atribui arte (`producoes`);
 * os do Editor (#272: o Recado do dia e a Minha pauta numa coluna, os Próximos dias na outra), de quem edita (`editar`);
 * os do Redator (#273: Escrevendo e Voltou para você numa coluna, O resto do ciclo na outra), de quem escreve roteiros
 * (`escrever`); os do Produtor do design (#274: o Panorama, A equipe hoje e o Sem designer, no lugar do Chegou), de quem
 * atribui arte e cuida da escala da arte (`escala-arte`); os do Produtor da edição (#275: o Para escalar, #585, que a tela
 * mostra só na demonstração, Hoje na edição, Amanhã e as Ausências, antes dos Próximos dias), de quem monta a pauta
 * (`pauta`), e as Ausências também de quem tem a Escala da edição (`escala-edicao`, #380); quem tem mais de um junta
 * todos, na ordem Designer, Editor, Redator. O Para aprovar (#425) é de quem aprova roteiros (`aprovar-roteiro`), logo depois do
 * bloco Pendências. O bloco Pendências (#276, #595) é de quem cuida da Configuração (`configuracao`: as listas das
 * Pendências, as pessoas esperando o OK e o sistema) e vem antes de todos; o No ar hoje (#276), de quem vê o PROMeiro e não
 * tem bloco de trabalho nenhum (o Convidado com o OK), só para ler. Os Avisos, de todos; a escala (#320, a Sua semana da data do título), de
 * quem atribui arte ou edita (o servidor não manda nada sem a escala da pessoa, e o bloco não aparece).
 */
export function blocosDoHoje(permissoes: readonly Permissao[]): BlocosDoHoje {
  const tem = (p: Permissao) => permissoes.includes(p);
  const arte = tem('producoes');
  // a coordenação do design (#274): quem atribui arte e cuida da escala da arte vê a equipe; o Sem designer (com o
  // Atribuir ao lado do Produzir) toma o lugar do Chegou, que mostraria os mesmos cards
  const coordena = arte && tem('escala-arte');
  const edita = tem('editar');
  // a coordenação da edição (#275): quem monta a pauta vê o que espera escalar (#585, na demonstração), a edição de hoje, a pauta de
  // amanhã e as ausências
  const montaAPauta = tem('pauta');
  // as Ausências (#380): também de quem tem a Escala da edição, que cuida delas (a mesma regra do motivo da ausência)
  const cuidaDasAusencias = veOMotivoDaAusencia(permissoes);
  const escreve = tem('escrever');
  // o No ar hoje (#276): quem vê e não tem bloco de trabalho nenhum (o Convidado com o OK) lê o que vai ao ar hoje
  const soVe = tem('ver') && !arte && !edita && !cuidaDasAusencias && !escreve;
  return {
    colunas: [
      [...(tem('configuracao') ? (['pendencias'] as const) : []), ...(tem('aprovar-roteiro') ? (['aprovar'] as const) : []), ...(soVe ? (['noar'] as const) : []), ...(arte ? (['meus'] as const) : []), ...(edita ? (['recado', 'pauta'] as const) : []), ...(escreve ? (['escrevendo', 'voltou'] as const) : [])],
      [...(coordena ? (['panorama', 'equipe', 'semdesigner'] as const) : arte ? (['chegou'] as const) : []), ...(montaAPauta ? (['escalar', 'edicao', 'amanha'] as const) : []), ...(cuidaDasAusencias ? (['ausencias'] as const) : []), ...(edita ? (['proximos'] as const) : []), ...(escreve ? (['ciclo'] as const) : [])],
    ],
    // a escala (#320): de quem é de uma equipe com escala (a arte ou a edição); na tela, a Sua semana da data do título
    lateral: ['avisos', ...(arte || edita ? (['escala'] as const) : [])],
  };
}

/** Os blocos do Designer e os do Editor (#630, A-S1): sem o servidor saber quem a pessoa é nesses papéis, não vêm sozinhos. */
const DO_DESIGNER: readonly IdDoBloco[] = ['meus', 'chegou'];
const DO_EDITOR: readonly IdDoBloco[] = ['recado', 'pauta', 'proximos'];

/**
 * Os blocos que aparecem (#630, A-S1; #636): a permissão diz quais a pessoa pode ver (`blocosDoHoje`, que não muda), e o
 * bloco de designer ou de editor fica para quem tem o papel ou o nome ligado ao cadastro. Tem o papel de designer quem
 * atribui arte sem coordenar a arte (`escala-arte`); o de editor, quem edita sem montar a pauta (`pauta`): pelas
 * permissões, como os blocos. Quem só herda o papel (as Produtoras, o Administrador) vê esses blocos pelo nome ligado.
 * Antes da leitura (`voce` null), vale só o papel, que a sessão já traz: nenhum bloco aparece para sumir depois.
 */
export function blocosQueAparecem(permissoes: readonly Permissao[], voce: { designer: string | null; editor?: string | null } | null): BlocosDoHoje {
  const blocos = blocosDoHoje(permissoes);
  const tem = (p: Permissao) => permissoes.includes(p);
  const designer = (tem('producoes') && !tem('escala-arte')) || !!voce?.designer;
  const editor = (tem('editar') && !tem('pauta')) || !!voce?.editor;
  const fora = [...(designer ? [] : DO_DESIGNER), ...(editor ? [] : DO_EDITOR)];
  const fica = (ids: IdDoBloco[]) => ids.filter((id) => !fora.includes(id));
  return { colunas: [fica(blocos.colunas[0]), fica(blocos.colunas[1])], lateral: blocos.lateral };
}

/** Os blocos da equipe, que o produtor confere de manhã: a escala da arte e as ausências da edição. */
const DA_EQUIPE: readonly IdDoBloco[] = ['equipe', 'ausencias'];
/** As colunas do computador e do tablet (#645): os blocos da equipe no fim da primeira, para as duas terminarem perto uma
    da outra. Numa coluna só (o celular), valem as do `blocosQueAparecem`. */
export function comAEquipeNaPrimeira({ colunas: [primeira, segunda], lateral }: BlocosDoHoje): BlocosDoHoje {
  return { colunas: [[...primeira, ...segunda.filter((id) => DA_EQUIPE.includes(id))], segunda.filter((id) => !DA_EQUIPE.includes(id))], lateral };
}

/** Todos os blocos do Hoje, para conferir o que veio guardado. */
const TODOS_OS_BLOCOS: readonly IdDoBloco[] = ['pendencias', 'noar', 'meus', 'chegou', 'panorama', 'equipe', 'semdesigner', 'recado', 'pauta', 'escalar', 'edicao', 'amanha', 'ausencias', 'proximos', 'escrevendo', 'voltou', 'ciclo', 'aprovar', 'avisos', 'escala'];

/** Os blocos que a pessoa recolheu ou abriu (#333): só os que ela mexeu; o resto segue o começo de cada um. */
export type BlocosRecolhidos = Partial<Record<IdDoBloco, boolean>>;

/** Os blocos que começam recolhidos: O resto do ciclo (#273). */
const COMECAM_RECOLHIDOS: readonly IdDoBloco[] = ['ciclo'];

/** A chave do guardado neste navegador, por pessoa (o e-mail); sem e-mail (fora do servidor), a do navegador. */
export const chaveDosBlocosRecolhidos = (email: string) => {
  const quem = email.trim().toLowerCase();
  return quem ? `promeiro.hoje.recolhidos:${quem}` : 'promeiro.hoje.recolhidos';
};

/** O id do bloco Pendências guardado antes do #604 (o do Precisa de você): lido como o de agora, e gravado com o novo. */
const ID_ANTIGO: Partial<Record<string, IdDoBloco>> = { precisa: 'pendencias' };

/** O que veio guardado: o estragado ou de outro formato vira nada guardado; só valem os blocos conhecidos. */
export function lerBlocosRecolhidos(texto: string | null): BlocosRecolhidos {
  if (!texto) return {};
  let lido: unknown;
  try {
    lido = JSON.parse(texto);
  } catch {
    return {};
  }
  if (!lido || typeof lido !== 'object' || Array.isArray(lido)) return {};
  const certo: BlocosRecolhidos = {};
  for (const [guardado, v] of Object.entries(lido)) {
    const id = ID_ANTIGO[guardado] ?? guardado;
    if ((TODOS_OS_BLOCOS as readonly string[]).includes(id) && typeof v === 'boolean' && !(guardado !== id && id in lido)) certo[id as IdDoBloco] = v;
  }
  return certo;
}

/** Os blocos que, no dia de folga (#570), começam recolhidos, seja qual for a escolha guardada: o Chegou. */
const RECOLHIDOS_NA_FOLGA: readonly IdDoBloco[] = ['chegou'];
export const recolheNaFolga = (id: IdDoBloco) => RECOLHIDOS_NA_FOLGA.includes(id);

/** O dia da pessoa no Hoje (#570): de folga, e o que ela abriu ou recolheu só neste dia. */
export type DiaDosBlocos = { deFolga: boolean; doDia: BlocosRecolhidos };

/** O bloco está recolhido? A escolha da pessoa; sem ela, o começo do bloco. No dia de folga, o Chegou começa recolhido
    e o abrir vale só no dia (#570). */
export function blocoRecolhido(guardados: BlocosRecolhidos, id: IdDoBloco, dia?: DiaDosBlocos): boolean {
  if (dia?.deFolga && recolheNaFolga(id)) return dia.doDia[id] ?? true;
  return guardados[id] ?? COMECAM_RECOLHIDOS.includes(id);
}

/** A pessoa está de folga hoje (#570): o dia dela na escala da arte é folga. O plantão é dia trabalhado; as férias e a
    ausência não entram. */
export const deFolgaHoje = (minhas: readonly { equipe: string; dias: readonly DiaNaEscala[] }[] | undefined, hoje: string) =>
  !!minhas?.some((m) => m.equipe === 'arte' && m.dias.some((d) => d.dia === hoje && d.estado === 'folga'));

/** A pessoa recolheu ou abriu o bloco. */
export const alternarBlocoRecolhido = (guardados: BlocosRecolhidos, id: IdDoBloco): BlocosRecolhidos => ({ ...guardados, [id]: !blocoRecolhido(guardados, id) });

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

/** Os caminhos da barra do topo de cada área, na ordem do topo (#238). A barra é a da área do papel (`areaDoHoje`). */
const CAMINHOS_DA_BARRA: Record<Area, readonly IdDoCaminho[]> = {
  designer: ['hoje', 'agenda', 'producoes', 'filmes', 'campanhas', 'roteiros', 'pauta'],
  editor: ['hoje', 'producoes', 'roteiros', 'pauta'],
  redator: ['hoje', 'roteiros', 'pauta'],
};

export const caminhosDaBarra = (area: Area): readonly IdDoCaminho[] => CAMINHOS_DA_BARRA[area];

/**
 * O caminho que a tela abre na barra do papel (#587): cada pessoa tem uma barra só, a da área do papel, em todas as
 * telas, e a tela só abre o caminho dela quando ele está nessa barra. `daArea` é a área da lista que a tela mostra (os
 * Roteiros e as Produções têm uma por área): numa lista de outra área, o caminho fica aberto com o clique que leva à do
 * papel (`dentro`).
 */
export function caminhoNaBarra(papel: Area, tela?: IdDoCaminho, daArea?: Area): { atual?: IdDoCaminho; dentro: boolean } {
  if (!tela || !CAMINHOS_DA_BARRA[papel].includes(tela)) return { atual: undefined, dentro: false };
  return { atual: tela, dentro: !!daArea && daArea !== papel };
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
 * O Sem designer de quem coordena a arte (#624), e o Chegou de quem atribui arte sem o nome de designer (#636: a
 * Designer recém-chegada, o "ver como"): a Entrada sem designer nas praças em que a pessoa pega, pelo prazo. Com o nome,
 * o Chegou fica com o `cardsDoHoje`.
 */
export function semDesignerNoHoje(cards: readonly CardDaProducao[], pega: (praca: string) => boolean): CardDaProducao[] {
  return peloPrazo(cards.filter((c) => c.etapa === 'entrada' && !c.designers.length && pega(c.praca)));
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

/** Uma posição da pauta já ligada à Produção da claquete (cada card tem a linha dele). */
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
export function pautaDoEditor({ posicoes, cards, editor, hoje, diaDaPauta = hoje, fora = new Set() }: { posicoes: readonly PosicaoDoEditor[]; cards: readonly CardDaProducao[]; editor: string | null; hoje: string; /** o dia das posições (vira às 6h); o dia em que vai ao ar segue o `hoje` do calendário */ diaDaPauta?: string; fora?: ReadonlySet<string> }): PautaDoEditor {
  if (!editor) return { hoje: [], proximos: [], turno: null };
  const dele = (nome: string | undefined) => !!nome && nomeComparavel(nome) === nomeComparavel(editor);
  const ate = somarDias(hoje, DIAS_DOS_PROXIMOS);
  const ateNaPauta = somarDias(diaDaPauta, DIAS_DOS_PROXIMOS);
  const porId = new Map(cards.map((c) => [c.id, c]));
  const minhas = posicoes.filter((p) => dele(p.editor) && p.dia >= diaDaPauta && p.dia <= ateNaPauta && porId.has(p.producao) && !fora.has(p.producao));
  const noHoje = new Map<string, CardDaProducao>();
  for (const p of minhas) if (p.dia === diaDaPauta && !noHoje.has(p.producao)) noHoje.set(p.producao, porId.get(p.producao)!);
  const proximos = new Map<string, ProximoDoEditor>();
  for (const p of minhas) if (p.dia > diaDaPauta && !noHoje.has(p.producao) && !proximos.has(p.producao)) proximos.set(p.producao, { card: porId.get(p.producao)!, dia: p.dia, de: 'pauta' });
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
    turno: minhas.find((p) => p.dia === diaDaPauta && p.turno)?.turno ?? null,
  };
}

/** "chegou hoje, 9h40", "chegou ontem, 16h", "chegou sex 27/11, 11h": quando o card entrou, no item do Chegou; '' sem
    a entrada. */
export function quandoChegou(entradaEm: string | null | undefined, hoje: string): string {
  return quandoAconteceu('chegou', entradaEm, hoje);
}

/** "<verbo> hoje, 9h40", "<verbo> ontem, 16h", "<verbo> sex 27/11, 11h", pelo relógio de São Paulo; '' sem o instante. */
function quandoAconteceu(verbo: string, instante: string | null | undefined, hoje: string): string {
  if (!instante || !ehPrazo(instante)) return '';
  const { dia, hora } = diaEHoraDoPrazo(instante);
  return `${verbo} ${diaEscrito(dia, hoje)}, ${horaCurta(hora)}`;
}

/** O que cada estado do ciclo diz antes do quando, no item do roteiro (os mesmos verbos do ciclo, `frasesDoCiclo`). */
const VERBO_DO_ESTADO: Partial<Record<EstadoDoCiclo, string>> = { revisao: 'chegou', entregue: 'entregue' };

/** "chegou hoje, 9h40", "no Trello 29/11, 17h", "entregue hoje, 9h50": quando o roteiro entrou no estado, no item do
    Redator (#273); '' no estado sem verbo ou sem o instante (o Escrevendo diz há quanto foi mexido). Sem o Trello nesta
    instância (#436), o Produzindo diz "na produção". */
export function quandoDoRoteiro(estado: EstadoDoCiclo, quando: string | null, hoje: string, { trello = true }: { trello?: boolean } = {}): string {
  const verbo = estado === 'produzindo' ? ondeProduz(trello) : VERBO_DO_ESTADO[estado];
  return verbo ? quandoAconteceu(verbo, quando, hoje) : '';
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
    PROMeiro ficou sabendo e o tipo do evento; na entrada e na saída do designer, o nome (`depois` e `antes`). */
export interface MudancaDoCard {
  producao: string;
  quem: { email: string; nome: string } | null;
  quando: string;
  tipo: string;
  antes?: string | null;
  depois?: string | null;
}

/** O que não muda o card: abrir o projeto no After (#147) é só a pessoa trabalhando nele. */
const NAO_MUDA_O_CARD = new Set(['abriu-o-projeto']);

/**
 * Quando a pessoa entrou no card (#572): a última entrada dela como designer (pelo Produzir, pelo Atribuir ou pelo "+"),
 * se ela não saiu depois. null quando ela não está no card pela linha do tempo.
 */
function quandoEntrou(mudancas: readonly MudancaDoCard[], ehEla: (nome: string | null | undefined) => boolean): string | null {
  let desde: string | null = null;
  for (const m of mudancas) {
    if (m.tipo === 'designer-entrou' && ehEla(m.depois)) desde = m.quando;
    else if (m.tipo === 'designer-saiu' && ehEla(m.antes)) desde = null;
  }
  return desde;
}

/**
 * A marca "mudou" (#271, #572): os cards que outra pessoa (ou a releitura da produção da arte) mudou depois da última vez
 * que a pessoa os abriu (`abertos`, o instante por card) ou, no card que ela nunca abriu, depois que ela entrou nele (a
 * entrada vem nas próprias `mudancas`, que então são a linha do tempo inteira). O card em que ela nunca entrou nem abriu
 * não tem marca; o que ela mesma mudou (pelo e-mail ou por um dos nomes dela, como o Trello grava) não conta. Cada card
 * uma vez, na ordem das mudanças.
 */
export function cardsQueMudaram(mudancas: readonly MudancaDoCard[], { abertos, eu }: { abertos: Readonly<Record<string, string>>; eu: { email: string; nomes: readonly string[] } }): string[] {
  const email = eu.email.trim().toLowerCase();
  const nomes = new Set(eu.nomes.filter(Boolean).map(nomeComparavel));
  const ehEla = (nome: string | null | undefined) => !!nome && nomes.has(nomeComparavel(nome));
  const minha = (q: MudancaDoCard['quem']) => !!q && ((!!q.email && q.email.trim().toLowerCase() === email) || ehEla(q.nome));
  const desde = new Map<string, string | null>();
  for (const p of new Set(mudancas.map((m) => m.producao))) desde.set(p, abertos[p] ?? quandoEntrou(mudancas.filter((m) => m.producao === p), ehEla));
  const mudou = new Set<string>();
  for (const m of mudancas) {
    const visto = desde.get(m.producao);
    if (!visto || NAO_MUDA_O_CARD.has(m.tipo) || minha(m.quem) || Date.parse(m.quando) <= Date.parse(visto)) continue;
    mudou.add(m.producao);
  }
  return [...mudou];
}

/* ---------- os blocos do Redator (#273) ---------- */

/** O que voltou para o redator num roteiro dele: quem, o que (o comentário, ou as alterações sem o prefixo), quando e
    quantos (comentários não vistos, ou alterações pedidas). */
export interface VoltaDoRoteiro {
  quem: { nome: string; email: string };
  texto: string;
  quando: string;
  n: number;
}

/** Um roteiro do redator no Hoje, como o servidor monta (do "Meus roteiros" do Redator, com o ciclo). */
export interface RoteiroNoHoje {
  /** o roteiro: o Roteiro sendo escrito, ou o da fila (o último envio, ou o que chegou de fora) */
  id: string;
  /** o Roteiro escrito no PROMeiro que abre na folha de escrita (o próprio, ou o de onde o envio saiu); null no que
      chegou de fora, que abre para ler */
  escrito: string | null;
  claquete: string;
  titulo: string;
  /** a atração (o programa da meta) e a praça */
  atracao: string;
  praca: string;
  estado: EstadoDoCiclo;
  /** quando o estado começou (o Escrevendo: a última mudança no texto); null sem data conhecida */
  quando: string | null;
  /** a Produção ligada ao roteiro, quando há (a marca "mudou") */
  producao: string | null;
  /** o comentário ainda não visto no roteiro (o mais novo) e quantos são */
  comentario?: VoltaDoRoteiro;
  /** as alterações pedidas por outra pessoa na Produção do roteiro, ainda por fazer */
  alteracao?: VoltaDoRoteiro;
  /** a reprovação (#425): o roteiro está para corrigir; quem reprovou, o motivo ('' sem motivo) e quando */
  reprovacao?: VoltaDoRoteiro;
}

/** Os blocos do Redator: o que ele está escrevendo, o que voltou para ele e o resto do ciclo. */
export interface RoteirosDoRedator {
  escrevendo: RoteiroNoHoje[];
  voltou: RoteiroNoHoje[];
  ciclo: RoteiroNoHoje[];
}

/** Os estados do resto do ciclo, na ordem (o Exibido já foi ao ar e sai do Hoje). */
const ORDEM_DO_CICLO: readonly EstadoDoCiclo[] = ['aprovacao', 'corrigir', 'aprovado', 'revisao', 'produzindo', 'entregue'];
const maisNovoPrimeiro = (a: string | null | undefined, b: string | null | undefined) => (b ?? '').localeCompare(a ?? '');
/** O instante mais novo do que voltou (o comentário ou a alteração). */
const quandoVoltou = (r: RoteiroNoHoje) => [r.comentario?.quando ?? '', r.alteracao?.quando ?? '', r.reprovacao?.quando ?? ''].sort().at(-1) ?? '';
/** Voltou para o redator: o comentário não visto, a alteração por fazer ou a reprovação (#425: "para corrigir"). */
const voltouAlgo = (r: RoteiroNoHoje) => !!(r.comentario || r.alteracao || r.reprovacao || r.estado === 'corrigir');

/**
 * Os blocos do Redator (#273, a spec #268, histórias 13 a 16). **Escrevendo**: os Roteiros dele sendo escritos, o
 * mexido por último primeiro. **Voltou para você**: os enviados com um comentário ainda não visto ou uma alteração
 * pedida por outra pessoa ainda por fazer, e os reprovados (#425, a marca "para corrigir"), o que voltou por último primeiro. **O resto do ciclo**: os outros a caminho
 * do ar (Em revisão, Produzindo, Entregue), pela ordem do ciclo e, no mesmo estado, o mais novo primeiro; o Exibido sai.
 * Cada roteiro uma vez.
 */
export function roteirosDoRedator(roteiros: readonly RoteiroNoHoje[]): RoteirosDoRedator {
  const vistos = new Set<string>();
  const unicos = roteiros.filter((r) => !vistos.has(r.id) && !!vistos.add(r.id));
  const escrevendo = unicos.filter((r) => r.estado === 'escrevendo').sort((a, b) => maisNovoPrimeiro(a.quando, b.quando));
  const enviados = unicos.filter((r) => r.estado !== 'escrevendo' && r.estado !== 'exibido');
  const voltou = enviados.filter(voltouAlgo).sort((a, b) => maisNovoPrimeiro(quandoVoltou(a), quandoVoltou(b)));
  const ciclo = enviados
    .filter((r) => !voltouAlgo(r))
    .sort((a, b) => ORDEM_DO_CICLO.indexOf(a.estado) - ORDEM_DO_CICLO.indexOf(b.estado) || maisNovoPrimeiro(a.quando, b.quando));
  return { escrevendo, voltou, ciclo };
}

/** A alteração incluída na Produção de um roteiro, como a linha do tempo guarda. */
export interface AlteracaoIncluida {
  producao: string;
  nome: string;
  quem: { nome: string; email: string };
  quando: string;
}

/**
 * As alterações pedidas ao redator (#273), por Produção: as incluídas por outra pessoa (não pelo e-mail nem por um dos
 * nomes dele) que ainda estão no card e não foram feitas (`artes`: as do card, com a marca). As da mesma Produção viram
 * uma volta só: a pessoa e o instante da mais nova, os textos juntos sem o prefixo e quantas são.
 */
export function alteracoesParaORedator(
  eventos: readonly AlteracaoIncluida[],
  { email, nomes, artes }: { email: string; nomes: readonly string[]; artes: (producao: string) => readonly { nome: string; feita: boolean }[] | null },
): Record<string, VoltaDoRoteiro> {
  const eu = email.trim().toLowerCase();
  const meus = new Set(nomes.filter(Boolean).map(nomeComparavel));
  const porProducao: Record<string, VoltaDoRoteiro> = {};
  const ja = new Set<string>();
  for (const e of [...eventos].sort((a, b) => a.quando.localeCompare(b.quando))) {
    if (!ehAlteracao(e.nome)) continue;
    if ((e.quem.email && e.quem.email.trim().toLowerCase() === eu) || meus.has(nomeComparavel(e.quem.nome))) continue;
    const chave = `${e.producao}|${chaveDeArte(e.nome)}`;
    if (ja.has(chave)) continue;
    const doCard = artes(e.producao)?.find((a) => chaveDeArte(a.nome) === chaveDeArte(e.nome));
    if (!doCard || doCard.feita) continue;
    ja.add(chave);
    const antes = porProducao[e.producao];
    porProducao[e.producao] = antes ? { quem: e.quem, quando: e.quando, texto: `${antes.texto}, ${semOPrefixo(e.nome)}`, n: antes.n + 1 } : { quem: e.quem, quando: e.quando, texto: semOPrefixo(e.nome), n: 1 };
  }
  return porProducao;
}

/* ---------- os blocos do Produtor do design (#274) ---------- */

/** Os números do Panorama, da equipe inteira. */
export interface NumerosDoPanorama {
  atrasadas: number;
  semDesigner: number;
  produzindo: number;
  entreguesHoje: number;
}

/** Uma atrasada no Panorama: o card inteiro ou, quando ele já mora noutro bloco da pessoa, a linha curta que leva até
    lá (`meus`: o card é seu, nos Meus cards; `semdesigner`: no Sem designer). */
export interface AtrasadaNoPanorama {
  card: CardDaProducao;
  curta: 'meus' | 'semdesigner' | null;
}

export interface PanoramaDoDia {
  numeros: NumerosDoPanorama;
  atrasadas: AtrasadaNoPanorama[];
}

/**
 * O Panorama (#274, a spec #268, histórias 17 e 18): as atrasadas (pelo prazo, `atrasou`), as sem designer (a Entrada
 * sem ninguém), as em Produzindo e as entregues hoje (o dia da entrega em São Paulo), contando a equipe inteira, o card
 * seu também. Embaixo, as atrasadas, a mais atrasada primeiro: o card seu (`designer`) é a linha curta "seu", que leva
 * aos Meus cards, e o que está no Sem designer da pessoa (`semDesigner`, os ids), a linha curta dele; os outros, inteiros.
 * Assim nenhum card aparece inteiro duas vezes.
 */
export function panoramaDoDia(cards: readonly CardDaProducao[], { designer, hoje, agora = Date.now(), semDesigner }: { designer: string | null; hoje: string; agora?: number; semDesigner: ReadonlySet<string> }): PanoramaDoDia {
  const atrasadas = peloPrazo(cards.filter((c) => atrasou(c, agora)));
  return {
    numeros: {
      atrasadas: atrasadas.length,
      semDesigner: cards.filter((c) => c.etapa === 'entrada' && !c.designers.length).length,
      produzindo: cards.filter((c) => c.etapa === 'produzindo').length,
      entreguesHoje: cards.filter((c) => c.etapa === 'entregue' && !!c.entregaEm && ehPrazo(c.entregaEm) && diaEHoraDoPrazo(c.entregaEm).dia === hoje).length,
    },
    atrasadas: atrasadas.map((card) => ({ card, curta: designer && ehDele(card, designer) ? 'meus' : semDesigner.has(card.id) ? 'semdesigner' : null })),
  };
}

/** Uma pessoa da arte e o dia dela: o turno de hoje (o nome e as horas, "9h" e "18h"; sem horário, null), ou o motivo de
    não estar (a folga, as férias, fora do padrão, sem escala). */
export type DiaDaPessoa = { trabalha: true; turno: string; inicio: string | null; fim: string | null } | { trabalha: false; motivo: Extract<NoDiaDaArte, { trabalhou: false }>['motivo'] };

/**
 * O trabalho por entregar em A equipe hoje (#573, no lugar do "N em andamento" do #274): os cards na Entrada e os em
 * Produzindo, cada um pela etapa (o atrasado segue na etapa dele; `atrasadas` é a parte deles que passou do prazo), as
 * artes dos cards (as feitas e todas, as alterações juntas, como a conta das artes do card) e quantos cards têm mais de
 * um designer.
 */
export interface TrabalhoNaEquipe {
  entrada: number;
  produzindo: number;
  atrasadas: number;
  artes: { feitas: number; total: number };
  divididos: number;
}

/** Uma linha d'A equipe hoje: a pessoa (o nome de designer, como nos cards), se é você, o dia, a carga (a barrinha) e o
    trabalho, com os outros designers dos cards dela (`com`). */
export interface PessoaDaEquipe {
  nome: string;
  email: string;
  voce: boolean;
  hoje: DiaDaPessoa;
  carga: CargaDosCards;
  trabalho: TrabalhoNaEquipe & { com: string[] };
}

/** O trabalho de uma lista de cards: só os por entregar, cada card uma vez. O card entregue não conta artes (#382). */
function trabalhoDosCards(cards: readonly CardDaProducao[], agora: number): TrabalhoNaEquipe {
  const andando = cards.filter((c) => c.etapa === 'entrada' || c.etapa === 'produzindo');
  const total = (c: CardDaProducao) => c.artes.aProduzir ?? 0;
  return {
    entrada: andando.filter((c) => c.etapa === 'entrada').length,
    produzindo: andando.filter((c) => c.etapa === 'produzindo').length,
    atrasadas: andando.filter((c) => atrasou(c, agora)).length,
    artes: { feitas: andando.reduce((n, c) => n + Math.min(c.artes.entregues, total(c)), 0), total: andando.reduce((n, c) => n + total(c), 0) },
    divididos: andando.filter((c) => c.designers.length > 1).length,
  };
}

/** O total d'A equipe hoje (#573): os cards com designer por entregar, cada um uma vez, o de dois designers também.
    Produzindo fecha com o "produzindo" do Panorama. */
export const trabalhoDaEquipe = (cards: readonly CardDaProducao[], agora: number = Date.now()): TrabalhoNaEquipe => trabalhoDosCards(cards.filter((c) => c.designers.length > 0), agora);

/** Está fora hoje (a folga, as férias, o dia fora do padrão), com o padrão marcado; sem escala nenhuma, não se sabe. */
export const foraHoje = (d: DiaDaPessoa) => !d.trabalha && d.motivo !== 'sem-padrao';

const horaDoTurno = (instante: string | null) => (instante ? horaCurta(instante.slice(11, 16)) : null);

/**
 * A equipe hoje (#274, histórias 19 e 20), pela escala da arte: de cada pessoa da arte (`pessoas`, na ordem de quem
 * chama), o turno de hoje (a troca e o plantão valem sobre o padrão, `turnoDaArteNoDia`), a folga, a carga (a barrinha,
 * `cargaDosCards`) e o trabalho (#573: a Entrada à parte de Produzindo e as artes; o card de dois designers conta para
 * cada um). Quem está fora hoje com card atrasado vem primeiro, à vista; os outros, na ordem.
 */
export function equipeDoDia(
  pessoas: readonly { nome: string; email: string }[],
  cards: readonly CardDaProducao[],
  { dia, escala, turnos, agora = Date.now(), eu }: { dia: string; escala: EscalaDaArte; turnos: readonly TurnoDaEscala[]; agora?: number; eu: string },
): PessoaDaEquipe[] {
  const minha = eu.trim().toLowerCase();
  const linhas = pessoas.map((p): PessoaDaEquipe => {
    const n = turnoDaArteNoDia(p.email, dia, escala, turnos);
    const hoje: DiaDaPessoa = n.trabalhou ? { trabalha: true, turno: n.turno?.nome ?? DIA_SEM_HORARIO, inicio: horaDoTurno(n.inicio), fim: horaDoTurno(n.fim) } : { trabalha: false, motivo: n.motivo };
    const dela = cards.filter((c) => ehDele(c, p.nome));
    const trabalho = trabalhoDosCards(dela, agora);
    const com = [...new Set(dela.filter((c) => c.etapa === 'entrada' || c.etapa === 'produzindo').flatMap((c) => c.designers.filter((d) => nomeComparavel(d) !== nomeComparavel(p.nome))))];
    return { nome: p.nome, email: p.email, voce: p.email.trim().toLowerCase() === minha, hoje, carga: cargaDosCards(dela, agora), trabalho: { ...trabalho, com } };
  });
  const avista = (p: PessoaDaEquipe) => foraHoje(p.hoje) && p.carga.atrasadas > 0;
  return [...linhas.filter(avista), ...linhas.filter((p) => !avista(p))];
}

/* ---------- os blocos do Produtor da edição (#275) ---------- */

/** O bloco em que o card já mora inteiro, para a linha curta (o card não aparece inteiro duas vezes): os Meus cards
    ("seu"), o Sem designer ou o Chegou, a Minha pauta ("sua pauta") e o Panorama. */
export type OndeMora = 'meus' | 'semdesigner' | 'chegou' | 'pauta' | 'panorama';

/** Uma atrasada de Hoje na edição: o card, quem edita hoje ('' sem editor), se vai ao ar hoje e, quando ele já mora
    noutro bloco da pessoa, a linha curta. */
export interface AtrasadaNaEdicao {
  card: CardDaProducao;
  editor: string;
  noAr: boolean;
  curta: OndeMora | null;
}

/** Uma claquete de hoje que sobrou sem editor. */
export interface SobrouNaEdicao {
  producao: string;
  claquete: string;
}

export interface EdicaoDoDia {
  atrasadas: AtrasadaNaEdicao[];
  sobrou: SobrouNaEdicao[];
}

/**
 * Hoje na edição (#275, a spec #268, história 23). **As atrasadas**: as Produções do que a edição faz hoje (as
 * posições da pauta de hoje, de qualquer editor, na ordem da pauta) e das que vão ao ar hoje, com o prazo da arte
 * vencido (`atrasou`), a mais atrasada primeiro; cada uma com quem a edita hoje (a posição; sem ela, o editor gravado)
 * e, quando já mora inteira noutro bloco da pessoa (`ondeMora`), a linha curta. **O que sobrou**: as claquetes da pauta
 * de hoje sem editor (a posição sem ninguém), uma vez cada; a que tem editor noutra posição não sobrou. A posição sem
 * card (apagado, arquivado) não conta.
 */
export function edicaoDoDia({ posicoes, cards, hoje, diaDaPauta = hoje, agora = Date.now(), ondeMora = new Map() }: { posicoes: readonly { producao: string; dia: string; editor: string }[]; cards: readonly CardDaProducao[]; hoje: string; diaDaPauta?: string; agora?: number; ondeMora?: ReadonlyMap<string, OndeMora> }): EdicaoDoDia {
  const porId = new Map(cards.map((c) => [c.id, c]));
  const deHoje = posicoes.filter((p) => p.dia === diaDaPauta && porId.has(p.producao));
  const editorDe = new Map<string, string>();
  for (const p of deHoje) if (p.editor.trim() && !editorDe.has(p.producao)) editorDe.set(p.producao, p.editor.trim());
  const ids = [...new Set([...deHoje.map((p) => p.producao), ...cards.filter((c) => c.exibe === hoje).map((c) => c.id)])];
  const atrasadas = peloPrazo(ids.map((id) => porId.get(id)!).filter((c) => atrasou(c, agora)));
  const sobrou = [...new Set(deHoje.filter((p) => !p.editor.trim() && !editorDe.has(p.producao)).map((p) => p.producao))];
  return {
    atrasadas: atrasadas.map((card) => ({ card, editor: editorDe.get(card.id) ?? card.editor ?? '', noAr: card.exibe === hoje, curta: ondeMora.get(card.id) ?? null })),
    sobrou: sobrou.map((id) => ({ producao: id, claquete: porId.get(id)!.claquete })),
  };
}

/** A pauta de amanhã no Montar: o estado do dia, quantas claquetes, quantas sem editor, quantos estão fora e as
    claquetes sem Produção. */
export interface PautaDeAmanha {
  dia: string;
  estado: 'vazio' | 'rascunho' | 'publicado' | 'alterado';
  claquetes: number;
  semEditor: number;
  ausencias: number;
  semProducao: string[];
}

/**
 * Amanhã (#275, a spec #268, histórias 24 e 25): a pauta do dia como está no Montar. As claquetes do rascunho (as
 * demandas que são claquete, nas posições e no "para distribuir"; a info não conta), as sem editor (as da posição sem
 * ninguém e as do "para distribuir"), quantas pessoas estão fora no dia (uma vez cada) e as claquetes sem Produção (as
 * que a Pauta deixa de fora, uma vez cada, sem caixa nem acento).
 * @param ehClaquete a demanda é claquete como a Pauta a lê, depois do cruzamento (a claquete do roteiro, #515)
 */
export function pautaDeAmanha({ dia, estado, posicoes, paraDistribuir, ausencias, ehClaquete, semProducao }: { dia: string; estado: PautaDeAmanha['estado']; posicoes: readonly { editor: string; demandas: readonly { texto: string }[] }[]; paraDistribuir: readonly { texto: string }[]; ausencias: readonly Pick<Ausencia, 'editor' | 'de' | 'ate'>[]; ehClaquete: (texto: string) => boolean; semProducao: readonly string[] }): PautaDeAmanha {
  const claquetes = (l: readonly { texto: string }[]) => l.filter((d) => ehClaquete(d.texto)).length;
  const fora = new Set(ausencias.filter((a) => a.de <= dia && dia <= a.ate).map((a) => nomeComparavel(a.editor)));
  const vistas = new Set<string>();
  return {
    dia,
    estado,
    claquetes: posicoes.reduce((n, p) => n + claquetes(p.demandas), 0) + claquetes(paraDistribuir),
    semEditor: posicoes.filter((p) => !p.editor.trim()).reduce((n, p) => n + claquetes(p.demandas), 0) + claquetes(paraDistribuir),
    ausencias: fora.size,
    semProducao: semProducao.filter((t) => !vistas.has(nomeComparavel(t)) && !!vistas.add(nomeComparavel(t))),
  };
}

/** Quantos dias para trás a ausência marcada ainda "chegou" (#275): uma semana. */
export const DIAS_DAS_AUSENCIAS = 7;

/** Uma ausência como o histórico guarda: quem marcou (o e-mail), quando e quando foi apagada. */
export type AusenciaMarcada = Ausencia & { por: string | null; em: string; apagadaEm: string | null };

/**
 * As ausências que chegaram (#275, a spec #268, história 25): as marcadas por outra pessoa (não pelo e-mail de quem
 * vê) nos últimos `DIAS_DAS_AUSENCIAS` dias, ainda não apagadas e que ainda valem (o fim é hoje ou depois), a marcada
 * por último primeiro.
 */
export function ausenciasQueChegaram(historico: readonly AusenciaMarcada[], { hoje, agora = Date.now(), eu }: { hoje: string; agora?: number; eu: string }): AusenciaMarcada[] {
  const minha = eu.trim().toLowerCase();
  const desde = agora - DIAS_DAS_AUSENCIAS * 86_400_000;
  return historico
    .filter((a) => !a.apagadaEm && a.ate >= hoje && Date.parse(a.em) >= desde && (a.por ?? '').trim().toLowerCase() !== minha)
    .sort((a, b) => b.em.localeCompare(a.em));
}

/* ---------- o Administrador e o Convidado (#276) ---------- */

/** A ordem das etapas no No ar hoje: o que ainda não tem a arte entregue primeiro. */
const ORDEM_NO_AR: Record<string, number> = { entrada: 0, produzindo: 1, entregue: 2 };

/**
 * O No ar hoje do Convidado liberado (#276, a spec #268, história 29), só para ler: as Produções que vão ao ar hoje (o
 * dia da claquete, `exibe`), as que ainda esperam a arte primeiro (a Entrada, depois Produzindo) e as entregues no fim;
 * na mesma etapa, pela claquete.
 */
export function noArHoje(cards: readonly CardDaProducao[], hoje: string): CardDaProducao[] {
  return cards
    .filter((c) => c.exibe === hoje)
    .sort((a, b) => (ORDEM_NO_AR[a.etapa] ?? 3) - (ORDEM_NO_AR[b.etapa] ?? 3) || a.claquete.localeCompare(b.claquete, 'pt-BR'));
}

/** A página da Configuração que resolve uma linha de pessoas ou de sistema do bloco Pendências. */
export type PaginaDoBlocoPendencias = 'pessoas' | 'sistema' | 'trello';

/** Para onde o "Ver →" de uma linha do bloco Pendências leva: a aba da tela Pendências (#595) ou a página da
    Configuração. */
export type DestinoDoBlocoPendencias = { t: 'pendencias'; aba: IdDaListaAResolver } | { t: 'configuracao'; pagina: PaginaDoBlocoPendencias };

/** Uma linha do bloco Pendências (#276, #595): o que é, quantos, os nomes (as pessoas, os títulos da lista), desde
    quando e o destino, com tudo o que o Hoje diz dela: o Hoje não conhece as listas pelo nome. */
export interface LinhaDoBlocoPendencias {
  id: IdDaListaAResolver | 'esperando' | 'semfuncao' | 'mistura' | 'novidades' | 'teable' | 'trello' | 'recusados';
  titulo: string;
  /** a bolinha: a "falta" (pede atenção) para o sistema (fora do ar, cadastro recusado); a da entrada para o que espera */
  estado: 'entrada' | 'falta';
  n: number;
  /** o que se conta ao lado do título ("1 pessoa", "3 casos"); null: sem a contagem (o sistema fora do ar) */
  unidade: { um: string; varios: string } | null;
  nomes: string[];
  /** os nomes são claquetes (os títulos de uma lista como as Duplicadas) */
  claquetes: boolean;
  desde: string | null;
  ir: DestinoDoBlocoPendencias;
  /** o que o "Ver →" diz ao leitor de tela */
  ver: string;
}

/** Uma pessoa como as Pessoas da Configuração mostram: o grupo diz se espera o OK ou a função. */
export interface PessoaQueEspera {
  email: string;
  nome: string;
  grupo: string;
  entrouEm: string;
  /** #326: o papel dela mistura o Redator com o Editor ou o Designer ("Redator e Editor"), o conflito de antes */
  mistura?: string;
}

/**
 * O bloco Pendências de quem cuida da Configuração (#276, #595; era o Precisa de você): uma linha por assunto, só os
 * que têm algo, nesta ordem: as listas da tela Pendências (só para quem as vê, `veAsPendencias`: quem chama manda vazio
 * aos outros), as
 * pessoas esperando o OK, as com o OK e sem função (as duas, a mais recente primeiro), quem tem um papel que mistura o
 * Redator (#326, o conflito de antes), as novidades nas Pessoas (o mesmo pontinho do menu do perfil) e o sistema (o
 * Teable e o Trello fora do ar, com desde quando, e os cadastros que o Teable recusou). Sem nada, a lista vazia.
 */
export function blocoPendencias({ pessoas, novidades = 0, pendencias = [], foraDoAr = [], recusados = [] }: { pessoas: readonly PessoaQueEspera[]; novidades?: number; pendencias?: readonly ListaComPendencias[]; foraDoAr?: readonly { servico: string; desde: string }[]; recusados?: readonly { item: string }[] }): LinhaDoBlocoPendencias[] {
  const doGrupo = (grupo: string) => pessoas.filter((p) => p.grupo === grupo).sort((a, b) => (b.entrouEm || '').localeCompare(a.entrouEm || '')).map((p) => p.nome.trim() || p.email);
  const PESSOA = { um: 'pessoa', varios: 'pessoas' };
  const nasPessoas = { t: 'configuracao', pagina: 'pessoas' } as const;
  const linhas: LinhaDoBlocoPendencias[] = pendencias.map((l) => ({ id: l.id, titulo: l.nome, estado: 'entrada', n: l.total, unidade: l.unidade, nomes: [...l.nomes], claquetes: l.claquetes, desde: null, ir: { t: 'pendencias', aba: l.id }, ver: `Abrir a aba ${l.nome} das Pendências` }));
  const daPessoa = (id: 'esperando' | 'semfuncao' | 'mistura', titulo: string, nomes: string[], ver: string) => {
    if (nomes.length) linhas.push({ id, titulo, estado: 'entrada', n: nomes.length, unidade: PESSOA, nomes, claquetes: false, desde: null, ir: nasPessoas, ver });
  };
  daPessoa('esperando', 'Esperando o seu OK', doGrupo('esperando'), 'Ver as pessoas esperando o seu OK em Pessoas e papéis');
  daPessoa('semfuncao', 'Com OK, sem função', doGrupo('comOk'), 'Dar a função em Pessoas e papéis');
  daPessoa('mistura', 'Redator junto de outra função', pessoas.filter((p) => p.mistura).map((p) => p.nome.trim() || p.email), 'Escolher um papel só em Pessoas e papéis');
  if (novidades > 0) linhas.push({ id: 'novidades', titulo: 'Novidades nas Pessoas', estado: 'entrada', n: novidades, unidade: { um: 'novidade', varios: 'novidades' }, nomes: [], claquetes: false, desde: null, ir: nasPessoas, ver: 'Ver as novidades em Pessoas e papéis' });
  for (const f of foraDoAr) {
    const id = nomeComparavel(f.servico).toLowerCase() === 'trello' ? 'trello' : 'teable';
    if (linhas.some((i) => i.id === id)) continue;
    const doTrello = id === 'trello';
    linhas.push({ id, titulo: `${doTrello ? 'Trello' : 'Banco de dados'} fora do ar`, estado: 'falta', n: 1, unidade: null, nomes: [], claquetes: false, desde: f.desde || null, ir: { t: 'configuracao', pagina: doTrello ? 'trello' : 'sistema' }, ver: doTrello ? 'Ver o Trello e praças na Configuração' : 'Ver o Sistema na Configuração' });
  }
  if (recusados.length) linhas.push({ id: 'recusados', titulo: 'Cadastros recusados', estado: 'falta', n: recusados.length, unidade: { um: 'cadastro', varios: 'cadastros' }, nomes: recusados.map((r) => r.item), claquetes: false, desde: null, ir: { t: 'configuracao', pagina: 'sistema' }, ver: 'Ver o Sistema na Configuração' });
  return linhas;
}
