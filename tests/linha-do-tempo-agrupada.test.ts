import { describe, expect, it } from 'vitest';
import { linhaDoTempoDoCard, type EventoDaLinha, type ItemDaLinhaDoTempo } from '../src/modelo/linhaDoTempo';
import { agrupamentoDoTempoDe, dobrarAutomacao, gruposDaLinhaDoTempo, quemMexeu, recusaDoAgrupamentoDoTempo } from '../src/modelo/gruposDaLinhaDoTempo';

/* A linha do tempo nova (#403, a E do #400): quem fez à parte da ação, a etapa de cada evento, os grupos (por etapa ou
   por data), a faixa de quem mexeu com a contagem e a dobra da automação do Trello. */

const ev = (tipo: EventoDaLinha['tipo'], quando: string, e: Partial<EventoDaLinha> = {}): EventoDaLinha => ({ tipo, antes: null, depois: null, quem: null, quando, ...e });

describe('quem fez, à parte da ação', () => {
  it('a pessoa vai no quem e a ação fica sem o nome; o que não diz quem fez fica sem quem', () => {
    const itens = linhaDoTempoDoCard([
      ev('criada', '2026-11-26T12:00:00Z', { depois: 'entrada' }),
      ev('designer-entrou', '2026-11-26T13:00:00Z', { depois: 'Ana Souza', quem: 'Ana Souza', origem: 'PROMeiro' }),
      ev('designer-entrou', '2026-11-26T13:05:00Z', { depois: 'Caio Prates', quem: 'Ana Souza', origem: 'PROMeiro' }),
      ev('designer-saiu', '2026-11-26T15:00:00Z', { antes: 'Caio Prates' }),
      ev('abriu-o-projeto', '2026-11-26T16:00:00Z', { depois: 'Caio Prates' }),
    ]);
    expect(itens.map((i) => [i.quem, i.acao])).toEqual([
      ['Caio Prates', 'abriu o projeto'],
      [null, 'Caio Prates saiu'],
      ['Ana Souza', 'atribuiu Caio Prates'],
      ['Ana Souza', 'pegou'],
      [null, 'entrou na Entrada'],
    ]);
  });

  it('sempre que se sabe quem fez, a pessoa aparece: a prioridade, a praça, a complexidade, a etapa e o prazo do card', () => {
    const itens = linhaDoTempoDoCard([
      ev('criada', '2026-11-26T12:00:00Z', { depois: 'entrada', quem: 'Bia Nunes' }),
      ev('campo', '2026-11-26T12:10:00Z', { campo: 'prioridade', depois: 'ALTA', quem: 'Eva Manhã' }),
      ev('campo', '2026-11-26T12:20:00Z', { campo: 'praca', depois: 'SP', quem: 'Lia Moraes' }),
      ev('campo', '2026-11-26T12:30:00Z', { campo: 'complexidade', depois: 'ALTA', quem: 'Lia Moraes' }),
      ev('etapa', '2026-11-26T12:40:00Z', { antes: 'entrada', depois: 'produzindo', quem: 'Dora Lima' }),
      ev('campo', '2026-11-26T12:50:00Z', { campo: 'entrega', depois: '2026-12-04T21:00:00Z', quem: 'Dora Lima' }),
      ev('arquivada', '2026-11-26T13:00:00Z', { antes: 'produzindo', depois: 'arquivada', quem: 'Dora Lima' }),
    ]);
    expect(itens.map((i) => [i.quem, i.acao.replace(/ \d.*$/, '')]).reverse()).toEqual([
      ['Bia Nunes', 'entrou na Entrada'],
      ['Eva Manhã', 'prioridade alta'],
      ['Lia Moraes', 'praça SP'],
      ['Lia Moraes', 'complexidade alta'],
      ['Dora Lima', 'em produção'],
      ['Dora Lima', 'prazo do card'],
      ['Dora Lima', 'arquivada'],
    ]);
  });

  it('a etiqueta automática não tem autor: fica sem quem (o traço)', () => {
    const [i] = linhaDoTempoDoCard([ev('etiqueta', '2026-11-26T12:00:00Z', { campo: 'SP', depois: 'automatica', quem: 'Lia Moraes' })]);
    expect(i).toMatchObject({ quem: null, acao: 'a etiqueta SP entrou (automática)' });
  });

  it('o evento só com o nome (sem o id de quem fez) leva o nome e a marca, para a bolinha neutra', () => {
    const [i] = linhaDoTempoDoCard([ev('arte-marcada', '2026-11-26T12:00:00Z', { depois: 'HOJE', quem: 'Caio Reis', quemSemId: true })]);
    expect(i).toMatchObject({ quem: 'Caio Reis', acao: 'marcou HOJE', quemSemId: true });
  });

  it('a automação do Trello é o quem da ação dela', () => {
    const [i] = linhaDoTempoDoCard([ev('etiqueta', '2026-11-26T12:00:00Z', { campo: 'EM APROVAÇÃO', depois: 'posta', quem: 'automação do Trello', automacao: true })]);
    expect(i).toMatchObject({ quem: 'automação do Trello', acao: 'pôs a etiqueta EM APROVAÇÃO', automacao: true });
  });
});

