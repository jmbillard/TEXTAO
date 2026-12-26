/* A escala da arte (#224): o padrão de cada designer (o turno da arte e os dias da semana) e as exceções por data
   (folga, férias, troca de turno e plantão). A função que as diárias (#225) usam responde se a pessoa trabalhou no dia,
   em que turno e de que hora a que hora; a Noite (16h às 0h30) vira o dia. E-mails inventados. */
import { describe, expect, it } from 'vitest';
import { TURNOS_DA_ARTE_DE_FABRICA } from '../src/modelo/turnos';
import { ausenciaDoSupervisor, diasEscritos, ehDaArte, naoFazPlantao, excecaoDoPedido, padraoDoPedido, semanaDaArte, turnoDaArteNoDia, type EscalaDaArte, type ExcecaoDaArte } from '../src/modelo/escalaDaArte';

const turnos = TURNOS_DA_ARTE_DE_FABRICA;
const ANA = 'ana.lima@empresa.com';
const exc = (e: Partial<ExcecaoDaArte> & Pick<ExcecaoDaArte, 'tipo' | 'de'>): ExcecaoDaArte => ({ id: `x-${e.tipo}-${e.de}`, email: ANA, ate: e.de, turno: null, observacao: '', ...e });
// Ana: a Noite, de segunda a sexta (30/11/2026 é uma segunda)
const escala = (excecoes: ExcecaoDaArte[] = []): EscalaDaArte => ({ padroes: [{ email: ANA, turno: 'noite', dias: [1, 2, 3, 4, 5] }], excecoes });

