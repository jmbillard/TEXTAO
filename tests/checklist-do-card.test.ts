import { describe, expect, it } from 'vitest';
import { artesDoCardPeloTexto, casarPeloTexto, casarArtes, mudancasDoChecklist, mudancasDoTexto, type ItemDoChecklist } from '../src/modelo/checklistDoCard';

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

/** O vínculo de cada arte do card com o nome de origem (o nome no roteiro): a cópia que ninguém mexeu. */
const intocadas = (artes: readonly string[]) => Object.fromEntries(artes.map((a) => [a, a]));
const NADA = { renomear: [], incluir: [], mantidas: [], sairam: [], apagar: [], duvidas: [] };

describe('mudancasDoTexto: a descida do roteiro para a cópia do card (#487, ADR 0014)', () => {
  it('o roteiro que passa a ter o nome do card (sem nada do de antes): a arte mexida fica e passa a ser intocada, nada sai', () => {
    const artes = ['SEGUNDA', 'PAREDAO'];
    expect(mudancasDoTexto({ visto: ['PRIMEIRA', 'PAREDAO'], agora: ['SEGUNDA', 'PAREDAO'], artes, origens: { SEGUNDA: 'PRIMEIRA', PAREDAO: 'PAREDAO' } })).toEqual({
      ...NADA,
      vinculos: [
        { card: 'SEGUNDA', origem: 'SEGUNDA' },
        { card: 'PAREDAO', origem: 'PAREDAO' },
      ],
    });
  });

  it('a arte intocada (o nome no card é o de origem) atualiza sozinha; o vínculo segue o roteiro', () => {
    const artes = ['ON SECADA', 'MARINA ELALI'];
    expect(mudancasDoTexto({ visto: artes, agora: ['JON SECADA', 'MARINA ELALI'], artes, origens: intocadas(artes) })).toEqual({
      ...NADA,
      renomear: [{ antes: 'ON SECADA', depois: 'JON SECADA' }],
      vinculos: [
        { card: 'JON SECADA', origem: 'JON SECADA' },
        { card: 'MARINA ELALI', origem: 'MARINA ELALI' },
      ],
    });
  });

  it('a arte mexida no card fica com o nome do card: o roteiro só avisa (mantidas) e o vínculo passa ao nome novo do roteiro', () => {
    const r = mudancasDoTexto({ visto: ['ON SECADA'], agora: ['JON SECADA'], artes: ['CANTOR DA NOITE'], origens: { 'CANTOR DA NOITE': 'ON SECADA' } });
    expect(r).toEqual({ ...NADA, mantidas: [{ texto: 'JON SECADA', card: 'CANTOR DA NOITE' }], vinculos: [{ card: 'CANTOR DA NOITE', origem: 'JON SECADA' }] });
  });

  it('a arte mexida que o roteiro passa a chamar com o nome do card volta a ser intocada, sem aviso', () => {
    const r = mudancasDoTexto({ visto: ['HOJE'], agora: ['HOJE 22H'], artes: ['HOJE 22H'], origens: { 'HOJE 22H': 'HOJE' } });
    expect(r).toEqual({ ...NADA, vinculos: [{ card: 'HOJE 22H', origem: 'HOJE 22H' }] });
  });

  it('o card mexido vence sempre, mesmo quando o roteiro mudou depois (nada de "vence quem mudou por último")', () => {
    const r = mudancasDoTexto({ visto: ['AO VIVO HOJE XYZ'], agora: ['AO VIVO HOJE'], artes: ['AO VIVO HOJE XYZ (BBB)'], origens: { 'AO VIVO HOJE XYZ (BBB)': 'AO VIVO HOJE XYZ' } });
    expect(r.renomear).toEqual([]);
    expect(r.mantidas).toEqual([{ texto: 'AO VIVO HOJE', card: 'AO VIVO HOJE XYZ (BBB)' }]);
  });

  it('a arte nova do roteiro entra sozinha no card, com o vínculo', () => {
    const artes = ['MARINA ELALI'];
    expect(mudancasDoTexto({ visto: artes, agora: ['MARINA ELALI', 'AMANHA DE MANHA'], artes, origens: intocadas(artes) })).toEqual({
      ...NADA,
      incluir: ['AMANHA DE MANHA'],
      vinculos: [
        { card: 'MARINA ELALI', origem: 'MARINA ELALI' },
        { card: 'AMANHA DE MANHA', origem: 'AMANHA DE MANHA' },
      ],
    });
  });

  it('a arte que saiu do roteiro: a feita fica no card (sairam); a não feita some (apagar)', () => {
    const artes = ['A FEITA', 'A POR FAZER', 'FICA'];
    const r = mudancasDoTexto({ visto: artes, agora: ['FICA'], artes, origens: intocadas(artes), feitas: ['A FEITA'] });
    expect(r.sairam).toEqual(['A FEITA']);
    expect(r.apagar).toEqual(['A POR FAZER']);
    expect(r.renomear).toEqual([]);
    expect(r.incluir).toEqual([]);
  });

  it('a mexida que saiu do roteiro segue a mesma regra, pelo nome do card', () => {
    const r = mudancasDoTexto({ visto: ['HOJE', 'FICA'], agora: ['FICA'], artes: ['HOJE 22H', 'FICA'], origens: { 'HOJE 22H': 'HOJE', FICA: 'FICA' }, feitas: ['HOJE 22H'] });
    expect(r.sairam).toEqual(['HOJE 22H']);
    expect(r.apagar).toEqual([]);
  });

  it('a arte de vários tipos: cada item ("HOJE (RDP)", "HOJE (CRT)") desce pelo vínculo dele', () => {
    const artes = ['HOJE (RDP)', 'HOJE (CRT)'];
    const r = mudancasDoTexto({ visto: artes, agora: ['AGORA (RDP)', 'AGORA (CRT)'], artes, origens: intocadas(artes) });
    expect(r.renomear).toEqual([
      { antes: 'HOJE (RDP)', depois: 'AGORA (RDP)' },
      { antes: 'HOJE (CRT)', depois: 'AGORA (CRT)' },
    ]);
  });

  it('o que o card já tem igual (o nome que o card já deu) não entra de novo', () => {
    const r = mudancasDoTexto({ visto: ['ON SECADA'], agora: ['ON SECADA', 'RODAPE'], artes: ['ON SECADA', 'RODAPE'], origens: { 'ON SECADA': 'ON SECADA' } });
    expect(r.incluir).toEqual([]);
    expect(r.vinculos).toContainEqual({ card: 'RODAPE', origem: 'RODAPE' });
  });

  it('a arte do roteiro que o card já não tem (apagada lá) não muda nada', () => {
    expect(mudancasDoTexto({ visto: ['A', 'B'], agora: ['A', 'B2'], artes: ['A'], origens: { A: 'A' } })).toEqual({ ...NADA, vinculos: [{ card: 'A', origem: 'A' }] });
  });

  it('sem o vínculo guardado (o card de antes do #487): a arte do texto é achada no card pelo nome, pelo nome de antes ou pela mais parecida', () => {
    // o card corrigido no Trello conta como mexido: fica com o nome dele, e o roteiro avisa
    const r = mudancasDoTexto({ visto: ['AO VIVO HOJE XYZ', 'PAREDAO'], agora: ['AO VIVO HOJE', 'PAREDAO'], artes: ['AO VIVO HOJE XYZ (BBB)', 'PAREDAO'] });
    expect(r.renomear).toEqual([]);
    expect(r.mantidas).toEqual([{ texto: 'AO VIVO HOJE', card: 'AO VIVO HOJE XYZ (BBB)' }]);
    expect(r.vinculos).toEqual([
      { card: 'AO VIVO HOJE XYZ (BBB)', origem: 'AO VIVO HOJE' },
      { card: 'PAREDAO', origem: 'PAREDAO' },
    ]);
    // a que tem o mesmo nome é intocada e atualiza
    expect(mudancasDoTexto({ visto: ['ON SECADA'], agora: ['JON SECADA'], artes: ['ON SECADA'] }).renomear).toEqual([{ antes: 'ON SECADA', depois: 'JON SECADA' }]);
  });
});

