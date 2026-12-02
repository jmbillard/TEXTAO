import { describe, expect, it } from 'vitest';
import { artesDoCardPeloTexto, artesForaDoTexto, casarPeloTexto, casarArtes, mudancasDoChecklist, mudancasDoTexto, type ItemDoChecklist } from '../src/modelo/checklistDoCard';

/* #255: a regra de casar a arte velha com a nova (pela posição e pela semelhança) e o que o checklist do card no Trello
   muda nas artes da Produção (o nome e a marca), lido ao abrir o card e na releitura periódica. */

describe('casarArtes: a arte velha com a nova', () => {
  it('o mesmo nome (sem caixa, acento e pontuação) casa, em qualquer posição', () => {
    expect(casarArtes(['HOJE', 'Amanhã!'], ['AMANHA', 'hoje'])).toEqual({ pares: [[0, 1], [1, 0]], sairam: [], entraram: [] });
  });

  it('a letra que faltava casa pela semelhança: "ON SECADA" vira "JON SECADA"', () => {
    expect(casarArtes(['ON SECADA', 'MARINA ELALI'], ['JON SECADA', 'MARINA ELALI'])).toEqual({ pares: [[0, 0], [1, 1]], sairam: [], entraram: [] });
  });

  it('a parecida vence a da mesma posição; a sem semelhança é arte nova e a velha saiu', () => {
    expect(casarArtes(['VINHETA', 'CHAMADA DO DIA'], ['CHAMADA DO DIAS', 'RODAPE NOVO'])).toEqual({ pares: [[1, 0]], sairam: [0], entraram: [1] });
  });

  it('na mesma posição, um pouco de semelhança basta (o texto reescrito em parte)', () => {
    expect(casarArtes(['A', 'ELIANA AO VIVO', 'C'], ['A', 'ELIANA HOJE', 'C'])).toEqual({ pares: [[0, 0], [1, 1], [2, 2]], sairam: [], entraram: [] });
  });

  it('a arte que cresceu no texto, com a velha inteira dentro, casa em qualquer posição', () => {
    expect(casarArtes(['HOJE', 'SABADO'], ['SABADO', 'HOJE NA PRAÇA DA MATRIZ'])).toEqual({ pares: [[0, 1], [1, 0]], sairam: [], entraram: [] });
    // pedaço de palavra não conta
    expect(casarArtes(['SAB'], ['SABADO A NOITE NA PRAÇA'])).toEqual({ pares: [], sairam: [0], entraram: [0] });
  });

  it('nas parecidas em disputa, vence a mais parecida', () => {
    expect(casarArtes(['JOAO', 'JOANA'], ['JOANA S'])).toEqual({ pares: [[1, 0]], sairam: [0], entraram: [] });
  });

  it('a arte só nova entra; a só velha sai', () => {
    expect(casarArtes([], ['HOJE'])).toEqual({ pares: [], sairam: [], entraram: [0] });
    expect(casarArtes(['HOJE'], [])).toEqual({ pares: [], sairam: [0], entraram: [] });
  });
});

const item = (id: string, nome: string, feito = false): ItemDoChecklist => ({ id, nome, feito });