describe('trabalhou no dia? Em que turno, de que hora a que hora (#224)', () => {
  it('no dia do padrão, o turno dele; a Noite vira o dia (termina 0h30 do dia seguinte)', () => {
    expect(turnoDaArteNoDia(ANA, '2026-11-30', escala(), turnos)).toEqual({
      trabalhou: true,
      motivo: 'padrao',
      turno: { id: 'noite', nome: 'Noite' },
      inicio: '2026-11-30T16:00',
      fim: '2026-12-01T00:30',
      minutos: 510,
      excecao: null,
    });
  });

  it('a Manhã fica no mesmo dia', () => {
    const manha: EscalaDaArte = { padroes: [{ email: ANA, turno: 'manha', dias: [1, 2, 3, 4, 5] }], excecoes: [] };
    expect(turnoDaArteNoDia(ANA, '2026-12-04', manha, turnos)).toMatchObject({ trabalhou: true, inicio: '2026-12-04T07:00', fim: '2026-12-04T16:00', minutos: 540 });
  });

  it('a Noite da virada do mês e do ano termina no dia seguinte', () => {
    const sempre: EscalaDaArte = { padroes: [{ email: ANA, turno: 'noite', dias: [0, 1, 2, 3, 4, 5, 6] }], excecoes: [] };
    expect(turnoDaArteNoDia(ANA, '2026-12-31', sempre, turnos)).toMatchObject({ inicio: '2026-12-31T16:00', fim: '2027-01-01T00:30' });
  });

  it('fora dos dias do padrão, não trabalhou; sem padrão, também não', () => {
    expect(turnoDaArteNoDia(ANA, '2026-11-29', escala(), turnos)).toEqual({ trabalhou: false, motivo: 'fora-do-padrao', excecao: null });
    expect(turnoDaArteNoDia('outra@empresa.com', '2026-11-30', escala(), turnos)).toEqual({ trabalhou: false, motivo: 'sem-padrao', excecao: null });
    // o padrão sem turno é o mesmo que sem padrão
    expect(turnoDaArteNoDia(ANA, '2026-11-30', { padroes: [{ email: ANA, turno: null, dias: [1] }], excecoes: [] }, turnos)).toMatchObject({ trabalhou: false, motivo: 'sem-padrao' });
  });

  it('o e-mail vale sem caixa e sem os espaços', () => {
    expect(turnoDaArteNoDia(' Ana.Lima@Empresa.com ', '2026-11-30', escala(), turnos)).toMatchObject({ trabalhou: true });
  });

  it('a folga tira o dia do padrão', () => {
    const folga = exc({ tipo: 'folga', de: '2026-12-01' });
    expect(turnoDaArteNoDia(ANA, '2026-12-01', escala([folga]), turnos)).toEqual({ trabalhou: false, motivo: 'folga', excecao: folga });
    // e só ele
    expect(turnoDaArteNoDia(ANA, '2026-12-02', escala([folga]), turnos)).toMatchObject({ trabalhou: true });
  });

  it('as férias tiram o período inteiro, as duas pontas incluídas', () => {
    const ferias = exc({ tipo: 'ferias', de: '2026-12-07', ate: '2026-12-18' });
    for (const dia of ['2026-12-07', '2026-12-11', '2026-12-18']) expect(turnoDaArteNoDia(ANA, dia, escala([ferias]), turnos)).toMatchObject({ trabalhou: false, motivo: 'ferias' });
    expect(turnoDaArteNoDia(ANA, '2026-12-04', escala([ferias]), turnos)).toMatchObject({ trabalhou: true });
    expect(turnoDaArteNoDia(ANA, '2026-12-21', escala([ferias]), turnos)).toMatchObject({ trabalhou: true });
  });

  it('a troca de turno: trabalha no dia, no outro turno', () => {
    const troca = exc({ tipo: 'troca', de: '2026-12-02', turno: 'manha' });
    expect(turnoDaArteNoDia(ANA, '2026-12-02', escala([troca]), turnos)).toEqual({
      trabalhou: true,
      motivo: 'troca',
      turno: { id: 'manha', nome: 'Manhã' },
      inicio: '2026-12-02T07:00',
      fim: '2026-12-02T16:00',
      minutos: 540,
      excecao: troca,
    });
  });

  it('o plantão: trabalha num dia fora do padrão, mesmo sem padrão', () => {
    const plantao = exc({ tipo: 'plantao', de: '2026-12-05', turno: 'noite' });
    expect(turnoDaArteNoDia(ANA, '2026-12-05', escala([plantao]), turnos)).toMatchObject({ trabalhou: true, motivo: 'plantao', inicio: '2026-12-05T16:00', fim: '2026-12-06T00:30' });
    expect(turnoDaArteNoDia(ANA, '2026-12-05', { padroes: [], excecoes: [plantao] }, turnos)).toMatchObject({ trabalhou: true, motivo: 'plantao' });
  });

  it('a exceção de um dia vale por cima das férias; a última marcada vale por cima das outras do mesmo dia', () => {
    const ferias = exc({ tipo: 'ferias', de: '2026-12-07', ate: '2026-12-18' });
    const plantao = exc({ tipo: 'plantao', de: '2026-12-10', turno: 'manha' });
    expect(turnoDaArteNoDia(ANA, '2026-12-10', escala([plantao, ferias]), turnos)).toMatchObject({ trabalhou: true, motivo: 'plantao' });
    const folga = exc({ id: 'depois', tipo: 'folga', de: '2026-12-10' });
    expect(turnoDaArteNoDia(ANA, '2026-12-10', escala([ferias, plantao, folga]), turnos)).toMatchObject({ trabalhou: false, motivo: 'folga' });
  });

  it('o turno que saiu da Configuração: trabalhou, com o id, sem o horário', () => {
    const plantao: EscalaDaArte = { padroes: [{ email: ANA, turno: 'madrugada', dias: [1] }], excecoes: [] };
    expect(turnoDaArteNoDia(ANA, '2026-11-30', plantao, turnos)).toEqual({ trabalhou: true, motivo: 'padrao', turno: { id: 'madrugada', nome: 'madrugada' }, inicio: null, fim: null, minutos: 0, excecao: null });
  });

  it('o horário do turno vem da Configuração (o salvo vale)', () => {
    const outros = [{ id: 'noite', nome: 'Noite', horario: '15h às 23h' }];
    expect(turnoDaArteNoDia(ANA, '2026-11-30', escala(), outros)).toMatchObject({ inicio: '2026-11-30T15:00', fim: '2026-11-30T23:00', minutos: 480 });
  });
});

