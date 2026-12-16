// @vitest-environment jsdom
/* O cartão do plantão da arte no Teams (#389), as regras sem rede: qual plantão começa num dia (o fim de semana, pelo
   sábado, ou o feriado), o retrato do plantão (o supervisor e, a cada dia, quem trabalha e o horário), o que mudou de
   um retrato para outro e o Adaptive Card. Nomes e e-mails inventados. */
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { cartaoDoPlantao, horarioDoPlantao, oQueMudouNoPlantao, plantaoQueComecaEm, quandoDoPlantao, retratoDoPlantao } from '../servidor/cartao-do-plantao.mjs';

const ANA = 'ana.lima@empresa.com';
const BIA = 'bia.souza@empresa.com';
const SUP = 'sup.visora@empresa.com';
const PESSOAS = [
  { email: ANA, nome: 'Ana Lima' },
  { email: BIA, nome: 'Bia Souza' },
  { email: SUP, nome: 'Sueli Visora' },
];
const TURNOS = [{ id: 'manha', nome: 'Manhã', horario: '7h às 16h' }];
const DE_PLANTAO = [
  { id: 'plantao-8h', nome: 'Plantão 8h', horario: '8h às 17h' },
  { id: 'plantao-12h', nome: 'Plantão 12h', horario: '12h às 21h' },
];
// sábado 5/12/2026 e domingo 6/12; o feriado, sexta 25/12
const SAB = '2026-12-05';
const DOM = '2026-12-06';
const NATAL = '2026-12-25';
const supervisao = { rodizio: { ordem: [SUP], inicio: '2026-11-01' }, trocas: [{ id: 't1', dia: NATAL, email: SUP }] };

const escala = {
  padroes: [{ email: ANA, turno: 'manha', dias: [1, 2, 3, 4, 5] }],
  excecoes: [
    { id: 'x1', email: ANA, tipo: 'plantao', de: SAB, ate: SAB, turno: 'plantao-8h', observacao: '' },
    { id: 'x2', email: BIA, tipo: 'plantao', de: SAB, ate: SAB, turno: null, horario: '12h às 21h', observacao: '' },
    { id: 'x3', email: BIA, tipo: 'plantao', de: DOM, ate: DOM, turno: 'plantao-8h', observacao: '' },
  ],
  semPonto: [SUP],
  turnosDePlantao: DE_PLANTAO,
};

describe('o plantão que começa num dia (#389)', () => {
  it('o fim de semana começa no sábado; o feriado é o dia de semana com o supervisor do feriado', () => {
    expect(plantaoQueComecaEm(SAB, supervisao.trocas)).toEqual({ chave: SAB, dias: [SAB, DOM] });
    expect(plantaoQueComecaEm(NATAL, supervisao.trocas)).toEqual({ chave: NATAL, dias: [NATAL] });
    // o domingo é do fim de semana que começou no sábado; a sexta comum não tem plantão
    expect(plantaoQueComecaEm(DOM, supervisao.trocas)).toBeNull();
    expect(plantaoQueComecaEm('2026-12-04', supervisao.trocas)).toBeNull();
  });

  it('o quando: "5 e 6/12" no fim de semana, "25/12" no feriado; a virada do mês com os dois meses', () => {
    expect(quandoDoPlantao({ chave: SAB, dias: [SAB, DOM] })).toBe('5 e 6/12');
    expect(quandoDoPlantao({ chave: NATAL, dias: [NATAL] })).toBe('25/12');
    expect(quandoDoPlantao({ chave: '2026-10-31', dias: ['2026-10-31', '2026-11-01'] })).toBe('31/10 e 1/11');
  });

  it('o horário escrito: "De 8h às 17h", com os minutos quando há', () => {
    expect(horarioDoPlantao('08:00', '17:00')).toBe('De 8h às 17h');
    expect(horarioDoPlantao('09:30', '18:15')).toBe('De 9h30 às 18h15');
    expect(horarioDoPlantao(null, null)).toBe('');
  });
});

