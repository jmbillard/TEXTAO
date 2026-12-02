/* As diárias de cada Produção (#225): os dias trabalhados na peça, do pegou ao entregue, pela escala da arte (#224).
   Contadas por peça (dois designers no mesmo dia contam uma vez); o dia do começo e o do fim contam só as horas dentro
   do turno. E-mails inventados. */
import { describe, expect, it } from 'vitest';
import { TURNOS_DA_ARTE_DE_FABRICA } from '../src/modelo/turnos';
import { diariasDaPeca } from '../src/modelo/diarias';
import type { EscalaDaArte } from '../src/modelo/escalaDaArte';

const turnos = TURNOS_DA_ARTE_DE_FABRICA; // Manhã 7h–16h (9h), Noite 16h–0h30 (8h30)
const ANA = 'ana.lima@empresa.com';
const RUI = 'rui.rocha@empresa.com';
const sp = (local: string) => `${local}:00-03:00`;
// 30/11/2026 é uma segunda
const escala: EscalaDaArte = {
  padroes: [
    { email: ANA, turno: 'manha', dias: [1, 2, 3, 4, 5] },
    { email: RUI, turno: 'noite', dias: [1, 2, 3, 4, 5] },
  ],
  excecoes: [],
};
const conta = (o: Partial<Parameters<typeof diariasDaPeca>[0]>) => diariasDaPeca({ pegouEm: null, entregueEm: null, agora: sp('2026-12-20T12:00'), designers: [ANA], escala, turnos, ...o });