describe('o padrão e a exceção do pedido (#224)', () => {
  it('o padrão: um turno da arte (ou nenhum) e os dias, sem repetir, na ordem', () => {
    expect(padraoDoPedido({ turno: 'noite', dias: [5, 1, 1, 3] }, turnos)).toEqual({ padrao: { turno: 'noite', dias: [1, 3, 5] } });
    expect(padraoDoPedido({ turno: null, dias: [] }, turnos)).toEqual({ padrao: { turno: null, dias: [] } });
    expect(padraoDoPedido({ turno: 'tarde', dias: [1] }, turnos)).toEqual({ erro: 'Esse turno não é um dos turnos da arte.' });
    expect(padraoDoPedido({ turno: 'noite', dias: [7] }, turnos)).toEqual({ erro: 'Os dias vão de 0 (domingo) a 6 (sábado).' });
    expect(padraoDoPedido({ turno: 'noite', dias: 'seg' }, turnos)).toEqual({ erro: 'Os dias vão de 0 (domingo) a 6 (sábado).' });
  });

  it('a folga, a troca e o plantão valem um dia; as férias, um período', () => {
    expect(excecaoDoPedido({ tipo: 'folga', de: '2026-12-01', ate: '2026-12-09' }, turnos)).toEqual({ excecao: { tipo: 'folga', de: '2026-12-01', ate: '2026-12-01', turno: null, observacao: '' } });
    expect(excecaoDoPedido({ tipo: 'ferias', de: '2026-12-07', ate: '2026-12-18', observacao: '  as de dezembro ' }, turnos)).toEqual({ excecao: { tipo: 'ferias', de: '2026-12-07', ate: '2026-12-18', turno: null, observacao: 'as de dezembro' } });
    expect(excecaoDoPedido({ tipo: 'troca', de: '2026-12-02', turno: 'manha' }, turnos)).toEqual({ excecao: { tipo: 'troca', de: '2026-12-02', ate: '2026-12-02', turno: 'manha', observacao: '' } });
  });

  it('recusa o que não serve', () => {
    expect(excecaoDoPedido({ tipo: 'dm', de: '2026-12-01' }, turnos)).toEqual({ erro: 'Tipo de exceção desconhecido (folga, férias, troca ou plantão).' });
    expect(excecaoDoPedido({ tipo: 'folga', de: '2026-02-30' }, turnos)).toEqual({ erro: 'Falta o dia.' });
    for (const de of ['2026-02-32', '2026-13-01']) expect(excecaoDoPedido({ tipo: 'folga', de }, turnos)).toEqual({ erro: 'Falta o dia.' });
    expect(excecaoDoPedido({ tipo: 'ferias', de: '2026-01-20', ate: '2026-02-32' }, turnos)).toEqual({ erro: 'O "até" é o último dia de férias, a partir do "de".' });
    expect(excecaoDoPedido({ tipo: 'ferias', de: '2026-12-07', ate: '2026-12-01' }, turnos)).toEqual({ erro: 'O "até" é o último dia de férias, a partir do "de".' });
    expect(excecaoDoPedido({ tipo: 'ferias', de: '2026-01-01', ate: '2027-06-01' }, turnos)).toEqual({ erro: 'Férias longas demais (até 366 dias).' });
    expect(excecaoDoPedido({ tipo: 'troca', de: '2026-12-02' }, turnos)).toEqual({ erro: 'A troca e o plantão dizem o turno.' });
    expect(excecaoDoPedido({ tipo: 'plantao', de: '2026-12-05', turno: 'tarde' }, turnos)).toEqual({ erro: 'Esse turno não é um dos turnos de plantão.' });
    expect(excecaoDoPedido({ tipo: 'folga', de: '2026-12-01', observacao: 'x'.repeat(201) }, turnos)).toEqual({ erro: 'Observação longa demais (até 200 letras).' });
  });
});

