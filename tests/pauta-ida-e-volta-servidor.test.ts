// @vitest-environment node
/* A Pauta com a praça, ida e volta: ler, gravar o Montar sem mexer em nada, publicar e ler de novo dá a mesma pauta, sem
   linha que some, dobra ou troca de praça. Cada caso roda com o PROMeiro mandando no dia (a pauta veio da carga inicial),
   com o Teable mandando e com a virada ligada, e em cada um com o dia publicado e sem publicar. Nomes fictícios. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { diaDaPautaAgora, type LinhaDaPauta } from '../src/modelo/pauta';
import { semEditorPorDia } from '../src/modelo/diaDaPauta';
import { D1, D2, F, mais, posicao, subir, type Dia, type Manda, type Praca } from './fixtures/pauta-de-mentira';

/** Os casos: os cards, como a pauta escreve, e o que a Pauta mostra ([nome, praça do card]). */
const CASOS: [string, Partial<Record<Praca, string>>, string, [string, Praca][]][] = [
  ['G5', { G5: F }, F, [[F, 'G5']]],
  ['G5 escrita REDE', { G5: F }, `${F} REDE`, [[F, 'G5']]],
  ['SP com a praça', { G5: F, SP: F }, `${F} SP`, [[`${F} SP`, 'SP']]],
  ['só o card de SP', { SP: F }, F, [[`${F} SP`, 'SP']]],
  ['SP e o código', { G5: F, SP: F }, `${F} SP (AH)`, [[`${F} SP (AH)`, 'SP']]],
  ['SP antes da letra', { SP: `${F} SP - D` }, `${F} SP - D`, [[`${F} SP - D`, 'SP']]],
  ['SP antes da versão', { SP: `${F} SP B V2` }, `${F} SP B V2`, [[`${F} SP B V2`, 'SP']]],
  ['a letra depois do traço', { SP: `${F} - H` }, `${F} - H`, [[`${F} SP - H`, 'SP']]],
  ['a A depois do traço', { SP: F }, `${F} - A`, [[`${F} SP`, 'SP']]],
  ['RIO', { G5: F, RJ: F }, `RIO ${F}`, [[`RIO ${F}`, 'RJ']]],
  ['o "RJ" do nome do card do Rio é texto', { RJ: `${F} RJ` }, `RIO ${F} RJ`, [[`RIO ${F} RJ`, 'RJ']]],
  ['o "RJ" do nome do card do G5 é texto', { G5: `${F} RJ`, SP: F }, `${F} RJ`, [[`${F} RJ`, 'G5']]],
  ['o "RJ" sem a praça gravada é texto', { '': `${F} RJ` }, `${F} RJ`, [[`${F} RJ`, '']]],
  ['o card de SP só no nome', { '': `${F} SP` }, F, [[`${F} SP`, '']]],
  ['IN', { G5: F, IN: F }, `${F} IN`, [[`${F} IN`, 'IN']]],
  ['PRACAS', { G5: F, SP: F }, `${F} PRACAS`, [[F, 'G5'], [`${F} SP`, 'SP']]],
  ['PRACAS com o código e três cards', { G5: F, SP: F, RJ: F }, `${F} PRACAS (AH)`, [[`${F} (AH)`, 'G5'], [`${F} SP (AH)`, 'SP'], [`RIO ${F} (AH)`, 'RJ']]],
];