describe('as diárias da peça (#225)', () => {
  it('a peça do mesmo dia conta a fração do turno: 4h30 dentro de 9h é meia diária', () => {
    expect(conta({ pegouEm: sp('2026-11-30T09:00'), entregueEm: sp('2026-11-30T13:30') })).toBe(0.5);
    // o que fica fora do turno não conta: das 6h às 8h é 1h dentro (7h–8h)
    expect(conta({ pegouEm: sp('2026-11-30T06:00'), entregueEm: sp('2026-11-30T08:00') })).toBe(0.11);
  });

  it('vários dias: as pontas em fração, os do meio inteiros; a folga no meio não conta', () => {
    // seg 11h30 (4h30 de 9h) … qui 11h30 (4h30 de 9h): 0,5 + 1 + 1 + 0,5
    expect(conta({ pegouEm: sp('2026-11-30T11:30'), entregueEm: sp('2026-12-03T11:30') })).toBe(3);
    const comFolga: EscalaDaArte = { ...escala, excecoes: [{ id: 'f', email: ANA, tipo: 'folga', de: '2026-12-01', ate: '2026-12-01', turno: null, observacao: '' }] };
    expect(conta({ pegouEm: sp('2026-11-30T11:30'), entregueEm: sp('2026-12-03T11:30'), escala: comFolga })).toBe(2);
    // o fim de semana não conta (fora do padrão)
    expect(conta({ pegouEm: sp('2026-12-04T07:00'), entregueEm: sp('2026-12-07T16:00') })).toBe(2);
  });

  it('a Noite vira o dia: a peça pega às 23h e entregue à 0h30 conta 1h30 do turno de 8h30, no dia em que começou', () => {
    expect(conta({ designers: [RUI], pegouEm: sp('2026-11-30T23:00'), entregueEm: sp('2026-12-01T00:30') })).toBe(0.18);
    // da 0h às 0h30 de sábado ainda é a Noite de sexta
    expect(conta({ designers: [RUI], pegouEm: sp('2026-12-05T00:00'), entregueEm: sp('2026-12-05T00:30') })).toBe(0.06);
    // a Noite inteira: das 16h de segunda à 0h30 de terça
    expect(conta({ designers: [RUI], pegouEm: sp('2026-11-30T16:00'), entregueEm: sp('2026-12-01T00:30') })).toBe(1);
  });

  it('dois designers com escalas diferentes: o dia conta uma vez, pela maior fração', () => {
    // seg 12h–20h: a Ana tem 4h de 9h (0,44); o Rui, 4h de 8h30 (0,47): conta 0,47, nunca a soma
    expect(conta({ designers: [ANA, RUI], pegouEm: sp('2026-11-30T12:00'), entregueEm: sp('2026-11-30T20:00') })).toBe(0.47);
    // a Ana de folga na terça e o Rui na escala: a terça conta
    const folgaDaAna: EscalaDaArte = { ...escala, excecoes: [{ id: 'f', email: ANA, tipo: 'folga', de: '2026-12-01', ate: '2026-12-01', turno: null, observacao: '' }] };
    expect(conta({ designers: [ANA, RUI], escala: folgaDaAna, pegouEm: sp('2026-11-30T07:00'), entregueEm: sp('2026-12-02T16:00') })).toBe(3);
    expect(conta({ designers: [ANA], escala: folgaDaAna, pegouEm: sp('2026-11-30T07:00'), entregueEm: sp('2026-12-02T16:00') })).toBe(2);
  });

  it('a peça em andamento conta até agora', () => {
    expect(conta({ pegouEm: sp('2026-11-30T07:00'), agora: sp('2026-12-01T11:30') })).toBe(1.5);
  });

  it('sem pegou, ou sem designer, não tem diárias; o plantão conta', () => {
    expect(conta({ pegouEm: null, entregueEm: sp('2026-11-30T12:00') })).toBeNull();
    expect(conta({ designers: [], pegouEm: sp('2026-11-30T07:00'), entregueEm: sp('2026-11-30T16:00') })).toBeNull();
    const plantao: EscalaDaArte = { ...escala, excecoes: [{ id: 'p', email: ANA, tipo: 'plantao', de: '2026-12-05', ate: '2026-12-05', turno: 'manha', observacao: '' }] };
    expect(conta({ escala: plantao, pegouEm: sp('2026-12-04T07:00'), entregueEm: sp('2026-12-07T16:00') })).toBe(3);
  });

  /* #349, a investigação: o card entrou na sexta 27/11 às 22h10; o primeiro designer pegou às 22h50 de 27/11, o segundo
     em 30/11 às 18h37, e o card foi para Entregue em 1/12. O card mostrava "0 diária". A conta não erra: com os dois na
     escala, dá mais que 0; sem a escala dos designers em nenhum desses dias, era 0 e, desde o #366, é "sem escala".
     Nomes e e-mails inventados. */
  it('#349: a peça de sexta à noite até terça: com a escala, mais que 0; sem a escala dos designers, "sem escala" (#366)', async () => {
    // @ts-expect-error módulo JS sem tipos
    const { temposDaLinhaDoTempo } = await import('../servidor/api-das-producoes.mjs');
    const eventos = [
      { tipo: 'criada', quando: sp('2026-11-27T22:10') },
      { tipo: 'designer-entrou', depois: 'Yago Pinto', quando: sp('2026-11-27T22:50') },
      { tipo: 'designer-entrou', depois: 'Jana Paz', quando: sp('2026-11-30T18:37') },
      { tipo: 'etapa', depois: 'entregue', quando: sp('2026-12-01T10:00') },
    ];
    const tempos = temposDaLinhaDoTempo({ etapa: 'entregue', entradaEm: null, entregaEm: null, criadaEm: null }, eventos);
    expect(tempos.pegouEm).toBe(sp('2026-11-27T22:50'));
    const YAGO = 'yago.pinto@empresa.com';
    const JANA = 'jana.paz@empresa.com';
    const naEscala: EscalaDaArte = { padroes: [{ email: YAGO, turno: 'noite', dias: [1, 2, 3, 4, 5] }, { email: JANA, turno: 'manha', dias: [1, 2, 3, 4, 5] }], excecoes: [] };
    const de = { pegouEm: tempos.pegouEm, entregueEm: tempos.entregueEm, designers: [YAGO, JANA] };
    // sex: 1h40 da Noite (22h50–0h30 de 8h30) = 0,2; sáb e dom fora do padrão; seg inteira (1); ter 7h–10h da Manhã (0,33)
    expect(conta({ ...de, escala: naEscala })).toBe(1.53);
    // a Noite de sábado também conta, se ela estiver no padrão
    expect(conta({ ...de, escala: { ...naEscala, padroes: [{ email: YAGO, turno: 'noite', dias: [1, 2, 3, 4, 5, 6] }, naEscala.padroes[1]] } })).toBe(2.53);
    // #366: sem a escala dos dois (sem padrão e sem exceção), "sem escala", e não 0 (era o "0 diária" do card)
    expect(conta({ ...de, escala: { padroes: [], excecoes: [] } })).toBe('sem escala');
    expect(conta({ ...de, escala: { padroes: [{ email: YAGO, turno: null, dias: [] }, { email: JANA, turno: null, dias: [] }], excecoes: [] } })).toBe('sem escala');
    // um dos dois na escala basta: a conta é a dele
    expect(conta({ ...de, escala: { padroes: [naEscala.padroes[1]], excecoes: [] } })).toBe(1.33);
  });

  /* #366: o 0 fica só para quando havia escala: a escala diz que ninguém trabalhou (a folga, as férias, o dia fora do
     padrão), ou o período caiu fora do turno. Sem escala nenhuma de nenhum designer no período, "sem escala". */
  it('#366: "sem escala" quando nenhum designer tem a escala no período; 0 quando havia escala', () => {
    // sem padrão e sem exceção
    expect(conta({ escala: { padroes: [], excecoes: [] }, pegouEm: sp('2026-11-30T07:00'), entregueEm: sp('2026-11-30T16:00') })).toBe('sem escala');
    // o padrão sem turno também
    expect(conta({ escala: { padroes: [{ email: ANA, turno: null, dias: [1, 2, 3, 4, 5] }], excecoes: [] }, pegouEm: sp('2026-11-30T07:00'), entregueEm: sp('2026-11-30T16:00') })).toBe('sem escala');
    // com escala: a folga no único dia, 0
    const folga: EscalaDaArte = { ...escala, excecoes: [{ id: 'f', email: ANA, tipo: 'folga', de: '2026-11-30', ate: '2026-11-30', turno: null, observacao: '' }] };
    expect(conta({ escala: folga, pegouEm: sp('2026-11-30T07:00'), entregueEm: sp('2026-11-30T16:00') })).toBe(0);
    // com escala: o fim de semana, fora do padrão, 0
    expect(conta({ pegouEm: sp('2026-12-05T10:00'), entregueEm: sp('2026-12-06T18:00') })).toBe(0);
    // com escala: fora do turno (a Manhã acaba às 16h), 0
    expect(conta({ pegouEm: sp('2026-11-30T17:00'), entregueEm: sp('2026-11-30T20:00') })).toBe(0);
    // só a exceção (o plantão de quem não tem padrão) já é escala
    const soPlantao: EscalaDaArte = { padroes: [], excecoes: [{ id: 'p', email: ANA, tipo: 'plantao', de: '2026-12-05', ate: '2026-12-05', turno: 'manha', observacao: '' }] };
    expect(conta({ escala: soPlantao, pegouEm: sp('2026-12-04T07:00'), entregueEm: sp('2026-12-04T16:00') })).toBe('sem escala');
    expect(conta({ escala: soPlantao, pegouEm: sp('2026-12-05T07:00'), entregueEm: sp('2026-12-05T16:00') })).toBe(1);
  });
});

