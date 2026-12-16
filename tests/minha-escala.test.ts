/* Minha escala no Hoje (#320; #323: 21 dias): os dias da pessoa (os 21 a partir de hoje: o turno, a folga, a
   ausência), agrupados por semana, os próximos plantões nos mesmos 21 dias e a regra do plantão, a mesma para a escala
   da arte e a da edição. O dia é o de São Paulo. Nomes inventados. */
import { describe, expect, it } from 'vitest';
import { blocosDoHoje } from '../src/modelo/hoje';
import { diaDaArte, diaDaEdicao, diasDaMinhaEscala, diasDaSuaSemana, folgasEFerias, proximosPlantoes, semanasDaMinhaEscala, ehDiaDePlantao, ehTurnoDePlantao, equipesDaEscala, minhaEscala, ordemDaEquipe, pedeASuaSemana, HASH_DA_SUA_SEMANA, type DiaNaEscala } from '../src/modelo/minhaEscala';
import { PAPEIS_INICIAIS, permissoesDoPapel } from '../src/modelo/papeis';
import { turnoDaArteNoDia, type EscalaDaArte } from '../src/modelo/escalaDaArte';
import { TURNOS_DA_ARTE_DE_FABRICA } from '../src/modelo/turnos';

const doPapel = (id: string) => permissoesDoPapel(id, PAPEIS_INICIAIS);
/** 1/12/2026 é uma terça. */
const TER = '2026-12-01';
const trabalha = (dia: string, turno = 'Manhã', inicio = '07:00', fim = '16:00', extra: Partial<Extract<DiaNaEscala, { estado: 'trabalha' }>> = {}): DiaNaEscala => ({ dia, estado: 'trabalha', turno, inicio, fim, ilha: '', marca: '', plantao: ehDiaDePlantao({ dia, turno, inicio, fim }), ...extra });

describe('a regra do plantão', () => {
  it('o sábado e o domingo são plantão (o mesmo plantão do prazo, #293), em qualquer turno', () => {
    expect(ehDiaDePlantao({ dia: '2026-12-05', turno: 'Manhã', inicio: '07:00', fim: '16:00' })).toBe(true);
    expect(ehDiaDePlantao({ dia: '2026-12-06', turno: 'Tarde', inicio: '14:00', fim: '22:00' })).toBe(true);
    expect(ehDiaDePlantao({ dia: '2026-12-04', turno: 'Manhã', inicio: '07:00', fim: '16:00' })).toBe(false);
  });

  it('os turnos especiais de plantão e lançamento (10h–19h e 18h–3h, contados pela produção da edição) são plantão em qualquer dia', () => {
    expect(ehTurnoDePlantao({ turno: '', inicio: '10:00', fim: '19:00' })).toBe(true);
    expect(ehTurnoDePlantao({ turno: '', inicio: '18:00', fim: '03:00' })).toBe(true);
    expect(ehDiaDePlantao({ dia: '2026-12-02', turno: '', inicio: '18:00', fim: '03:00' })).toBe(true);
    // os de todo dia não são: 6–14, 14–22, 22–6 e o 16–0 (diário)
    for (const [inicio, fim] of [['06:00', '14:00'], ['14:00', '22:00'], ['22:00', '06:00'], ['16:00', '00:00']]) expect(ehTurnoDePlantao({ turno: 'Tarde', inicio, fim })).toBe(false);
  });

  it('o turno com o nome de plantão ou de lançamento (o "Plantão" da Configuração) é plantão, sem caixa nem acento', () => {
    expect(ehTurnoDePlantao({ turno: 'Plantão', inicio: null, fim: null })).toBe(true);
    expect(ehTurnoDePlantao({ turno: 'LANCAMENTO', inicio: '09:00', fim: '18:00' })).toBe(true);
    expect(ehTurnoDePlantao({ turno: 'Manhã', inicio: null, fim: null })).toBe(false);
  });

  it('o plantão marcado na escala da arte (trabalhar num dia fora do padrão) é plantão, também num dia de semana', () => {
    expect(ehDiaDePlantao({ dia: '2026-12-02', turno: 'Manhã', inicio: '07:00', fim: '16:00', marcado: true })).toBe(true);
  });

  it('o turno que vira o dia conta no dia em que começou: a madrugada de sexta para sábado não é plantão, a de sábado é', () => {
    expect(ehDiaDePlantao({ dia: '2026-12-04', turno: 'Madrugada', inicio: '22:00', fim: '06:00' })).toBe(false);
    expect(ehDiaDePlantao({ dia: '2026-12-05', turno: 'Madrugada', inicio: '22:00', fim: '06:00' })).toBe(true);
  });
});