describe.each<Manda>(['PROMeiro', 'Teable', 'virada'])('com o %s mandando no dia', (manda) => {
  const naTela = (dia: string, editor: string, esperado: [string, Praca][]) => esperado.map(([nome, praca]) => [dia, editor, nome, praca]).sort((a, b) => a.join().localeCompare(b.join()));

  it.each(CASOS)('%s: a pauta que veio de fora, sem publicar', async (_, cards, texto, esperado) => {
    const s = await subir({ manda, cards, pauta: [[D1, 'Rui Teixeira', texto]] });
    const certo = naTela(D1, 'Rui Teixeira', esperado);
    expect(s.ler(await s.doDia(D1))).toEqual(certo);
    expect(s.ler(await s.semanaDe(D1)).filter(([dia]) => dia === D1)).toEqual(certo);
  });

  it.each(CASOS)('%s: gravar sem mexer, publicar e ler de novo', async (_, cards, texto, esperado) => {
    const s = await subir({ manda, cards, pauta: [] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [texto, 'OBS: a trilha nova'])] as Dia['posicoes'] });
    const antes = await s.montar(D1);
    expect(antes.posicoes[0].demandas.map((d) => d.texto).filter((t) => !t.startsWith('OBS')).sort()).toEqual(texto.includes('REDE') ? [texto] : esperado.map(([nome]) => (texto === nome ? texto : nome)).sort());
    const gravado = await s.gravar(D1, antes);
    expect([gravado.posicoes, (await s.montar(D1)).posicoes]).toEqual([antes.posicoes, antes.posicoes]);
    await s.publicar(D1);
    const certo = naTela(D1, 'Rui Teixeira', esperado);
    expect(s.ler(await s.doDia(D1))).toEqual(certo);
    const primeira = s.publicadas();
    await s.gravar(D1, await s.montar(D1));
    await s.publicar(D1);
    expect(s.publicadas().slice(0, primeira.length)).toEqual(primeira);
    expect(s.ler(await s.doDia(D1))).toEqual(certo);
  });

  it.each([1, 20, 21, 22, 28].flatMap((n) => [[n, 'depois'], [n, 'antes']] as const))('o card de SP escrito %i dias %s da linha sem praça: as duas ficam, e o nome só ganha a praça sem dúvida', async (n, quando) => {
    const [semPraca, outro] = quando === 'depois' ? [D1, mais(D1, n)] : [mais(D1, n), D1];
    const s = await subir({ manda, cards: { SP: F }, pauta: [[outro, 'Elis Furtado', `${F} SP`]] });
    await s.gravar(semPraca, { posicoes: [posicao('a', 'Rui Teixeira', [F])] as Dia['posicoes'] });
    const daElis = [[outro, 'Elis Furtado', `${F} SP`, 'SP']];
    expect(s.ler(await s.doDia(outro))).toEqual(daElis);
    await s.publicar(semPraca);
    expect(s.publicadas()).toEqual([F]);
    const daSemana = async (dia: string) => s.ler((await s.semanaDe(dia)).filter((l) => l.dia === dia));
    for (const ler of [async (dia: string) => s.ler(await s.doDia(dia)), daSemana]) expect([await ler(semPraca), await ler(outro)]).toEqual([[[semPraca, 'Rui Teixeira', `${F} SP`, 'SP']], daElis]);
  });

  it('a mesma claquete sem praça em dois dias: publicar um e depois o outro não tira nenhuma, nem a manda para o Para escalar', async () => {
    const s = await subir({ manda, cards: { SP: F }, pauta: [] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [F])] as Dia['posicoes'] });
    await s.gravar(D2, { posicoes: [posicao('b', 'Elis Furtado', [F])] as Dia['posicoes'] });
    const doRui = [[D1, 'Rui Teixeira', `${F} SP`, 'SP']];
    await s.publicar(D1);
    expect(s.ler(await s.doDia(D1))).toEqual(doRui);
    await s.publicar(D2);
    expect([s.ler(await s.doDia(D1)), s.ler(await s.doDia(D2))]).toEqual([doRui, [[D2, 'Elis Furtado', `${F} SP`, 'SP']]]);
    expect((await s.pedir<{ claquetes: unknown[] }>('/api/pauta/para-escalar')).claquetes).toEqual([]);
  });

  it('a "Feira" e a "Feira SP" no mesmo dia, só com o card de SP: a sem praça fica como está escrita, sem o card', async () => {
    const s = await subir({ manda, cards: { SP: F }, pauta: [] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [F]), posicao('b', 'Elis Furtado', [`${F} SP`])] as Dia['posicoes'] });
    await s.publicar(D1);
    expect(s.publicadas()).toEqual([F, `${F} SP`]);
    expect(s.ler(await s.doDia(D1))).toEqual([[D1, 'Elis Furtado', `${F} SP`, 'SP'], [D1, 'Rui Teixeira', F, '']]);
  });

  it('a linha "REDE" não ganha a praça de outro card, também com uma "PRACAS" no dia', async () => {
    const s = await subir({ manda, cards: { SP: F, RJ: F }, pauta: [] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [`${F} REDE`]), posicao('b', 'Elis Furtado', [`${F} PRACAS`])] as Dia['posicoes'] });
    await s.gravar(D1, await s.montar(D1));
    await s.publicar(D1);
    expect(s.publicadas().sort()).toEqual([`${F} REDE`, `${F} SP`, `RIO ${F}`]);
    expect((await s.doDia(D1)).filter((l) => l.tipo === 'claquete').map((l) => l.editor).sort()).toEqual(['Elis Furtado', 'Elis Furtado', 'Rui Teixeira']);
  });

  it.each([['a "REDE" e a sem praça', `${F} REDE`], ['a mesma escrita duas vezes', F]])('%s no mesmo dia, só com o card de SP: publicar não renomeia, não dobra e não muda nenhuma', async (_, doRui) => {
    const s = await subir({ manda, cards: { SP: F }, pauta: [[D1, 'Rui Teixeira', doRui], [D1, 'Elis Furtado', F]] });
    const antes = s.ler(await s.doDia(D1));
    expect(antes).toEqual([[D1, 'Elis Furtado', `${F} SP`, 'SP'], [D1, 'Rui Teixeira', `${F} SP`, 'SP']]);
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [doRui]), posicao('b', 'Elis Furtado', [F])] as Dia['posicoes'] });
    for (let i = 0; i < 2; i++) {
      await s.publicar(D1);
      expect(s.publicadas().slice(-2)).toEqual([doRui, F]);
      expect(s.ler(await s.doDia(D1))).toEqual(antes);
    }
  });

  it('o card de SP com "RJ" no nome, publicado com o "SP" depois, continua na Pauta', async () => {
    const s = await subir({ manda, cards: [['SP', `${F} RJ`], ['SP', F]], pauta: [] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [`${F} RJ SP`]), posicao('b', 'Elis Furtado', [`${F} SP`])] as Dia['posicoes'] });
    await s.publicar(D1);
    expect(s.ler(await s.doDia(D1))).toEqual([[D1, 'Elis Furtado', `${F} SP`, 'SP'], [D1, 'Rui Teixeira', `${F} RJ SP`, 'SP']]);
  });

  it('dar editor no mesmo dia não dobra a linha, e o desfazer a devolve', async () => {
    const s = await subir({ manda, cards: { SP: F }, pauta: [[D1, 'Rui Teixeira', `${F} SP`]] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [`${F} SP`]), posicao('b', 'Elis Furtado', [])] as Dia['posicoes'] });
    const antes = s.ler(await s.doDia(D1));
    const r = await s.pedir<{ demanda: { id: string }; volta: unknown }>('/api/pauta/escalar', { claquete: `${F} SP`, dia: D1, editor: 'Elis Furtado', de: { dia: D1, editor: 'Rui Teixeira' } });
    expect(s.ler(await s.doDia(D1))).toEqual([[D1, 'Elis Furtado', `${F} SP`, 'SP']]);
    await s.pedir('/api/pauta/escalar/desfazer', { dia: D1, demanda: r.demanda.id, editor: 'Elis Furtado', volta: r.volta });
    expect(s.ler(await s.doDia(D1))).toEqual(antes);
  });
});