describe('quem é da arte e os dias escritos (#224)', () => {
  const papeis = [
    { id: 'designer', herda: null },
    { id: 'produtor', herda: 'designer' },
    { id: 'designer-2', herda: 'produtor' },
    { id: 'editor', herda: null },
    { id: 'admin', herda: null },
  ];
  it('o Designer e quem herda dele (o Produtor do design)', () => {
    expect(['designer', 'produtor', 'designer-2', 'editor', 'admin', 'sumiu'].filter((p) => ehDaArte(p, papeis))).toEqual(['designer', 'produtor', 'designer-2']);
  });

  it('os dias do padrão, de segunda a domingo', () => {
    expect(diasEscritos([1, 2, 3, 4, 5])).toBe('seg a sex');
    expect(diasEscritos([0, 1, 2, 3, 4, 5, 6])).toBe('todos os dias');
    expect(diasEscritos([1, 3, 5])).toBe('seg, qua e sex');
    expect(diasEscritos([6, 0])).toBe('sáb e dom');
    expect(diasEscritos([2, 3, 4, 6])).toBe('ter a qui e sáb');
    expect(diasEscritos([3])).toBe('qua');
    expect(diasEscritos([])).toBe('nenhum dia');
  });
});

describe('a semana da arte, para o calendário (#224)', () => {
  it('uma linha por pessoa, uma célula por dia, com o que vale e a exceção', () => {
    const folga = exc({ tipo: 'folga', de: '2026-12-01' });
    const s = semanaDaArte([{ email: ANA, nome: 'Ana Lima' }], '2026-11-30', escala([folga]), turnos);
    expect(s.dias).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(s.linhas).toHaveLength(1);
    expect(s.linhas[0].celulas.map((c) => (c.trabalhou ? c.turno?.nome : c.motivo))).toEqual(['Noite', 'folga', 'Noite', 'Noite', 'Noite', 'fora-do-padrao', 'fora-do-padrao']);
    expect(s.linhas[0].celulas[1]).toMatchObject({ dia: '2026-12-01', excecao: folga });
  });
});