describe('os dias da minha escala', () => {
  it('os 21 dias a partir de hoje, completando a última semana até o domingo (#328), atravessando o mês', () => {
    const dias = diasDaMinhaEscala(TER);
    // a terça: os 21 dias acabam numa segunda (21/12); a semana vai até o domingo 27/12
    expect(dias).toHaveLength(27);
    expect(dias[0]).toBe(TER);
    expect(dias.at(-1)).toBe('2026-12-27');
    expect(diasDaMinhaEscala('2026-12-29').slice(0, 4)).toEqual(['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01']);
    expect(diasDaMinhaEscala('2026-12-29').at(-1)).toBe('2027-01-24');
  });

  it('um hoje em cada dia da semana: pelo menos os 21 dias, sempre até um domingo, sem passar de uma semana a mais', () => {
    // de segunda (7/12) a domingo (13/12)
    const esperado: [string, number, string][] = [
      ['2026-12-07', 21, '2026-12-27'],
      ['2026-12-08', 27, '2027-01-03'],
      ['2026-12-09', 26, '2027-01-03'],
      ['2026-12-10', 25, '2027-01-03'],
      ['2026-12-11', 24, '2027-01-03'],
      ['2026-12-12', 23, '2027-01-03'],
      ['2026-12-13', 22, '2027-01-03'],
    ];
    for (const [hoje, n, ultimo] of esperado) {
      const dias = diasDaMinhaEscala(hoje);
      expect([hoje, dias.length, dias.at(-1)]).toEqual([hoje, n, ultimo]);
      expect(new Date(`${dias.at(-1)}T12:00:00Z`).getUTCDay()).toBe(0);
      // as semanas: todas de segunda a domingo, menos a de hoje (que começa hoje)
      const semanas = semanasDaMinhaEscala(dias.map((dia) => trabalha(dia)), hoje);
      expect(semanas.slice(1).every((s) => s.dias.length === 7)).toBe(true);
    }
  });
});

describe('os dias e os próximos plantões', () => {
  const dias = diasDaMinhaEscala(TER).map((dia, i): DiaNaEscala => (i === 2 ? { dia, estado: 'folga', motivo: '' } : trabalha(dia)));

  it('os dias são os 21 a partir de hoje até o domingo; os plantões, os desses mesmos dias (#328: os da semana completada)', () => {
    const m = minhaEscala(dias, Date.parse('2026-12-01T15:00:00Z'))!;
    expect(m.hoje).toBe(TER);
    expect(m.dias.map((d) => d.dia)).toEqual(diasDaMinhaEscala(TER));
    expect(m.dias[2]).toEqual({ dia: '2026-12-03', estado: 'folga', motivo: '' });
    // os fins de semana em que trabalha, até o domingo da última semana (27/12)
    expect(m.plantoes.map((d) => d.dia)).toEqual(['2026-12-05', '2026-12-06', '2026-12-12', '2026-12-13', '2026-12-19', '2026-12-20', '2026-12-26', '2026-12-27']);
  });

  it('a virada do mês não esconde plantão: em 28/12, os plantões de janeiro entram', () => {
    const dias28 = diasDaMinhaEscala('2026-12-28').map((dia) => trabalha(dia));
    const m = minhaEscala(dias28, Date.parse('2026-12-28T15:00:00Z'))!;
    // em 28/12 (segunda), os 21 dias já acabam no domingo 17/1
    expect(m.plantoes.map((d) => d.dia)).toEqual(['2027-01-02', '2027-01-03', '2027-01-09', '2027-01-10', '2027-01-16', '2027-01-17']);
  });

  it('o hoje é o de São Paulo: às 23h de 30/11 em São Paulo (2h de 1/12 em UTC) ainda é 30/11', () => {
    const daVespera = [trabalha('2026-11-29'), trabalha('2026-11-30'), ...dias];
    const m = minhaEscala(daVespera, Date.parse('2026-12-01T02:00:00Z'))!;
    expect(m.hoje).toBe('2026-11-30');
    expect(m.dias[0].dia).toBe('2026-11-30');
    // 30/11 é segunda: os 21 dias já acabam no domingo 20/12; o que vem depois fica de fora
    expect(m.dias).toHaveLength(21);
    expect(m.dias.at(-1)!.dia).toBe('2026-12-20');
    expect(m.plantoes[0].dia).toBe('2026-12-05');
  });

  it('a folga e a ausência num fim de semana não são plantão', () => {
    const fim = dias.map((d): DiaNaEscala => (d.dia === '2026-12-05' ? { dia: d.dia, estado: 'ausente', motivo: 'férias até 6/12' } : d.dia === '2026-12-06' ? { dia: d.dia, estado: 'folga', motivo: '' } : d));
    expect(minhaEscala(fim, Date.parse('2026-12-01T15:00:00Z'))!.plantoes[0].dia).toBe('2026-12-12');
  });

  it('sem escala nenhuma nos dias, não há bloco (null)', () => {
    expect(minhaEscala(diasDaMinhaEscala(TER).map((dia): DiaNaEscala => ({ dia, estado: 'sem', motivo: '' })), Date.parse('2026-12-01T15:00:00Z'))).toBeNull();
  });
});