describe('a arte é um dado só (#338): o nome do card diferente do texto', () => {
  it('a arte do texto é achada no card pelo nome de antes, ou pela mais parecida', () => {
    expect(artesDoCardPeloTexto(['AO VIVO HOJE XYZ', 'PAREDAO'], ['PAREDAO', 'AO VIVO HOJE XYZ (BBB)'])).toEqual(['AO VIVO HOJE XYZ (BBB)', 'PAREDAO']);
    expect(artesDoCardPeloTexto(['ON SECADA'], ['CANTOR DA NOITE'], { 'CANTOR DA NOITE': ['ON SECADA'] })).toEqual(['CANTOR DA NOITE']);
    expect(artesDoCardPeloTexto(['HOJE A NOITE'], ['PAREDAO'])).toEqual([null]);
  });

  it('#347: duas artes do card parecidas, sem vínculo nem nome de antes: nenhuma casa sozinha, e o texto fica na dúvida', () => {
    const artes = ['AO VIVO HOJE XYZ (BBB)', 'AO VIVO HOJE XYZ (TV)', 'PAREDAO'];
    expect(casarPeloTexto(['AO VIVO HOJE XYZ', 'PAREDAO'], artes)).toEqual({ doCard: [null, 'PAREDAO'], emDuvida: [['AO VIVO HOJE XYZ (TV)', 'AO VIVO HOJE XYZ (BBB)'], null] });
    // o nome de antes registrado tira a dúvida
    expect(artesDoCardPeloTexto(['AO VIVO HOJE XYZ'], artes, { 'AO VIVO HOJE XYZ (BBB)': ['AO VIVO HOJE XYZ'] })).toEqual(['AO VIVO HOJE XYZ (BBB)']);
    // a mudança do texto não muda o card: vira a pergunta (também com o vínculo das outras guardado)
    const duvidas = [{ texto: 'AO VIVO HOJE', antes: 'AO VIVO HOJE XYZ', opcoes: ['AO VIVO HOJE XYZ (TV)', 'AO VIVO HOJE XYZ (BBB)'] }];
    expect(mudancasDoTexto({ visto: ['AO VIVO HOJE XYZ', 'PAREDAO'], agora: ['AO VIVO HOJE', 'PAREDAO'], artes }).duvidas).toEqual(duvidas);
    expect(mudancasDoTexto({ visto: ['AO VIVO HOJE XYZ', 'PAREDAO'], agora: ['AO VIVO HOJE', 'PAREDAO'], artes, origens: { PAREDAO: 'PAREDAO' } })).toEqual({ ...NADA, duvidas, vinculos: [{ card: 'PAREDAO', origem: 'PAREDAO' }] });
  });

  it('#347: uma claramente a mais parecida casa (a outra bem longe)', () => {
    expect(artesDoCardPeloTexto(['AO VIVO HOJE XYZ'], ['AO VIVO HOJE XYZ (BBB)', 'AO VIVO NA SEXTA'])).toEqual(['AO VIVO HOJE XYZ (BBB)']);
  });
});

