/* O Hoje (#269): a tela inicial, montada por blocos escolhidos pelas permissões (nunca pelo nome do papel), e os
   caminhos do topo que cada papel usa no celular. Os cards do Designer: os Meus cards (os dele, ainda por entregar) e
   o que Chegou (a Entrada sem designer, nas praças em que ele pega). Claquetes e nomes inventados. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tipoDaLinha } from '../src/modelo/pauta';
import { alteracoesParaORedator, ausenciasQueChegaram, noArHoje, blocoPendencias, edicaoDoDia, pautaDeAmanha, areaDoHoje, caminhoNaBarra, caminhosDaBarra, equipeDoDia, panoramaDoDia, trabalhoDaEquipe, blocosDoHoje, blocosQueAparecem, comAEquipeNaPrimeira, roteirosDoRedator, type RoteiroNoHoje, caminhosDoPapel, cardsDoHoje, cardsQueMudaram, comOCardNoHoje, comPrazoHoje, pautaDoEditor, quandoChegou, type MudancaDoCard } from '../src/modelo/hoje';
import { LISTAS_A_RESOLVER, type IdDaListaAResolver } from '../src/modelo/pendencias';
import { PAPEIS_INICIAIS, permissoesDoPapel, type Permissao } from '../src/modelo/papeis';
import type { CardDaProducao } from '../src/modelo/producoesPorPraca';

const doPapel = (id: string) => permissoesDoPapel(id, PAPEIS_INICIAIS);

describe('os blocos que aparecem (#630, A-S1; #636): o bloco de designer ou de editor é de quem tem o papel ou o nome ligado', () => {
  const doAdministrador = blocosDoHoje(doPapel('admin'));
  const DOS_PAPEIS = ['meus', 'chegou', 'recado', 'pauta', 'proximos'];
  it('o Administrador sem o nome de designer nem de editor não vê as Demandas, a Minha pauta, o recado nem os Próximos dias', () => {
    const r = blocosQueAparecem(doPapel('admin'), { designer: null, editor: null });
    for (const id of DOS_PAPEIS) expect(r.colunas.flat()).not.toContain(id);
    // a permissão continua a mesma: os outros blocos ficam, na mesma ordem
    expect(r.colunas.flat()).toEqual(doAdministrador.colunas.flat().filter((id) => !DOS_PAPEIS.includes(id)));
    expect(r.lateral).toEqual(doAdministrador.lateral);
  });
  it('a Designer e o Editor sem o nome ligado veem os blocos do papel (#636)', () => {
    expect(blocosQueAparecem(doPapel('designer'), { designer: null, editor: null }).colunas).toEqual([['meus'], ['chegou']]);
    expect(blocosQueAparecem(doPapel('editor'), { designer: null, editor: null }).colunas).toEqual([['recado', 'pauta'], ['proximos']]);
    // pela permissão, não pelo nome do papel: o papel novo que só atribui arte é de designer
    expect(blocosQueAparecem(['ver', 'producoes'], { designer: null, editor: null }).colunas).toEqual([['meus'], ['chegou']]);
  });
  it('as Produtoras sem o nome ligado não veem os blocos do papel de base; com o nome, veem', () => {
    expect(blocosQueAparecem(doPapel('produtor'), { designer: null, editor: null }).colunas).toEqual([[], ['panorama', 'equipe', 'semdesigner']]);
    expect(blocosQueAparecem(doPapel('produtor'), { designer: 'Vera', editor: null }).colunas[0]).toEqual(['meus']);
    expect(blocosQueAparecem(doPapel('produtor-edicao'), { designer: null, editor: null }).colunas.flat()).not.toContain('pauta');
    expect(blocosQueAparecem(doPapel('produtor-edicao'), { designer: null, editor: 'Paulo' }).colunas[0]).toEqual(['recado', 'pauta']);
  });
  it('antes da leitura, vale só o papel: nada aparece para sumir depois (#636)', () => {
    expect(blocosQueAparecem(doPapel('designer'), null).colunas).toEqual([['meus'], ['chegou']]);
    expect(blocosQueAparecem(doPapel('produtor'), null).colunas[0]).toEqual([]);
    expect(blocosQueAparecem(doPapel('admin'), null)).toEqual(blocosQueAparecem(doPapel('admin'), { designer: null, editor: null }));
  });
});

describe('os blocos do Hoje, pelas permissões', () => {
  it('o Designer vê Meus cards e Chegou, e a coluna da direita com os Avisos e a Fila', () => {
    expect(blocosDoHoje(doPapel('designer'))).toEqual({ colunas: [['meus'], ['chegou']], lateral: ['avisos', 'escala'] });
  });

  it('o Produtor do design (#274) tem os Meus cards do Designer e, na outra coluna, o Panorama, A equipe hoje e o Sem designer (no lugar do Chegou, sem repetir o card)', () => {
    expect(blocosDoHoje(doPapel('produtor'))).toEqual({ colunas: [['meus'], ['panorama', 'equipe', 'semdesigner']], lateral: ['avisos', 'escala'] });
    // pela permissão da escala da arte, não pelo nome do papel: um papel novo com ela ganha os blocos sozinho
    expect(blocosDoHoje(['ver', 'producoes', 'escala-arte']).colunas).toEqual([['meus'], ['panorama', 'equipe', 'semdesigner']]);
    // a escala da arte sem atribuir arte não dá os blocos da coordenação do design (sem bloco de trabalho, o No ar hoje)
    expect(blocosDoHoje(['ver', 'escala-arte']).colunas).toEqual([['noar'], []]);
  });

  it('quem não atribui arte não vê os blocos do Designer nem a Fila; os Avisos são de todos', () => {
    expect(blocosDoHoje(doPapel('convidado')).lateral).toEqual(['avisos']);
    expect(blocosDoHoje(doPapel('redator')).lateral).toEqual(['avisos']);
  });

  it('o Redator (#273) vê Escrevendo e Voltou para você numa coluna e O resto do ciclo na outra, pela permissão de escrever', () => {
    expect(blocosDoHoje(doPapel('redator'))).toEqual({ colunas: [['escrevendo', 'voltou'], ['ciclo']], lateral: ['avisos'] });
    // um papel novo com "escrever" ganha os blocos sozinho
    expect(blocosDoHoje(['ver', 'escrever']).colunas).toEqual([['escrevendo', 'voltou'], ['ciclo']]);
  });

  it('o Editor (#272) vê o Recado do dia e a Minha pauta numa coluna e os Próximos dias na outra', () => {
    expect(blocosDoHoje(doPapel('editor'))).toEqual({ colunas: [['recado', 'pauta'], ['proximos']], lateral: ['avisos', 'escala'] });
  });

  it('o Produtor da edição (#275) herda os do Editor e, na outra coluna, ganha o Para escalar (#585), Hoje na edição, Amanhã e as Ausências, antes dos Próximos dias', () => {
    expect(blocosDoHoje(doPapel('produtor-edicao'))).toEqual({ colunas: [['recado', 'pauta'], ['escalar', 'edicao', 'amanha', 'ausencias', 'proximos']], lateral: ['avisos', 'escala'] });
    // pela permissão de montar a pauta, não pelo nome do papel
    expect(blocosDoHoje(['ver', 'editar', 'pauta']).colunas).toEqual([['recado', 'pauta'], ['escalar', 'edicao', 'amanha', 'ausencias', 'proximos']]);
    expect(blocosDoHoje(['ver', 'pauta']).colunas).toEqual([[], ['escalar', 'edicao', 'amanha', 'ausencias']]);
  });

  it('quem tem só a Escala da edição (#380) vê as Ausências, sem Hoje na edição nem Amanhã (e sem o No ar hoje)', () => {
    expect(blocosDoHoje(['ver', 'escala-edicao']).colunas).toEqual([[], ['ausencias']]);
    expect(blocosDoHoje(['ver', 'editar', 'escala-edicao']).colunas).toEqual([['recado', 'pauta'], ['ausencias', 'proximos']]);
    // com as duas, as Ausências uma vez só
    expect(blocosDoHoje(['ver', 'pauta', 'escala-edicao']).colunas).toEqual([[], ['escalar', 'edicao', 'amanha', 'ausencias']]);
  });

  it('quem atribui arte e edita (o Administrador) junta os blocos dos dois papéis, com o bloco Pendências (#276) antes de todos', () => {
    expect(blocosDoHoje(doPapel('admin'))).toEqual({ colunas: [['pendencias', 'aprovar', 'meus', 'recado', 'pauta', 'escrevendo', 'voltou'], ['panorama', 'equipe', 'semdesigner', 'escalar', 'edicao', 'amanha', 'ausencias', 'proximos', 'ciclo']], lateral: ['avisos', 'escala'] });
  });

  it('um papel novo com a permissão das Produções ganha os blocos sozinho, sem o nome de papel nenhum', () => {
    const novo: Permissao[] = ['ver', 'producoes'];
    expect(blocosDoHoje(novo)).toEqual({ colunas: [['meus'], ['chegou']], lateral: ['avisos', 'escala'] });
  });
});

describe('as colunas do computador e do tablet (#645)', () => {
  const colunas = (permissoes: readonly Permissao[], voce: Parameters<typeof blocosQueAparecem>[1] = null) => comAEquipeNaPrimeira(blocosQueAparecem(permissoes, voce)).colunas;
  it('A equipe hoje e as Ausências vão para o fim da primeira; o resto fica na ordem', () => {
    expect(colunas(doPapel('produtor'), { designer: 'Vera' })).toEqual([['meus', 'equipe'], ['panorama', 'semdesigner']]);
    expect(colunas(doPapel('produtor-edicao'), { designer: null, editor: 'Paulo' })).toEqual([['recado', 'pauta', 'ausencias'], ['escalar', 'edicao', 'amanha', 'proximos']]);
    expect(colunas(doPapel('admin'))).toEqual([['pendencias', 'aprovar', 'escrevendo', 'voltou', 'equipe', 'ausencias'], ['panorama', 'semdesigner', 'escalar', 'edicao', 'amanha', 'ciclo']]);
  });
  it('quem não tem nenhum dos dois não muda', () => {
    for (const papel of ['designer', 'editor', 'redator', 'convidado']) expect(comAEquipeNaPrimeira(blocosDoHoje(doPapel(papel)))).toEqual(blocosDoHoje(doPapel(papel)));
  });
});

describe('os caminhos do topo que o papel usa (o celular)', () => {
  it('o Designer: Hoje, Fila e Produções', () => {
    expect(caminhosDoPapel(doPapel('designer'))).toEqual(['hoje', 'agenda', 'producoes']);
  });
  it('o Editor: Hoje, as Produções da edição e a Pauta', () => {
    expect(caminhosDoPapel(doPapel('editor'))).toEqual(['hoje', 'producoes', 'pauta']);
  });
  it('o Redator: Hoje, Roteiros e Pauta', () => {
    expect(caminhosDoPapel(doPapel('redator'))).toEqual(['hoje', 'roteiros', 'pauta']);
  });
  it('o Convidado com o OK: só o Hoje', () => {
    expect(caminhosDoPapel(['ver'])).toEqual(['hoje']);
  });
});

const card = (id: string, c: Partial<CardDaProducao> = {}): CardDaProducao => ({
  id, claquete: `Claquete ${id}`, atracao: '', praca: 'SP', etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: 1, entregues: 0 }, alta: false, prazo: null, semCard: false, entregaEm: null, ...c,
});

describe('os cards do Designer no Hoje', () => {
  const todas = () => true;
  it('Meus cards: os dele por entregar, pelo prazo (sem prazo no fim); Chegou: a Entrada sem designer', () => {
    const cards = [
      card('tarde', { etapa: 'produzindo', designers: ['Lia Moraes'], prazo: '2026-12-01T18:00:00.000Z' }),
      card('cedo', { etapa: 'entrada', designers: ['lia moraes'], prazo: '2026-11-30T15:00:00.000Z' }),
      card('sem-prazo', { etapa: 'produzindo', designers: ['Dora Lima', 'Lia Moraes'] }),
      card('entregue', { etapa: 'entregue', designers: ['Lia Moraes'] }),
      card('da-dora', { etapa: 'produzindo', designers: ['Dora Lima'] }),
      card('chegou-1', { prazo: '2026-12-02T13:00:00.000Z' }),
      card('chegou-2'),
    ];
    const h = cardsDoHoje(cards, { designer: 'Lia Moraes', pega: todas });
    expect(h.meus.map((c) => c.id)).toEqual(['cedo', 'tarde', 'sem-prazo']);
    expect(h.chegou.map((c) => c.id)).toEqual(['chegou-1', 'chegou-2']);
  });

  it('o que chegou é só das praças em que a pessoa pega; sem o designer ligado, nada é dela', () => {
    const cards = [card('sp', { praca: 'SP' }), card('rj', { praca: 'RJ' }), card('meu', { etapa: 'produzindo', designers: ['Lia Moraes'] })];
    expect(cardsDoHoje(cards, { designer: 'Lia Moraes', pega: (p) => p === 'SP' }).chegou.map((c) => c.id)).toEqual(['sp']);
    expect(cardsDoHoje(cards, { designer: null, pega: todas })).toEqual({ meus: [], chegou: [] });
  });

  it('o card que muda vai para o bloco certo: o Produzir leva do Chegou aos Meus cards, o Entregue tira dos Meus cards', () => {
    const antes = cardsDoHoje([card('a'), card('b', { etapa: 'produzindo', designers: ['Lia Moraes'] })], { designer: 'Lia Moraes', pega: todas });
    const pegou = comOCardNoHoje(antes, card('a', { etapa: 'produzindo', designers: ['Lia Moraes'] }), 'Lia Moraes');
    expect([pegou.meus.map((c) => c.id), pegou.chegou.map((c) => c.id)]).toEqual([['b', 'a'], []]);
    const entregou = comOCardNoHoje(pegou, card('b', { etapa: 'entregue', designers: ['Lia Moraes'] }), 'Lia Moraes');
    expect([entregou.meus.map((c) => c.id), entregou.chegou.map((c) => c.id)]).toEqual([['a'], []]);
    // o desfazer devolve o card ao lugar dele
    const voltou = comOCardNoHoje(entregou, card('b', { etapa: 'produzindo', designers: ['Lia Moraes'] }), 'Lia Moraes');
    expect(voltou.meus.map((c) => c.id)).toEqual(['a', 'b']);
    // o card de outra pessoa (alguém pegou o que chegou) sai do Chegou
    expect(comOCardNoHoje(antes, card('a', { etapa: 'produzindo', designers: ['Dora Lima'] }), 'Lia Moraes').chegou).toEqual([]);
  });
});

describe('quando chegou, no item do Chegou', () => {
  it('o dia como a tela escreve e a hora curta, em São Paulo', () => {
    expect(quandoChegou('2026-11-30T12:40:00.000Z', '2026-11-30')).toBe('chegou hoje, 9h40');
    expect(quandoChegou('2026-11-29T19:00:00.000Z', '2026-11-30')).toBe('chegou ontem, 16h');
    expect(quandoChegou('2026-11-27T14:00:00.000Z', '2026-11-30')).toBe('chegou sex 27/11, 11h');
    expect(quandoChegou(null, '2026-11-30')).toBe('');
  });
});

describe('o resumo do Hoje', () => {
  it('os cards com prazo hoje, em São Paulo (o prazo das 23h de hoje ainda é hoje)', () => {
    const cards = [card('a', { prazo: '2026-12-01T02:00:00.000Z' }), card('b', { prazo: '2026-12-01T15:00:00.000Z' }), card('c')];
    expect(comPrazoHoje(cards, '2026-11-30').map((c) => c.id)).toEqual(['a']);
  });
});

describe('a barra do topo do Hoje', () => {
  it('a da área do trabalho da pessoa: a arte, a edição ou a escrita, nessa ordem; sem nenhuma, a da Designer', () => {
    expect(areaDoHoje(doPapel('designer'))).toBe('designer');
    expect(areaDoHoje(doPapel('produtor'))).toBe('designer');
    expect(areaDoHoje(doPapel('editor'))).toBe('editor');
    expect(areaDoHoje(doPapel('produtor-edicao'))).toBe('editor');
    expect(areaDoHoje(doPapel('redator'))).toBe('redator');
    expect(areaDoHoje(['ver'])).toBe('designer');
  });
});

describe('a barra do topo do papel (#587): uma só por pessoa, em todas as telas', () => {
  it('os caminhos de cada barra: a da Designer, a do Editor e a do Redator', () => {
    expect(caminhosDaBarra('designer')).toEqual(['hoje', 'agenda', 'producoes', 'filmes', 'campanhas', 'roteiros', 'pauta']);
    expect(caminhosDaBarra('editor')).toEqual(['hoje', 'producoes', 'roteiros', 'pauta']);
    expect(caminhosDaBarra('redator')).toEqual(['hoje', 'roteiros', 'pauta']);
  });

  it('a Pauta fica aberta na barra de todos os papéis, sem trocar a barra', () => {
    for (const papel of ['designer', 'editor', 'redator'] as const) expect(caminhoNaBarra(papel, 'pauta')).toEqual({ atual: 'pauta', dentro: false });
  });

  it('a tela que não é caminho da barra do papel não abre nenhum (a Fila e as Campanhas para o redator)', () => {
    expect(caminhoNaBarra('redator', 'agenda')).toEqual({ atual: undefined, dentro: false });
    expect(caminhoNaBarra('editor', 'campanhas')).toEqual({ atual: undefined, dentro: false });
    expect(caminhoNaBarra('redator', 'producoes', 'designer')).toEqual({ atual: undefined, dentro: false });
    expect(caminhoNaBarra('designer')).toEqual({ atual: undefined, dentro: false });
  });

  it('a lista de outra área abre o caminho com o mesmo nome, e o clique leva à do papel', () => {
    // a lista dos Roteiros da Designer (#/roteiros), aberta pelo redator: o Roteiros dele, que leva a #/redator
    expect(caminhoNaBarra('redator', 'roteiros', 'designer')).toEqual({ atual: 'roteiros', dentro: true });
    expect(caminhoNaBarra('redator', 'roteiros', 'redator')).toEqual({ atual: 'roteiros', dentro: false });
    // as Produções da edição, abertas pela designer
    expect(caminhoNaBarra('designer', 'producoes', 'editor')).toEqual({ atual: 'producoes', dentro: true });
    expect(caminhoNaBarra('editor', 'producoes', 'editor')).toEqual({ atual: 'producoes', dentro: false });
  });
});

describe('a marca "mudou" (#271)', () => {
  const eu = { email: 'lia@empresa.com', nomes: ['Lia Moraes'] };
  const dora = { email: 'dora@empresa.com', nome: 'Dora Lima' };
  const m = (producao: string, quando: string, quem: MudancaDoCard['quem'] = dora, tipo = 'arte-marcada'): MudancaDoCard => ({ producao, quando, quem, tipo });

  it('o card que outra pessoa mudou depois da última vez que a pessoa o abriu está marcado; o de antes, não', () => {
    const abertos = { a: '2026-11-30T12:00:00.000Z', b: '2026-11-30T12:00:00.000Z' };
    const mudancas = [m('a', '2026-11-30T12:05:00.000Z'), m('b', '2026-11-30T11:59:00.000Z')];
    expect(cardsQueMudaram(mudancas, { abertos, eu })).toEqual(['a']);
  });

  it('o que a própria pessoa mudou não marca (pelo e-mail ou pelo nome, como o Trello grava)', () => {
    const abertos = { a: '2026-11-30T12:00:00.000Z' };
    const depois = '2026-11-30T13:00:00.000Z';
    expect(cardsQueMudaram([m('a', depois, { email: 'LIA@empresa.com', nome: '' })], { abertos, eu })).toEqual([]);
    expect(cardsQueMudaram([m('a', depois, { email: '', nome: 'lia moraes' })], { abertos, eu })).toEqual([]);
    // a releitura da produção da arte (sem quem) é mudança de outra pessoa
    expect(cardsQueMudaram([m('a', depois, null, 'campo')], { abertos, eu })).toEqual(['a']);
  });

  it('o card em que a pessoa nunca entrou nem abriu não tem marca; abrir o projeto no After não é mudança do card', () => {
    const depois = '2026-11-30T13:00:00.000Z';
    expect(cardsQueMudaram([m('nunca', depois)], { abertos: {}, eu })).toEqual([]);
    expect(cardsQueMudaram([m('a', depois, dora, 'abriu-o-projeto')], { abertos: { a: '2026-11-30T12:00:00.000Z' }, eu })).toEqual([]);
  });

  it('#572: o card que ela nunca abriu marca o que mudou depois que ela entrou nele; antes da entrada, não', () => {
    const entrou = (quando: string, quem: MudancaDoCard['quem'] = dora): MudancaDoCard => ({ producao: 'novo', quando, quem, tipo: 'designer-entrou', antes: null, depois: 'Lia Moraes' });
    const antes = m('novo', '2026-11-30T11:00:00.000Z');
    // a Dora atribuiu o card à Lia às 12h: o que mudou antes não conta, o que mudou depois, sim
    expect(cardsQueMudaram([antes, entrou('2026-11-30T12:00:00.000Z')], { abertos: {}, eu })).toEqual([]);
    expect(cardsQueMudaram([antes, entrou('2026-11-30T12:00:00.000Z'), m('novo', '2026-11-30T12:05:00.000Z')], { abertos: {}, eu })).toEqual(['novo']);
    // a entrada pelo Produzir dela mesma também vale
    expect(cardsQueMudaram([entrou('2026-11-30T12:00:00.000Z', { email: 'lia@empresa.com', nome: 'Lia Moraes' }), m('novo', '2026-11-30T12:05:00.000Z')], { abertos: {}, eu })).toEqual(['novo']);
    // abrir depois de entrar vale mais: o que ela já viu não marca
    expect(cardsQueMudaram([entrou('2026-11-30T12:00:00.000Z'), m('novo', '2026-11-30T12:05:00.000Z')], { abertos: { novo: '2026-11-30T12:10:00.000Z' }, eu })).toEqual([]);
  });

  it('#572: quem saiu do card (ou entrou outra pessoa) não tem marca nele sem tê-lo aberto', () => {
    const saiu: MudancaDoCard = { producao: 'x', quando: '2026-11-30T12:01:00.000Z', quem: dora, tipo: 'designer-saiu', antes: 'Lia Moraes', depois: null };
    const entrou: MudancaDoCard = { producao: 'x', quando: '2026-11-30T12:00:00.000Z', quem: dora, tipo: 'designer-entrou', antes: null, depois: 'Lia Moraes' };
    expect(cardsQueMudaram([entrou, saiu, m('x', '2026-11-30T12:05:00.000Z')], { abertos: {}, eu })).toEqual([]);
    expect(cardsQueMudaram([{ ...entrou, depois: 'Dora Lima' }, m('x', '2026-11-30T12:05:00.000Z')], { abertos: {}, eu })).toEqual([]);
  });

  it('cada card aparece uma vez só, na ordem em que chegou', () => {
    const abertos = { a: '2026-11-30T12:00:00.000Z', b: '2026-11-30T12:00:00.000Z' };
    const mudancas = [m('b', '2026-11-30T12:01:00.000Z'), m('a', '2026-11-30T12:02:00.000Z'), m('b', '2026-11-30T12:03:00.000Z')];
    expect(cardsQueMudaram(mudancas, { abertos, eu })).toEqual(['b', 'a']);
  });
});

describe('o "hoje" do Editor (#272): a pauta do dia junto com as Produções em que ele é o editor gravado', () => {
  const HOJE = '2026-11-30';
  const turno = { inicio: '14:00', fim: '22:00' };
  const na = (producao: string, dia: string, editor = 'Teo Barreto') => ({ producao, dia, editor, turno: dia === HOJE ? turno : { inicio: '06:00', fim: '15:00' } });
  const ids = (l: readonly { card: CardDaProducao }[]) => l.map((i) => i.card.id);
  const cards = [
    card('pauta-1'),
    card('pauta-2', { etapa: 'entregue' }),
    // na pauta de hoje e com o nome dele no card: uma vez só
    card('os-dois', { editor: 'Téo Barreto', etapa: 'produzindo' }),
    // só com o nome dele no card: o que vai ao ar hoje, o atrasado e os dos próximos dias
    card('gravado-hoje', { editor: 'teo barreto', exibe: HOJE, prazo: '2026-11-30T18:00:00.000Z' }),
    card('gravado-atrasado', { editor: 'Teo Barreto', exibe: '2026-11-29', etapa: 'produzindo', prazo: '2026-11-29T21:00:00.000Z' }),
    card('gravado-amanha', { editor: 'Teo Barreto', exibe: '2026-12-01' }),
    // o que já passou e foi entregue, e o que vai ao ar longe demais, ficam fora
    card('gravado-velho', { editor: 'Teo Barreto', exibe: '2026-11-27', etapa: 'entregue' }),
    card('gravado-longe', { editor: 'Teo Barreto', exibe: '2026-12-20' }),
    // de outro editor
    card('do-bruno', { editor: 'Bruno Regis', exibe: HOJE }),
    card('pauta-do-bruno'),
    card('pauta-depois'),
    card('pauta-e-gravado-depois', { editor: 'Teo Barreto', exibe: '2026-12-03' }),
  ];
  const posicoes = [na('pauta-1', HOJE), na('os-dois', HOJE), na('pauta-2', HOJE), na('pauta-do-bruno', HOJE, 'Bruno Regis'), na('pauta-depois', '2026-12-02'), na('pauta-e-gravado-depois', '2026-12-02'), na('ontem', '2026-11-29')];

  it('a união sem repetir: a pauta de hoje na ordem dela, depois as do nome dele no card, pelo prazo', () => {
    const p = pautaDoEditor({ posicoes, cards, editor: 'Teo Barreto', hoje: HOJE });
    expect(ids(p.hoje)).toEqual(['pauta-1', 'os-dois', 'pauta-2', 'gravado-atrasado', 'gravado-hoje']);
    expect(p.hoje.filter((i) => i.card.id === 'os-dois')).toHaveLength(1);
    expect(p.turno).toEqual(turno);
  });

  it('os próximos dias à parte, pelo dia: o da pauta e o que vai ao ar, sem o que já está no hoje', () => {
    const p = pautaDoEditor({ posicoes, cards, editor: 'Teo Barreto', hoje: HOJE });
    expect(p.proximos.map((i) => [i.card.id, i.dia, i.de])).toEqual([
      ['gravado-amanha', '2026-12-01', 'exibe'],
      ['pauta-depois', '2026-12-02', 'pauta'],
      ['pauta-e-gravado-depois', '2026-12-02', 'pauta'],
    ]);
  });

  it('o card que está na pauta de hoje não aparece nos próximos dias, mesmo na pauta de amanhã também', () => {
    const p = pautaDoEditor({ posicoes: [na('pauta-1', HOJE), na('pauta-1', '2026-12-01')], cards, editor: 'Teo Barreto', hoje: HOJE });
    expect([ids(p.hoje), ids(p.proximos)]).toEqual([['pauta-1', 'gravado-atrasado', 'gravado-hoje', 'os-dois'], ['gravado-amanha', 'pauta-e-gravado-depois']]);
  });

  it('o card que já está em outro bloco da pessoa (os Meus cards) fica fora; sem o editor ligado, nada', () => {
    const p = pautaDoEditor({ posicoes, cards, editor: 'Teo Barreto', hoje: HOJE, fora: new Set(['pauta-1', 'gravado-amanha']) });
    expect(ids(p.hoje)).not.toContain('pauta-1');
    expect(ids(p.proximos)).not.toContain('gravado-amanha');
    expect(pautaDoEditor({ posicoes, cards, editor: null, hoje: HOJE })).toEqual({ hoje: [], proximos: [], turno: null });
  });

  it('a posição sem o card (apagado ou arquivado) fica fora; sem posição hoje, sem turno', () => {
    const p = pautaDoEditor({ posicoes: [na('sumiu', HOJE), na('pauta-depois', '2026-12-02')], cards: [card('pauta-depois')], editor: 'Teo Barreto', hoje: HOJE });
    expect([ids(p.hoje), ids(p.proximos), p.turno]).toEqual([[], ['pauta-depois'], null]);
  });
});

describe('os blocos do Redator (#273): Escrevendo, Voltou para você e O resto do ciclo', () => {
  const r = (id: string, estado: RoteiroNoHoje['estado'], extra: Partial<RoteiroNoHoje> = {}): RoteiroNoHoje => ({ id, escrito: null, claquete: id, titulo: '', atracao: '', praca: 'SP', estado, quando: null, producao: null, ...extra });
  const volta = (quando: string, texto = 'oi') => ({ quem: { nome: 'Téo Barreto', email: 'teo@exemplo.com' }, texto, quando, n: 1 });

  it('o sendo escrito vai para Escrevendo, o mexido por último primeiro', () => {
    const b = roteirosDoRedator([r('a', 'escrevendo', { quando: '2026-11-30T10:00:00Z' }), r('b', 'escrevendo', { quando: '2026-11-30T12:00:00Z' })]);
    expect(b.escrevendo.map((x) => x.id)).toEqual(['b', 'a']);
    expect(b.voltou).toEqual([]);
    expect(b.ciclo).toEqual([]);
  });

  it('o enviado com comentário não visto ou alteração pedida volta para você, o mais novo primeiro; o resto fica no ciclo', () => {
    const b = roteirosDoRedator([
      r('rev', 'revisao', { quando: '2026-11-30T09:40:00Z' }),
      r('com', 'revisao', { comentario: volta('2026-11-30T08:47:00Z') }),
      r('alt', 'produzindo', { alteracao: volta('2026-11-30T11:00:00Z', 'TROCAR QUARTA') }),
      r('ent', 'entregue', { quando: '2026-11-30T09:50:00Z' }),
      r('prod', 'produzindo', { quando: '2026-11-29T17:00:00Z' }),
    ]);
    expect(b.voltou.map((x) => x.id)).toEqual(['alt', 'com']);
    // o ciclo pela ordem dos estados: Em revisão, Produzindo, Entregue
    expect(b.ciclo.map((x) => x.id)).toEqual(['rev', 'prod', 'ent']);
  });

  it('o comentário num roteiro sendo escrito fica no Escrevendo; o Exibido sai; cada roteiro uma vez', () => {
    const b = roteirosDoRedator([r('a', 'escrevendo', { comentario: volta('2026-11-30T08:00:00Z') }), r('x', 'exibido', { alteracao: volta('2026-11-30T08:00:00Z') }), r('b', 'revisao'), r('b', 'revisao')]);
    expect(b.escrevendo.map((x) => x.id)).toEqual(['a']);
    expect(b.voltou).toEqual([]);
    expect(b.ciclo.map((x) => x.id)).toEqual(['b']);
  });
});

describe('as alterações pedidas ao redator (#273)', () => {
  const ev = (producao: string, nome: string, quem: string, quando: string) => ({ producao, nome, quem: { nome: quem, email: `${quem.split(' ')[0].toLowerCase()}@exemplo.com` }, quando });
  const artes: Record<string, { nome: string; feita: boolean }[]> = {
    p1: [{ nome: 'HOJE', feita: false }, { nome: 'ALTERAÇÃO: TROCAR QUARTA POR AMANHÃ', feita: false }, { nome: 'ALTERAÇÃO: SELO', feita: false }, { nome: 'ALTERAÇÃO: CHROMA', feita: true }],
    p2: [{ nome: 'ALTERAÇÃO: MINHA', feita: false }],
  };
  const ler = (producao: string) => artes[producao] ?? null;

  it('junta as pendentes de outra pessoa por Produção, com a mais nova; sem a feita, a tirada, a dele e a arte comum', () => {
    const r = alteracoesParaORedator(
      [
        ev('p1', 'ALTERAÇÃO: TROCAR QUARTA POR AMANHÃ', 'Rui Paiva', '2026-11-29T18:00:00Z'),
        ev('p1', 'ALTERAÇÃO: SELO', 'Téo Barreto', '2026-11-30T09:00:00Z'),
        ev('p1', 'ALTERAÇÃO: CHROMA', 'Rui Paiva', '2026-11-30T08:00:00Z'),
        ev('p1', 'ALTERAÇÃO: TIRADA', 'Rui Paiva', '2026-11-30T08:00:00Z'),
        ev('p1', 'HOJE', 'Rui Paiva', '2026-11-30T08:00:00Z'),
        ev('p2', 'ALTERAÇÃO: MINHA', 'Lúcia Mendes', '2026-11-30T08:00:00Z'),
      ],
      { email: 'lucia@exemplo.com', nomes: ['Lúcia Mendes'], artes: ler },
    );
    expect(r).toEqual({ p1: { quem: { nome: 'Téo Barreto', email: 'téo@exemplo.com' }, quando: '2026-11-30T09:00:00Z', texto: 'TROCAR QUARTA POR AMANHÃ, SELO', n: 2 } });
  });
});

describe('o Panorama do Produtor do design (#274): a equipe inteira, e o card seu como a linha curta', () => {
  const HOJE = '2026-12-01';
  // 1/12, 15h de São Paulo
  const agora = Date.parse('2026-12-01T18:00:00.000Z');
  const ontem = '2026-11-30T21:00:00.000Z';
  const cards = [
    card('minha-atrasada', { etapa: 'produzindo', designers: ['Vera Antunes'], prazo: ontem }),
    card('minha-no-prazo', { etapa: 'produzindo', designers: ['Vera Antunes'], prazo: '2026-12-02T12:00:00.000Z' }),
    card('da-duda', { etapa: 'produzindo', designers: ['Duda Farias'], prazo: '2026-12-01T13:00:00.000Z' }),
    card('sem-ninguem-atrasada', { etapa: 'entrada', prazo: ontem }),
    card('sem-ninguem', { etapa: 'entrada' }),
    card('sem-ninguem-rj', { etapa: 'entrada', praca: 'RJ', prazo: '2026-11-29T21:00:00.000Z' }),
    card('do-nino', { etapa: 'produzindo', designers: ['Nino Prado'] }),
    // entregue hoje (9h de São Paulo) e ontem: só a de hoje conta; o prazo que passou na entregue não é atraso
    card('entregue-hoje', { etapa: 'entregue', designers: ['Nino Prado'], prazo: ontem, entregaEm: '2026-12-01T12:00:00.000Z' }),
    card('entregue-ontem', { etapa: 'entregue', designers: ['Nino Prado'], entregaEm: '2026-11-30T12:00:00.000Z' }),
  ];

  it('as contagens são da equipe inteira: atrasadas, sem designer, produzindo e entregues hoje', () => {
    const p = panoramaDoDia(cards, { designer: 'Vera Antunes', hoje: HOJE, agora, semDesigner: new Set() });
    expect(p.numeros).toEqual({ atrasadas: 4, semDesigner: 3, produzindo: 4, entreguesHoje: 1 });
  });

  it('as atrasadas pelo prazo (a mais atrasada primeiro); o card seu é a linha curta "seu", e o que está no Sem designer, a linha curta dele', () => {
    const p = panoramaDoDia(cards, { designer: 'vera antunes', hoje: HOJE, agora, semDesigner: new Set(['sem-ninguem-atrasada']) });
    expect(p.atrasadas.map((a) => [a.card.id, a.curta])).toEqual([
      ['sem-ninguem-rj', null],
      ['minha-atrasada', 'meus'],
      ['sem-ninguem-atrasada', 'semdesigner'],
      ['da-duda', null],
    ]);
  });

  it('sem o designer ligado, nada é seu: todas as atrasadas vêm inteiras', () => {
    const p = panoramaDoDia(cards, { designer: null, hoje: HOJE, agora, semDesigner: new Set() });
    expect(p.atrasadas.every((a) => a.curta === null)).toBe(true);
    expect(p.numeros.atrasadas).toBe(4);
  });
});

describe('A equipe hoje (#274), pela escala da arte', () => {
  const HOJE = '2026-12-01'; // terça
  const agora = Date.parse('2026-12-01T18:00:00.000Z');
  const turnos = [
    { id: 'manha', nome: 'Manhã', horario: '9h às 18h' },
    { id: 'tarde', nome: 'Tarde', horario: '12h às 21h' },
  ];
  const escala = {
    padroes: [
      { email: 'nino@exemplo.com', turno: 'manha', dias: [1, 2, 3, 4, 5] },
      { email: 'duda@exemplo.com', turno: 'tarde', dias: [1, 2, 3, 4, 5] },
      { email: 'vera@exemplo.com', turno: 'manha', dias: [1, 2, 3, 4, 5] },
    ],
    excecoes: [
      { id: 'x1', email: 'duda@exemplo.com', tipo: 'folga' as const, de: HOJE, ate: HOJE, turno: null, observacao: '' },
      { id: 'x2', email: 'vera@exemplo.com', tipo: 'troca' as const, de: HOJE, ate: HOJE, turno: 'tarde', observacao: '' },
    ],
  };
  const pessoas = [
    { nome: 'Nino Prado', email: 'nino@exemplo.com' },
    { nome: 'Duda Farias', email: 'duda@exemplo.com' },
    { nome: 'Sol Ramos', email: 'sol@exemplo.com' },
    { nome: 'Vera Antunes', email: 'vera@exemplo.com' },
  ];
  const cards = [
    card('d1', { etapa: 'produzindo', designers: ['Duda Farias'], prazo: '2026-11-30T21:00:00.000Z' }),
    card('n1', { etapa: 'produzindo', designers: ['Nino Prado'] }),
    card('n2', { etapa: 'entrada', designers: ['nino prado'], prazo: '2026-12-03T12:00:00.000Z' }),
    card('n3', { etapa: 'entregue', designers: ['Nino Prado'] }),
    card('v1', { etapa: 'produzindo', designers: ['Vera Antunes', 'Nino Prado'] }),
  ];

  it('o turno de hoje (com a troca), a folga e a carga de cada um; quem está de folga com card atrasado vem primeiro', () => {
    const e = equipeDoDia(pessoas, cards, { dia: HOJE, escala, turnos, agora, eu: 'VERA@exemplo.com' });
    expect(e.map((p) => p.nome)).toEqual(['Duda Farias', 'Nino Prado', 'Sol Ramos', 'Vera Antunes']);
    const [duda, nino, sol, vera] = e;
    expect(duda.hoje).toEqual({ trabalha: false, motivo: 'folga' });
    expect(duda.carga).toEqual({ andamento: 1, atrasadas: 1, produzindo: 0, entrada: 0 });
    expect(nino.hoje).toEqual({ trabalha: true, turno: 'Manhã', inicio: '9h', fim: '18h' });
    expect(nino.carga).toEqual({ andamento: 3, atrasadas: 0, produzindo: 2, entrada: 1 });
    expect(sol.hoje).toEqual({ trabalha: false, motivo: 'sem-padrao' });
    expect(vera).toMatchObject({ voce: true, hoje: { trabalha: true, turno: 'Tarde', inicio: '12h', fim: '21h' } });
    expect(e.filter((p) => p.voce).map((p) => p.nome)).toEqual(['Vera Antunes']);
  });

  it('sem ninguém de folga com atraso, a ordem dos nomes fica', () => {
    const e = equipeDoDia(pessoas, cards.filter((c) => c.id !== 'd1'), { dia: HOJE, escala, turnos, agora, eu: 'nino@exemplo.com' });
    expect(e.map((p) => p.nome)).toEqual(['Nino Prado', 'Duda Farias', 'Sol Ramos', 'Vera Antunes']);
  });

  // #573: a Entrada separada de Produzindo, as artes e o card com dois designers (o v1, da Vera e do Nino)
  it('o trabalho de cada um: a Entrada à parte de Produzindo, as artes e o card com outra pessoa, que conta para cada uma', () => {
    const comArtes = cards.map((c) => (c.id === 'v1' ? { ...c, artes: { aProduzir: 3, entregues: 1 } } : c));
    const e = equipeDoDia(pessoas, comArtes, { dia: HOJE, escala, turnos, agora, eu: 'vera@exemplo.com' });
    const de = (nome: string) => e.find((p) => p.nome === nome)!.trabalho;
    expect(de('Nino Prado')).toEqual({ entrada: 1, produzindo: 2, atrasadas: 0, artes: { feitas: 1, total: 5 }, divididos: 1, com: ['Vera Antunes'] });
    expect(de('Vera Antunes')).toEqual({ entrada: 0, produzindo: 1, atrasadas: 0, artes: { feitas: 1, total: 3 }, divididos: 1, com: ['Nino Prado'] });
    // a atrasada de Produzindo segue em Produzindo; o atraso é a parte de cima
    expect(de('Duda Farias')).toEqual({ entrada: 0, produzindo: 1, atrasadas: 1, artes: { feitas: 0, total: 1 }, divididos: 0, com: [] });
    expect(de('Sol Ramos')).toEqual({ entrada: 0, produzindo: 0, atrasadas: 0, artes: { feitas: 0, total: 0 }, divididos: 0, com: [] });
  });

  it('o total da equipe conta cada card uma vez, o de dois designers também; sem designer e entregue ficam fora', () => {
    const comArtes = cards.map((c) => (c.id === 'v1' ? { ...c, artes: { aProduzir: 3, entregues: 1 } } : c));
    const t = trabalhoDaEquipe([...comArtes, card('sem', { etapa: 'entrada' })], agora);
    expect(t).toEqual({ entrada: 1, produzindo: 3, atrasadas: 1, artes: { feitas: 1, total: 6 }, divididos: 1 });
  });

  it('o card na Entrada com designer conta "na Entrada" e as artes dele já entram na conta', () => {
    const t = trabalhoDaEquipe([card('e', { etapa: 'entrada', designers: ['Nino Prado'], artes: { aProduzir: 2, entregues: 0 } })], agora);
    expect(t).toMatchObject({ entrada: 1, produzindo: 0, artes: { feitas: 0, total: 2 } });
  });

  it('o produzindo do total fecha com o do Panorama', () => {
    const t = trabalhoDaEquipe(cards, agora);
    const p = panoramaDoDia(cards, { designer: null, hoje: HOJE, agora, semDesigner: new Set() });
    expect(t.produzindo).toBe(p.numeros.produzindo);
  });
});

describe('Hoje na edição (#275): a arte atrasada do que a edição faz hoje e o que sobrou sem editor', () => {
  const HOJE = '2026-12-01';
  // 1/12, 15h de São Paulo
  const agora = Date.parse('2026-12-01T18:00:00.000Z');
  const ontem = '2026-11-30T21:00:00.000Z';
  const na = (producao: string, editor: string, dia = HOJE) => ({ producao, dia, editor });
  const cards = [
    card('na-pauta-atrasada', { etapa: 'produzindo', designers: ['Duda Farias'], prazo: ontem }),
    card('na-pauta-no-prazo', { etapa: 'produzindo', prazo: '2026-12-02T12:00:00.000Z' }),
    card('no-ar-hoje-atrasada', { etapa: 'entrada', exibe: HOJE, editor: 'Bruno Regis', prazo: '2026-12-01T13:00:00.000Z' }),
    card('no-ar-hoje-entregue', { etapa: 'entregue', exibe: HOJE, prazo: ontem }),
    card('amanha-atrasada', { etapa: 'produzindo', exibe: '2026-12-02', prazo: ontem }),
    card('sobrou-1', { etapa: 'produzindo' }),
    card('sobrou-atrasada', { etapa: 'produzindo', prazo: ontem }),
    card('minha', { etapa: 'produzindo', prazo: ontem }),
  ];
  const posicoes = [
    na('na-pauta-atrasada', 'Téo Barreto'),
    na('na-pauta-no-prazo', 'Téo Barreto'),
    na('sobrou-1', ''),
    na('sobrou-atrasada', ''),
    na('minha', 'Rui Paiva'),
    na('amanha-atrasada', 'Téo Barreto', '2026-12-02'),
    // a posição sem card (apagado) não conta
    na('sumiu', ''),
  ];

  it('as atrasadas: o que está na pauta de hoje ou vai ao ar hoje com o prazo vencido, a mais atrasada primeiro, com o editor', () => {
    const e = edicaoDoDia({ posicoes, cards, hoje: HOJE, agora });
    expect(e.atrasadas.map((i) => [i.card.id, i.editor, i.noAr])).toEqual([
      ['na-pauta-atrasada', 'Téo Barreto', false],
      ['sobrou-atrasada', '', false],
      ['minha', 'Rui Paiva', false],
      ['no-ar-hoje-atrasada', 'Bruno Regis', true],
    ]);
  });

  it('o que sobrou: as claquetes de hoje sem editor, uma vez cada, sem a posição sem card', () => {
    const e = edicaoDoDia({ posicoes: [...posicoes, na('sobrou-1', '')], cards, hoje: HOJE, agora });
    expect(e.sobrou.map((s) => s.producao)).toEqual(['sobrou-1', 'sobrou-atrasada']);
    // a claquete que também tem editor noutra posição não sobrou
    expect(edicaoDoDia({ posicoes: [...posicoes, na('sobrou-1', 'Téo Barreto')], cards, hoje: HOJE, agora }).sobrou.map((s) => s.producao)).toEqual(['sobrou-atrasada']);
  });

  it('o card que já mora noutro bloco da pessoa vira a linha curta dele, sem repetir', () => {
    const e = edicaoDoDia({ posicoes, cards, hoje: HOJE, agora, ondeMora: new Map([['minha', 'pauta'], ['na-pauta-atrasada', 'panorama']]) });
    expect(e.atrasadas.map((i) => [i.card.id, i.curta])).toEqual([
      ['na-pauta-atrasada', 'panorama'],
      ['sobrou-atrasada', null],
      ['minha', 'pauta'],
      ['no-ar-hoje-atrasada', null],
    ]);
  });
});

describe('Amanhã (#275): a pauta de amanhã no Montar e as claquetes sem Produção', () => {
  const posicao = (editor: string, ...textos: string[]) => ({ editor, demandas: textos.map((texto) => ({ texto })) });
  const ehClaquete = (texto: string) => tipoDaLinha(texto.trim(), false) === 'claquete';
  it('conta as claquetes do rascunho, as sem editor (a vaga e o "para distribuir") e quem está fora', () => {
    const p = pautaDeAmanha({
      dia: '2026-12-02',
      estado: 'rascunho',
      posicoes: [posicao('Téo Barreto', 'Cozinha de Vó 02/12 SP', 'TRANSFORMAR DA A B'), posicao('', 'Rio Verão 03/12 RJ'), posicao('Bruno Regis')],
      paraDistribuir: [{ texto: 'Show da Tarde 02/12 SP' }],
      ehClaquete,
      ausencias: [
        { editor: 'Lia Moraes', de: '2026-12-02', ate: '2026-12-02' },
        { editor: 'lia moraes', de: '2026-11-30', ate: '2026-12-05' },
        { editor: 'Iara Lopes', de: '2026-12-03', ate: '2026-12-03' },
      ],
      semProducao: ['Feira do Livro 02/12 SP', 'feira do livro 02/12 sp', 'Show Novo 02/12 RJ'],
    });
    expect(p).toEqual({ dia: '2026-12-02', estado: 'rascunho', claquetes: 3, semEditor: 2, ausencias: 1, semProducao: ['Feira do Livro 02/12 SP', 'Show Novo 02/12 RJ'] });
  });

  it('conta como claquete o que a Pauta lê como claquete depois do cruzamento (#515: a do roteiro, sem data)', () => {
    const doRoteiro = new Set(['Mostra Fict 2027']);
    const p = pautaDeAmanha({ dia: '2026-12-02', estado: 'rascunho', posicoes: [posicao('', 'Mostra Fict 2027', 'COMUNICAÇÃO')], paraDistribuir: [], ausencias: [], ehClaquete: (t) => ehClaquete(t) || doRoteiro.has(t), semProducao: [] });
    expect([p.claquetes, p.semEditor]).toEqual([1, 1]);
  });

  it('o dia sem nada montado conta zero', () => {
    expect(pautaDeAmanha({ dia: '2026-12-02', estado: 'vazio', posicoes: [], paraDistribuir: [], ausencias: [], ehClaquete, semProducao: [] })).toEqual({ dia: '2026-12-02', estado: 'vazio', claquetes: 0, semEditor: 0, ausencias: 0, semProducao: [] });
  });
});

describe('as ausências que chegaram (#275)', () => {
  const agora = Date.parse('2026-12-01T18:00:00.000Z');
  const ha = (h: number) => new Date(agora - h * 3_600_000).toISOString();
  const a = (id: string, c: Partial<{ editor: string; tipo: 'ferias' | 'folga' | 'dm' | 'licenca'; de: string; ate: string; por: string | null; em: string; apagadaEm: string | null }> = {}) => ({
    id, editor: 'Lia Moraes', tipo: 'folga' as const, de: '2026-12-02', ate: '2026-12-02', observacao: '', por: 'iara@exemplo.com', em: ha(2), apagadaEm: null, ...c,
  });
  it('as marcadas por outra pessoa nos últimos dias, que ainda valem, a mais nova primeiro', () => {
    const l = ausenciasQueChegaram(
      [
        a('nova', { em: ha(1) }),
        a('ferias', { tipo: 'ferias', de: '2026-11-28', ate: '2026-12-10', em: ha(30) }),
        a('apagada', { apagadaEm: ha(1) }),
        a('passou', { de: '2026-11-29', ate: '2026-11-30' }),
        a('minha', { por: 'RUI@exemplo.com' }),
        a('velha', { em: ha(24 * 9) }),
      ],
      { hoje: '2026-12-01', agora, eu: 'rui@exemplo.com' },
    );
    expect(l.map((x) => x.id)).toEqual(['nova', 'ferias']);
  });
});

describe('o Administrador e o Convidado no Hoje (#276)', () => {
  it('o bloco Pendências é de quem cuida da Configuração, pela permissão (não pelo nome do papel)', () => {
    expect(blocosDoHoje(doPapel('admin')).colunas[0][0]).toBe('pendencias');
    expect(blocosDoHoje(['ver', 'configuracao']).colunas).toEqual([['pendencias', 'noar'], []]);
    for (const papel of ['designer', 'editor', 'redator', 'produtor', 'produtor-edicao']) expect(blocosDoHoje(doPapel(papel)).colunas.flat()).not.toContain('pendencias');
  });

  it('o Convidado liberado (só ver) tem o No ar hoje e os Avisos; o sem OK não tem nada (fica na tela de espera)', () => {
    expect(blocosDoHoje(['ver'])).toEqual({ colunas: [['noar'], []], lateral: ['avisos'] });
    expect(blocosDoHoje(doPapel('convidado')).colunas).toEqual([[], []]);
    // quem tem bloco de trabalho não vê o No ar hoje
    for (const papel of ['designer', 'editor', 'redator', 'produtor', 'produtor-edicao', 'admin']) expect(blocosDoHoje(doPapel(papel)).colunas.flat()).not.toContain('noar');
  });

  it('o No ar hoje: as que vão ao ar hoje, a arte que falta primeiro e as entregues no fim', () => {
    const c = (id: string, claquete: string, exibe: string | null, etapa: CardDaProducao['etapa']) => ({ id, claquete, exibe, etapa }) as CardDaProducao;
    const cards = [c('1', 'Show B 01/12', '2026-12-01', 'entregue'), c('2', 'Feira 01/12', '2026-12-01', 'produzindo'), c('3', 'Amanhã 02/12', '2026-12-02', 'entrada'), c('4', 'Cozinha 01/12', '2026-12-01', 'entrada'), c('5', 'Sem dia', null, 'entrada'), c('6', 'Bola 01/12', '2026-12-01', 'produzindo')];
    expect(noArHoje(cards, '2026-12-01').map((x) => x.id)).toEqual(['4', '6', '2', '1']);
    expect(noArHoje(cards, '2026-12-03')).toEqual([]);
  });

  it('o bloco Pendências (#595): só os assuntos com algo, as listas primeiro, as pessoas mais recentes primeiro', () => {
    const pessoas = [
      { email: 'ana@exemplo.com', nome: 'Ana', grupo: 'esperando', entrouEm: '2026-11-30T10:00:00Z' },
      { email: 'bia@exemplo.com', nome: '', grupo: 'esperando', entrouEm: '2026-12-01T09:00:00Z' },
      { email: 'caio@exemplo.com', nome: 'Caio', grupo: 'comOk', entrouEm: '2026-11-01T09:00:00Z' },
      { email: 'duda@exemplo.com', nome: 'Duda', grupo: 'comPapel', entrouEm: '2026-11-01T09:00:00Z' },
      { email: 'eva@exemplo.com', nome: 'Eva', grupo: 'ignorada', entrouEm: '2026-11-01T09:00:00Z' },
    ];
    const duplicadas = { id: 'duplicadas', nome: 'Duplicadas', total: 3, unidade: { um: 'caso', varios: 'casos' }, nomes: ['Show 01/12 SP', 'Feira 02/12 RJ'], claquetes: true } as const;
    const itens = blocoPendencias({ pessoas, novidades: 2, pendencias: [{ ...duplicadas, nomes: [...duplicadas.nomes] }], foraDoAr: [{ servico: 'Trello', desde: '2026-12-01T08:00:00Z' }] });
    // #595: as listas das Pendências primeiro, cada uma levando à aba dela; depois as pessoas e o sistema
    expect(itens.map((i) => [i.id, i.n, i.nomes, i.ir])).toEqual([
      ['duplicadas', 3, ['Show 01/12 SP', 'Feira 02/12 RJ'], { t: 'pendencias', aba: 'duplicadas' }],
      ['esperando', 2, ['bia@exemplo.com', 'Ana'], { t: 'configuracao', pagina: 'pessoas' }],
      ['semfuncao', 1, ['Caio'], { t: 'configuracao', pagina: 'pessoas' }],
      ['novidades', 2, [], { t: 'configuracao', pagina: 'pessoas' }],
      ['trello', 1, [], { t: 'configuracao', pagina: 'trello' }],
    ]);
    expect(itens[0]).toMatchObject({ titulo: 'Duplicadas', estado: 'entrada', unidade: { um: 'caso', varios: 'casos' }, claquetes: true, ver: 'Abrir a aba Duplicadas das Pendências' });
    expect(itens.at(-1)).toMatchObject({ titulo: 'Trello fora do ar', estado: 'falta', desde: '2026-12-01T08:00:00Z', unidade: null });
    expect(blocoPendencias({ pessoas: [], foraDoAr: [{ servico: 'Teable', desde: '' }] })).toEqual([{ id: 'teable', titulo: 'Banco de dados fora do ar', estado: 'falta', n: 1, unidade: null, nomes: [], claquetes: false, desde: null, ir: { t: 'configuracao', pagina: 'sistema' }, ver: 'Ver o Sistema na Configuração' }]);
    expect(blocoPendencias({ pessoas: pessoas.slice(3), novidades: 0, pendencias: [] })).toEqual([]);
  });

  it('uma lista nova das Pendências vira linha no bloco sozinha (#595): a linha traz o que o Hoje diz, e o Hoje não conhece lista pelo nome', () => {
    const nova = { id: 'nova' as IdDaListaAResolver, nome: 'Lista Nova', total: 1, unidade: { um: 'coisa', varios: 'coisas' }, nomes: ['Uma coisa'], claquetes: false };
    expect(blocoPendencias({ pessoas: [], pendencias: [nova] })).toEqual([{ id: 'nova', titulo: 'Lista Nova', estado: 'entrada', n: 1, unidade: { um: 'coisa', varios: 'coisas' }, nomes: ['Uma coisa'], claquetes: false, desde: null, ir: { t: 'pendencias', aba: 'nova' }, ver: 'Abrir a aba Lista Nova das Pendências' }]);
    // o Hoje desenha a linha só pelo que ela traz: nenhum id de lista no código dele
    const doHoje = readFileSync('src/ui/Hoje.tsx', 'utf8');
    for (const id of Object.keys(LISTAS_A_RESOLVER)) expect(doHoje, `o Hoje cita a lista ${id}`).not.toMatch(new RegExp(`['"]${id}['"]`));
  });

  it('os cadastros que o Teable recusou viram uma linha do sistema, com os itens; sem recusados, nada', () => {
    const show = { item: 'a key SHOW, da atração Show Inventado' };
    const rui = { item: 'o redator Rui Campos' };
    expect(blocoPendencias({ pessoas: [], recusados: [] })).toEqual([]);
    expect(blocoPendencias({ pessoas: [], recusados: [show] })).toEqual([{ id: 'recusados', titulo: 'Cadastros recusados', estado: 'falta', n: 1, unidade: { um: 'cadastro', varios: 'cadastros' }, nomes: [show.item], claquetes: false, desde: null, ir: { t: 'configuracao', pagina: 'sistema' }, ver: 'Ver o Sistema na Configuração' }]);
    expect(blocoPendencias({ pessoas: [], recusados: [show, rui] })[0]).toMatchObject({ n: 2, nomes: [show.item, rui.item] });
    expect(blocoPendencias({ pessoas: [], novidades: 1, recusados: [show], foraDoAr: [{ servico: 'Teable', desde: '2026-12-04T10:00:00Z' }] }).map((i) => i.id)).toEqual(['novidades', 'teable', 'recusados']);
  });

  it('o bloco Pendências mostra quem tem um papel que mistura o Redator (#326), o conflito de antes, para o administrador resolver', () => {
    const pessoas = [
      { email: 'caio@exemplo.com', nome: 'Caio', grupo: 'comPapel', entrouEm: '2026-11-30T10:00:00Z', mistura: 'Redator e Editor' },
      { email: 'duda@exemplo.com', nome: 'Duda', grupo: 'comPapel', entrouEm: '2026-11-01T09:00:00Z' },
      { email: 'ana@exemplo.com', nome: 'Ana', grupo: 'esperando', entrouEm: '2026-11-30T10:00:00Z' },
    ];
    expect(blocoPendencias({ pessoas, novidades: 1 }).map((i) => [i.id, i.titulo, i.n, i.nomes, i.ir.t])).toEqual([
      ['esperando', 'Esperando o seu OK', 1, ['Ana'], 'configuracao'],
      ['mistura', 'Redator junto de outra função', 1, ['Caio'], 'configuracao'],
      ['novidades', 'Novidades nas Pessoas', 1, [], 'configuracao'],
    ]);
  });
});