describe('as próximas folgas e as férias (hoje-colunas)', () => {
  const t = (dia: string): DiaNaEscala => ({ dia, estado: 'trabalha', turno: 'Manhã', inicio: '07:00', fim: '16:00', ilha: '', marca: '', plantao: false });
  const f = (dia: string): DiaNaEscala => ({ dia, estado: 'folga', motivo: '' });
  const a = (dia: string, motivo: string): DiaNaEscala => ({ dia, estado: 'ausente', motivo });
  it('em períodos de dias seguidos, a partir de hoje; as férias pelo motivo escrito, nas duas escalas', () => {
    const dias = [f('2026-12-10'), t('2026-12-11'), f('2026-12-12'), f('2026-12-13'), t('2026-12-14'), a('2026-12-15', 'férias até 17/12'), a('2026-12-16', 'férias até 17/12'), a('2026-12-17', 'férias'), a('2026-12-18', 'DM'), f('2026-12-20')];
    expect(folgasEFerias({ hoje: '2026-12-11', dias })).toEqual({
      folgas: [{ de: '2026-12-12', ate: '2026-12-13' }, { de: '2026-12-20', ate: '2026-12-20' }],
      ferias: [{ de: '2026-12-15', ate: '2026-12-17' }],
    });
  });
  it('sem folga nem férias, as duas listas vazias', () => {
    expect(folgasEFerias({ hoje: '2026-12-11', dias: [t('2026-12-11')] })).toEqual({ folgas: [], ferias: [] });
  });
});

describe('as semanas da minha escala', () => {
  const dosDias = (hoje: string) => diasDaMinhaEscala(hoje).map((dia) => trabalha(dia));

  it('de segunda a domingo, com o período; os plantões de cada uma; abertas as que têm os 7 dias a partir de hoje; a última inteira (#328)', () => {
    const s = semanasDaMinhaEscala(dosDias(TER), TER);
    expect(s.map((x) => [x.segunda, x.periodo, x.dias.length, x.plantoes, x.atual, x.recolhida])).toEqual([
      ['2026-11-30', '1 a 6/12', 6, 2, true, false],
      ['2026-12-07', '7 a 13/12', 7, 2, false, false],
      ['2026-12-14', '14 a 20/12', 7, 2, false, true],
      ['2026-12-21', '21 a 27/12', 7, 2, false, true],
    ]);
  });

  it('na segunda, três semanas inteiras; só a primeira aberta', () => {
    const s = semanasDaMinhaEscala(dosDias('2026-12-07'), '2026-12-07');
    expect(s.map((x) => [x.periodo, x.dias.length, x.recolhida])).toEqual([
      ['7 a 13/12', 7, false],
      ['14 a 20/12', 7, true],
      ['21 a 27/12', 7, true],
    ]);
  });

  it('a semana da virada do mês escreve os dois meses', () => {
    const s = semanasDaMinhaEscala(dosDias('2026-12-28'), '2026-12-28');
    expect(s.map((x) => x.periodo)).toEqual(['28/12 a 3/1', '4 a 10/1', '11 a 17/1']);
  });
});