describe('#372: a arte fora do texto (o "+ arte" da revisão e do card: um QR Code, a proposta da arte)', () => {
  it('a releitura e o reenvio (V2) do roteiro não tiram a arte fora do texto do card nem perguntam "saiu do texto"', () => {
    const artes = ['ON SECADA', 'MARINA ELALI', 'QR CODE EXEMPLO.COM'];
    // a releitura: o texto mudou uma arte
    const origens = { 'ON SECADA': 'ON SECADA', 'MARINA ELALI': 'MARINA ELALI' };
    expect(mudancasDoTexto({ visto: ['ON SECADA', 'MARINA ELALI'], agora: ['JON SECADA', 'MARINA ELALI'], artes, origens })).toMatchObject({ renomear: [{ antes: 'ON SECADA', depois: 'JON SECADA' }], incluir: [], apagar: [], sairam: [], duvidas: [] });
    // o reenvio: a V2 tirou uma arte do texto e pôs outra; a de fora fica, sem a pergunta
    // (a MARINA ELALI que saiu sem estar feita some, #487; a de fora, sem vínculo, fica)
    expect(mudancasDoTexto({ visto: ['ON SECADA', 'MARINA ELALI'], agora: ['ON SECADA', 'O CORAL'], artes, origens })).toMatchObject({ renomear: [], incluir: ['O CORAL'], apagar: ['MARINA ELALI'], duvidas: [] });
  });
});