describe('com o Teable mandando no dia já publicado', () => {
  it('dar editor à claquete que está sem editor no Teable e na publicação a tira da vaga', async () => {
    const s = await subir({ manda: 'Teable', cards: { G5: F }, pauta: [[D1, '', F]] });
    await s.gravar(D1, { posicoes: [posicao('a', '', [F]), posicao('b', 'Elis Furtado', [])] as Dia['posicoes'] });
    await s.publicar(D1);
    await s.pedir('/api/pauta/escalar', { claquete: F, dia: D1, editor: 'Elis Furtado', de: { dia: D1, editor: '' } });
    expect(s.ler(await s.doDia(D1))).toEqual([[D1, 'Elis Furtado', F, 'G5']]);
  });
});

describe.each<Manda>(['PROMeiro', 'Teable', 'virada'])('de madrugada, com o %s mandando: a tela e o servidor têm o mesmo "hoje"', (manda) => {
  afterEach(() => void vi.useRealTimers());

  it.each([['02:00', D1], ['05:59', D1], ['06:00', D2]])('às %s, cada claquete sem editor aparece num lugar só: no dia que passou ou no Para escalar', async (hora, hojeDaPauta) => {
    const s = await subir({ manda, cards: { G5: F, SP: F }, pauta: [[D1, '', F], [D2, '', `${F} SP`]] });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(`${D2}T${hora}:00-03:00`));
    const hoje = diaDaPautaAgora();
    expect(hoje).toBe(hojeDaPauta);
    // a tela: o que falta de hoje em diante vai na lista de cima; o dia que passou mostra o dele
    const noParaEscalar = async () => semEditorPorDia((await s.pedir<{ comDia: LinhaDaPauta[] }>('/api/pauta/para-escalar')).comDia, hoje, hoje).map((l) => l.dia);
    const noDiaQuePassou = async () => (await Promise.all([D1, D2].map((d) => s.doDia(d)))).flat().filter((l) => l.tipo === 'claquete' && !l.editor && l.dia < hoje).map((l) => l.dia);
    expect([await noParaEscalar(), await noDiaQuePassou()]).toEqual(hojeDaPauta === D1 ? [[D1, D2], []] : [[D2], [D1]]);
    // "Pôr em…" no dia da pauta vale na mesma hora
    await s.gravar(hoje, { posicoes: [posicao('b', 'Elis Furtado', [])] as Dia['posicoes'] });
    const claquete = hoje === D1 ? F : `${F} SP`;
    await s.pedir('/api/pauta/escalar', { claquete, dia: hoje, editor: 'Elis Furtado', de: { dia: hoje, editor: '' } });
    expect(await noParaEscalar()).not.toContain(hoje);
    expect((await s.doDia(hoje)).map((l) => l.editor)).toEqual(['Elis Furtado']);
  });
});