describe('o dia pela escala da arte', () => {
  const ANA = 'ana.lima@exemplo.com';
  const escala: EscalaDaArte = {
    padroes: [{ email: ANA, turno: 'manha', dias: [1, 2, 3, 4, 5] }],
    excecoes: [
      { id: 'x1', email: ANA, tipo: 'folga', de: '2026-12-02', ate: '2026-12-02', turno: null, observacao: '' },
      { id: 'x2', email: ANA, tipo: 'plantao', de: '2026-12-05', ate: '2026-12-05', turno: 'noite', observacao: '' },
      { id: 'x3', email: ANA, tipo: 'troca', de: '2026-12-03', ate: '2026-12-03', turno: 'noite', observacao: '' },
      { id: 'x4', email: ANA, tipo: 'ferias', de: '2026-12-14', ate: '2026-12-18', turno: null, observacao: '' },
    ],
  };
  const dia = (d: string) => diaDaArte(turnoDaArteNoDia(ANA, d, escala, TURNOS_DA_ARTE_DE_FABRICA), d);

  it('o turno com as horas; a troca e o plantão marcados', () => {
    expect(dia('2026-12-01')).toEqual({ dia: '2026-12-01', estado: 'trabalha', turno: 'Manhã', inicio: '07:00', fim: '16:00', ilha: '', marca: '', plantao: false });
    expect(dia('2026-12-03')).toMatchObject({ estado: 'trabalha', turno: 'Noite', inicio: '16:00', fim: '00:30', marca: 'troca de turno', plantao: false });
    expect(dia('2026-12-05')).toMatchObject({ estado: 'trabalha', turno: 'Noite', marca: 'plantão', plantao: true });
  });

  it('a folga, o dia fora do padrão (folga) e as férias (ausência, com o fim)', () => {
    expect(dia('2026-12-02')).toEqual({ dia: '2026-12-02', estado: 'folga', motivo: '' });
    expect(dia('2026-12-06')).toEqual({ dia: '2026-12-06', estado: 'folga', motivo: '' });
    expect(dia('2026-12-15')).toEqual({ dia: '2026-12-15', estado: 'ausente', motivo: 'férias até 18/12' });
  });

  it('sem padrão: sem escala', () => {
    expect(diaDaArte(turnoDaArteNoDia('outra@exemplo.com', TER, escala, TURNOS_DA_ARTE_DE_FABRICA), TER)).toEqual({ dia: TER, estado: 'sem', motivo: '' });
  });

  it('#383: quem não bate ponto trabalha o dia sem turno e sem horário; o plantão marcado', () => {
    const semPonto: EscalaDaArte = { ...escala, padroes: [{ email: ANA, turno: null, dias: [1, 2, 3, 4, 5] }], semPonto: [ANA] };
    const sem = (d: string) => diaDaArte(turnoDaArteNoDia(ANA, d, semPonto, TURNOS_DA_ARTE_DE_FABRICA), d);
    expect(sem('2026-12-01')).toEqual({ dia: '2026-12-01', estado: 'trabalha', turno: '', inicio: null, fim: null, ilha: '', marca: '', plantao: false });
    expect(sem('2026-12-02')).toEqual({ dia: '2026-12-02', estado: 'folga', motivo: '' });
    expect(sem('2026-12-05')).toMatchObject({ estado: 'trabalha', turno: '', inicio: null, marca: 'plantão', plantao: true });
  });
});

describe('o dia pela escala da edição', () => {
  const naEscala = { dia: TER, editor: 'Téo Barreto', ilha: 'AVID 3', turno: 'Tarde', horario: '14h às 22h', divide: [] };

  it('a posição do dia: o turno, as horas e a ilha', () => {
    expect(diaDaEdicao({ dia: TER, naEscala, fora: null, conhecido: true })).toEqual({ dia: TER, estado: 'trabalha', turno: 'Tarde', inicio: '14:00', fim: '22:00', ilha: 'AVID 3', marca: '', plantao: false });
    // o turno especial é plantão num dia de semana
    expect(diaDaEdicao({ dia: TER, naEscala: { ...naEscala, turno: '', horario: '18h às 3h' }, fora: null, conhecido: true })).toMatchObject({ inicio: '18:00', fim: '03:00', plantao: true });
  });

  it('a ausência vale por cima; o dia conhecido sem a pessoa é folga; o dia sem escala, sem escala', () => {
    expect(diaDaEdicao({ dia: TER, naEscala, fora: 'DM', conhecido: true })).toEqual({ dia: TER, estado: 'ausente', motivo: 'DM' });
    expect(diaDaEdicao({ dia: TER, naEscala: null, fora: 'folga', conhecido: true })).toEqual({ dia: TER, estado: 'folga', motivo: '' });
    expect(diaDaEdicao({ dia: TER, naEscala: null, fora: null, conhecido: true })).toEqual({ dia: TER, estado: 'folga', motivo: '' });
    expect(diaDaEdicao({ dia: TER, naEscala: null, fora: null, conhecido: false })).toEqual({ dia: TER, estado: 'sem', motivo: '' });
  });

  it('o horário que não é horário fica sem as horas', () => {
    expect(diaDaEdicao({ dia: TER, naEscala: { ...naEscala, horario: 'a combinar' }, fora: null, conhecido: true })).toMatchObject({ estado: 'trabalha', turno: 'Tarde', inicio: null, fim: null });
  });
});

