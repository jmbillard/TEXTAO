import { describe, expect, it, vi } from 'vitest';
import type { ClaqueteParaEscolher } from '../src/modelo/pauta';
import { versoesDaClaqueteParaEscolher } from '../src/ui/Apelido';

vi.mock('../src/dados/apelidos', async (original) => ({ ...(await original<object>()), versoesAMaoDaProducao: (id: string) => (id === 'posta-a-mao' ? 'N' : '') }));

/* "Para escalar" e "Das Produções": o código das versões que está só no nome da claquete aparece como o da pauta; só o
   que está entre parênteses. */

const claquete = (nome: string, resto: Partial<ClaqueteParaEscolher> = {}) => ({ claquete: nome, chave: nome, pracas: ['RJ'], etapa: 'entrada', noTrello: false, producoes: ['p1'], ...resto }) as ClaqueteParaEscolher;
const codigo = (c: ClaqueteParaEscolher) => versoesDaClaqueteParaEscolher(c).lista.map((v) => v.codigo).join('');

describe('versoesDaClaqueteParaEscolher', () => {
  it('lê o código entre parênteses no fim do nome, também antes da praça', () => {
    expect(codigo(claquete('Claquete 02/01 (AH)'))).toBe('AH');
    expect(codigo(claquete('Claquete 02/01 (A)'))).toBe('A');
    expect(codigo(claquete('Claquete 02/01 (AH) RJ'))).toBe('AH');
  });

  it('a letra ou o código solto e o parêntese do título não contam', () => {
    for (const nome of ['Claquete 02/01 AH', 'Claquete 02/01 N', 'Claquete 02/01 B', 'Claquete 02/01', 'Fant(Making Maes)']) expect(codigo(claquete(nome))).toBe('');
  });

  it('o posto à mão no apelido vale antes do que o nome diz', () => {
    expect(codigo(claquete('Claquete 02/01 (AH)', { producoes: ['posta-a-mao'] }))).toBe('N');
  });

  it('o código da pauta vale antes do que o nome diz', () => {
    expect(codigo(claquete('Claquete 02/01 (AH)', { planilha: 'Claquete 02/01 (N)' }))).toBe('N');
  });
});