describe('mudancasDoChecklist: o checklist do card muda as artes da Produção', () => {
  it('a primeira leitura (o caso do usuário): o nome corrigido e as marcas do Trello entram', () => {
    expect(
      mudancasDoChecklist({
        artes: ['ON SECADA', 'MARINA ELALI'],
        marcadas: [],
        visto: null,
        trello: [item('i1', 'JON SECADA', true), item('i2', 'MARINA ELALI', true)],
        comEvento: () => false,
      }),
    ).toEqual([
      { tipo: 'arte-renomeada', antes: 'ON SECADA', depois: 'JON SECADA', item: 'i1' },
      { tipo: 'arte-marcada', antes: null, depois: 'JON SECADA', item: 'i1' },
      { tipo: 'arte-marcada', antes: null, depois: 'MARINA ELALI', item: 'i2' },
    ]);
  });

  it('a primeira leitura não desfaz a marca que o PROMeiro (ou o Padeiro) já mudou: o PROMeiro é dono do que foi feito nele', () => {
    expect(
      mudancasDoChecklist({ artes: ['HOJE', 'AMANHA'], marcadas: ['HOJE'], visto: null, trello: [item('i1', 'HOJE'), item('i2', 'AMANHA', true)], comEvento: (a) => a === 'HOJE' }),
    ).toEqual([{ tipo: 'arte-marcada', antes: null, depois: 'AMANHA', item: 'i2' }]);
  });

  it('a primeira leitura traz o item que só o Trello tem e deixa a arte que só o PROMeiro tem', () => {
    expect(mudancasDoChecklist({ artes: ['HOJE', 'SÓ AQUI'], marcadas: [], visto: null, trello: [item('i1', 'HOJE'), item('i9', 'RODAPE NOVO', true)], comEvento: () => false })).toEqual([
      { tipo: 'arte-incluida', antes: null, depois: 'RODAPE NOVO', item: 'i9' },
      { tipo: 'arte-marcada', antes: null, depois: 'RODAPE NOVO', item: 'i9' },
    ]);
  });

  it('o checklist vazio (ou o card sem checklist) não apaga nada', () => {
    expect(mudancasDoChecklist({ artes: ['HOJE'], marcadas: [], visto: null, trello: [], comEvento: () => false })).toEqual([]);
  });

  it('depois da primeira: só o que mudou no Trello desde a última leitura vale (a marca do Padeiro que o Trello não tem fica)', () => {
    const visto = { em: '2026-11-29T10:00:00.000Z', itens: [item('i1', 'HOJE'), item('i2', 'AMANHA')] };
    expect(mudancasDoChecklist({ artes: ['HOJE', 'AMANHA'], marcadas: ['HOJE'], visto, trello: [item('i1', 'HOJE'), item('i2', 'AMANHA')], comEvento: () => true })).toEqual([]);
  });

  it('depois da primeira: renomeado, marcado, desmarcado, incluído e apagado no Trello', () => {
    const visto = { em: '2026-11-29T10:00:00.000Z', itens: [item('i1', 'HOJE'), item('i2', 'AMANHA', true), item('i3', 'DOMINGO'), item('i4', 'SABADO')] };
    expect(
      mudancasDoChecklist({
        artes: ['HOJE', 'AMANHA', 'DOMINGO', 'SABADO'],
        marcadas: ['AMANHA'],
        visto,
        trello: [item('i1', 'HOJE AO VIVO', true), item('i2', 'AMANHA'), item('i3', 'DOMINGO'), item('i5', 'SEGUNDA')],
        comEvento: () => true,
      }),
    ).toEqual([
      { tipo: 'arte-renomeada', antes: 'HOJE', depois: 'HOJE AO VIVO', item: 'i1' },
      { tipo: 'arte-marcada', antes: null, depois: 'HOJE AO VIVO', item: 'i1' },
      { tipo: 'arte-desmarcada', antes: 'AMANHA', depois: null, item: 'i2' },
      { tipo: 'arte-incluida', antes: null, depois: 'SEGUNDA', item: 'i5' },
      { tipo: 'arte-apagada', antes: 'SABADO', depois: null, item: 'i4' },
    ]);
  });

  it('o que o próprio PROMeiro já espelhou no Trello não volta como mudança (a Produção já está assim)', () => {
    const visto = { em: '2026-11-29T10:00:00.000Z', itens: [item('i1', 'HOJE'), item('i2', 'AMANHA')] };
    expect(
      mudancasDoChecklist({ artes: ['HOJE AO VIVO', 'ALTERAÇÃO: COR'], marcadas: ['HOJE AO VIVO'], visto, trello: [item('i1', 'HOJE AO VIVO', true), item('i7', 'ALTERAÇÃO: COR')], comEvento: () => true }),
    ).toEqual([]);
  });
});