describe('na virada', () => {
  const noTeable = (s: Awaited<ReturnType<typeof subir>>) => s.registros.map((r) => r.fields.claquete).sort();

  it('a linha que ganhou o "SP" ao publicar sai do Teable, e a que ninguém viu no PROMeiro fica', async () => {
    const s = await subir({ manda: 'virada', cards: [['SP', F], ['G5', outra]], pauta: [[D1, 'Rui Teixeira', `${F} (AH)`], [D1, 'Gil Moura', outra]] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [`${F} (AH)`])] as Dia['posicoes'] });
    await s.publicar(D1);
    expect(noTeable(s)).toEqual([`${F} SP (AH)`, outra].sort());
    await s.publicar(D1);
    expect(noTeable(s)).toEqual([`${F} SP (AH)`, outra].sort());
  });

  const outra = F.replace('Azul', 'Verde');
  const semCard = F.replace('Azul', 'Roxa');
  const doRui = (textos: string[]) => ({ posicoes: [posicao('a', 'Rui Teixeira', textos)] as Dia['posicoes'] });

  it('a claquete que a pessoa tirou do dia sai do Teable ao publicar: a do PROMeiro e a que veio do n8n e ela viu', async () => {
    const s = await subir({ manda: 'virada', cards: [['SP', F], ['G5', outra]], pauta: [[D1, 'Gil Moura', outra], [D1, 'Gil Moura', semCard]] });
    await s.gravar(D1, doRui([`${F} SP`, outra]));
    await s.montar(D1);
    await s.publicar(D1);
    expect(noTeable(s)).toEqual([`${F} SP`, outra, semCard].sort());
    await s.gravar(D1, doRui([`${F} SP`]));
    await s.publicar(D1);
    expect(noTeable(s)).toEqual([`${F} SP`, semCard].sort());
  });

  it.each(['o Montar', 'a Pauta do dia', 'a semana'])('a que veio do n8n, vista abrindo %s, sai na primeira publicação sem ela; a sem card fica', async (onde) => {
    const s = await subir({ manda: 'virada', cards: [['SP', F], ['G5', outra]], pauta: [[D1, 'Gil Moura', outra], [D1, 'Gil Moura', semCard], [D1, 'Gil Moura', 'COMUNICAÇÃO']] });
    await (onde === 'o Montar' ? s.montar(D1) : onde === 'a semana' ? s.semanaDe(D1) : s.doDia(D1));
    await s.gravar(D1, doRui([`${F} SP`]));
    await s.publicar(D1);
    expect(noTeable(s)).toEqual([`${F} SP`, semCard, 'COMUNICAÇÃO'].sort());
  });

  it('a que a pessoa levou para outro dia sai do primeiro, publicados os dois, venha do PROMeiro ou do n8n', async () => {
    const s = await subir({ manda: 'virada', cards: [['SP', F], ['G5', outra]], pauta: [[D1, 'Rui Teixeira', outra]] });
    const noDia = () => s.registros.map((r) => `${String(r.fields.data).slice(0, 10)} ${r.fields.claquete}`).sort();
    await s.gravar(D1, doRui([`${F} SP`]));
    await s.gravar(D2, { posicoes: [posicao('b', 'Elis Furtado', [])] as Dia['posicoes'] });
    await s.doDia(D1);
    await s.pedir('/api/pauta/escalar', { claquete: outra, dia: D2, editor: 'Elis Furtado', de: { dia: D1, editor: 'Rui Teixeira' } });
    for (const dia of [D1, D2]) await s.publicar(dia);
    expect(noDia()).toEqual([`${D1} ${F} SP`, `${D2} ${outra}`]);
    await s.pedir('/api/pauta/escalar', { claquete: `${F} SP`, dia: D2, editor: 'Elis Furtado', de: { dia: D1, editor: 'Rui Teixeira' } });
    for (const dia of [D1, D2]) await s.publicar(dia);
    expect(noDia()).toEqual([`${D2} ${F} SP`, `${D2} ${outra}`].sort());
  });

  it('a linha nova do n8n, que chegou depois de a pessoa abrir o dia, fica: ela não a tirou', async () => {
    const s = await subir({ manda: 'virada', cards: [['SP', F], ['G5', outra]], pauta: [[D1, 'Rui Teixeira', `${F} SP`]] });
    const chega = (id: string) => s.registros.push({ ...structuredClone(modelo), id, fields: { ...structuredClone(modelo.fields), claquete: outra } });
    const modelo = structuredClone(s.registros[0]);
    await s.gravar(D1, doRui([`${F} SP`]));
    await s.montar(D1);
    chega('recNova1');
    await s.publicar(D1);
    expect(noTeable(s)).toEqual([`${F} SP`, outra].sort());
    // com o dia já gravado, a Pauta e o Montar não a mostram: abrir de novo não conta como ver
    await s.montar(D1);
    await s.doDia(D1);
    await s.publicar(D1);
    expect(noTeable(s)).toEqual([`${F} SP`, outra].sort());
  });

  it('na dúvida, não apaga: a "Feira" que o Teable tinha com a "Feira SP", e ninguém viu, fica quando só a de SP é publicada', async () => {
    const s = await subir({ manda: 'virada', cards: { SP: F }, pauta: [[D1, 'Rui Teixeira', F], [D1, 'Elis Furtado', `${F} SP`]] });
    await s.gravar(D1, { posicoes: [posicao('b', 'Elis Furtado', [`${F} SP`])] as Dia['posicoes'] });
    for (let i = 0; i < 2; i++) {
      await s.publicar(D1);
      expect(noTeable(s)).toEqual([F, `${F} SP`]);
    }
  });
});