describe('mudancasDoTexto: a arte dividida no texto (o "Dividir em N" da marca)', () => {
  const visto = ['ABRE O ANO', 'SABADO/ DOMINGO/ AMANHA/ HOJE', 'FESTA DA VIRADA'];
  const agora = ['ABRE O ANO', 'SABADO', 'DOMINGO', 'AMANHA', 'HOJE', 'FESTA DA VIRADA'];

  it('a arte de origem sai do card e os pedaços ficam no lugar dela, na mesma posição', () => {
    const r = mudancasDoTexto({ visto, agora, artes: visto, origens: intocadas(visto) });
    expect(r).toMatchObject({ renomear: [], incluir: ['SABADO', 'DOMINGO', 'AMANHA', 'HOJE'], apagar: ['SABADO/ DOMINGO/ AMANHA/ HOJE'], sairam: [], mantidas: [] });
    expect(r.ordem).toEqual(agora);
    expect(r.vinculos.map((v) => v.card)).toEqual(agora);
  });

  it('o card que já tem os pedaços (no fim): a de origem sai e os pedaços sobem para o lugar dela', () => {
    const artes = [...visto, 'SABADO', 'DOMINGO', 'AMANHA', 'HOJE'];
    const r = mudancasDoTexto({ visto, agora, artes, origens: intocadas(visto) });
    expect(r).toMatchObject({ renomear: [], incluir: [], apagar: ['SABADO/ DOMINGO/ AMANHA/ HOJE'] });
    expect(r.ordem).toEqual(agora);
  });

  it('a de origem mexida no card também sai: o texto a dividiu', () => {
    const artes = ['ABRE O ANO', 'SABADO/DOMINGO/AMANHA/HOJE!', 'FESTA DA VIRADA'];
    const r = mudancasDoTexto({ visto, agora, artes, origens: { ...intocadas(visto), 'SABADO/DOMINGO/AMANHA/HOJE!': visto[1] } });
    expect(r).toMatchObject({ apagar: ['SABADO/DOMINGO/AMANHA/HOJE!'], mantidas: [], incluir: ['SABADO', 'DOMINGO', 'AMANHA', 'HOJE'] });
    expect(r.ordem).toEqual(agora);
  });

  it('a de origem já feita fica (como a feita que sai do roteiro), com os pedaços logo depois dela', () => {
    const r = mudancasDoTexto({ visto, agora, artes: visto, origens: intocadas(visto), feitas: [visto[1]] });
    expect(r).toMatchObject({ apagar: [], sairam: [visto[1]], incluir: ['SABADO', 'DOMINGO', 'AMANHA', 'HOJE'] });
    expect(r.ordem).toEqual(['ABRE O ANO', visto[1], 'SABADO', 'DOMINGO', 'AMANHA', 'HOJE', 'FESTA DA VIRADA']);
  });

  it('a arte de vários tipos se divide em cada tipo', () => {
    const v = ['SABADO/DOMINGO (RDP)', 'SABADO/DOMINGO (CRT)'];
    const a = ['SABADO (RDP)', 'SABADO (CRT)', 'DOMINGO (RDP)', 'DOMINGO (CRT)'];
    const r = mudancasDoTexto({ visto: v, agora: a, artes: v, origens: intocadas(v) });
    expect(r).toMatchObject({ renomear: [], apagar: v });
    expect(r.ordem).toEqual(['SABADO (RDP)', 'DOMINGO (RDP)', 'SABADO (CRT)', 'DOMINGO (CRT)']);
  });

  it('o desfazer do dividir (os pedaços voltam a ser uma arte só) devolve a de origem ao lugar deles', () => {
    const r = mudancasDoTexto({ visto: agora, agora: visto, artes: agora, origens: intocadas(agora) });
    expect(r).toMatchObject({ renomear: [], incluir: [visto[1]], apagar: ['SABADO', 'DOMINGO', 'AMANHA', 'HOJE'] });
    expect(r.ordem).toEqual(visto);
  });

  it('sem divisão, nada de ordem nova', () => {
    expect(mudancasDoTexto({ visto, agora: [...visto, 'NOVA'], artes: visto, origens: intocadas(visto) })).not.toHaveProperty('ordem');
  });
});