describe('mudancasDoTexto: o texto do roteiro mudado depois do envio', () => {
  it('a arte mudada no texto é renomeada; a nova entra; a apagada pede confirmação', () => {
    expect(
      mudancasDoTexto({
        visto: ['ON SECADA', 'MARINA ELALI', 'HOJE'],
        agora: ['JON SECADA', 'MARINA ELALI', 'AMANHA DE MANHA'],
        artes: ['ON SECADA', 'MARINA ELALI', 'HOJE'],
      }),
    ).toEqual({ renomear: [{ antes: 'ON SECADA', depois: 'JON SECADA' }], incluir: ['AMANHA DE MANHA'], sairam: ['HOJE'], mantidas: [], duvidas: [] });
  });

  it('o que o card já tem igual (o Trello renomeou antes, a alteração incluída) não muda de novo', () => {
    expect(mudancasDoTexto({ visto: ['ON SECADA'], agora: ['JON SECADA', 'RODAPE'], artes: ['JON SECADA', 'RODAPE'] })).toEqual({ renomear: [], incluir: [], sairam: [], mantidas: [], duvidas: [] });
  });

  it('a arte que o card já não tem (apagada lá) não pede confirmação', () => {
    expect(mudancasDoTexto({ visto: ['A', 'B'], agora: ['A'], artes: ['A'] })).toEqual({ renomear: [], incluir: [], sairam: [], mantidas: [], duvidas: [] });
  });
});

describe('a arte é um dado só (#338): o nome do card diferente do texto', () => {
  it('a arte do texto é achada no card pelo nome de antes, ou pela mais parecida', () => {
    expect(artesDoCardPeloTexto(['AO VIVO HOJE XYZ', 'PAREDAO'], ['PAREDAO', 'AO VIVO HOJE XYZ (BBB)'])).toEqual(['AO VIVO HOJE XYZ (BBB)', 'PAREDAO']);
    expect(artesDoCardPeloTexto(['ON SECADA'], ['CANTOR DA NOITE'], { 'CANTOR DA NOITE': ['ON SECADA'] })).toEqual(['CANTOR DA NOITE']);
    expect(artesDoCardPeloTexto(['HOJE A NOITE'], ['PAREDAO'])).toEqual([null]);
  });

  it('o caso do BBB: o card corrigido no Trello e o texto que perde o "XYZ": o card segue o texto, que mudou por último', () => {
    expect(
      mudancasDoTexto({
        visto: ['AO VIVO HOJE XYZ', 'PAREDAO'],
        agora: ['AO VIVO HOJE', 'PAREDAO'],
        artes: ['AO VIVO HOJE XYZ (BBB)', 'PAREDAO'],
        quandoNoCard: (a) => (a === 'AO VIVO HOJE XYZ (BBB)' ? '2026-12-01T10:00:00.000Z' : null),
        quandoNoTexto: '2026-12-01T11:00:00.000Z',
      }),
    ).toEqual({ renomear: [{ antes: 'AO VIVO HOJE XYZ (BBB)', depois: 'AO VIVO HOJE' }], incluir: [], sairam: [], mantidas: [], duvidas: [] });
  });

  it('o card mudou a arte depois do texto: vence o card, e a mudança do texto não some (vem em mantidas)', () => {
    expect(
      mudancasDoTexto({
        visto: ['AO VIVO HOJE XYZ'],
        agora: ['AO VIVO HOJE'],
        artes: ['AO VIVO HOJE XYZ (BBB)'],
        quandoNoCard: () => '2026-12-01T12:00:00.000Z',
        quandoNoTexto: '2026-12-01T11:00:00.000Z',
      }),
    ).toEqual({ renomear: [], incluir: [], sairam: [], mantidas: [{ texto: 'AO VIVO HOJE', card: 'AO VIVO HOJE XYZ (BBB)' }], duvidas: [] });
  });

  it('a arte que sai do texto com outro nome no card também pede confirmação', () => {
    expect(mudancasDoTexto({ visto: ['AO VIVO HOJE XYZ', 'PAREDAO'], agora: ['PAREDAO'], artes: ['AO VIVO HOJE XYZ (BBB)', 'PAREDAO'] }).sairam).toEqual(['AO VIVO HOJE XYZ (BBB)']);
  });

  it('#347: duas artes do card parecidas, sem nome de antes: nenhuma casa sozinha, e o texto fica na dúvida', () => {
    const artes = ['AO VIVO HOJE XYZ (BBB)', 'AO VIVO HOJE XYZ (TV)', 'PAREDAO'];
    expect(casarPeloTexto(['AO VIVO HOJE XYZ', 'PAREDAO'], artes)).toEqual({ doCard: [null, 'PAREDAO'], emDuvida: [['AO VIVO HOJE XYZ (TV)', 'AO VIVO HOJE XYZ (BBB)'], null] });
    // o nome de antes registrado tira a dúvida
    expect(artesDoCardPeloTexto(['AO VIVO HOJE XYZ'], artes, { 'AO VIVO HOJE XYZ (BBB)': ['AO VIVO HOJE XYZ'] })).toEqual(['AO VIVO HOJE XYZ (BBB)']);
    // a mudança do texto não muda o card: vira a pergunta
    expect(mudancasDoTexto({ visto: ['AO VIVO HOJE XYZ', 'PAREDAO'], agora: ['AO VIVO HOJE', 'PAREDAO'], artes })).toEqual({
      renomear: [],
      incluir: [],
      sairam: [],
      mantidas: [],
      duvidas: [{ texto: 'AO VIVO HOJE', antes: 'AO VIVO HOJE XYZ', opcoes: ['AO VIVO HOJE XYZ (TV)', 'AO VIVO HOJE XYZ (BBB)'] }],
    });
  });

  it('#347: uma claramente a mais parecida casa (a outra bem longe)', () => {
    expect(artesDoCardPeloTexto(['AO VIVO HOJE XYZ'], ['AO VIVO HOJE XYZ (BBB)', 'AO VIVO NA SEXTA'])).toEqual(['AO VIVO HOJE XYZ (BBB)']);
  });
});