describe('a etapa de cada evento, das mudanças de etapa', () => {
  it('o evento fica na etapa em que aconteceu; a mudança de etapa abre a etapa nova', () => {
    const itens = linhaDoTempoDoCard([
      ev('criada', '2026-11-29T19:05:00Z', { depois: 'entrada' }),
      ev('campo', '2026-11-29T20:20:00Z', { campo: 'prioridade', depois: 'ALTA' }),
      ev('designer-entrou', '2026-11-30T12:41:00Z', { depois: 'Dora Lima', quem: 'Dora Lima' }),
      ev('etapa', '2026-11-30T12:41:30Z', { antes: 'entrada', depois: 'produzindo' }),
      ev('arte-marcada', '2026-12-01T21:47:00Z', { depois: 'OS 12 COZINHEIROS', quem: 'Lia Moraes' }),
      ev('etapa', '2026-12-02T13:00:00Z', { antes: 'produzindo', depois: 'entregue', quem: 'Lia Moraes' }),
    ], 'entregue');
    expect(itens.map((i) => [i.acao, i.etapa])).toEqual([
      ['entregou', 'entregue'],
      ['marcou OS 12 COZINHEIROS', 'produzindo'],
      ['em produção', 'produzindo'],
      ['pegou', 'entrada'],
      ['prioridade alta', 'entrada'],
      ['entrou na Entrada', 'entrada'],
    ]);
  });

  it('a mudança de etapa leva a marca, para a tela pôr a bolinha da etapa', () => {
    const itens = linhaDoTempoDoCard([ev('designer-entrou', '2026-11-30T12:41:00Z', { depois: 'Dora', quem: 'Dora' }), ev('etapa', '2026-11-30T12:41:30Z', { antes: 'entrada', depois: 'produzindo' })]);
    expect(itens.map((i) => !!i.abreEtapa)).toEqual([true, false]);
  });

  it('sem mudança de etapa, tudo fica na etapa de agora; antes da primeira mudança, na etapa de onde ela saiu', () => {
    expect(linhaDoTempoDoCard([ev('arte-marcada', '2026-12-01T21:47:00Z', { depois: 'X', quem: 'Lia' })], 'produzindo')[0].etapa).toBe('produzindo');
    const voltou = linhaDoTempoDoCard([ev('arte-marcada', '2026-12-01T21:47:00Z', { depois: 'X', quem: 'Lia' }), ev('etapa', '2026-12-01T22:00:00Z', { antes: 'produzindo', depois: 'entrada' })], 'entrada');
    expect(voltou.map((i) => i.etapa)).toEqual(['entrada', 'produzindo']);
  });

  it('o arquivar não abre etapa: o evento fica na etapa de antes', () => {
    const itens = linhaDoTempoDoCard([ev('etapa', '2026-12-01T10:00:00Z', { antes: 'entrada', depois: 'produzindo' }), ev('arquivada', '2026-12-01T11:00:00Z', { antes: 'produzindo', depois: 'arquivada' })], 'arquivada');
    expect(itens.map((i) => i.etapa)).toEqual(['produzindo', 'produzindo']);
  });

  it('na revisão, o que veio antes do card (o "chegou" e as versões do texto) fica em "Na revisão"; a versão depois do card, na etapa do card', async () => {
    const { linhaDoTempoDaRevisao } = await import('../src/modelo/linhaDoTempo');
    const versao = (quando: string, acao: string): ItemDaLinhaDoTempo => ({ quando, texto: `Bia ${acao}`, quem: 'Bia', acao, doPROMeiro: true });
    const itens = linhaDoTempoDaRevisao({
      eventos: [ev('criada', '2026-11-29T19:05:00Z', { depois: 'entrada' }), ev('etapa', '2026-11-30T12:41:30Z', { antes: 'entrada', depois: 'produzindo' })],
      chegou: '2026-11-29T18:48:00Z',
      doTexto: [versao('2026-11-29T18:48:30Z', 'criou o texto'), versao('2026-12-01T10:00:00Z', 'editou o texto')],
      etapaAtual: 'produzindo',
    });
    expect(itens.map((i) => [i.acao, i.etapa])).toEqual([
      ['editou o texto', 'produzindo'],
      ['em produção', 'produzindo'],
      ['entrou na Entrada', 'entrada'],
      ['criou o texto', 'revisao'],
      ['chegou', 'revisao'],
    ]);
  });
});

