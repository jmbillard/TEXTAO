/* A supervisão do plantão da arte (#384): um rodízio por fim de semana (o sábado e o domingo) entre as pessoas marcadas
   que supervisionam, na ordem definida, a partir de uma data de início; por cima dele, as exceções à mão (a troca de
   um fim de semana e o supervisor de um feriado). O rodízio continua depois da exceção, sem se deslocar. E-mails
   inventados. 5/12/2026 é um sábado. */
import { describe, expect, it } from 'vitest';
import { chaveDaSupervisao, diasQueSupervisiona, rodizioDoPedido, supervisaoNoDia, supervisorDoRodizio, trocaDoPedido, type SupervisaoDoPlantao } from '../src/modelo/supervisaoDoPlantao';

const ANA = 'ana@empresa.com';
const BIA = 'bia@empresa.com';
const CAU = 'cau@empresa.com';
const rodizio = { ordem: [ANA, BIA, CAU], inicio: '2026-12-05' };
const sup = (trocas: SupervisaoDoPlantao['trocas'] = [], r = rodizio): SupervisaoDoPlantao => ({ rodizio: r, trocas });

describe('a chave do dia: o fim de semana é um só (#384)', () => {
  it('o sábado e o domingo dão o sábado; o dia de semana (o feriado) dá ele mesmo', () => {
    expect(chaveDaSupervisao('2026-12-05')).toBe('2026-12-05');
    expect(chaveDaSupervisao('2026-12-06')).toBe('2026-12-05');
    expect(chaveDaSupervisao('2026-12-25')).toBe('2026-12-25');
  });
});

describe('o rodízio por fim de semana (#384)', () => {
  it('uma pessoa por fim de semana, na ordem, a partir do início; o domingo é o mesmo do sábado', () => {
    expect(supervisorDoRodizio('2026-12-05', rodizio)).toBe(ANA);
    expect(supervisorDoRodizio('2026-12-06', rodizio)).toBe(ANA);
    expect(supervisorDoRodizio('2026-12-12', rodizio)).toBe(BIA);
    expect(supervisorDoRodizio('2026-12-20', rodizio)).toBe(CAU);
    // volta ao começo da ordem
    expect(supervisorDoRodizio('2026-12-26', rodizio)).toBe(ANA);
    expect(supervisorDoRodizio('2027-01-02', rodizio)).toBe(BIA);
  });

  it('o dia de semana não tem rodízio', () => {
    expect(supervisorDoRodizio('2026-12-07', rodizio)).toBeNull();
    expect(supervisorDoRodizio('2026-12-25', rodizio)).toBeNull();
  });

  it('antes do início, sem ordem ou sem início, ninguém', () => {
    expect(supervisorDoRodizio('2026-11-28', rodizio)).toBeNull();
    expect(supervisorDoRodizio('2026-12-05', { ordem: [], inicio: '2026-12-05' })).toBeNull();
    expect(supervisorDoRodizio('2026-12-05', { ordem: [ANA], inicio: null })).toBeNull();
  });

  it('o início num dia de semana começa no fim de semana seguinte; no domingo, no próprio fim de semana', () => {
    const daQuarta = { ordem: [ANA, BIA], inicio: '2026-12-02' };
    expect(supervisorDoRodizio('2026-11-28', daQuarta)).toBeNull();
    expect(supervisorDoRodizio('2026-12-05', daQuarta)).toBe(ANA);
    const doDomingo = { ordem: [ANA, BIA], inicio: '2026-12-06' };
    expect(supervisorDoRodizio('2026-12-05', doDomingo)).toBe(ANA);
    expect(supervisorDoRodizio('2026-12-12', doDomingo)).toBe(BIA);
  });

  it('atravessa o ano sem pular', () => {
    const dois = { ordem: [ANA, BIA], inicio: '2026-12-26' };
    expect(supervisorDoRodizio('2026-12-27', dois)).toBe(ANA);
    expect(supervisorDoRodizio('2027-01-02', dois)).toBe(BIA);
    expect(supervisorDoRodizio('2027-01-09', dois)).toBe(ANA);
  });
});