describe('#372: a arte fora do texto (o "+ arte" da revisão e do card: um QR Code, a proposta da arte)', () => {
  it('a arte do card que nenhuma arte do texto acha é "fora do texto"; a do texto, não', () => {
    expect(artesForaDoTexto(['HOJE', 'PAREDAO'], ['HOJE', 'PAREDAO', 'QR CODE EXEMPLO.COM'])).toEqual(['QR CODE EXEMPLO.COM']);
  });

  it('a mesma regra do card que acha a arte do texto: o nome que ela já teve, a mais parecida e os itens de vários tipos', () => {
    // corrigida no Trello (o card venceu) e a mais parecida: continuam sendo a arte do texto
    expect(artesForaDoTexto(['ON SECADA', 'MARINA ELALI'], ['JON SECADA E BANDA', 'MARINA ELALI'], { 'JON SECADA E BANDA': ['ON SECADA'] })).toEqual([]);
    expect(artesForaDoTexto(['AO VIVO HOJE XYZ'], ['AO VIVO HOJE XYZ (BBB)', 'QR CODE'])).toEqual(['QR CODE']);
    expect(artesForaDoTexto(['HOJE (RDP)', 'HOJE (CRT)'], ['HOJE (RDP)', 'HOJE (CRT)'])).toEqual([]);
  });

  it('marcada no texto depois, a etiqueta sai', () => {
    expect(artesForaDoTexto(['HOJE', 'QR CODE EXEMPLO.COM'], ['HOJE', 'QR CODE EXEMPLO.COM'])).toEqual([]);
  });

  it('a releitura e o reenvio (V2) do roteiro não tiram a arte fora do texto do card nem perguntam "saiu do texto"', () => {
    const artes = ['ON SECADA', 'MARINA ELALI', 'QR CODE EXEMPLO.COM'];
    // a releitura: o texto mudou uma arte
    expect(mudancasDoTexto({ visto: ['ON SECADA', 'MARINA ELALI'], agora: ['JON SECADA', 'MARINA ELALI'], artes })).toEqual({ renomear: [{ antes: 'ON SECADA', depois: 'JON SECADA' }], incluir: [], sairam: [], mantidas: [], duvidas: [] });
    // o reenvio: a V2 tirou uma arte do texto e pôs outra; a de fora fica, sem a pergunta
    expect(mudancasDoTexto({ visto: ['ON SECADA', 'MARINA ELALI'], agora: ['ON SECADA', 'O CORAL'], artes }).sairam).toEqual(['MARINA ELALI']);
  });
});