/* os itens já prontos, do mais novo para o mais velho (o "agora" é qua 2/12/2026 às 14h em São Paulo) */
const AGORA = Date.parse('2026-12-02T17:00:00Z');
const AUTO = 'automação do Trello';
const item = (quando: string, quem: string | null, acao: string, etapa: ItemDaLinhaDoTempo['etapa'], extra: Partial<ItemDaLinhaDoTempo> = {}): ItemDaLinhaDoTempo => ({ quando, quem, acao, texto: quem ? `${quem} ${acao}` : acao, doPROMeiro: false, etapa, ...(quem === AUTO ? { automacao: true } : {}), ...extra });
const ITENS = [
  item('2026-12-02T13:20:00Z', 'Lia Moraes', 'abriu o projeto', 'produzindo'),
  item('2026-12-02T12:02:00Z', AUTO, 'incluiu VOTE NO APP', 'produzindo'),
  item('2026-12-02T12:01:00Z', AUTO, 'pôs a etiqueta PRIORIDADE', 'produzindo'),
  item('2026-12-02T11:55:00Z', 'Eva Manhã', 'mudou o prazo para qui 3/12 15h', 'produzindo'),
  item('2026-12-01T21:47:00Z', 'Lia Moraes', 'marcou OS 12 COZINHEIROS', 'produzindo'),
  item('2026-11-30T12:41:30Z', null, 'em produção', 'produzindo'),
  item('2026-11-30T12:41:00Z', 'Dora Lima', 'pegou', 'entrada'),
  item('2026-11-29T19:06:00Z', AUTO, 'definiu o prazo: sex 4/12 18h', 'entrada'),
  item('2026-11-29T19:05:00Z', null, 'entrou na Entrada', 'entrada'),
  item('2026-11-29T18:48:00Z', null, 'chegou', 'revisao'),
  item('2026-11-20T18:48:00Z', 'Bia Nunes', 'criou o texto', 'revisao'),
];

describe('quem mexeu: a faixa com a contagem', () => {
  it('cada pessoa com o número de ações, na ordem de quem mexeu por último; a automação por último; o evento sem quem fica de fora', () => {
    expect(quemMexeu(ITENS)).toEqual([
      { quem: 'Lia Moraes', n: 2, automacao: false },
      { quem: 'Eva Manhã', n: 1, automacao: false },
      { quem: 'Dora Lima', n: 1, automacao: false },
      { quem: 'Bia Nunes', n: 1, automacao: false },
      { quem: AUTO, n: 3, automacao: true },
    ]);
  });
});