describe('a marca de editada e as etiquetas', () => {
  const marcadas = async (s: Awaited<ReturnType<typeof subir>>) => (await s.doDia(D1)).filter((l) => l.tipo === 'claquete').map((l) => [l.nome ?? l.texto, !!l.editada, (l.etiquetas ?? []).length] as const).sort((a, b) => a[0].length - b[0].length);
  /** Um dia publicado antes de o servidor separar, com a marca e a etiqueta no nome de antes; `daElis`, o que ela tinha. */
  async function publicadoAntes(cards: Partial<Record<Praca, string>>, texto: string, daElis: string[] = []) {
    const s = await subir({ manda: 'PROMeiro', cards, pauta: [] });
    const posicoes = [posicao('a', 'Rui Teixeira', [texto]), ...(daElis.length ? [posicao('b', 'Elis Furtado', daElis)] : [])];
    await s.gravar(D1, { posicoes: posicoes as Dia['posicoes'] });
    await s.publicar(D1);
    s.db.prepare('UPDATE escala_publicacoes SET posicoes = ?').run(JSON.stringify(posicoes.map((p) => ({ ...p, ilha: '', avisos: [] }))));
    s.db.prepare("DELETE FROM escala_demandas WHERE id NOT IN ('a-d0', 'b-d0')").run();
    s.db.prepare("UPDATE escala_demandas SET texto = ? WHERE id = 'a-d0'").run(texto);
    s.db.prepare("INSERT INTO editadas (dia, claquete, estado, por_email, em) VALUES (?, ?, 'editada', 'x', 'x')").run(D1, texto.toUpperCase());
    s.db.prepare("INSERT INTO etiquetas_da_edicao (dia, claquete, etiqueta, por_email, em) VALUES (?, ?, 'aprovado', 'x', 'x')").run(D1, texto.toUpperCase());
    return s;
  }

  it('as da "PRACAS" valem nas duas linhas; desmarcar uma não mexe na outra, e publicar de novo as guarda', async () => {
    const s = await publicadoAntes({ G5: F, SP: F }, `${F} PRACAS`);
    expect(await marcadas(s)).toEqual([[F, true, 1], [`${F} SP`, true, 1]]);
    await s.pedir('/api/pauta/editada', { dia: D1, claquete: `${F} SP`, estado: 'entrada' });
    expect(await marcadas(s)).toEqual([[F, true, 1], [`${F} SP`, false, 1]]);
    await s.publicar(D1);
    expect(await marcadas(s)).toEqual([[F, true, 1], [`${F} SP`, false, 1]]);
  });

  it('a da "PRACAS" não passa à "SP" escrita à parte, lendo, desmarcando e publicando', async () => {
    const s = await publicadoAntes({ G5: F, SP: F }, `${F} PRACAS`, [`${F} SP`]);
    const certo = [[F, true, 1], [`${F} SP`, false, 0]];
    expect(await marcadas(s)).toEqual(certo);
    await s.pedir('/api/pauta/editada', { dia: D1, claquete: `${F} SP`, estado: 'entrada' });
    expect(await marcadas(s)).toEqual(certo);
    await s.publicar(D1);
    expect(await marcadas(s)).toEqual(certo);
    await s.pedir('/api/pauta/editada', { dia: D1, claquete: F, estado: 'entrada' });
    expect(await marcadas(s)).toEqual([[F, false, 1], [`${F} SP`, false, 0]]);
  });

  it('a da "Feira" sem card não passa à "Feira SP" do mesmo dia', async () => {
    const s = await publicadoAntes({ SP: F }, F, [`${F} SP`]);
    const certo = [[F, true, 1], [`${F} SP`, false, 0]];
    expect(await marcadas(s)).toEqual(certo);
    await s.publicar(D1);
    expect(await marcadas(s)).toEqual(certo);
  });

  it('só com o card de SP, gravar o recado no Montar e publicar não perdem as da linha sem praça', async () => {
    const s = await publicadoAntes({ SP: F }, F);
    const certo = [[`${F} SP`, true, 1]];
    expect(await marcadas(s)).toEqual(certo);
    await s.gravar(D1, { ...(await s.montar(D1)), recado: 'Reunião às 10h' });
    expect(await marcadas(s)).toEqual(certo);
    await s.publicar(D1);
    expect(await marcadas(s)).toEqual(certo);
    await s.pedir(`/api/montar-pauta/desfazer?dia=${D1}`, {});
    expect(await marcadas(s)).toEqual(certo);
    await s.pedir('/api/pauta/editada', { dia: D1, claquete: F, estado: 'entrada' });
    expect(await marcadas(s)).toEqual([[`${F} SP`, false, 1]]);
  });
});

