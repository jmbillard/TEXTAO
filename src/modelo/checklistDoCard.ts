/* O checklist do card no Trello e as artes da Produção (#255).

   As artes da Produção seguem o checklist do card: o nome e a marca de cada item, lidos ao abrir o card e na releitura
   periódica (servidor/checklist-do-card.mjs). O PROMeiro continua dono do que for feito nele: o que ele faz já vai ao
   checklist (o espelho), e a leitura só traz o que mudou no Trello desde a última leitura (o `visto`), para a marca
   feita no PROMeiro (ou no Padeiro, que não vai ao Trello) não voltar atrás. Quando os dois lados mudam a mesma arte,
   vale a ação mais recente (a regra do conflito das Produções, pela data da ação).

   A mesma regra de casar a arte velha com a nova (`casarArtes`) serve para o texto do roteiro mudado depois do envio. */
import { chaveDeArte } from './diferencas.ts';
import { semOTipo } from './arteNoTexto.ts';
import { partesDaArte, pontuacaoSobrando, semAPontaQueSobra } from './marcaDaArte.ts';

/** Um item do checklist do card, como o Trello diz agora. */
export interface ItemDoChecklist {
  id: string;
  nome: string;
  feito: boolean;
}

/** O checklist como estava na última leitura. */
export interface ChecklistVisto {
  em: string;
  itens: ItemDoChecklist[];
}

/** Uma mudança nas artes da Produção, com o item do Trello que a trouxe. */
export type MudancaDoChecklist =
  | { tipo: 'arte-renomeada'; antes: string; depois: string; item: string }
  | { tipo: 'arte-marcada'; antes: null; depois: string; item: string }
  | { tipo: 'arte-desmarcada'; antes: string; depois: null; item: string }
  | { tipo: 'arte-incluida'; antes: null; depois: string; item: string }
  | { tipo: 'arte-apagada'; antes: string; depois: null; item: string };

