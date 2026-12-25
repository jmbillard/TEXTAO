import { describe, expect, it } from 'vitest';
import { andamentoDoTurno, artesDoDesigner, comoChamar, designDoDia, pracaDeTodas, quantasDistintas, semEditorPorDia } from '../src/modelo/diaDaPauta';
import { designNaPauta, type DesignNaPauta } from '../src/modelo/escalaNaPauta';
import type { LinhaDaPauta, ProducaoNaPauta } from '../src/modelo/pauta';
import { comOsEscalados } from '../src/modelo/pautaNaSanfona';

/* O dia aberto da Pauta, com a Edição e o Design lado a lado: as regras puras. Pessoas e claquetes inventadas;
   24/12/2026 é uma quinta. */

const DIA = '2026-12-24';
let n = 0;
const producao = (designers: string[], extra: Partial<ProducaoNaPauta> = {}): ProducaoNaPauta => ({ id: `p${++n}`, claquete: '', praca: 'SP', etapa: 'entregue', artes: 3, designers, alta: false, entradaEm: null, entregaEm: null, ...extra });
const linha = (texto: string, designers: string[] = [], extra: Partial<LinhaDaPauta> = {}): LinhaDaPauta => ({ id: texto, dia: DIA, editor: 'Gil', tipo: 'claquete', texto, turno: null, versoes: [], semVersao: texto, producoes: [producao(designers)], ...extra });
const naEscala = (nome: string, turno: string, inicio: string, fim: string): DesignNaPauta => ({ dia: DIA, nome, turno, horario: { inicio, fim } });
const resumo = (d: ReturnType<typeof designDoDia>) => d.turnos.map((t) => [t.nome, t.designers.map((x) => `${x.nome}: ${x.itens.map((l) => l.texto).join(', ')}`)]);

describe('a escala do design na Pauta', () => {
  const pessoas = [{ email: 'lara@x.com', nome: 'Lara Montes' }, { email: 'ivo@x.com', nome: 'Ivo Coutinho' }];
  const turnos = [{ id: 'manha', nome: 'Manhã', horario: '10h às 19h' }, { id: 'noite', nome: 'Noite', horario: '16h às 0h30' }];
  const escala = {
    padroes: [{ email: 'lara@x.com', turno: 'manha', dias: [1, 2, 3, 4, 5] }, { email: 'ivo@x.com', turno: 'noite', dias: [1, 2, 3, 4, 5] }],
    excecoes: [{ id: 'x', email: 'ivo@x.com', tipo: 'ferias' as const, de: DIA, ate: '2026-12-27', turno: null, observacao: '' }],
  };
  it('diz o turno de quem trabalha e quem está ausente; nas férias, só nos dias em que trabalharia', () => {
    expect(designNaPauta([DIA, '2026-12-27'], pessoas, escala, turnos, { comMotivo: false })).toEqual([
      { dia: DIA, nome: 'Lara Montes', turno: 'Manhã', horario: { inicio: '10:00', fim: '19:00' } },
      { dia: DIA, nome: 'Ivo Coutinho', turno: '', horario: null, ausente: true },
    ]);
  });
  it('o motivo só vai com `comMotivo`', () => {
    expect(designNaPauta([DIA], pessoas, escala, turnos, { comMotivo: true })[1]).toMatchObject({ ausente: true, motivo: 'férias' });
  });
});

describe('o Design do dia', () => {
  const escala = [naEscala('Victor Lemos', 'Noite', '16:00', '00:30'), naEscala('Lara Montes', 'Manhã', '10:00', '19:00'), naEscala('Ivo Coutinho', 'Manhã', '08:00', '17:00'), naEscala('Nina Falcão', 'Manhã', '08:00', '17:00')];
  const claquetes = [linha('A', ['Lara Montes', 'Ivo Coutinho']), linha('B', ['Victor Lemos']), linha('C', ['Caio Bastos'])];

  it('um turno por nome, na ordem do dia e do horário; quem não tem claquete fica de fora, e quem está fora da escala vai para o "Sem turno"', () => {
    expect(resumo(designDoDia(claquetes, escala, { voce: null, comVazios: false }))).toEqual([
      ['Manhã', ['Ivo Coutinho: A', 'Lara Montes: A']],
      ['Noite', ['Victor Lemos: B']],
      ['Sem turno', ['Caio Bastos: C']],
    ]);
  });
  it('quem olha vem primeiro no turno dele, também sem claquete; para quem monta, aparecem todos', () => {
    expect(resumo(designDoDia(claquetes, escala, { voce: 'Nina Falcão', comVazios: false }))[0]).toEqual(['Manhã', ['Nina Falcão: ', 'Ivo Coutinho: A', 'Lara Montes: A']]);
    expect(resumo(designDoDia(claquetes, escala, { voce: null, comVazios: true }))[0]).toEqual(['Manhã', ['Ivo Coutinho: A', 'Nina Falcão: ', 'Lara Montes: A']]);
  });
  it('o ausente com claquete aparece só no "Sem turno", com o motivo ou "ausente"; o sem claquete, entre os ausentes', () => {
    const fora: DesignNaPauta[] = [{ dia: DIA, nome: 'Caio Bastos', turno: '', horario: null, ausente: true }, { dia: DIA, nome: 'Lia Prado', turno: '', horario: null, ausente: true, motivo: 'folga' }];
    const d = designDoDia(claquetes, [...escala, ...fora], { voce: null, comVazios: false });
    expect(d.turnos.at(-1)).toMatchObject({ nome: 'Sem turno', designers: [{ nome: 'Caio Bastos', semHorario: 'ausente' }] });
    expect(d.ausentes).toEqual([{ nome: 'Lia Prado', motivo: 'folga' }]);
  });
  it('a claquete de dois designers conta uma vez', () => {
    expect(quantasDistintas(designDoDia(claquetes, escala, { voce: null, comVazios: false }).turnos[0].designers)).toBe(1);
  });
});