describe('o retrato do plantão (#389)', () => {
  const plantao = { chave: SAB, dias: [SAB, DOM] };
  const retrato = retratoDoPlantao({ plantao, pessoas: PESSOAS, escala, turnos: TURNOS, supervisao });

  it('o supervisor e, a cada dia, quem trabalha, pelo horário; o turno de plantão e o horário à mão', () => {
    expect(retrato.supervisor).toEqual({ email: SUP, nome: 'Sueli Visora' });
    expect(retrato.dias).toEqual([
      {
        dia: SAB,
        pessoas: [
          { email: ANA, nome: 'Ana Lima', horario: 'De 8h às 17h' },
          { email: BIA, nome: 'Bia Souza', horario: 'De 12h às 21h' },
        ],
      },
      { dia: DOM, pessoas: [{ email: BIA, nome: 'Bia Souza', horario: 'De 8h às 17h' }] },
    ]);
  });

  it('#394: quem não bate ponto vai com o horário total do plantão do dia; o supervisor (no dia de folga) não entra como quem trabalha', () => {
    const LIA = 'lia.sem.ponto@empresa.com';
    const comLia = { ...escala, semPonto: [SUP, LIA], supervisao, excecoes: [...escala.excecoes, { id: 'x4', email: LIA, tipo: 'plantao', de: SAB, ate: SAB, turno: null, observacao: '' }] };
    const r = retratoDoPlantao({ plantao, pessoas: [...PESSOAS, { email: LIA, nome: 'Lia Sem Ponto' }], escala: comLia, turnos: TURNOS, supervisao });
    expect(r.dias[0].pessoas).toEqual([
      { email: ANA, nome: 'Ana Lima', horario: 'De 8h às 17h' },
      { email: LIA, nome: 'Lia Sem Ponto', horario: 'De 8h às 21h' },
      { email: BIA, nome: 'Bia Souza', horario: 'De 12h às 21h' },
    ]);
    expect(r.dias[1].pessoas.map((p: { email: string }) => p.email)).toEqual([BIA]);
  });

  it('no feriado, só quem está de plantão (o padrão do dia de semana não entra)', () => {
    const r = retratoDoPlantao({ plantao: { chave: NATAL, dias: [NATAL] }, pessoas: PESSOAS, escala: { ...escala, excecoes: [{ id: 'x9', email: BIA, tipo: 'plantao', de: NATAL, ate: NATAL, turno: 'plantao-12h', observacao: '' }] }, turnos: TURNOS, supervisao });
    expect(r.dias).toEqual([{ dia: NATAL, pessoas: [{ email: BIA, nome: 'Bia Souza', horario: 'De 12h às 21h' }] }]);
    expect(r.supervisor?.email).toBe(SUP);
  });

  it('o que mudou: o supervisor, quem entrou, quem saiu e o horário trocado', () => {
    expect(oQueMudouNoPlantao(retrato, retrato)).toEqual([]);
    const depois = {
      supervisor: { email: ANA, nome: 'Ana Lima' },
      dias: [
        { dia: SAB, pessoas: [{ email: ANA, nome: 'Ana Lima', horario: 'De 10h às 19h' }] },
        {
          dia: DOM,
          pessoas: [
            { email: BIA, nome: 'Bia Souza', horario: 'De 8h às 17h' },
            { email: SUP, nome: 'Sueli Visora', horario: '' },
          ],
        },
      ],
    };
    expect(oQueMudouNoPlantao(retrato, depois)).toEqual([
      'Supervisão: Sueli Visora → Ana Lima',
      'Sábado 5/12: Ana Lima, De 8h às 17h → De 10h às 19h',
      '− Sábado 5/12: De 12h às 21h – Bia Souza',
      '+ Domingo 6/12: Sueli Visora',
    ]);
  });
});

describe('o Adaptive Card do plantão (#389)', () => {
  const plantao = { chave: SAB, dias: [SAB, DOM] };
  const retrato = retratoDoPlantao({ plantao, pessoas: PESSOAS, escala, turnos: TURNOS, supervisao });
  /** Os textos do card, na ordem. */
  const textos = (c: unknown): string[] => (Array.isArray(c) ? c.flatMap(textos) : c && typeof c === 'object' ? [...('text' in c ? [String((c as { text: unknown }).text)] : []), ...Object.entries(c).filter(([k]) => k !== 'text').flatMap(([, v]) => textos(v))] : []);

  it('o título "Plantão", o supervisor e cada dia com "De 8h às 17h – Nome", no formato do cartão da pauta', () => {
    const c = cartaoDoPlantao(retrato, { plantao, link: 'https://promeiro.exemplo.com/#/semana' });
    expect(c).toMatchObject({ type: 'AdaptiveCard', version: '1.3' });
    expect(textos(c)).toEqual(['🗓️', 'PLANTÃO - 5 E 6/12', 'Supervisão: Sueli Visora', 'SÁBADO 5/12', 'De 8h às 17h – Ana Lima\nDe 12h às 21h – Bia Souza', 'DOMINGO 6/12', 'De 8h às 17h – Bia Souza']);
    // o link vai num botão (Action.OpenUrl), não no texto
    expect(c.actions).toEqual([{ type: 'Action.OpenUrl', title: 'Abrir a sua semana', url: 'https://promeiro.exemplo.com/#/semana' }]);
    expect(JSON.stringify(c)).not.toContain('](');
    // sem o endereço do PROMeiro, sem o botão
    expect(cartaoDoPlantao(retrato, { plantao }).actions).toBeUndefined();
  });

  it('o "Plantão atualizado" traz o que mudou antes do plantão inteiro; o dia sem ninguém diz', () => {
    const vazio = { ...retrato, supervisor: null, dias: [retrato.dias[0], { dia: DOM, pessoas: [] }] };
    const c = cartaoDoPlantao(vazio, { plantao, mudancas: ['− Domingo 6/12: De 8h às 17h – Bia Souza'], link: 'https://promeiro.exemplo.com/#/semana' });
    expect(c.actions).toEqual([{ type: 'Action.OpenUrl', title: 'Abrir a sua semana', url: 'https://promeiro.exemplo.com/#/semana' }]);
    const t = textos(c);
    expect(t.slice(0, 5)).toEqual(['🗓️', 'PLANTÃO ATUALIZADO - 5 E 6/12', 'sem supervisão', 'O que mudou', '− Domingo 6/12: De 8h às 17h – Bia Souza']);
    expect(t).toContain('ninguém no plantão');
    expect(JSON.stringify(c)).toContain('"color":"Attention"');
  });
});

describe('o aviso do Sistema (#389)', () => {
  it('o card do plantão que não saiu acende o Sistema; sem aviso, nada', async () => {
    const { errosDoSistema } = await import('../src/ui/SistemaDaConfiguracao');
    const conexoes = { quadro: 'q', avisos: [] };
    const base = { conexoes } as never as Parameters<typeof errosDoSistema>[0];
    expect(errosDoSistema(base)).toEqual([]);
    expect(errosDoSistema({ ...base, plantao: { aviso: null } })).toEqual([]);
    expect(errosDoSistema({ ...base, plantao: { aviso: 'o card do plantão de 5 e 6/12 não saiu: falta confirmar o plantão' } })).toEqual(['o card do plantão de 5 e 6/12 não saiu: falta confirmar o plantão']);
  });
});