/** A distância de edição entre dois textos (Levenshtein). */
function distancia(a: string, b: string): number {
  let antes = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const agora = [i];
    for (let j = 1; j <= b.length; j++) agora[j] = Math.min(antes[j] + 1, agora[j - 1] + 1, antes[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    antes = agora;
  }
  return antes[b.length];
}

/** Quanto dois nomes de arte se parecem, de 0 a 1, pela chave da arte (sem caixa, acento e pontuação). */
export function semelhancaDaArte(a: string, b: string): number {
  const [x, y] = [chaveDeArte(a), chaveDeArte(b)];
  if (!x || !y) return 0;
  const pelaDistancia = 1 - distancia(x, y) / Math.max(x.length, y.length);
  // a arte que cresceu ou encolheu no texto ("HOJE" virou "HOJE NA PRAÇA"): uma contém a outra, palavra inteira
  const [curta, longa] = x.length <= y.length ? [x, y] : [y, x];
  const contem = curta.length >= 3 && ` ${longa} `.includes(` ${curta} `);
  return contem ? Math.max(pelaDistancia, CONTIDA) : pelaDistancia;
}

/** A semelhança da arte contida na outra, palavra inteira. */
const CONTIDA = 0.6;
/** A semelhança que casa duas artes em qualquer posição. */
const PARECIDA = 0.5;
/** Na mesma posição, basta menos: o texto reescrito em parte. */
const NA_MESMA_POSICAO = 0.34;

/**
 * Casa as artes velhas com as novas (#255), pela posição e pela semelhança: primeiro o mesmo nome (a chave da arte,
 * em qualquer posição); depois, das que sobram, a mais parecida (a partir de PARECIDA, ou de NA_MESMA_POSICAO na mesma
 * posição), a mais parecida primeiro e, no empate, a mais perto. O resto da velha saiu; o resto da nova entrou.
 * @returns os pares [velha, nova] (os índices, na ordem da velha), as que saíram e as que entraram
 */
export function casarArtes(velhas: readonly string[], novas: readonly string[]): { pares: [number, number][]; sairam: number[]; entraram: number[] } {
  const pares: [number, number][] = [];
  const [usadaV, usadaN] = [new Set<number>(), new Set<number>()];
  velhas.forEach((v, i) => {
    const j = novas.findIndex((n, j) => !usadaN.has(j) && chaveDeArte(n) === chaveDeArte(v));
    if (j < 0) return;
    pares.push([i, j]);
    usadaV.add(i);
    usadaN.add(j);
  });
  const candidatos: { i: number; j: number; s: number }[] = [];
  velhas.forEach((v, i) => {
    if (usadaV.has(i)) return;
    novas.forEach((n, j) => {
      if (usadaN.has(j)) return;
      const s = semelhancaDaArte(v, n);
      if (s >= PARECIDA || (i === j && s >= NA_MESMA_POSICAO)) candidatos.push({ i, j, s });
    });
  });
  candidatos.sort((a, b) => b.s - a.s || Math.abs(a.i - a.j) - Math.abs(b.i - b.j));
  for (const { i, j } of candidatos) {
    if (usadaV.has(i) || usadaN.has(j)) continue;
    pares.push([i, j]);
    usadaV.add(i);
    usadaN.add(j);
  }
  pares.sort((a, b) => a[0] - b[0]);
  return { pares, sairam: velhas.map((_, i) => i).filter((i) => !usadaV.has(i)), entraram: novas.map((_, j) => j).filter((j) => !usadaN.has(j)) };
}

/**
 * O que o checklist do card muda nas artes da Produção (#255).
 *
 * Na primeira leitura (sem `visto`), o checklist é casado com as artes (`casarArtes`): o nome do Trello vale (a equipe
 * corrige ali), a marca do Trello vale onde o PROMeiro ainda não mexeu (`comEvento`), e o item que só o Trello tem
 * entra. A arte que só o PROMeiro tem fica (não se sabe se o Trello a apagou). O checklist vazio não muda nada.
 *
 * Depois, só o que mudou no Trello desde o `visto`, item por item (pelo id do item): o nome trocado, a marca trocada,
 * o item novo e o item que saiu. O que a Produção já tem igual (o espelho do próprio PROMeiro) não vira mudança.
 *
 * @param artes os itens das artes da Produção como valem agora
 * @param marcadas os itens marcados
 * @param comEvento a arte já foi marcada ou desmarcada no PROMeiro (ou no Padeiro)
 */
export function mudancasDoChecklist({
  artes,
  marcadas,
  visto,
  trello,
  comEvento,
}: {
  artes: readonly string[];
  marcadas: readonly string[];
  visto: ChecklistVisto | null;
  trello: readonly ItemDoChecklist[];
  comEvento: (arte: string) => boolean;
}): MudancaDoChecklist[] {
  const k = chaveDeArte;
  const mudancas: MudancaDoChecklist[] = [];
  let atuais = [...artes];
  const marc = new Set(marcadas.map(k));
  const tem = (nome: string) => atuais.some((a) => k(a) === k(nome));
  const renomear = (de: string, para: string, item: string) => {
    mudancas.push({ tipo: 'arte-renomeada', antes: de, depois: para, item });
    atuais = atuais.map((a) => (k(a) === k(de) ? para : a));
    if (marc.delete(k(de))) marc.add(k(para));
  };
  const marcar = (nome: string, feito: boolean, item: string) => {
    if (marc.has(k(nome)) === feito) return;
    mudancas.push(feito ? { tipo: 'arte-marcada', antes: null, depois: nome, item } : { tipo: 'arte-desmarcada', antes: nome, depois: null, item });
    if (feito) marc.add(k(nome));
    else marc.delete(k(nome));
  };
  const incluir = (t: ItemDoChecklist) => {
    mudancas.push({ tipo: 'arte-incluida', antes: null, depois: t.nome, item: t.id });
    atuais.push(t.nome);
    marcar(t.nome, t.feito, t.id);
  };

  if (!visto) {
    if (!trello.length) return [];
    const velhas = [...atuais];
    const { pares, entraram } = casarArtes(velhas, trello.map((t) => t.nome));
    for (const [i, j] of pares) {
      const [a, t] = [velhas[i], trello[j]];
      if (k(a) !== k(t.nome)) renomear(a, t.nome, t.id);
      if (!comEvento(a) && !comEvento(t.nome)) marcar(t.nome, t.feito, t.id);
    }
    for (const j of entraram) incluir(trello[j]);
    return mudancas;
  }

  const antes = new Map(visto.itens.map((i) => [i.id, i]));
  for (const t of trello) {
    const v = antes.get(t.id);
    if (!v) {
      if (!tem(t.nome)) incluir(t);
      continue;
    }
    if (k(v.nome) !== k(t.nome) && tem(v.nome) && !tem(t.nome)) renomear(atuais.find((a) => k(a) === k(v.nome))!, t.nome, t.id);
    if (v.feito !== t.feito && tem(t.nome)) marcar(t.nome, t.feito, t.id);
  }
  const ids = new Set(trello.map((t) => t.id));
  for (const v of visto.itens) {
    if (ids.has(v.id) || !tem(v.nome) || trello.some((t) => k(t.nome) === k(v.nome))) continue;
    const nome = atuais.find((a) => k(a) === k(v.nome))!;
    mudancas.push({ tipo: 'arte-apagada', antes: nome, depois: null, item: v.id });
    atuais = atuais.filter((a) => k(a) !== k(v.nome));
    marc.delete(k(v.nome));
  }
  return mudancas;
}

/**
 * A folga da dúvida (#347): quando outra arte do card fica a menos disto da mais parecida, nenhuma é claramente a mais
 * parecida, e o texto não casa sozinho com nenhuma das duas.
 */
export const MARGEM_DA_DUVIDA = 0.1;

/**
 * Qual arte do card é cada arte do texto (#338, #347): pelo mesmo nome; pelo nome que ela já teve no card (`antigos`: a
 * arte renomeada no Trello, no card ou pelo n8n guarda os nomes de antes); e, das que sobram, pela mais parecida (a
 * partir de PARECIDA), só quando ela é claramente a mais parecida. Na dúvida entre duas ou mais (a segunda a menos de
 * MARGEM_DA_DUVIDA da primeira), não casa: a arte do texto fica com as candidatas, para alguém apontar no card ("qual
 * arte é esta?"). O nome do card diferente do texto ("AO VIVO HOJE XYZ (BBB)" e "AO VIVO HOJE XYZ") não separa as duas.
 * @param texto os itens das artes do texto
 * @param artes os itens das artes da Produção como valem agora
 * @param antigos { nome de agora no card: os nomes que ela já teve }
 * @returns para cada arte do texto (pelo índice), o nome dela no card (ou null) e, quando ficou na dúvida, as candidatas
 */
export function casarPeloTexto(
  texto: readonly string[],
  artes: readonly string[],
  antigos: Readonly<Record<string, readonly string[]>> = {},
): { doCard: (string | null)[]; emDuvida: (string[] | null)[] } {
  const k = chaveDeArte;
  const usadas = new Set<number>();
  const achar = (cond: (a: string, i: number) => boolean) => {
    const i = artes.findIndex((a, i) => !usadas.has(i) && cond(a, i));
    if (i < 0) return null;
    usadas.add(i);
    return artes[i];
  };
  const doCard: (string | null)[] = texto.map((t) => achar((a) => k(a) === k(t)));
  texto.forEach((t, j) => {
    if (doCard[j] === null) doCard[j] = achar((a) => (antigos[a] ?? []).some((x) => k(x) === k(t)));
  });
  const emDuvida: (string[] | null)[] = texto.map(() => null);
  // as que sobram, a mais parecida primeiro: casa só quando nenhuma outra arte livre do card chega perto
  for (;;) {
    let melhor: { j: number; c: { i: number; s: number }[] } | null = null;
    texto.forEach((t, j) => {
      if (doCard[j] !== null || emDuvida[j]) return;
      const c = artes
        .map((a, i) => ({ i, s: usadas.has(i) ? 0 : semelhancaDaArte(t, a) }))
        .filter((x) => x.s >= PARECIDA)
        .sort((a, b) => b.s - a.s);
      if (c.length && (!melhor || c[0].s > melhor.c[0].s)) melhor = { j, c };
    });
    if (!melhor) break;
    const { j, c } = melhor as { j: number; c: { i: number; s: number }[] };
    const perto = c.filter((x) => x.s >= c[0].s - MARGEM_DA_DUVIDA);
    if (perto.length > 1) emDuvida[j] = perto.map((x) => artes[x.i]);
    else {
      usadas.add(c[0].i);
      doCard[j] = artes[c[0].i];
    }
  }
  return { doCard, emDuvida };
}

/** Qual arte do card é cada arte do texto (`casarPeloTexto`): o nome no card, ou null (sem nenhuma ou na dúvida). */
export function artesDoCardPeloTexto(texto: readonly string[], artes: readonly string[], antigos: Readonly<Record<string, readonly string[]>> = {}): (string | null)[] {
  return casarPeloTexto(texto, artes, antigos).doCard;
}

/** A arte do texto mudada que não casou sozinha com nenhuma do card (#347): o card pergunta "qual arte é esta?". */
export interface ArteEmDuvida {
  /** o nome que o texto deu agora */
  texto: string;
  /** o nome que ela tinha no texto antes */
  antes: string;
  /** as artes do card que podem ser ela, a mais parecida primeiro */
  opcoes: string[];
}

/** A arte mexida no card que o roteiro mudou (#487, ADR 0014): o card fica com o nome dele, e a linha do tempo avisa "o
    roteiro mudou esta arte para X", com o "usar a do roteiro". */
export interface ArteMantida {
  /** o nome que o roteiro deu */
  texto: string;
  /** o nome que o card tem e continua tendo */
  card: string;
}

/** O vínculo de uma arte do card com o roteiro (#487): o nome de origem (o nome dela no roteiro). */
export interface VinculoDaArte {
  /** o item do card, com o nome que ele terá depois da descida */
  card: string;
  /** o nome dela no roteiro de agora */
  origem: string;
}

/**
 * As artes do texto divididas desde a última leitura (o "Dividir em N" da marca): a arte de antes que não está mais no
 * texto e cujos pedaços (`partesDaArte`, com o tipo dela, "SABADO (RDP)") estão todos no texto de agora.
 * @returns para cada uma, o índice dela no `visto` e os índices dos pedaços novos no `agora` (o pedaço que já era uma
 *   arte do texto continua sendo aquela arte)
 */
export function divisoesDoTexto(visto: readonly string[], agora: readonly string[]): { de: number; em: number[] }[] {
  const k = chaveDeArte;
  const antes = new Set(visto.map(k));
  const tomados = new Set<number>();
  const out: { de: number; em: number[] }[] = [];
  visto.forEach((v, de) => {
    if (agora.some((a) => k(a) === k(v))) return;
    const nome = semOTipo(v);
    const tipo = v.trim().slice(nome.length);
    const pedacos = partesDaArte(nome).map((p) => `${p.texto}${tipo}`);
    if (pedacos.length < 2) return;
    const onde = pedacos.map((p) => agora.findIndex((a, j) => !tomados.has(j) && k(a) === k(p)));
    if (onde.some((j) => j < 0)) return;
    const em = onde.filter((j) => !antes.has(k(agora[j])));
    if (!em.length) return;
    em.forEach((j) => tomados.add(j));
    out.push({ de, em });
  });
  return out;
}

/**
 * A descida do roteiro para a cópia das artes do card (#487, ADR 0014): o texto do roteiro mudado depois do envio (a
 * revisão, a V2 ou a letra nova). Cada arte do texto da última leitura (`visto`) é casada com a de agora (`casarArtes`) e
 * achada no card pelo vínculo (`origens`: o nome de origem de cada item do card). Cada uma desce pela regra dela:
 * - a **intocada** (o nome no card ainda é o de origem) atualiza sozinha (`renomear`);
 * - a **mexida** no card fica com o nome do card, e o roteiro só avisa (`mantidas`); o card vence sempre;
 * - a **nova** entra sozinha (`incluir`), a menos que o card já tenha uma igual;
 * - a que **saiu** do roteiro fica no card se já está feita (`sairam`) e some se não está (`apagar`);
 * - a **dividida** (`divisoesDoTexto`) sai como a que saiu do roteiro, mesmo mexida no card, e os pedaços ficam no lugar
 *   dela; na junção (o desfazer do dividir), o contrário: os pedaços saem e a arte inteira volta no lugar deles (`ordem`:
 *   a ordem das artes do card depois da descida, só quando houve uma das duas).
 * A arte do card sem vínculo (a de fora do texto, incluída à mão, e a alteração) nunca muda por aqui. `vinculos` diz o
 * nome de origem de cada arte do card depois da descida (a que saiu perde o vínculo).
 *
 * Sem `origens` (o card de antes do #487, que ainda não guardava o vínculo), a arte do texto é achada no card pelo nome,
 * pelo nome que ela já teve (`antigos`) ou pela claramente mais parecida (`casarPeloTexto`), e o nome do texto de antes é
 * o de origem. A arte do texto mudada que não casa sozinha (na dúvida entre duas ou mais) não muda nada e vem em
 * `duvidas`, para o card perguntar "qual arte é esta?" (#347).
 * @param visto os itens das artes do texto na última leitura
 * @param agora os itens das artes do texto de agora
 * @param artes os itens das artes do card como valem agora
 * @param origens { item do card: o nome de origem dele } (os itens sem vínculo ficam de fora)
 * @param feitas os itens do card marcados como feitos
 * @param antigos { nome de agora no card: os nomes que ela já teve } (só sem `origens`)
 */
export function mudancasDoTexto({
  visto,
  agora,
  artes,
  origens,
  feitas = [],
  antigos = {},
}: {
  visto: readonly string[];
  agora: readonly string[];
  artes: readonly string[];
  origens?: Readonly<Record<string, string>>;
  feitas?: readonly string[];
  antigos?: Readonly<Record<string, readonly string[]>>;
}): {
  renomear: { antes: string; depois: string }[];
  incluir: string[];
  mantidas: ArteMantida[];
  sairam: string[];
  apagar: string[];
  duvidas: ArteEmDuvida[];
  vinculos: VinculoDaArte[];
  ordem?: string[];
} {
  const k = chaveDeArte;
  // a arte do card de cada arte do texto de antes: pelo vínculo; sem ele, pelo casar do texto (com a dúvida)
  let doCard: (string | null)[];
  let emDuvida: (string[] | null)[] = visto.map(() => null);
  let origemDe: (item: string, i: number) => string;
  if (origens) {
    const usadas = new Set<string>();
    doCard = visto.map((v) => {
      // com duas do mesmo vínculo (a apagada que voltou), a que ainda tem o nome do texto vem primeiro
      const dela = artes.filter((x) => !usadas.has(x) && typeof origens[x] === 'string' && k(origens[x]) === k(v));
      const a = dela.find((x) => k(x) === k(v)) ?? dela[0] ?? null;
      if (a !== null) usadas.add(a);
      return a;
    });
    // #347: a do texto sem vínculo (o card de antes que ficou na dúvida) só pergunta, entre as do card sem vínculo
    const soltas = artes.filter((x) => typeof origens[x] !== 'string');
    const semPar = visto.map((v, i) => (doCard[i] === null ? v : null));
    if (soltas.length && semPar.some((v) => v !== null)) {
      const c = casarPeloTexto(semPar.map((v) => v ?? ''), soltas, antigos);
      emDuvida = c.emDuvida.map((d, i) => (semPar[i] === null ? null : d));
    }
    origemDe = (item) => origens[item];
  } else {
    ({ doCard, emDuvida } = casarPeloTexto(visto, artes, antigos));
    origemDe = (_item, i) => visto[i];
  }
  const nomes = [...artes];
  const tem = (nome: string) => nomes.some((a) => k(a) === k(nome));
  const marcadas = new Set(feitas.map(k));
  // a dividida e os pedaços dela ficam de fora do casar: a de antes sai, e os pedaços entram. A junção (o desfazer do
  // dividir: os pedaços de antes voltam a ser uma arte só) é o contrário: os pedaços saem, e a arte inteira entra
  const divisoes = divisoesDoTexto(visto, agora);
  const juncoes = divisoesDoTexto(agora, visto);
  const trocadas = new Set([...divisoes.map((d) => d.de), ...juncoes.flatMap((d) => d.em)]);
  const entram = new Set([...divisoes.flatMap((d) => d.em), ...juncoes.map((d) => d.de)]);
  const iv = visto.map((_, i) => i).filter((i) => !trocadas.has(i));
  const ia = agora.map((_, j) => j).filter((j) => !entram.has(j));
  const casadas = casarArtes(
    iv.map((i) => visto[i]),
    ia.map((j) => agora[j]),
  );
  const pares = casadas.pares.map(([i, j]): [number, number] => [iv[i], ia[j]]);
  const foram = [...casadas.sairam.map((i) => iv[i]), ...trocadas];
  const entraram = [...casadas.entraram.map((j) => ia[j]), ...entram].sort((a, b) => a - b);
  const renomear: { antes: string; depois: string }[] = [];
  const mantidas: ArteMantida[] = [];
  const duvidas: ArteEmDuvida[] = [];
  const sairam: string[] = [];
  const apagar: string[] = [];
  const vinculo = new Map<string, string>();
  for (const [i, j] of pares) {
    const [de, para, noCard] = [visto[i], agora[j], doCard[i]];
    if (noCard === null) {
      if (emDuvida[i] && k(de) !== k(para)) duvidas.push({ texto: para, antes: de, opcoes: emDuvida[i]! });
      continue;
    }
    const intocada = noCard.trim() === origemDe(noCard, i).trim();
    if (k(de) === k(para) || k(noCard) === k(para)) {
      vinculo.set(noCard, para);
      continue;
    }
    if (!intocada) {
      mantidas.push({ texto: para, card: noCard });
      vinculo.set(noCard, para);
      continue;
    }
    // o card que já tem outra arte com o nome novo: nada muda sozinho
    if (tem(para)) continue;
    renomear.push({ antes: noCard, depois: para });
    nomes[nomes.indexOf(noCard)] = para;
    vinculo.set(para, para);
  }
  const incluir: string[] = [];
  // as que entraram antes das que saíram: a arte do card com o nome da nova (a mexida que o roteiro passou a chamar pelo
  // nome do card, sem nada do de antes) passa a ser dela e não sai
  const ficam = new Set<string>();
  const saem = new Set(foram.map((i) => doCard[i]).filter((x): x is string => x !== null));
  for (const j of entraram) {
    const a = agora[j];
    const igual = nomes.find((x) => k(x) === k(a));
    if (igual !== undefined) {
      // a que o card já tem igual (sem vínculo, ou com o vínculo de uma que saiu) passa a ser dela
      if (!vinculo.has(igual) && (!doCard.includes(igual) || saem.has(igual))) {
        vinculo.set(igual, a);
        ficam.add(igual);
      }
      continue;
    }
    incluir.push(a);
    nomes.push(a);
    vinculo.set(a, a);
  }
  for (const i of foram) {
    const noCard = doCard[i];
    if (noCard === null || ficam.has(noCard)) continue;
    (marcadas.has(k(noCard)) ? sairam : apagar).push(noCard);
  }
  // na ordem do card, depois as novas; os pedaços de uma dividida no lugar dela, e a arte juntada no lugar dos pedaços
  const noCard = (nome: string) => nomes.find((x) => k(x) === k(nome)) ?? null;
  const trocas = [
    ...divisoes.map((d) => ({ de: [doCard[d.de]], para: d.em.map((j) => noCard(agora[j])) })),
    ...juncoes.map((d) => ({ de: d.em.map((i) => doCard[i]), para: [noCard(agora[d.de])] })),
  ].map((t) => ({ de: t.de.filter((x): x is string => x !== null), para: t.para.filter((x): x is string => x !== null) }));
  const ordem = trocas.length ? ordemComAsTrocas(nomes, apagar, trocas) : [...nomes];
  const vinculos = [...vinculo].sort(([a], [b]) => ordem.indexOf(a) - ordem.indexOf(b)).map(([card, origem]) => ({ card, origem }));
  return { renomear, incluir, mantidas, sairam, apagar, duvidas, vinculos, ...(trocas.length ? { ordem } : {}) };
}

/** As artes do card na ordem depois da descida: sem as apagadas, e as que entram de cada troca (os pedaços da dividida,
    a arte juntada) no lugar da primeira que sai (depois dela, quando ela fica, já feita). */
function ordemComAsTrocas(nomes: readonly string[], apagar: readonly string[], trocas: { de: string[]; para: string[] }[]): string[] {
  const noLugar = new Map(trocas.filter((t) => t.de.length).map((t) => [nomes.find((x) => t.de.includes(x))!, t] as const));
  const movidos = new Set(trocas.filter((t) => t.de.length).flatMap((t) => [...t.de, ...t.para]));
  return nomes.flatMap((x) => {
    const t = noLugar.get(x);
    if (t) return [...nomes.filter((y) => t.de.includes(y) && !apagar.includes(y)), ...t.para];
    return movidos.has(x) || apagar.includes(x) ? [] : [x];
  });
}

/** O nome sem a pontuação que sobra nas pontas, sem acento e sem caixa: o que o acerto do texto pode mudar (#367). */
const formaDoAcerto = (t: string) => semAPontaQueSobra(t).normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();

/**
 * Os acertos do texto (#345, #367): a marca do texto acertada na revisão só na pontuação que sobrava nas pontas (". 1
 * VAGA" vira "1 VAGA"), no acento ("AMANHA" vira "AMANHÃ") ou na caixa ("Hoje" vira "HOJE") leva o nome acertado ao
 * item do card que ainda não o tem. Para a regra de mudança (`mudancasDoTexto`), as duas são a mesma arte (a mesma
 * chave) e nada muda; aqui elas viram um renomear do tipo acerto (não contam como alteração). A pontuação do meio fica
 * como está, e o texto que não mudou desde a última leitura não mexe no card.
 * @param visto os itens das artes do texto na última leitura
 * @param agora os itens das artes do texto de agora
 * @param artes os itens das artes da Produção como valem agora
 * @param antigos { nome de agora no card: os nomes que ela já teve }
 */
export function acertosDoTexto({
  visto,
  agora,
  artes,
  antigos = {},
}: {
  visto: readonly string[];
  agora: readonly string[];
  artes: readonly string[];
  antigos?: Readonly<Record<string, readonly string[]>>;
}): { antes: string; depois: string }[] {
  const k = chaveDeArte;
  const f = formaDoAcerto;
  const { doCard } = casarPeloTexto(visto, artes, antigos);
  const { pares } = casarArtes(visto, agora);
  const out: { antes: string; depois: string }[] = [];
  for (const [i, j] of pares) {
    const [de, para, noCard] = [visto[i], agora[j], doCard[i]];
    if (noCard === null || k(de) !== k(para) || k(noCard) !== k(para)) continue;
    // o texto acertado (sem a sobra), mudado desde a última leitura, e o card que ainda não tem o nome dele
    const certo = para.trim();
    if (pontuacaoSobrando(para) || de === para || noCard === certo) continue;
    // só a sobra das pontas, o acento e a caixa: o miolo (a pontuação do meio) igual ao do texto acertado
    if (f(de) !== f(certo) || f(noCard) !== f(certo)) continue;
    if (!out.some((x) => x.antes === noCard)) out.push({ antes: noCard, depois: certo });
  }
  return out;
}

/** As ações do Trello num item do checklist que trazem o item inteiro (o id, o nome e a marca), #499. */
const DO_ITEM = new Set(['createCheckItem', 'updateCheckItem', 'updateCheckItemStateOnCard', 'deleteCheckItem']);

interface AcaoNoItem {
  tipo: string;
  quando: number;
  id: string;
  nome: string;
  feito: boolean | null;
}

/** As ações nos itens, na ordem das datas; null quando alguma não diz direito o item (o tipo, o id, a data). */
function acoesNosItens(acoes: readonly unknown[]): AcaoNoItem[] | null {
  const lidas: AcaoNoItem[] = [];
  for (const a of acoes) {
    const acao = (a && typeof a === 'object' ? a : {}) as { type?: unknown; date?: unknown; data?: { checkItem?: { id?: unknown; name?: unknown; state?: unknown } } };
    const item = acao.data?.checkItem;
    const tipo = String(acao.type ?? '');
    const quando = new Date(String(acao.date ?? '')).getTime();
    const id = typeof item?.id === 'string' || typeof item?.id === 'number' ? String(item.id).trim() : '';
    if (!DO_ITEM.has(tipo) || !id || Number.isNaN(quando)) return null;
    const nome = typeof item?.name === 'string' ? item.name.trim() : '';
    const feito = item?.state === 'complete' ? true : item?.state === 'incomplete' ? false : null;
    lidas.push({ tipo, quando, id, nome, feito });
  }
  return lidas.sort((x, y) => x.quando - y.quando);
}

/**
 * O checklist de agora sem ler o card (#499): o visto com as ações do aviso do Trello aplicadas, na ordem das datas (o
 * item novo entra no fim; o renomeado e o marcado mudam; o apagado sai). A ordem certa e o resto vêm da leitura do card
 * depois. Pura: o visto não muda.
 * @returns os itens, ou null quando as ações não bastam (nenhuma; uma sem o item, sem o nome, de outro tipo; o item mudado
 *   que o visto não tem): aí, só a leitura do card diz
 */
export function checklistComAsAcoes(visto: readonly ItemDoChecklist[], acoes: readonly unknown[]): ItemDoChecklist[] | null {
  const lidas = acoesNosItens(acoes);
  if (!lidas?.length) return null;
  let itens = visto.map((i) => ({ ...i }));
  for (const a of lidas) {
    if (a.tipo === 'deleteCheckItem') {
      itens = itens.filter((i) => i.id !== a.id);
      continue;
    }
    if (!a.nome) return null;
    const item = itens.find((i) => i.id === a.id);
    if (!item) {
      if (a.tipo !== 'createCheckItem') return null;
      itens.push({ id: a.id, nome: a.nome, feito: a.feito ?? false });
      continue;
    }
    item.nome = a.nome;
    if (a.feito !== null) item.feito = a.feito;
  }
  return itens;
}

/**
 * A leitura do card mostra as ações do aviso (#499)? Pela última ação de cada item: o apagado não está; o novo e o
 * renomeado estão com o nome da ação; o marcado, com a marca. A leitura que não mostra é velha (o Trello ainda não tinha
 * a mudança): ela não vale por cima do que a ação já pôs.
 */
export function leituraMostraAsAcoes(lidos: readonly ItemDoChecklist[], acoes: readonly unknown[]): boolean {
  // a ação que não diz direito o item não confere nada
  const validas = acoes.flatMap((a) => acoesNosItens([a]) ?? []).sort((x, y) => x.quando - y.quando);
  const ultima = new Map(validas.map((a) => [a.id, a]));
  for (const a of ultima.values()) {
    const item = lidos.find((i) => i.id === a.id);
    if (a.tipo === 'deleteCheckItem') {
      if (item) return false;
      continue;
    }
    if (!item || (a.nome && item.nome !== a.nome)) return false;
    if (a.tipo === 'updateCheckItemStateOnCard' && a.feito !== null && item.feito !== a.feito) return false;
  }
  return true;
}