describe('as equipes e o bloco', () => {
  it('a equipe da arte para quem atribui arte, a da edição para quem edita; quem tem as duas vê as duas, a arte primeiro', () => {
    expect(equipesDaEscala(doPapel('designer'))).toEqual(['arte']);
    expect(equipesDaEscala(doPapel('produtor'))).toEqual(['arte']);
    expect(equipesDaEscala(doPapel('editor'))).toEqual(['edicao']);
    expect(equipesDaEscala(doPapel('produtor-edicao'))).toEqual(['edicao']);
    expect(equipesDaEscala(['ver', 'producoes', 'editar'])).toEqual(['arte', 'edicao']);
    expect(equipesDaEscala(doPapel('redator'))).toEqual([]);
  });

  it('o bloco Minha escala fica na coluna da direita, depois dos Avisos, de quem é de uma equipe (a Fila não mora no corpo)', () => {
    expect(blocosDoHoje(doPapel('designer')).lateral).toEqual(['avisos', 'escala']);
    expect(blocosDoHoje(doPapel('editor')).lateral).toEqual(['avisos', 'escala']);
    expect(blocosDoHoje(doPapel('redator')).lateral).toEqual(['avisos']);
  });

  it('na escala da equipe, você vem primeiro; os outros, na ordem de quem chama', () => {
    const pessoas = [{ nome: 'Ana' }, { nome: 'Téo Barreto' }, { nome: 'Bia' }];
    expect(ordemDaEquipe(pessoas, (p) => p.nome === 'Téo Barreto').map((p) => p.nome)).toEqual(['Téo Barreto', 'Ana', 'Bia']);
  });
});

describe('os próximos plantões com a supervisão do plantão (#384)', () => {
  const sab = { dia: '2026-12-05', estado: 'trabalha' as const, turno: 'Plantão 8h', inicio: '08:00', fim: '17:00', ilha: '', marca: 'plantão', plantao: true };
  const dom = { dia: '2026-12-06', estado: 'folga' as const, motivo: '' };
  const seg = { dia: '2026-12-07', estado: 'folga' as const, motivo: '' };
  const m = { dias: [sab, dom, seg], plantoes: [sab] };

  it('o plantão trabalhado e o dia em que supervisiona, juntos e na ordem', () => {
    expect(proximosPlantoes(m, ['2026-12-06', '2026-12-05'])).toEqual([
      { dia: '2026-12-05', d: sab, supervisiona: true },
      { dia: '2026-12-06', d: null, supervisiona: true },
    ]);
  });

  it('sem supervisão, só os plantões; o dia fora da minha escala não entra', () => {
    expect(proximosPlantoes(m)).toEqual([{ dia: '2026-12-05', d: sab, supervisiona: false }]);
    expect(proximosPlantoes(m, ['2027-01-02'])).toEqual([{ dia: '2026-12-05', d: sab, supervisiona: false }]);
  });
});

describe('diasDaSuaSemana (hoje-colunas: a tabela dos 21 dias)', () => {
  const escala = (hoje: string) => ({ dias: diasDaMinhaEscala(hoje).map((dia) => ({ dia, estado: 'sem' as const, motivo: '' })) });
  it.each([
    ['numa quarta', '2026-12-09', '2026-12-08'],
    ['num domingo', '2026-12-13', '2026-12-12'],
    ['numa segunda', '2026-12-14', '2026-12-13'],
  ])('%s, começa ontem e hoje é a segunda coluna', (_, hoje, ontem) => {
    const dias = diasDaSuaSemana(escala(hoje), hoje);
    expect(dias).toHaveLength(21);
    expect(dias.slice(0, 2)).toEqual([ontem, hoje]);
    expect(new Set(dias).size).toBe(21);
  });
});

describe('o endereço da Sua semana (o link do Teams)', () => {
  it('só #/semana (com ou sem a barra final) pede a Sua semana aberta; o Hoje comum não', () => {
    expect(pedeASuaSemana(HASH_DA_SUA_SEMANA)).toBe(true);
    expect(pedeASuaSemana('#/semana/')).toBe(true);
    expect(pedeASuaSemana('#/')).toBe(false);
    expect(pedeASuaSemana('')).toBe(false);
    expect(pedeASuaSemana('#/semanas')).toBe(false);
  });
});