describe('quem não bate ponto (#383): só os dias, sem turno e sem horário', () => {
  // Ana sem ponto: o padrão só com os dias (o turno guardado de antes não vale)
  const semPonto = (excecoes: ExcecaoDaArte[] = [], turno: string | null = null): EscalaDaArte => ({ padroes: [{ email: ANA, turno, dias: [1, 2, 3, 4, 5] }], excecoes, semPonto: [ANA] });

  it('no dia do padrão, trabalha sem turno e sem horário; fora dele, não; sem dia nenhum, sem escala', () => {
    expect(turnoDaArteNoDia(ANA, '2026-11-30', semPonto(), turnos)).toEqual({ trabalhou: true, motivo: 'padrao', turno: null, inicio: null, fim: null, minutos: 0, excecao: null });
    expect(turnoDaArteNoDia(ANA, '2026-11-30', semPonto([], 'noite'), turnos)).toMatchObject({ trabalhou: true, turno: null, inicio: null });
    expect(turnoDaArteNoDia(ANA, '2026-12-05', semPonto(), turnos)).toEqual({ trabalhou: false, motivo: 'fora-do-padrao', excecao: null });
    expect(turnoDaArteNoDia(ANA, '2026-11-30', { padroes: [{ email: ANA, turno: null, dias: [] }], excecoes: [], semPonto: [ANA] }, turnos)).toMatchObject({ trabalhou: false, motivo: 'sem-padrao' });
    // o e-mail sem caixa
    expect(turnoDaArteNoDia(ANA, '2026-11-30', { ...semPonto(), semPonto: ['Ana.Lima@Empresa.com'] }, turnos)).toMatchObject({ turno: null });
  });

  it('as exceções continuam: a folga e as férias não trabalham; o plantão trabalha, sem horário', () => {
    const folga = exc({ tipo: 'folga', de: '2026-12-01' });
    expect(turnoDaArteNoDia(ANA, '2026-12-01', semPonto([folga]), turnos)).toEqual({ trabalhou: false, motivo: 'folga', excecao: folga });
    const ferias = exc({ tipo: 'ferias', de: '2026-12-07', ate: '2026-12-11' });
    expect(turnoDaArteNoDia(ANA, '2026-12-09', semPonto([ferias]), turnos)).toMatchObject({ trabalhou: false, motivo: 'ferias' });
    const plantao = exc({ tipo: 'plantao', de: '2026-12-05' });
    expect(turnoDaArteNoDia(ANA, '2026-12-05', semPonto([plantao]), turnos)).toEqual({ trabalhou: true, motivo: 'plantao', turno: null, inicio: null, fim: null, minutos: 0, excecao: plantao });
    // o plantão sozinho (sem padrão) também
    expect(turnoDaArteNoDia(ANA, '2026-12-05', { padroes: [], excecoes: [plantao], semPonto: [ANA] }, turnos)).toMatchObject({ trabalhou: true, motivo: 'plantao', turno: null });
  });

  it('quem bate ponto não muda', () => {
    expect(turnoDaArteNoDia(ANA, '2026-11-30', { ...escala(), semPonto: ['outra@empresa.com'] }, turnos)).toMatchObject({ turno: { id: 'noite' }, inicio: '2026-11-30T16:00' });
  });

  it('o pedido: o padrão sem ponto guarda só os dias; o plantão vai sem turno; a troca de turno não existe', () => {
    expect(padraoDoPedido({ turno: 'noite', dias: [5, 1] }, turnos, { semPonto: true })).toEqual({ padrao: { turno: null, dias: [1, 5] } });
    expect(excecaoDoPedido({ tipo: 'plantao', de: '2026-12-05' }, turnos, { semPonto: true })).toEqual({ excecao: { tipo: 'plantao', de: '2026-12-05', ate: '2026-12-05', turno: null, observacao: '' } });
    expect(excecaoDoPedido({ tipo: 'plantao', de: '2026-12-05', turno: 'noite' }, turnos, { semPonto: true })).toMatchObject({ excecao: { turno: null } });
    expect(excecaoDoPedido({ tipo: 'troca', de: '2026-12-02', turno: 'noite' }, turnos, { semPonto: true })).toEqual({ erro: 'Quem não bate ponto não troca de turno: marque a folga ou o plantão.' });
    expect(excecaoDoPedido({ tipo: 'folga', de: '2026-12-01' }, turnos, { semPonto: true })).toMatchObject({ excecao: { tipo: 'folga' } });
  });

  it('a semana: o dia sem horário', () => {
    const s = semanaDaArte([{ email: ANA, nome: 'Ana Lima' }], '2026-11-30', semPonto([exc({ tipo: 'folga', de: '2026-12-01' })]), turnos);
    expect(s.linhas[0].celulas.map((c) => (c.trabalhou ? (c.turno?.nome ?? 'dia') : c.motivo))).toEqual(['dia', 'folga', 'dia', 'dia', 'dia', 'fora-do-padrao', 'fora-do-padrao']);
  });
});

