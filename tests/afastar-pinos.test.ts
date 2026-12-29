import { describe, expect, it } from 'vitest';
import { afastarPinos } from '../src/modelo/afastarPinos';

describe('os pinos da régua do tempo', () => {
  const larguras = (n: number) => Array.from({ length: n }, () => 17);
  it('quem não encosta fica onde está', () => {
    expect(afastarPinos([10, 60, 200], larguras(3), 260)).toEqual([10, 60, 200]);
  });
  it('os juntos se afastam, na ordem e sem passar da ponta', () => {
    const x = afastarPinos([250, 252, 255], larguras(3), 260);
    expect(x[1] - x[0]).toBeGreaterThanOrEqual(17);
    expect(x[2] - x[1]).toBeGreaterThanOrEqual(17);
    expect(x[2]).toBeLessThanOrEqual(260);
  });
  it('sem lugar para todos, repartem por igual', () => {
    expect(afastarPinos([0, 1, 2], larguras(3), 20)).toEqual([0, 10, 20]);
  });
});
