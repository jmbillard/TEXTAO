// @vitest-environment node
/* A Pauta com pautas sorteadas, sempre as mesmas (a semente é fixa): as praças, a "PRACAS", a "REDE", os códigos, as letras,
   o "RJ" que é só texto e a mesma claquete em dois dias, com e sem card, nos três modos. O que vale em todas: nenhuma linha
   escrita some; o dia e a semana mostram o mesmo; gravar sem mexer não muda nada; publicar um dia, e depois outro, não
   muda o que se via; publicar de novo não muda nada; na virada, a tabela do Teable fica sem sobra; e, onde o PROMeiro
   manda (também na virada), o card sem dia está no "para escalar".
   Para rodar mais: SORTEADAS=300 npx vitest run tests/pauta-sorteada-servidor.test.ts (e SEMENTE=, para uma só). */
import { describe, expect, it } from 'vitest';
import { D1, D2, hoje, mais, posicao, subir, type Dia, type Linha, type Manda, type Praca } from './fixtures/pauta-de-mentira';

const QUANTAS = Number(process.env.SORTEADAS ?? 15);
const SO = process.env.SEMENTE ? Number(process.env.SEMENTE) : null;

const sorteio = (semente: number) => {
  let a = semente * 0x9e3779b1;
  const numero = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const um = <T,>(de: readonly T[]) => de[Math.floor(numero() * de.length)];
  return { um, chance: (p: number) => numero() < p };
};

const data = (n: number) => `${Number(mais(hoje, n).slice(8))}/${Number(mais(hoje, n).slice(5, 7))}`;
const BASES = [`Feira Azul ${data(3)}`, `Sol Novo ${data(3)}`, `Noite Fria ${data(4)}`];
type NaLinha = '' | 'SP' | 'RJ' | 'IN' | 'REDE' | 'PRACAS';
interface Escrita {
  dia: string;
  editor: string;
  base: string;
  praca: NaLinha;
  texto: string;
}
interface Pauta {
  cards: [Praca, string][];
  fora: Escrita[];
  montar: Escrita[];
}

function sortear(semente: number): Pauta {
  const { um, chance } = sorteio(semente);
  const cards: Pauta['cards'] = [];
  /** a letra (e a versão) que o card e as linhas da claquete levam no fim */
  const letra = Object.fromEntries(BASES.map((base) => [base, um(['', '', '', ' - D', ' B V2'])]));
  for (const base of BASES) {
    if (chance(0.1)) continue;
    for (const praca of ['G5', 'SP', 'RJ', 'IN'] as const) if (chance(praca === 'IN' ? 0.15 : 0.5)) cards.push([praca, `${base}${chance(0.12) ? ' RJ' : ''}${letra[base]}`]);
    if (chance(0.1)) cards.push(['', `${base} SP${letra[base]}`]);
  }
  let n = 0;
  const linha = (dia: string): Escrita => {
    const base = um(BASES);
    const praca = um<NaLinha>(['', '', '', 'SP', 'SP', 'RJ', 'IN', 'REDE', 'PRACAS']);
    const nome = `${praca === 'RJ' ? 'RIO ' : ''}${base}${chance(0.1) ? ' RJ' : ''}${praca && praca !== 'RJ' ? ` ${praca}` : ''}`;
    return { dia, editor: `Pessoa ${++n}`, base, praca, texto: `${nome}${letra[base] || um(['', '', '', ' (AH)', ' (DP)'])}` };
  };
  const varias = (dia: string) => Array.from({ length: um([1, 2, 3, 4]) }, () => linha(dia));
  return { cards, fora: [...varias(D1), ...varias(D2)], montar: [...varias(D1), ...varias(D2)] };
}

/** As pautas com a praça que o nome publicado diz: a que ganhou o "SP" ao gravar. */
const pracaDoNome = (texto: string): NaLinha => (/^RIO /.test(texto) ? 'RJ' : / SP\b/.test(texto) ? 'SP' : / IN\b/.test(texto) ? 'IN' : '');