/* #383: quem não bate ponto (o Designer IV, o Produtor do design, o estagiário) não tem horário: cada dia trabalhado
   dentro do período da peça conta 1 inteiro, o do padrão e o do plantão. A folga e as férias não contam. */
describe('as diárias de quem não bate ponto (#383)', () => {
  const LIA = 'lia.souza@empresa.com';
  const semPonto: EscalaDaArte = { padroes: [{ email: LIA, turno: null, dias: [1, 2, 3, 4, 5] }, escala.padroes[0]], excecoes: [], semPonto: [LIA] };
  const daLia = (o: Partial<Parameters<typeof diariasDaPeca>[0]>) => conta({ designers: [LIA], escala: semPonto, ...o });

  it('cada dia trabalhado no período conta 1 inteiro, sem fração de hora', () => {
    // seg 10h … qua 14h: seg, ter e qua, 3 inteiros (de quem bate ponto seriam frações; #394: as pontas com meio dia ou mais)
    expect(daLia({ pegouEm: sp('2026-11-30T10:00'), entregueEm: sp('2026-12-02T14:00') })).toBe(3);
    // uma hora num dia só: 1
    expect(daLia({ pegouEm: sp('2026-11-30T10:00'), entregueEm: sp('2026-11-30T11:00') })).toBe(1);
    // a véspera (a madrugada da Noite) não conta para quem não tem turno
    expect(daLia({ pegouEm: sp('2026-12-01T00:10'), entregueEm: sp('2026-12-01T00:20') })).toBe(1);
    // entregue à meia-noite em ponto: o dia seguinte não entra
    expect(daLia({ pegouEm: sp('2026-11-30T10:00'), entregueEm: sp('2026-12-01T00:00') })).toBe(1);
    // a peça em andamento, até agora
    expect(daLia({ pegouEm: sp('2026-11-30T10:00'), agora: sp('2026-12-01T20:00') })).toBe(2);
  });

  it('a folga, as férias e o fim de semana fora do padrão não contam; o plantão conta 1', () => {
    const de = { pegouEm: sp('2026-11-30T10:00'), entregueEm: sp('2026-12-07T14:00') };
    // seg a sex (5) e a seg seguinte (1): 6
    expect(daLia(de)).toBe(6);
    const folga = { id: 'f', email: LIA, tipo: 'folga' as const, de: '2026-12-01', ate: '2026-12-01', turno: null, observacao: '' };
    const ferias = { id: 'v', email: LIA, tipo: 'ferias' as const, de: '2026-12-03', ate: '2026-12-04', turno: null, observacao: '' };
    const plantao = { id: 'p', email: LIA, tipo: 'plantao' as const, de: '2026-12-05', ate: '2026-12-05', turno: null, observacao: '' };
    expect(daLia({ ...de, escala: { ...semPonto, excecoes: [folga, ferias] } })).toBe(3);
    expect(daLia({ ...de, escala: { ...semPonto, excecoes: [folga, ferias, plantao] } })).toBe(4);
  });

  it('junto com quem bate ponto: em cada dia vale a maior fração', () => {
    // seg 12h–14h: a Ana tem 2h de 9h (0,22); a Lia, o dia inteiro (1)
    expect(conta({ designers: [ANA, LIA], escala: semPonto, pegouEm: sp('2026-11-30T12:00'), entregueEm: sp('2026-11-30T14:00') })).toBe(1);
    // a Lia de folga na seg: vale a fração da Ana
    const folga = { id: 'f', email: LIA, tipo: 'folga' as const, de: '2026-11-30', ate: '2026-11-30', turno: null, observacao: '' };
    expect(conta({ designers: [ANA, LIA], escala: { ...semPonto, excecoes: [folga] }, pegouEm: sp('2026-11-30T12:00'), entregueEm: sp('2026-11-30T14:00') })).toBe(0.22);
  });

  it('sem os dias do padrão nem exceção, continua "sem escala" (#366)', () => {
    expect(daLia({ escala: { padroes: [{ email: LIA, turno: null, dias: [] }], excecoes: [], semPonto: [LIA] }, pegouEm: sp('2026-11-30T10:00'), entregueEm: sp('2026-11-30T11:00') })).toBe('sem escala');
  });

  /* #394: a ponta (o primeiro ou o último dia, que a peça não ocupa inteiro) só conta com meio dia ou mais; quando
     nenhum dia conta assim, conta 1 */
  it('#394: a ponta só conta se a peça ficou ao menos meio dia nela; das 23h50 à 0h10 dá 1, não 2', () => {
    expect(daLia({ pegouEm: sp('2026-11-30T23:50'), entregueEm: sp('2026-12-01T00:10') })).toBe(1);
    // seg 18h … qua 9h: seg (6h) e qua (9h) ficam de fora; ter, inteiro
    expect(daLia({ pegouEm: sp('2026-11-30T18:00'), entregueEm: sp('2026-12-02T09:00') })).toBe(1);
    // seg 22h … ter 14h: só a ter (14h)
    expect(daLia({ pegouEm: sp('2026-11-30T22:00'), entregueEm: sp('2026-12-01T14:00') })).toBe(1);
    // seg 8h … ter 21h: as duas pontas com meio dia ou mais
    expect(daLia({ pegouEm: sp('2026-11-30T08:00'), entregueEm: sp('2026-12-01T21:00') })).toBe(2);
    // exatamente meio dia conta: seg 12h … ter 12h
    expect(daLia({ pegouEm: sp('2026-11-30T12:00'), entregueEm: sp('2026-12-01T12:00') })).toBe(2);
    // a peça em andamento: até agora, que é a ponta
    expect(daLia({ pegouEm: sp('2026-11-30T10:00'), agora: sp('2026-12-01T08:00') })).toBe(1);
  });

  it('#394: supervisionar o plantão num dia de folga conta como dia trabalhado (com a mesma regra da ponta)', () => {
    const supervisao = { rodizio: { ordem: [LIA], inicio: '2026-12-05' }, trocas: [] };
    // sáb 9h … dom 22h: a Lia não trabalha no fim de semana, mas supervisiona: 2
    expect(daLia({ escala: { ...semPonto, supervisao }, pegouEm: sp('2026-12-05T09:00'), entregueEm: sp('2026-12-06T22:00') })).toBe(2);
    // sem supervisionar, o fim de semana não conta
    expect(daLia({ pegouEm: sp('2026-12-05T09:00'), entregueEm: sp('2026-12-06T22:00') })).toBe(0);
  });
});