describe('a "PRACAS" com as claquetes também escritas à parte', () => {
  it('a info dela passa às que estão à parte, sem repetir a igual, e fica gravada', async () => {
    const s = await subir({ manda: 'PROMeiro', cards: { G5: F, SP: F }, pauta: [] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [`${F} PRACAS`, 'OBS: a trilha nova']), posicao('b', 'Elis Furtado', [F, 'OBS: a trilha nova', `${F} SP`, 'OBS: versão curta'])] as Dia['posicoes'] });
    const certo = [[], [F, 'OBS: a trilha nova', `${F} SP`, 'OBS: versão curta', 'OBS: a trilha nova']];
    const textos = (d: Dia) => d.posicoes.map((p) => p.demandas.map((x) => x.texto));
    const lido = await s.montar(D1);
    expect(textos(lido)).toEqual(certo);
    expect(textos(await s.gravar(D1, lido))).toEqual(certo);
    expect(textos(await s.montar(D1))).toEqual(certo);
  });

  it('em "Para distribuir", com a mesma claquete na lista ou numa posição, cada card aparece uma vez', async () => {
    const s = await subir({ manda: 'PROMeiro', cards: { G5: F, SP: F }, pauta: [] });
    await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [])] as Dia['posicoes'] });
    await s.pedir(`/api/montar-pauta/para-distribuir?dia=${D1}`, { texto: `${F} PRACAS\n${F}` });
    const lista = async () => (await s.montar(D1)).paraDistribuir.map((d) => d.texto).sort();
    expect(await lista()).toEqual([F, `${F} SP`]);
    const [aSP] = (await s.montar(D1)).paraDistribuir.filter((d) => d.texto.endsWith('SP'));
    await s.pedir(`/api/montar-pauta/levar?dia=${D1}`, { id: aSP.id, posicao: 'a' });
    expect(await lista()).toEqual([F]);
    await s.pedir(`/api/montar-pauta/para-distribuir?dia=${D1}`, { texto: `${F} PRACAS` });
    expect(await lista()).toEqual([F]);
  });
});

it('sem o Teable, a claquete da carga inicial que quem monta tirou do dia publicado volta ao "para escalar"', async () => {
  const s = await subir({ manda: 'PROMeiro', cards: { SP: F }, pauta: [[D1, 'Rui Teixeira', `${F} SP`]] });
  const paraEscalar = async () => (await s.pedir<{ claquetes: { claquete: string }[] }>('/api/pauta/para-escalar')).claquetes.map((c) => c.claquete);
  await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [`${F} SP`])] as Dia['posicoes'] });
  await s.publicar(D1);
  expect(await paraEscalar()).toEqual([]);
  await s.gravar(D1, { posicoes: [posicao('a', 'Rui Teixeira', [])] as Dia['posicoes'] });
  await s.publicar(D1);
  expect(s.ler(await s.doDia(D1))).toEqual([]);
  expect(await paraEscalar()).toEqual([`${F} SP`]);
});