describe('as exceções à mão, sem deslocar o rodízio (#384)', () => {
  const troca = { id: 't1', dia: '2026-12-12', email: CAU };

  it('a troca de um fim de semana vale no sábado e no domingo', () => {
    expect(supervisaoNoDia('2026-12-12', sup([troca]))).toEqual({ email: CAU, motivo: 'troca', troca });
    expect(supervisaoNoDia('2026-12-13', sup([troca]))).toEqual({ email: CAU, motivo: 'troca', troca });
  });

  it('o rodízio continua depois da exceção, sem se deslocar', () => {
    expect(supervisaoNoDia('2026-12-05', sup([troca]))).toEqual({ email: ANA, motivo: 'rodizio', troca: null });
    // a Bia perdeu o dia 12, mas o 19 continua com o Cau, e o 26 com a Ana
    expect(supervisaoNoDia('2026-12-19', sup([troca]))?.email).toBe(CAU);
    expect(supervisaoNoDia('2026-12-26', sup([troca]))?.email).toBe(ANA);
  });

  it('a última troca do mesmo fim de semana vale por cima', () => {
    const outra = { id: 't2', dia: '2026-12-12', email: ANA };
    expect(supervisaoNoDia('2026-12-13', sup([troca, outra]))?.email).toBe(ANA);
  });

  it('o feriado, fora do fim de semana, ganha um supervisor à mão; sem ele, ninguém', () => {
    const natal = { id: 'n', dia: '2026-12-25', email: BIA };
    expect(supervisaoNoDia('2026-12-25', sup([natal]))).toEqual({ email: BIA, motivo: 'troca', troca: natal });
    expect(supervisaoNoDia('2026-12-24', sup([natal]))).toBeNull();
    // e não mexe no rodízio do fim de semana seguinte
    expect(supervisaoNoDia('2026-12-26', sup([natal]))?.email).toBe(ANA);
  });

  it('a troca vale mesmo fora do rodízio (antes do início)', () => {
    const antes = { id: 'a', dia: '2026-11-28', email: BIA };
    expect(supervisaoNoDia('2026-11-29', sup([antes]))?.email).toBe(BIA);
  });

  it('os dias que a pessoa supervisiona, entre os dias pedidos', () => {
    const dias = ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-19', '2026-12-20', '2026-12-25'];
    expect(diasQueSupervisiona(CAU, dias, sup([troca]))).toEqual(['2026-12-12', '2026-12-13', '2026-12-19', '2026-12-20']);
    expect(diasQueSupervisiona(' Bia@Empresa.com ', dias, sup([troca, { id: 'n', dia: '2026-12-25', email: BIA }]))).toEqual(['2026-12-25']);
  });
});

describe('o pedido (#384)', () => {
  const daArte = [ANA, BIA, CAU];

  it('o rodízio: as pessoas da arte, sem repetir, e o início', () => {
    expect(rodizioDoPedido({ ordem: [BIA, ' ANA@empresa.com', BIA], inicio: '2026-12-05' }, daArte)).toEqual({ rodizio: { ordem: [BIA, ANA], inicio: '2026-12-05' } });
    expect(rodizioDoPedido({ ordem: [], inicio: null }, daArte)).toEqual({ rodizio: { ordem: [], inicio: null } });
    expect(rodizioDoPedido({ ordem: ['rui@empresa.com'], inicio: '2026-12-05' }, daArte)).toEqual({ erro: 'Só quem é da arte supervisiona o plantão.' });
    expect(rodizioDoPedido({ ordem: [ANA], inicio: '2026-02-30' }, daArte)).toEqual({ erro: 'O início do rodízio é um dia (AAAA-MM-DD).' });
    expect(rodizioDoPedido({ ordem: [ANA], inicio: '2026-02-32' }, daArte)).toEqual({ erro: 'O início do rodízio é um dia (AAAA-MM-DD).' });
    expect(rodizioDoPedido({ ordem: 'ana' }, daArte)).toEqual({ erro: 'A ordem do rodízio é uma lista de pessoas.' });
  });

  it('a troca: o dia vira a chave (o sábado do fim de semana) e a pessoa é uma das marcadas', () => {
    expect(trocaDoPedido({ dia: '2026-12-13', email: 'Bia@empresa.com' }, rodizio.ordem)).toEqual({ troca: { dia: '2026-12-12', email: BIA } });
    expect(trocaDoPedido({ dia: '2026-12-25', email: BIA }, rodizio.ordem)).toEqual({ troca: { dia: '2026-12-25', email: BIA } });
    expect(trocaDoPedido({ dia: '2026-13-01', email: BIA }, rodizio.ordem)).toEqual({ erro: 'Falta o dia (AAAA-MM-DD).' });
    expect(trocaDoPedido({ dia: '2026-12-25', email: 'rui@empresa.com' }, rodizio.ordem)).toEqual({ erro: 'Só quem está marcado para supervisionar o plantão.' });
    expect(trocaDoPedido({ dia: 'amanhã', email: BIA }, rodizio.ordem)).toEqual({ erro: 'Falta o dia (AAAA-MM-DD).' });
  });
});