async function conferir(manda: Manda, semente: number) {
  const { cards, fora, montar } = sortear(semente);
  if (SO !== null) console.error(JSON.stringify({ cards, fora: fora.map((l) => [l.dia, l.editor, l.texto]), montar: montar.map((l) => [l.dia, l.editor, l.texto]) }));
  const s = await subir({ manda, cards, pauta: fora.map((l) => [l.dia, l.editor, l.texto]) });
  const dia = async (d: string) => s.ler(await s.doDia(d));
  const semana = async (d: string) => s.ler((await s.semanaDe(d)).filter((l) => l.dia === d));
  const tela = async () => ({ [D1]: await dia(D1), [D2]: await dia(D2) });
  const igualNaSemana = async (t: Awaited<ReturnType<typeof tela>>) => expect(await semana(D1).then(async (a) => ({ [D1]: a, [D2]: await semana(D2) })), 'o dia e a semana').toEqual(t);
  /** A linha acha algum card da claquete: a do Rio só acha o do Rio, e as outras, qualquer um. */
  const temCard = ({ base, praca }: Escrita) => cards.some(([p, nome]) => nome.startsWith(base) && (praca !== 'RJ' || p === 'RJ'));
  /** As praças com card desta "PRACAS": os de nome igual ou, sem nenhum, os que só diferem no "RJ" do fim. */
  const pracasDe = ({ base, texto }: Escrita) => {
    const comRJ = (t: string) => / RJ\b/.test(t);
    const dela = cards.filter(([, nome]) => nome.startsWith(base));
    const iguais = dela.filter(([, nome]) => comRJ(nome) === comRJ(texto));
    return new Set((iguais.length ? iguais : dela).map(([p]) => p || 'SP'));
  };
  /** Nenhuma destas linhas some: cada uma aparece com o editor dela, ou a mesma claquete já está no dia pelo Teable. */
  const ninguemSome = (t: Awaited<ReturnType<typeof tela>>, linhas: Escrita[], doTeable: Escrita[] = []) => {
    for (const l of linhas) {
      const doDia = t[l.dia].filter(([, , nome]) => nome!.includes(l.base));
      if (!temCard(l) || l.praca === 'PRACAS') continue;
      const outra = doTeable.some((o) => o.dia === l.dia && o.base === l.base);
      expect(doDia.some(([, editor]) => editor === l.editor) || outra, `${l.texto} de ${l.editor} sumiu: ${JSON.stringify(t[l.dia])}`).toBe(true);
    }
    // a "PRACAS" aparece em cada praça que tem card, com quem a tem ou com quem a tem à parte
    for (const l of linhas.filter((x) => x.praca === 'PRACAS'))
      for (const praca of pracasDe(l))
        expect(t[l.dia].some(([, , nome, doCard]) => nome!.includes(l.base) && (doCard || (doCard === '' && nome!.includes(' SP') ? 'SP' : '')) === praca), `${l.texto}: falta a de ${praca} em ${JSON.stringify(t[l.dia])}`).toBe(true);
  };

  const deFora = await tela();
  await igualNaSemana(deFora);
  ninguemSome(deFora, fora);

  for (const d of [D1, D2]) await s.gravar(d, { posicoes: montar.filter((l) => l.dia === d).map((l, i) => posicao(`${d === D1 ? 'a' : 'b'}${i}`, l.editor, [l.texto])) as Dia['posicoes'] });
  const montados = async () => [(await s.montar(D1)).posicoes, (await s.montar(D2)).posicoes];
  const antes = await montados();
  for (const [i, d] of [D1, D2].entries()) await s.gravar(d, { posicoes: antes[i] });
  expect(await montados(), 'gravar sem mexer').toEqual(antes);
  const semPublicar = await tela();
  expect(semPublicar, 'o rascunho com editor não vai à Pauta').toEqual(deFora);

  await s.publicar(D1);
  const umDia = await tela();
  expect(umDia[D2], 'publicar um dia muda o outro').toEqual(semPublicar[D2]);
  expect(await montados(), 'publicar muda o Montar').toEqual(antes);
  await s.publicar(D2);
  const doisDias = await tela();
  expect(doisDias[D1], 'publicar o outro dia muda o primeiro').toEqual(umDia[D1]);
  expect(await montados(), 'publicar o outro dia muda o Montar').toEqual(antes);
  await igualNaSemana(doisDias);
  ninguemSome(doisDias, montar, manda === 'Teable' ? fora : []);
  if (manda === 'Teable') ninguemSome(doisDias, fora);

  if (manda !== 'Teable') await nenhumCardSome(s, cards);

  // o nome só ganha a praça sem dúvida: nunca na "REDE", nunca quando outra linha da mesma claquete está na pauta
  const todas = [...montar, ...fora];
  const publicadas = s.publicadas();
  for (const l of montar.filter((x) => x.praca === '' || x.praca === 'REDE')) {
    const dela = antes.flat().find((p) => p.editor === l.editor)!.demandas[0].texto;
    expect(publicadas).toContain(dela);
    if (!pracaDoNome(dela)) continue;
    expect(l.praca, `${l.texto} virou ${dela}`).toBe('');
    // a que diz outra coisa e acha o mesmo card: com "RJ" e sem "RJ" são claquetes diferentes quando cada uma tem o seu
    const outras = todas.filter((o) => o !== l && o.base === l.base && o.dia !== l.dia && / RJ\b/.test(o.texto) === / RJ\b/.test(l.texto) && (manda === 'Teable' || montar.includes(o)));
    expect(outras.filter((o) => o.praca === '' || o.praca === pracaDoNome(dela)), `${l.texto} virou ${dela} com outra linha querendo o card`).toEqual([]);
  }

  const noTeable = JSON.stringify(s.registros);
  for (const d of [D1, D2]) await s.publicar(d);
  expect(await tela(), 'publicar de novo').toEqual(doisDias);
  expect(s.publicadas().slice(-publicadas.length).sort(), 'publicar de novo').toEqual(publicadas.sort());
  expect(JSON.stringify(s.registros), 'publicar de novo mexe no Teable').toBe(noTeable);
  if (manda === 'virada') semSobra(fora, montar, s.registros, temCard);
}