describe('o horário de cada pessoa no plantão (#384)', () => {
  // os turnos de plantão da Configuração › Arte (em teste: ainda não há padrão)
  const dePlantao = [
    { id: 'sabado-8h', nome: 'Sábado 8h', horario: '8h às 17h' },
    { id: 'sabado-12h', nome: 'Sábado 12h', horario: '12h às 21h' },
  ];
  const comPlantao = (excecoes: ExcecaoDaArte[]): EscalaDaArte => ({ ...escala(excecoes), turnosDePlantao: dePlantao });

  it('o plantão num turno de plantão: o nome e o horário da lista (o salvo vale)', () => {
    const plantao = exc({ tipo: 'plantao', de: '2026-12-05', turno: 'sabado-12h', horario: '12h às 21h' });
    expect(turnoDaArteNoDia(ANA, '2026-12-05', comPlantao([plantao]), turnos)).toEqual({ trabalhou: true, motivo: 'plantao', turno: { id: 'sabado-12h', nome: 'Sábado 12h' }, inicio: '2026-12-05T12:00', fim: '2026-12-05T21:00', minutos: 540, excecao: plantao });
    const mudou = { ...comPlantao([plantao]), turnosDePlantao: [{ id: 'sabado-12h', nome: 'Sábado 12h', horario: '13h às 22h' }] };
    expect(turnoDaArteNoDia(ANA, '2026-12-05', mudou, turnos)).toMatchObject({ inicio: '2026-12-05T13:00', fim: '2026-12-05T22:00' });
  });

  it('o horário à mão (enquanto o padrão não fecha): o plantão com as horas escritas', () => {
    const plantao = exc({ tipo: 'plantao', de: '2026-12-06', horario: '10h às 19h' });
    expect(turnoDaArteNoDia(ANA, '2026-12-06', comPlantao([plantao]), turnos)).toEqual({ trabalhou: true, motivo: 'plantao', turno: { id: '', nome: 'Plantão' }, inicio: '2026-12-06T10:00', fim: '2026-12-06T19:00', minutos: 540, excecao: plantao });
  });

  it('o turno de plantão que saiu da lista fica com o horário de quando foi marcado', () => {
    const plantao = exc({ tipo: 'plantao', de: '2026-12-05', turno: 'domingo-10h', horario: '10h às 19h' });
    expect(turnoDaArteNoDia(ANA, '2026-12-05', comPlantao([plantao]), turnos)).toMatchObject({ turno: { id: '', nome: 'Plantão' }, inicio: '2026-12-05T10:00', fim: '2026-12-05T19:00' });
  });

  it('o plantão de antes, num turno da arte, continua valendo', () => {
    const plantao = exc({ tipo: 'plantao', de: '2026-12-05', turno: 'noite' });
    expect(turnoDaArteNoDia(ANA, '2026-12-05', comPlantao([plantao]), turnos)).toMatchObject({ turno: { id: 'noite', nome: 'Noite' }, inicio: '2026-12-05T16:00' });
  });

  it('o pedido: um turno de plantão (com o horário dele) ou o horário à mão, no padrão', () => {
    const o = { turnosDePlantao: dePlantao };
    expect(excecaoDoPedido({ tipo: 'plantao', de: '2026-12-05', turno: 'sabado-8h' }, turnos, o)).toEqual({ excecao: { tipo: 'plantao', de: '2026-12-05', ate: '2026-12-05', turno: 'sabado-8h', horario: '8h às 17h', observacao: '' } });
    expect(excecaoDoPedido({ tipo: 'plantao', de: '2026-12-06', horario: '10 as 19' }, turnos, o)).toEqual({ excecao: { tipo: 'plantao', de: '2026-12-06', ate: '2026-12-06', turno: null, horario: '10h às 19h', observacao: '' } });
    expect(excecaoDoPedido({ tipo: 'plantao', de: '2026-12-06', horario: 'cedo' }, turnos, o)).toEqual({ erro: 'O horário do plantão não é um horário ("cedo").' });
    expect(excecaoDoPedido({ tipo: 'plantao', de: '2026-12-06' }, turnos, o)).toEqual({ erro: 'A troca e o plantão dizem o turno.' });
    // o turno da arte continua aceito no plantão (o de antes)
    expect(excecaoDoPedido({ tipo: 'plantao', de: '2026-12-05', turno: 'manha' }, turnos, o)).toMatchObject({ excecao: { turno: 'manha', horario: null } });
    // a troca de turno não leva horário à mão
    expect(excecaoDoPedido({ tipo: 'troca', de: '2026-12-02', horario: '10h às 19h' }, turnos, o)).toEqual({ erro: 'A troca e o plantão dizem o turno.' });
  });

  it('quem não bate ponto continua com o plantão sem horário (#383)', () => {
    expect(excecaoDoPedido({ tipo: 'plantao', de: '2026-12-05', horario: '10h às 19h' }, turnos, { semPonto: true, turnosDePlantao: dePlantao })).toEqual({ excecao: { tipo: 'plantao', de: '2026-12-05', ate: '2026-12-05', turno: null, observacao: '' } });
  });
});

