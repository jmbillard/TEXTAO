import { describe, expect, it } from 'vitest';
import { manterOMexido } from '../src/modelo/manterOMexido';

describe('a releitura com rascunho aberto', () => {
  const base = { pausaMs: '', esperaMs: '', turnos: [{ nome: 'Manhã', de: '7h' }, { nome: 'Noite', de: '16h' }] };

  it('o campo mexido fica; os outros recebem o que chegou', () => {
    const rascunho = { ...base, pausaMs: '7000', turnos: [{ nome: 'Manhã', de: '8h' }, base.turnos[1]] };
    const chegou = { ...base, esperaMs: '9000', turnos: [{ nome: 'Cedo', de: '7h' }, { nome: 'Noite', de: '17h' }] };
    expect(manterOMexido(base, rascunho, chegou)).toEqual({ pausaMs: '7000', esperaMs: '9000', turnos: [{ nome: 'Cedo', de: '8h' }, { nome: 'Noite', de: '17h' }] });
  });

  it('sem mexer, vale o que chegou', () => {
    const chegou = { ...base, turnos: [] };
    expect(manterOMexido(base, base, chegou)).toEqual(chegou);
  });

  it('a linha que a pessoa tirou não volta', () => {
    const rascunho = { ...base, turnos: [base.turnos[0]] };
    expect(manterOMexido(base, rascunho, { ...base, pausaMs: '1' })).toEqual({ ...rascunho, pausaMs: '1' });
  });
});