/** O card que não está em dia nenhum aparece no "para escalar", a não ser que outro da mesma claquete e praça já esteja num dia. */
async function nenhumCardSome(s: Awaited<ReturnType<typeof subir>>, cards: Pauta['cards']) {
  const nosDias = new Set([...(await s.doDia(D1)), ...(await s.doDia(D2))].flatMap((l: Linha) => (l.producoes ?? []).map((p) => p.id)));
  const { claquetes } = await s.pedir<{ claquetes: { producoes: string[] }[] }>('/api/pauta/para-escalar');
  const paraEscalar = new Set(claquetes.flatMap((c) => c.producoes));
  expect(s.ids.filter((id) => nosDias.has(id) && paraEscalar.has(id)), 'cards na Pauta e no "para escalar"').toEqual([]);
  const claquete = (i: number) => [cards[i][0] || 'SP', BASES.find((b) => cards[i][1].startsWith(b)), / RJ\b/.test(cards[i][1])].join('|');
  const comDia = new Set(cards.flatMap((_, i) => (nosDias.has(s.ids[i]) ? [claquete(i)] : [])));
  const sumiram = cards.filter((_, i) => !comDia.has(claquete(i)) && !paraEscalar.has(s.ids[i]));
  expect(sumiram, 'cards fora da Pauta e do "para escalar"').toEqual([]);
}

/** Na virada, com a pauta de fora já vista: publicado o dia, dela só fica no Teable a linha sem card que ninguém
    publicou. */
function semSobra(fora: Escrita[], montar: Escrita[], registros: { id: string }[], temCard: (l: Escrita) => boolean) {
  const ficou = new Set(registros.map((r) => r.id));
  const texto = (ls: Escrita[]) => ls.map((l) => `${l.dia} ${l.texto}`);
  const chave = ({ dia, base, praca, texto: t }: Escrita) => [dia, base, praca === 'REDE' ? '' : praca, / RJ\b/.test(t)].join('|');
  const publicadas = new Set(montar.map(chave));
  expect(texto(fora.filter((_, i) => ficou.has(`rec${i}`))), 'o que ficou no Teable').toEqual(texto(fora.filter((l) => !temCard(l) && !publicadas.has(chave(l)))));
}

/** O dia montado igual ao que a pauta de fora já tinha: publicar não muda nada na tela. */
async function publicarIgual(manda: Manda, semente: number) {
  const { cards, fora } = sortear(semente);
  if (SO !== null) console.error(JSON.stringify({ cards, fora: fora.map((l) => [l.dia, l.editor, l.texto]) }));
  const s = await subir({ manda, cards, pauta: fora.map((l) => [l.dia, l.editor, l.texto]) });
  const tela = async () => [s.ler(await s.doDia(D1)), s.ler(await s.doDia(D2))];
  const antes = await tela();
  for (const d of [D1, D2]) await s.gravar(d, { posicoes: fora.filter((l) => l.dia === d).map((l, i) => posicao(`${d === D1 ? 'a' : 'b'}${i}`, l.editor, [l.texto])) as Dia['posicoes'] });
  for (const d of [D1, D2, D1]) {
    await s.publicar(d);
    expect(await tela(), `publicar ${d}`).toEqual(antes);
  }
}

/** Os dias publicados e republicados sem ninguém ver antes a pauta de fora deles: o Teable fica com as linhas que a
    publicação não tem, e a Pauta não as mostra. */
async function publicarSemVer(manda: Manda, semente: number) {
  const { cards, fora, montar } = sortear(semente);
  const { um, chance } = sorteio(semente + 1000);
  const s = await subir({ manda, cards, pauta: fora.map((l) => [l.dia, l.editor, l.texto]) });
  for (let vez = 0; vez < 4; vez++) {
    const d = um([D1, D2]);
    const posicoes = montar.filter((l) => l.dia === d && chance(0.4)).map((l, i) => posicao(`${vez}${i}`, l.editor, [l.texto]));
    await s.gravar(d, { posicoes: [posicao(`${vez}v`, 'Vago', []), ...posicoes] as Dia['posicoes'] });
    await s.publicar(d);
    await nenhumCardSome(s, cards);
  }
}

describe.each<Manda>(['PROMeiro', 'Teable', 'virada'])('pautas sorteadas: %s', (manda) => {
  const sementes = SO === null ? Array.from({ length: QUANTAS }, (_, i) => i + 1) : [SO];
  it.each(sementes)('a de semente %i', (semente) => conferir(manda, semente));
  it.each(sementes)('a de semente %i, montada como já estava', (semente) => publicarIgual(manda, semente));
  if (manda !== 'Teable') it.each(sementes)('a de semente %i, publicada sem ver a de fora', (semente) => publicarSemVer(manda, semente));
});
