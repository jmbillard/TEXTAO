// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes } from '../servidor/producoes.mjs';
// @ts-expect-error módulo JS sem tipos
import { nivelDaArte } from '../servidor/marcas-das-artes.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarChecklistDoCard } from '../servidor/checklist-do-card.mjs';

/* #255: a leitura do checklist do card com as Produções de verdade (SQLite em memória) e o Trello de mentira: a
   primeira leitura, a seguinte (só o que mudou no Trello), a marca do Padeiro que o Trello não tem e o conflito (vale a
   ação mais recente, pela hora da ação no Trello). */

type Item = { id: string; nome: string; feito: boolean };
const CARD = 'c0ffee000000000000000255';

const P = (...partes: (string | [string, string])[]) => ({
  type: 'paragraph',
  content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x[0], marks: [{ type: 'arte', attrs: { id: x[1], subtipo: '' } }] })),
});
const docCom = (...ps: ReturnType<typeof P>[]) => ({ type: 'doc', content: ps });

function montado(itens: Item[], doPedido = ['ON SECADA', 'MARINA ELALI']) {
  const db = abrirBanco(':memory:');
  const producoes = criarProducoes(db);
  const id = producoes.criarDoPedido({ claquete: 'Encontro 30/11', praca: 'RJ', artes: doPedido, cardId: CARD, classificacao: 'arte-nova', quem: { email: 'ana@empresa.com', nome: 'Ana' } });
  const posicoes = new Map<string, number>();
  const lugar = (i: Item) => posicoes.get(i.id) ?? (estado.itens.indexOf(i) + 1) * 1000;
  const estado = { itens, acoes: [] as { date: string; data: { checkItem: { id: string } } }[], lidas: 0, escritas: [] as string[] };
  const trello = {
    config: { chave: 'k', token: 't' },
    renomearItemDoCard: async (_card: string, item: string, nome: string) => {
      estado.escritas.push(`renomeou ${item} para ${nome}`);
      estado.itens.find((i) => i.id === item)!.nome = nome;
    },
    apagarItemDoCard: async (_lista: string, item: string) => {
      estado.escritas.push(`apagou ${item}`);
      estado.itens = estado.itens.filter((i) => i.id !== item);
    },
    incluirItemNoCard: async (_card: string, _lista: string | null, nome: string) => {
      estado.escritas.push(`incluiu ${nome}`);
      // o id que nenhum item teve (o apagado não deixa o número livre)
      const novo = `i${estado.itens.length + 1 + estado.escritas.filter((e) => e.startsWith('apagou')).length}`;
      estado.itens.push({ id: novo, nome, feito: false });
      return { lista: 'l', id: novo };
    },
    itensDoCard: async () => {
      estado.lidas++;
      return estado.itens.map((i) => ({ lista: 'l', ...i, pos: lugar(i) })).sort((a, b) => a.pos - b.pos);
    },
    // o lugar do item no checklist: o que ninguém posicionou fica na ordem em que entrou
    posicionarItemDoCard: async (_card: string, item: string, pos: number) => {
      estado.escritas.push(`posicionou ${item}`);
      posicoes.set(item, pos);
    },
    ler: async () => estado.acoes,
  };
  let agora = new Date('2026-11-29T10:00:00.000Z');
  const checklist = criarChecklistDoCard({ producoes, trello: () => trello, relogio: () => agora });
  const andar = (iso: string) => (agora = new Date(iso));
  const artes = () => producoes.naJanela(id).artes.map((a: { nome: string; feita: boolean }) => [a.nome, a.feita]);
  /** Liga um roteiro à Produção, com o texto dado, ou troca o texto dele. */
  const texto = (doc: ReturnType<typeof docCom>) => {
    const em = agora.toISOString();
    db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES ('rot1', 'r@empresa.com', 'R', ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET doc = excluded.doc").run(JSON.stringify({ claquete: 'Encontro 30/11' }), JSON.stringify(doc), em, em);
    db.prepare("UPDATE producoes SET roteiro_id = 'rot1' WHERE id = ?").run(id);
  };
  const noTrello = async () => (await trello.itensDoCard()).map((i) => i.nome);
  return { producoes, id, estado, checklist, andar, artes, texto, noTrello };
}

describe('o checklist do card nas Produções (#255)', () => {
  it('a primeira leitura traz o nome e as marcas; a releitura da produção da arte não desfaz o nome', async () => {
    const { checklist, id, artes, producoes } = montado([
      { id: 'i1', nome: 'JON SECADA', feito: true },
      { id: 'i2', nome: 'MARINA ELALI', feito: true },
    ]);
    expect(await checklist.sincronizar(id)).toBe(3);
    expect(artes()).toEqual([
      ['JON SECADA', true],
      ['MARINA ELALI', true],
    ]);
    const tempo = producoes.linhaDoTempo({ producao: id }).eventos.filter((e: { origem?: string }) => e.origem === 'Trello');
    expect(tempo.map((e: { tipo: string; antes: string | null; depois: string | null; quem: string }) => [e.tipo, e.antes, e.depois, e.quem])).toEqual([
      ['arte-renomeada', 'ON SECADA', 'JON SECADA', 'Trello'],
      ['arte-marcada', null, 'JON SECADA', 'Trello'],
      ['arte-marcada', null, 'MARINA ELALI', 'Trello'],
    ]);
  });

  it('abrir de novo logo depois não lê o Trello outra vez; a releitura periódica lê', async () => {
    const { checklist, id, estado, andar } = montado([{ id: 'i1', nome: 'ON SECADA', feito: false }]);
    await checklist.sincronizar(id);
    await checklist.sincronizar(id);
    expect(estado.lidas).toBe(1);
    andar('2026-11-29T10:01:00.000Z');
    await checklist.sincronizar(id);
    expect(estado.lidas).toBe(2);
    expect(await checklist.releitura()).toEqual({ lidas: 1, mudancas: 0 });
    expect(estado.lidas).toBe(3);
  });

  it('a seguinte só traz o que mudou no Trello: a marca do Padeiro, que o Trello não tem, fica', async () => {
    const { checklist, id, producoes, estado, andar, artes } = montado([
      { id: 'i1', nome: 'ON SECADA', feito: false },
      { id: 'i2', nome: 'MARINA ELALI', feito: false },
    ]);
    await checklist.sincronizar(id);
    producoes.arteDoPadeiro(id, 'MARINA ELALI', true, { id: 'k', nome: 'Duda' }, '2026-11-29T10:05:00.000Z');
    estado.itens = [
      { id: 'i1', nome: 'JON SECADA', feito: true },
      { id: 'i2', nome: 'MARINA ELALI', feito: false },
    ];
    andar('2026-11-29T10:10:00.000Z');
    await checklist.sincronizar(id);
    expect(artes()).toEqual([
      ['JON SECADA', true],
      ['MARINA ELALI', true],
    ]);
  });

  it('vários itens novos seguidos no Trello (#499), com o roteiro ligado: a leitura forçada do aviso traz todos para as artes do card', async () => {
    const { checklist, id, estado, andar, artes, texto } = montado(
      [
        { id: 'i1', nome: 'ON SECADA', feito: false },
        { id: 'i2', nome: 'MARINA ELALI', feito: false },
      ],
      ['ON SECADA', 'MARINA ELALI'],
    );
    texto(docCom(P(['ON SECADA', 'a1']), P(['MARINA ELALI', 'a2'])));
    await checklist.sincronizar(id);
    await checklist.sincronizar(id);
    // alguém adiciona quatro itens direto no Trello, e o aviso de cada um pede a leitura do card (forçada)
    estado.itens.push({ id: 'n1', nome: 'LETTERING', feito: false }, { id: 'n2', nome: 'TÍTULO', feito: false }, { id: 'n3', nome: 'CHAMADA', feito: true }, { id: 'n4', nome: 'ENCERRAMENTO', feito: false });
    andar('2026-11-29T10:00:05.000Z');
    expect(await checklist.sincronizar(id, { forcar: true, acoes: [] })).toBeGreaterThan(0);
    expect(artes()).toEqual([
      ['ON SECADA', false],
      ['MARINA ELALI', false],
      ['LETTERING', false],
      ['TÍTULO', false],
      ['CHAMADA', true],
      ['ENCERRAMENTO', false],
    ]);
  });

  it('os dois lados mudaram a mesma arte: vale a ação mais recente, pela hora da ação no Trello', async () => {
    const { checklist, id, producoes, estado, andar, artes } = montado([
      { id: 'i1', nome: 'ON SECADA', feito: false },
      { id: 'i2', nome: 'MARINA ELALI', feito: true },
    ]);
    await checklist.sincronizar(id);
    // no Trello, desmarcada às 10:02; no Padeiro, marcada de novo às 10:05: fica marcada
    producoes.arteDoPadeiro(id, 'MARINA ELALI', false, { id: 'k', nome: 'Duda' }, '2026-11-29T10:01:00.000Z');
    producoes.arteDoPadeiro(id, 'MARINA ELALI', true, { id: 'k', nome: 'Duda' }, '2026-11-29T10:05:00.000Z');
    estado.itens = [
      { id: 'i1', nome: 'ON SECADA', feito: false },
      { id: 'i2', nome: 'MARINA ELALI', feito: false },
    ];
    estado.acoes = [{ date: '2026-11-29T10:02:00.000Z', data: { checkItem: { id: 'i2' } } }];
    andar('2026-11-29T10:10:00.000Z');
    await checklist.sincronizar(id);
    expect(artes()).toEqual([
      ['ON SECADA', false],
      ['MARINA ELALI', true],
    ]);
    // e o contrário: marcada no Trello depois da desmarcada no Padeiro
    producoes.arteDoPadeiro(id, 'ON SECADA', true, { id: 'k', nome: 'Duda' }, '2026-11-29T10:11:00.000Z');
    producoes.arteDoPadeiro(id, 'ON SECADA', false, { id: 'k', nome: 'Duda' }, '2026-11-29T10:12:00.000Z');
    estado.itens = [
      { id: 'i1', nome: 'ON SECADA', feito: true },
      { id: 'i2', nome: 'MARINA ELALI', feito: false },
    ];
    estado.acoes = [{ date: '2026-11-29T10:14:00.000Z', data: { checkItem: { id: 'i1' } } }];
    andar('2026-11-29T10:20:00.000Z');
    await checklist.sincronizar(id);
    expect(artes()).toEqual([
      ['ON SECADA', true],
      ['MARINA ELALI', true],
    ]);
  });

  it('o Trello fora não muda nada e não guarda o visto', async () => {
    const { checklist, id, producoes } = montado([]);
    const fora = criarChecklistDoCard({ producoes, trello: () => ({ config: { chave: 'k', token: 't' }, itensDoCard: async () => Promise.reject(new Error('fora')) }) });
    expect(await fora.sincronizar(id)).toBeNull();
    expect(await checklist.sincronizar(id)).toBe(0);
    expect(producoes.checklistVisto(id)).toBeNull();
  });
});

describe('o texto do roteiro mudado depois do envio (#255)', () => {
  it('a arte mudada no texto (intocada no card) é renomeada no card e no Trello; a nova entra; a que saiu sem ser feita some (#487)', async () => {
    const { checklist, id, producoes, estado, andar, artes, texto } = montado([
      { id: 'i1', nome: 'ON SECADA', feito: true },
      { id: 'i2', nome: 'MARINA ELALI', feito: false },
    ]);
    texto(docCom(P('E AQUI NO PALCO, J', ['ON SECADA', 'a1'], ' E ', ['MARINA ELALI', 'a2'])));
    await checklist.sincronizar(id);
    expect(artes()).toEqual([
      ['ON SECADA', true],
      ['MARINA ELALI', false],
    ]);
    // a revisão corrige a arte, apaga a outra e sublinha uma nova
    texto(docCom(P('E AQUI NO PALCO, ', ['JON SECADA', 'a1'], ' E ', ['O CORAL', 'a3'])));
    // logo depois (o Trello não é lido de novo; o texto, sim)
    await checklist.sincronizar(id);
    // #487 (ADR 0014, regra 3): a que saiu do roteiro sem ser feita some do card e do checklist do Trello
    expect(estado.escritas).toEqual(['renomeou i1 para JON SECADA', 'incluiu O CORAL', 'apagou i2']);
    expect(artes()).toEqual([
      ['JON SECADA', true],
      ['O CORAL', false],
    ]);
    expect('foraDoTexto' in producoes).toBe(false);
    // a equipe corrige no Trello o nome que o texto deu, e marca: a leitura acha a arte pelo nome novo
    estado.itens.find((i) => i.nome === 'JON SECADA')!.nome = 'JON SECADA E BANDA';
    estado.itens.find((i) => i.nome === 'O CORAL')!.feito = true;
    andar('2026-11-29T10:20:00.000Z');
    await checklist.sincronizar(id);
    expect(artes()).toEqual([
      ['JON SECADA E BANDA', true],
      ['O CORAL', true],
    ]);
    // ler de novo não repete nada (nem o Trello, que já está assim, volta como mudança)
    andar('2026-11-29T10:30:00.000Z');
    await checklist.sincronizar(id);
    expect(estado.escritas).toHaveLength(3);
    expect(artes()).toHaveLength(2);
  });

  it('a primeira leitura só guarda as artes do texto: o nome corrigido no Trello não volta para o do texto', async () => {
    const { checklist, id, artes, texto, estado } = montado([
      { id: 'i1', nome: 'JON SECADA', feito: true },
      { id: 'i2', nome: 'MARINA ELALI', feito: true },
    ]);
    texto(docCom(P('E AQUI NO PALCO, J', ['ON SECADA', 'a1'], ' E ', ['MARINA ELALI', 'a2'])));
    await checklist.sincronizar(id);
    expect(estado.escritas).toEqual([]);
    expect(artes()).toEqual([
      ['JON SECADA', true],
      ['MARINA ELALI', true],
    ]);
  });

  it('#343: a regra do endereço inteiro não muda sozinha o card já enviado; a edição seguinte do texto segue valendo', async () => {
    const { checklist, id, producoes, artes, texto, estado, andar } = montado([
      { id: 'i1', nome: 'CONSULTE O REGULAMENTO EM EXEMPLO.COM', feito: false },
      { id: 'i2', nome: 'BBB', feito: true },
      { id: 'i3', nome: 'É VOCÊ NO BBB!', feito: false },
    ], ['CONSULTE O REGULAMENTO EM EXEMPLO.COM', 'BBB', 'É VOCÊ NO BBB!']);
    const doc = (fim: string) => docCom(P(['CONSULTE O REGULAMENTO EM EXEMPLO.COM', 'a1'], '/', ['BBB', 'a2']), P('OLHO NA TELA ', [fim, 'a3']));
    texto(doc('É VOCÊ NO BBB!'));
    // a última leitura foi antes da regra: as duas marcas eram duas artes
    producoes.mudancaDeArte(id, { deOnde: 'roteiro' }, { textoVisto: ['CONSULTE O REGULAMENTO EM EXEMPLO.COM', 'BBB', 'É VOCÊ NO BBB!'] });
    await checklist.sincronizar(id);
    expect(estado.escritas).toEqual([]);
    expect(artes().slice(0, 2)).toEqual([
      ['CONSULTE O REGULAMENTO EM EXEMPLO.COM', false],
      ['BBB', true],
    ]);
    // a revisão muda outra arte depois: só ela vai ao card
    texto(doc('É VOCÊ NO BBB 27!'));
    andar('2026-11-29T10:20:00.000Z');
    await checklist.sincronizar(id);
    expect(estado.escritas).toEqual(['renomeou i3 para É VOCÊ NO BBB 27!']);
    expect(artes().slice(0, 2)).toEqual([
      ['CONSULTE O REGULAMENTO EM EXEMPLO.COM', false],
      ['BBB', true],
    ]);
  });
  it('#345: acertar a pontuação de uma marca leva o nome limpo ao card e ao Trello, como acerto do texto', async () => {
    const { checklist, id, producoes, artes, texto, estado, andar } = montado([
      { id: 'i1', nome: '. 1 VAGA NO REALITY 27', feito: false },
      { id: 'i2', nome: 'PAREDAO', feito: true },
    ], ['. 1 VAGA NO REALITY 27', 'PAREDAO']);
    texto(docCom(P('SÓ RESTA', ['. 1 VAGA NO REALITY 27', 'a1']), P(['PAREDAO', 'a2'])));
    await checklist.sincronizar(id);
    expect(estado.escritas).toEqual([]);
    // a revisão acerta a marca: o ponto fica fora dela
    texto(docCom(P('SÓ RESTA. ', ['1 VAGA NO REALITY 27', 'a1']), P(['PAREDAO', 'a2'])));
    andar('2026-11-29T10:20:00.000Z');
    await checklist.sincronizar(id);
    expect(estado.escritas).toEqual(['renomeou i1 para 1 VAGA NO REALITY 27']);
    expect(artes()).toEqual([
      ['1 VAGA NO REALITY 27', false],
      ['PAREDAO', true],
    ]);
    const acerto = producoes.linhaDoTempo({ producao: id }).eventos.find((e: { tipo: string }) => e.tipo === 'arte-renomeada');
    expect([acerto.antes, acerto.depois, acerto.tipoDaMudanca]).toEqual(['. 1 VAGA NO REALITY 27', '1 VAGA NO REALITY 27', 'acerto']);
    // ler de novo não repete
    andar('2026-11-29T10:30:00.000Z');
    await checklist.sincronizar(id);
    expect(estado.escritas).toHaveLength(1);
  });  it('#367: o acerto de acento e o de caixa vão ao card e ao Trello, como acerto do texto (sem alteração)', async () => {
    const { checklist, id, producoes, artes, texto, estado, andar } = montado([
      { id: 'i1', nome: 'AMANHA NO REALITY', feito: false },
      { id: 'i2', nome: 'Paredao', feito: true },
    ], ['AMANHA NO REALITY', 'Paredao']);
    texto(docCom(P('SÓ RESTA ', ['AMANHA NO REALITY', 'a1']), P(['Paredao', 'a2'])));
    await checklist.sincronizar(id);
    expect(estado.escritas).toEqual([]);
    // a revisão acerta o acento de uma e a caixa da outra
    texto(docCom(P('SÓ RESTA ', ['AMANHÃ NO REALITY', 'a1']), P(['PAREDAO', 'a2'])));
    andar('2026-11-29T10:20:00.000Z');
    await checklist.sincronizar(id);
    expect(estado.escritas).toEqual(['renomeou i1 para AMANHÃ NO REALITY', 'renomeou i2 para PAREDAO']);
    expect(artes()).toEqual([
      ['AMANHÃ NO REALITY', false],
      ['PAREDAO', true],
    ]);
    const eventos = producoes.linhaDoTempo({ producao: id }).eventos.filter((e: { tipo: string }) => e.tipo === 'arte-renomeada');
    expect(eventos.map((e: { antes: string; depois: string; tipoDaMudanca: string }) => [e.antes, e.depois, e.tipoDaMudanca])).toEqual([
      ['AMANHA NO REALITY', 'AMANHÃ NO REALITY', 'acerto'],
      ['Paredao', 'PAREDAO', 'acerto'],
    ]);
    // nada conta como alteração (as alterações do card ficam como estavam)
    expect(producoes.uma(id).artes.some((a: string) => /altera/i.test(a))).toBe(false);
    andar('2026-11-29T10:30:00.000Z');
    await checklist.sincronizar(id);
    expect(estado.escritas).toHaveLength(2);
  });
  it('#369: ler de novo um roteiro com o endereço espalhado nas versões não muda o card; a mudança de verdade, sim', async () => {
    const { checklist, id, producoes, artes, texto, estado, andar } = montado([
      { id: 'i1', nome: 'VEJA EM EXEMPLO.COM/BBB AMANHÃ', feito: false },
      { id: 'i2', nome: 'HOJE', feito: true },
      { id: 'i3', nome: 'PAREDAO', feito: false },
    ], ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO']);
    const versao = (t: string, id: string) => ({ type: 'text', text: t, marks: [{ type: 'arte', attrs: { id, subtipo: '', grupo: 'g1' } }] });
    const doc = (fim: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: ' }, versao('VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'a1'), { type: 'text', text: '/' }, versao('HOJE', 'a2')] }, P('E O ', [fim, 'a3'])] });
    texto(doc('PAREDAO'));
    // a última leitura foi antes do #367: a versão sem o endereço
    producoes.mudancaDeArte(id, { deOnde: 'roteiro' }, { textoVisto: ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO'] });
    await checklist.sincronizar(id);
    // #371 (o ajuste do #369 aprovado): o card que ficou só com a versão recebe o nome inteiro já na leitura, como acerto;
    // nada mais muda
    expect(estado.escritas).toEqual(['renomeou i2 para VEJA EM EXEMPLO.COM/BBB HOJE']);
    expect(artes().map((a: unknown[]) => a[0])).toEqual(['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'VEJA EM EXEMPLO.COM/BBB HOJE', 'PAREDAO']);
    // a mesma leitura com uma mudança de verdade: só ela vai ao card
    producoes.mudancaDeArte(id, { deOnde: 'roteiro' }, { textoVisto: ['VEJA EM EXEMPLO.COM/BBB AMANHÃ', 'HOJE', 'PAREDAO'] });
    texto(doc('PAREDAO AO VIVO'));
    andar('2026-11-29T10:20:00.000Z');
    await checklist.sincronizar(id);
    expect(estado.escritas).toEqual(['renomeou i2 para VEJA EM EXEMPLO.COM/BBB HOJE', 'renomeou i3 para PAREDAO AO VIVO']);
  });
});

describe('a ação do aviso direto nas artes (#499)', () => {
  const doItem = (type: string, checkItem: { id: string; name: string; state: string }, date = '2026-11-29T10:00:03.000Z') => ({ id: `a-${checkItem.id}-${type}`, type, date, idMemberCreator: 'm1', memberCreator: { id: 'm1', fullName: 'Designer Um' }, data: { checkItem, checklist: { id: 'l' }, card: { id: CARD } } });

  it('o item novo entra nas artes na hora, sem ler o Trello, com a hora e o membro da ação', async () => {
    const { checklist, id, estado, artes, producoes } = montado([
      { id: 'i1', nome: 'ON SECADA', feito: false },
      { id: 'i2', nome: 'MARINA ELALI', feito: false },
    ]);
    await checklist.sincronizar(id);
    const lidas = estado.lidas;
    const feito = await checklist.pelasAcoes(id, [doItem('createCheckItem', { id: 'n1', name: 'LETTERING', state: 'incomplete' }), doItem('createCheckItem', { id: 'n2', name: 'TÍTULO', state: 'complete' })]);
    expect(feito.n).toBeGreaterThan(0);
    expect(estado.lidas).toBe(lidas);
    expect(artes()).toEqual([
      ['ON SECADA', false],
      ['MARINA ELALI', false],
      ['LETTERING', false],
      ['TÍTULO', true],
    ]);
    const incluida = producoes.linhaDoTempo({ producao: id }).eventos.find((e: { tipo: string; depois: string | null }) => e.tipo === 'arte-incluida' && e.depois === 'LETTERING');
    expect(incluida).toMatchObject({ quem: 'Designer Um', quando: '2026-11-29T10:00:03.000Z' });
    await feito.depois();
  });

  it('a leitura do card que ainda não mostra a ação é velha e não desfaz; a que mostra confere; a segunda conferência vale', async () => {
    const { checklist, id, estado, artes, andar } = montado([{ id: 'i1', nome: 'ON SECADA', feito: false }], ['ON SECADA']);
    await checklist.sincronizar(id);
    await checklist.pelasAcoes(id, [doItem('createCheckItem', { id: 'n1', name: 'LETTERING', state: 'incomplete' })]);
    // o Trello ainda não tem o item (a leitura velha): nada muda
    andar('2026-11-29T10:00:05.000Z');
    expect(await checklist.sincronizar(id, { forcar: true })).toBe('velha');
    expect(artes()).toEqual([
      ['ON SECADA', false],
      ['LETTERING', false],
    ]);
    // agora tem: confere, sem mudança nenhuma
    estado.itens.push({ id: 'n1', nome: 'LETTERING', feito: false });
    expect(await checklist.sincronizar(id, { forcar: true })).toBe(0);
    // conferida, a leitura seguinte vale como sempre (o item apagado no Trello sai)
    estado.itens = estado.itens.filter((i) => i.id !== 'n1');
    expect(await checklist.sincronizar(id, { forcar: true })).toBe(1);
    expect(artes()).toEqual([['ON SECADA', false]]);
  });

  it('a segunda conferência (aceitarVelha) vale o Trello de agora', async () => {
    const { checklist, id, artes, andar } = montado([{ id: 'i1', nome: 'ON SECADA', feito: false }], ['ON SECADA']);
    await checklist.sincronizar(id);
    await checklist.pelasAcoes(id, [doItem('createCheckItem', { id: 'n1', name: 'LETTERING', state: 'incomplete' })]);
    andar('2026-11-29T10:00:08.000Z');
    expect(await checklist.sincronizar(id, { forcar: true, aceitarVelha: true })).toBe(1);
    expect(artes()).toEqual([['ON SECADA', false]]);
  });

  it('o renomeado e o apagado; o item que veio do roteiro (o PROMeiro já tem a arte) não vira outra', async () => {
    const { checklist, id, artes } = montado([
      { id: 'i1', nome: 'ON SECADA', feito: false },
      { id: 'i2', nome: 'MARINA ELALI', feito: false },
    ]);
    await checklist.sincronizar(id);
    await checklist.pelasAcoes(id, [doItem('updateCheckItem', { id: 'i1', name: 'JON SECADA', state: 'incomplete' }), doItem('deleteCheckItem', { id: 'i2', name: 'MARINA ELALI', state: 'incomplete' }, '2026-11-29T10:00:04.000Z')]);
    expect(artes()).toEqual([['JON SECADA', false]]);
    // o eco do que o PROMeiro já pôs (a arte já está no card com esse nome): nada muda
    expect((await checklist.pelasAcoes(id, [doItem('createCheckItem', { id: 'n9', name: 'JON SECADA', state: 'incomplete' })])).n).toBe(0);
    expect(artes()).toEqual([['JON SECADA', false]]);
  });

  it('sem o visto (o card nunca lido) ou com a ação que não basta, fica para a leitura do card (null)', async () => {
    const { checklist, id } = montado([{ id: 'i1', nome: 'ON SECADA', feito: false }], ['ON SECADA']);
    expect(await checklist.pelasAcoes(id, [doItem('createCheckItem', { id: 'n1', name: 'LETTERING', state: 'incomplete' })])).toBeNull();
    await checklist.sincronizar(id);
    expect(await checklist.pelasAcoes(id, [doItem('updateCheckItem', { id: 'x1', name: 'OUTRO', state: 'incomplete' })])).toBeNull();
  });
});

describe('a arte dividida no texto (o "Dividir em N" da marca)', () => {
  it('a de origem sai do card e do checklist, e os pedaços ficam no lugar dela, no card e no Trello', async () => {
    const DATAS = 'SABADO/ DOMINGO/ AMANHA/ HOJE';
    const { checklist, id, estado, artes, texto, noTrello } = montado(
      [
        { id: 'i1', nome: 'ABRE O ANO', feito: false },
        { id: 'i2', nome: DATAS, feito: false },
        { id: 'i3', nome: 'FESTA DA VIRADA', feito: false },
      ],
      ['ABRE O ANO', DATAS, 'FESTA DA VIRADA'],
    );
    texto(docCom(P(['ABRE O ANO', 'a1']), P('NA TELA, ', [DATAS, 'a2']), P(['FESTA DA VIRADA', 'a3'])));
    await checklist.sincronizar(id);
    // o "Dividir em 4": as quatro marcas no lugar da de origem
    texto(docCom(P(['ABRE O ANO', 'a1']), P('NA TELA, ', ['SABADO', 'b1'], '/ ', ['DOMINGO', 'b2'], '/ ', ['AMANHA', 'b3'], '/ ', ['HOJE', 'b4']), P(['FESTA DA VIRADA', 'a3'])));
    await checklist.sincronizar(id);
    const depois = ['ABRE O ANO', 'SABADO', 'DOMINGO', 'AMANHA', 'HOJE', 'FESTA DA VIRADA'];
    expect(artes().map(([nome]: [string]) => nome)).toEqual(depois);
    expect(await noTrello()).toEqual(depois);
    expect(estado.escritas).toContain('apagou i2');
    // o desfazer do dividir no texto: a de origem volta, no lugar dos pedaços
    texto(docCom(P(['ABRE O ANO', 'a1']), P('NA TELA, ', [DATAS, 'a2']), P(['FESTA DA VIRADA', 'a3'])));
    await checklist.sincronizar(id);
    expect(artes().map(([nome]: [string]) => nome)).toEqual(['ABRE O ANO', DATAS, 'FESTA DA VIRADA']);
    expect(await noTrello()).toEqual(['ABRE O ANO', DATAS, 'FESTA DA VIRADA']);
  });
});

describe('a arte que recebe o nome de uma apagada', () => {
  const TRES = ['HOJE', 'VINHETA', 'DOMINGO'];
  const iniciais = () => TRES.map((nome, i) => ({ id: `i${i + 1}`, nome, feito: false }));
  const nomes = (artes: () => [string, boolean][]) => artes().map(([nome]) => nome);
  /** HOJE feita e apagada na lista, no PROMeiro e no Trello. */
  async function semHoje() {
    const m = montado(iniciais(), TRES);
    await m.checklist.sincronizar(m.id);
    const naLista = (mudanca: Record<string, unknown>) => m.producoes.mudancaDeArte(m.id, { deOnde: 'lista', quem: { email: 'ana@empresa.com', nome: 'Ana' }, ...mudanca });
    m.producoes.arteDoPadeiro(m.id, 'HOJE', true, { id: 'k', nome: 'Duda' }, '2026-11-29T10:00:10.000Z');
    naLista({ quando: '2026-11-29T10:01:00.000Z', apagar: ['HOJE'] });
    m.estado.itens = m.estado.itens.filter((i) => i.nome !== 'HOJE');
    m.andar('2026-11-29T10:02:00.000Z');
    await m.checklist.sincronizar(m.id);
    expect(nomes(m.artes)).toEqual(['VINHETA', 'DOMINGO']);
    m.andar('2026-11-29T10:05:00.000Z');
    return { ...m, naLista };
  }

  it('renomeada no Trello: fica no card, uma vez e sem a marca de feita da apagada', async () => {
    const { checklist, id, estado, artes } = await semHoje();
    estado.itens.find((i) => i.nome === 'VINHETA')!.nome = 'HOJE';
    await checklist.sincronizar(id);
    expect(artes()).toEqual([
      ['HOJE', false],
      ['DOMINGO', false],
    ]);
  });

  it('renomeada pela versão nova do roteiro: fica no card e no Trello', async () => {
    const tres = ['CHAMADA NOVA', 'CHAMADA', 'DOMINGO'];
    const { checklist, id, artes, texto, noTrello, producoes, estado } = montado(
      tres.map((nome, i) => ({ id: `i${i + 1}`, nome, feito: false })),
      tres,
    );
    texto(docCom(P(['CHAMADA NOVA', 'a1']), P(['CHAMADA', 'a2']), P(['DOMINGO', 'a3'])));
    await checklist.sincronizar(id);
    producoes.mudancaDeArte(id, { deOnde: 'lista', quando: '2026-11-29T10:01:00.000Z', apagar: ['CHAMADA NOVA'] });
    estado.itens = estado.itens.filter((i) => i.nome !== 'CHAMADA NOVA');
    // o texto deixa de ter a apagada, e a outra passa a se chamar como ela
    texto(docCom(P(['CHAMADA', 'a2']), P(['DOMINGO', 'a3'])));
    await checklist.sincronizar(id);
    texto(docCom(P(['CHAMADA NOVA', 'a2']), P(['DOMINGO', 'a3'])));
    await checklist.sincronizar(id);
    expect(estado.escritas).toEqual(['renomeou i2 para CHAMADA NOVA']);
    expect(nomes(artes)).toEqual(['CHAMADA NOVA', 'DOMINGO']);
    expect(await noTrello()).toEqual(['CHAMADA NOVA', 'DOMINGO']);
  });

  it('o desfazer do renomear devolve o nome, e a apagada continua apagada, com a volta dela', async () => {
    const { producoes, id, artes, naLista } = await semHoje();
    naLista({ renomear: [{ antes: 'VINHETA', depois: 'HOJE' }] });
    expect(nomes(artes)).toEqual(['HOJE', 'DOMINGO']);
    naLista({ renomear: [{ antes: 'HOJE', depois: 'VINHETA' }] });
    expect(nomes(artes)).toEqual(['VINHETA', 'DOMINGO']);
    expect(producoes.mudancasDaArte(id, 'HOJE', 'voltar').mudancas).toEqual([{ tipo: 'arte-incluida', antes: null, depois: 'HOJE' }]);
  });

  it('renomeada no Trello leva o fogo, o uso de IA e o designer dela, não os da apagada', async () => {
    const { checklist, id, estado, producoes } = await semHoje();
    producoes.gravarMarcasDasArtes(id, 'fogo', { HOJE: 2, VINHETA: 3 });
    producoes.gravarMarcasDasArtes(id, 'ia', { HOJE: 1 });
    producoes.doPROMeiro(id, [{ tipo: 'designer-da-arte', campo: 'VINHETA', antes: null, depois: 'Ana' }], { email: 'ana@empresa.com', nome: 'Ana' });
    estado.itens.find((i) => i.nome === 'VINHETA')!.nome = 'HOJE';
    await checklist.sincronizar(id);
    const { fogos, ias, aParte } = producoes.naJanela(id);
    const casas = { meta: {}, daProducao: { fogo: fogos, ia: ias }, aParte };
    expect([nivelDaArte(casas, 'fogo', 'HOJE'), nivelDaArte(casas, 'ia', 'HOJE')]).toEqual([3, 0]);
    expect(producoes.designersDasArtes(id)).toEqual({ HOJE: ['Ana'] });
  });

  it.each([['em duas leituras', true], ['numa leitura só', false]])('o item apagado e recriado no Trello é a mesma arte, com as marcas dela (%s)', async (_qual, lerNoMeio) => {
    const { checklist, id, estado, producoes, andar } = montado(iniciais(), TRES);
    await checklist.sincronizar(id);
    producoes.mudancaDeArte(id, { deOnde: 'roteiro', quando: '2026-11-29T09:00:00.000Z', vinculos: TRES.map((a) => ({ card: a, origem: a })) }, { textoVisto: TRES });
    producoes.gravarMarcasDasArtes(id, 'fogo', { HOJE: 2 });
    producoes.doPROMeiro(id, [{ tipo: 'designer-da-arte', campo: 'HOJE', antes: null, depois: 'Ana' }], { email: 'ana@empresa.com', nome: 'Ana' });
    estado.itens = estado.itens.filter((i) => i.nome !== 'HOJE');
    andar('2026-11-29T10:05:00.000Z');
    if (lerNoMeio) await checklist.sincronizar(id);
    estado.itens.push({ id: 'i9', nome: 'HOJE', feito: false });
    andar('2026-11-29T10:10:00.000Z');
    await checklist.sincronizar(id);
    expect(producoes.uma(id).artes).toContain('HOJE');
    expect(producoes.designersDasArtes(id)).toEqual({ HOJE: ['Ana'] });
    expect(producoes.origensDasArtes(id)).toMatchObject({ HOJE: 'HOJE' });
    const { fogos, aParte } = producoes.naJanela(id);
    expect([fogos, aParte]).toEqual([{ HOJE: 2 }, {}]);
  });

  it('a que ficou com o nome também se apaga, volta e muda de nome de novo', async () => {
    const { artes, naLista } = await semHoje();
    naLista({ renomear: [{ antes: 'VINHETA', depois: 'HOJE' }] });
    naLista({ apagar: ['HOJE'] });
    expect(nomes(artes)).toEqual(['DOMINGO']);
    naLista({ incluir: ['HOJE'] });
    expect(nomes(artes)).toEqual(['HOJE', 'DOMINGO']);
    naLista({ renomear: [{ antes: 'HOJE', depois: 'CHAMADA' }] });
    expect(nomes(artes)).toEqual(['CHAMADA', 'DOMINGO']);
    // o nome da apagada que já tinha sido renomeada
    naLista({ apagar: ['CHAMADA'] });
    naLista({ renomear: [{ antes: 'DOMINGO', depois: 'CHAMADA' }] });
    expect(nomes(artes)).toEqual(['CHAMADA']);
  });

  it('a apagada que ninguém recriou não volta quando o Trello e o roteiro a repetem', async () => {
    const { checklist, id, artes, producoes, andar, texto } = montado(iniciais(), TRES);
    texto(docCom(P(['HOJE', 'a1']), P(['VINHETA', 'a2']), P(['DOMINGO', 'a3'])));
    await checklist.sincronizar(id);
    // o item continua no checklist (o Trello que recusou o apagar)
    producoes.mudancaDeArte(id, { deOnde: 'lista', quando: '2026-11-29T10:01:00.000Z', apagar: ['HOJE'] });
    texto(docCom(P(['HOJE', 'a1']), P(['VINHETA NOVA', 'a2']), P(['DOMINGO', 'a3'])));
    andar('2026-11-29T10:05:00.000Z');
    await checklist.sincronizar(id);
    expect(nomes(artes)).toEqual(['VINHETA NOVA', 'DOMINGO']);
  });
});