/* #394: quem não faz plantão (a marca no papel), o horário do plantão de quem não bate ponto (o total do dia), a
   supervisão num dia de folga (conta como trabalhado) e o aviso da supervisão (o supervisor de folga ou de férias). */
describe('o plantão e a supervisão na escala (#394)', () => {
  const RUI = 'rui.rocha@empresa.com';
  const LIA = 'lia.souza@empresa.com';
  const dePlantao = [
    { id: 'sabado-8h', nome: 'Sábado 8h', horario: '8h às 17h' },
    { id: 'sabado-12h', nome: 'Sábado 12h', horario: '12h às 21h' },
  ];
  const base = (excecoes: ExcecaoDaArte[], extra: Partial<EscalaDaArte> = {}): EscalaDaArte => ({
    padroes: [{ email: ANA, turno: 'noite', dias: [1, 2, 3, 4, 5] }, { email: RUI, turno: 'manha', dias: [1, 2, 3, 4, 5] }, { email: LIA, turno: null, dias: [1, 2, 3, 4, 5] }],
    excecoes,
    semPonto: [LIA],
    turnosDePlantao: dePlantao,
    ...extra,
  });

  it('quem não faz plantão: o pedido do plantão é recusado; a folga continua', () => {
    expect(excecaoDoPedido({ tipo: 'plantao', de: '2026-12-05', turno: 'sabado-8h' }, turnos, { semPlantao: true, turnosDePlantao: dePlantao })).toEqual({ erro: 'Quem não faz plantão não fica de plantão (a marca fica nos Papéis).' });
    expect(excecaoDoPedido({ tipo: 'folga', de: '2026-12-01' }, turnos, { semPlantao: true })).toMatchObject({ excecao: { tipo: 'folga' } });
    expect(naoFazPlantao('Eva@x.com', { semPlantao: ['eva@x.com'] })).toBe(true);
    expect(naoFazPlantao(ANA, { semPlantao: ['eva@x.com'] })).toBe(false);
  });

  it('o plantão de quem não bate ponto tem o horário total do dia: do primeiro início ao último fim de quem está de plantão', () => {
    const plantoes = [
      exc({ tipo: 'plantao', de: '2026-12-05', turno: 'sabado-8h', horario: '8h às 17h' }),
      exc({ tipo: 'plantao', de: '2026-12-05', email: RUI, id: 'r', turno: 'sabado-12h', horario: '12h às 21h' }),
      exc({ tipo: 'plantao', de: '2026-12-05', email: LIA, id: 'l' }),
    ];
    expect(turnoDaArteNoDia(LIA, '2026-12-05', base(plantoes), turnos)).toMatchObject({ trabalhou: true, motivo: 'plantao', turno: null, inicio: '2026-12-05T08:00', fim: '2026-12-05T21:00' });
    // sozinha no plantão: sem horário
    expect(turnoDaArteNoDia(LIA, '2026-12-05', base([plantoes[2]]), turnos)).toMatchObject({ turno: null, inicio: null, fim: null });
    // no dia de semana do padrão, continua sem horário
    expect(turnoDaArteNoDia(LIA, '2026-12-02', base(plantoes), turnos)).toMatchObject({ motivo: 'padrao', inicio: null });
  });

  it('supervisionar num dia de folga conta como dia trabalhado (sem horário); nas férias, não', () => {
    const supervisao = { rodizio: { ordem: [LIA], inicio: '2026-12-05' }, trocas: [] };
    // o sábado e o domingo, fora do padrão: supervisiona, trabalha
    expect(turnoDaArteNoDia(LIA, '2026-12-05', base([], { supervisao }), turnos)).toEqual({ trabalhou: true, motivo: 'supervisao', turno: null, inicio: null, fim: null, minutos: 0, excecao: null });
    expect(turnoDaArteNoDia(LIA, '2026-12-06', base([], { supervisao }), turnos)).toMatchObject({ trabalhou: true, motivo: 'supervisao' });
    // quem bate ponto também
    const daAna = { rodizio: { ordem: [ANA], inicio: '2026-12-05' }, trocas: [] };
    expect(turnoDaArteNoDia(ANA, '2026-12-05', base([], { supervisao: daAna }), turnos)).toMatchObject({ trabalhou: true, motivo: 'supervisao', turno: null });
    // a folga marcada no feriado em que supervisiona (a troca do feriado)
    const feriado = { rodizio: { ordem: [], inicio: null }, trocas: [{ id: 't', dia: '2026-12-08', email: LIA }] };
    expect(turnoDaArteNoDia(LIA, '2026-12-08', base([exc({ tipo: 'folga', de: '2026-12-08', email: LIA })], { supervisao: feriado }), turnos)).toMatchObject({ trabalhou: true, motivo: 'supervisao' });
    // nas férias, não
    const ferias = exc({ tipo: 'ferias', de: '2026-12-04', ate: '2026-12-10', email: LIA });
    expect(turnoDaArteNoDia(LIA, '2026-12-05', base([ferias], { supervisao }), turnos)).toMatchObject({ trabalhou: false, motivo: 'ferias' });
    // quem não supervisiona continua de folga
    expect(turnoDaArteNoDia(RUI, '2026-12-05', base([], { supervisao }), turnos)).toMatchObject({ trabalhou: false, motivo: 'fora-do-padrao' });
  });

  it('o aviso da supervisão: o supervisor da vez de folga ou de férias no dia (o rodízio não pula sozinho)', () => {
    const supervisao = { rodizio: { ordem: [LIA, ANA], inicio: '2026-12-05' }, trocas: [] };
    expect(ausenciaDoSupervisor('2026-12-05', base([], { supervisao }), turnos)).toBeNull();
    const ferias = exc({ tipo: 'ferias', de: '2026-12-04', ate: '2026-12-10', email: LIA });
    expect(ausenciaDoSupervisor('2026-12-05', base([ferias], { supervisao }), turnos)).toEqual({ email: LIA, motivo: 'ferias' });
    expect(ausenciaDoSupervisor('2026-12-06', base([ferias], { supervisao }), turnos)).toEqual({ email: LIA, motivo: 'ferias' });
    // o fim de semana seguinte é da Ana: sem aviso
    expect(ausenciaDoSupervisor('2026-12-12', base([ferias], { supervisao }), turnos)).toBeNull();
    const folga = exc({ tipo: 'folga', de: '2026-12-06', email: LIA });
    expect(ausenciaDoSupervisor('2026-12-05', base([folga], { supervisao }), turnos)).toBeNull();
    expect(ausenciaDoSupervisor('2026-12-06', base([folga], { supervisao }), turnos)).toEqual({ email: LIA, motivo: 'folga' });
    // trocado à mão: o aviso some
    const trocado = { ...supervisao, trocas: [{ id: 't', dia: '2026-12-05', email: ANA }] };
    expect(ausenciaDoSupervisor('2026-12-06', base([folga], { supervisao: trocado }), turnos)).toBeNull();
    // sem supervisão, nada
    expect(ausenciaDoSupervisor('2026-12-05', base([ferias]), turnos)).toBeNull();
  });
});