describe('quantas artes são do designer', () => {
  it('só na claquete de mais de um, pelas artes em que alguém foi posto', () => {
    const l = linha('A', [], { producoes: [producao(['Lara Montes', 'Ivo Coutinho'], { artesDe: { 'Lara Montes': 2, 'Ivo Coutinho': 1 } })] });
    expect([artesDoDesigner(l, 'Lara Montes'), artesDoDesigner(l, 'ivo coutinho')]).toEqual([2, 1]);
    expect(artesDoDesigner(linha('B', ['Lara Montes']), 'Lara Montes')).toBeNull();
    expect(artesDoDesigner(linha('C', ['Lara Montes', 'Ivo Coutinho']), 'Lara Montes')).toBeNull();
  });
  it('a praça de um designer só é toda dele', () => {
    const l = linha('A', [], { producoes: [producao(['Lara Montes']), producao(['Ivo Coutinho'], { praca: 'RJ', artes: 5 })] });
    expect(artesDoDesigner(l, 'Ivo Coutinho')).toBe(5);
  });
});

describe('como cada um é chamado no dia', () => {
  it('o primeiro nome; o xará leva a inicial; a inicial repetida, o último nome inteiro', () => {
    const c = comoChamar(['Victor Prado', 'Victor Lemos', 'Lara Pires', 'Lara Peixoto', 'Lara Montes', 'Ivo Coutinho', 'Ivo Coutinho']);
    expect([...c.values()]).toEqual(['Victor P.', 'Victor L.', 'Lara Pires', 'Lara Peixoto', 'Lara M.', 'Ivo']);
  });
  it('com tudo igual, o nome todo', () => {
    expect([...comoChamar(['Ana Lia Reis', 'Ana Maria Reis']).values()]).toEqual(['Ana Lia Reis', 'Ana Maria Reis']);
  });
});

describe('o turno agora', () => {
  const as = (hora: string, dia = DIA) => Date.parse(`${dia}T${hora}:00-03:00`);
  it('diz quanto já passou, também depois da meia-noite no turno que começou na véspera; fora dele, null', () => {
    expect(andamentoDoTurno(DIA, { inicio: '06:00', fim: '15:00' }, as('09:00'))).toBeCloseTo(1 / 3);
    expect(andamentoDoTurno(DIA, { inicio: '22:00', fim: '06:00' }, as('02:00', '2026-12-25'))).toBeCloseTo(0.5);
    expect(andamentoDoTurno(DIA, { inicio: '06:00', fim: '15:00' }, as('15:00'))).toBeNull();
    expect(andamentoDoTurno('2026-12-25', { inicio: '06:00', fim: '15:00' }, as('09:00'))).toBeNull();
  });
});

describe('o resto do dia', () => {
  it('a praça vai na cabeça só quando é a de todas as claquetes', () => {
    const outra = linha('B', [], { producoes: [producao([], { praca: 'RJ' })] });
    expect(pracaDeTodas([{ itens: [linha('A'), linha('C')] }])).toBe('SP');
    expect(pracaDeTodas([{ itens: [linha('A'), outra] }])).toBeNull();
  });
  it('para escalar: as do dia aberto primeiro, depois as dos outros dias, de hoje em diante', () => {
    const sem = (texto: string, dia: string) => linha(texto, [], { dia, editor: '' });
    expect(semEditorPorDia([sem('ontem', '2026-12-23'), sem('hoje', DIA), linha('com editor'), sem('sáb', '2026-12-26'), sem('sex', '2026-12-25')], DIA, '2026-12-26').map((l) => l.texto)).toEqual(['sáb', 'hoje', 'sex']);
  });
  it('o escalado sem claquete entra na ordem do horário, antes do que sobrou', () => {
    const coluna = (editor: string, inicio: string) => ({ editor, turno: { inicio, fim: '19:00' }, itens: [], infos: [], avisos: [] });
    const escala = [{ dia: DIA, editor: 'Bia Reis', ilha: '', turno: 'Manhã', horario: '7h às 16h', divide: [] }];
    expect(comOsEscalados([coluna('Ana Sá', '06:00'), coluna('Caio Lins', '10:00'), { ...coluna('', '06:00'), turno: null }], escala, DIA).map((c) => c.editor)).toEqual(['Ana Sá', 'Bia Reis', 'Caio Lins', '']);
  });
});