describe('quem mexeu, só pelo nome', () => {
  it('a pessoa que só aparece sem o id leva a marca (a bolinha neutra também na faixa); com um evento com o id, não', () => {
    const so = [item('2026-12-02T13:20:00Z', 'Caio Reis', 'marcou HOJE', 'produzindo', { quemSemId: true })];
    expect(quemMexeu(so)).toEqual([{ quem: 'Caio Reis', n: 1, automacao: false, quemSemId: true }]);
    expect(quemMexeu([...so, item('2026-12-02T13:00:00Z', 'Caio Reis', 'pegou', 'produzindo')])).toEqual([{ quem: 'Caio Reis', n: 2, automacao: false }]);
  });
});

describe('os grupos da linha do tempo', () => {
  it('por etapa: Entregue, Produzindo, Entrada e Na revisão, só as que têm evento; a mais nova abre', () => {
    const grupos = gruposDaLinhaDoTempo(ITENS, { por: 'etapa', agora: AGORA });
    expect(grupos.map((g) => [g.id, g.nome, g.itens.length, g.abertoDeInicio])).toEqual([
      ['produzindo', 'Produzindo', 6, true],
      ['entrada', 'Entrada', 3, false],
      ['revisao', 'Na revisão', 2, false],
    ]);
  });

  it('por data: Hoje, Ontem, o dia da semana e, depois de uma semana, a data; hoje e ontem abrem', () => {
    const grupos = gruposDaLinhaDoTempo(ITENS, { por: 'data', agora: AGORA });
    expect(grupos.map((g) => [g.id, g.nome, g.itens.length, g.abertoDeInicio])).toEqual([
      ['2026-12-02', 'Hoje', 4, true],
      ['2026-12-01', 'Ontem', 1, true],
      ['2026-11-30', 'Segunda', 2, false],
      ['2026-11-29', 'Domingo', 3, false],
      ['2026-11-20', 'sex 20/11', 1, false],
    ]);
  });

  it('sem hoje nem ontem, o grupo mais novo abre', () => {
    const grupos = gruposDaLinhaDoTempo(ITENS.slice(5), { por: 'data', agora: AGORA });
    expect(grupos.map((g) => g.abertoDeInicio)).toEqual([true, false, false]);
  });

  it('o filtro por pessoa deixa só as ações dela, e os grupos sem nenhuma somem', () => {
    const grupos = gruposDaLinhaDoTempo(ITENS, { por: 'etapa', filtro: 'Dora Lima', agora: AGORA });
    expect(grupos.map((g) => [g.id, g.itens.map((i) => i.acao)])).toEqual([['entrada', ['pegou']]]);
    expect(gruposDaLinhaDoTempo(ITENS, { por: 'data', filtro: AUTO, agora: AGORA }).map((g) => [g.nome, g.itens.length])).toEqual([['Hoje', 2], ['Domingo', 1]]);
  });
});

describe('a dobra da automação', () => {
  it('as ações seguidas da automação (duas ou mais) viram um passo só; a sozinha fica como está', () => {
    const passos = dobrarAutomacao(ITENS);
    expect(passos.map((p) => (p.tipo === 'automacao' ? `fez ${p.itens.length} mudanças` : p.item.acao))).toEqual([
      'abriu o projeto',
      'fez 2 mudanças',
      'mudou o prazo para qui 3/12 15h',
      'marcou OS 12 COZINHEIROS',
      'em produção',
      'pegou',
      'definiu o prazo: sex 4/12 18h',
      'entrou na Entrada',
      'chegou',
      'criou o texto',
    ]);
  });
});

describe('o agrupamento escolhido, lembrado por pessoa (card.tempo.agrupar)', () => {
  it('sem escolha (ou com uma que não vale), por etapa', () => {
    expect(agrupamentoDoTempoDe(undefined)).toBe('etapa');
    expect(agrupamentoDoTempoDe({ 'card.tempo.agrupar': 'data' })).toBe('data');
    expect(agrupamentoDoTempoDe({ 'card.tempo.agrupar': 'mes' })).toBe('etapa');
  });
  it('o servidor recusa o que não é etapa nem data', () => {
    expect(recusaDoAgrupamentoDoTempo('data')).toBe('');
    expect(recusaDoAgrupamentoDoTempo('mes')).not.toBe('');
  });
});
