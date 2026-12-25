import { describe, expect, it } from 'vitest';
import type { Andamento, Resumo } from '../src/dados/armazenamento';
import { bateNaAgenda } from '../src/ui/buscaDoCardNaTela';

/* A busca da Agenda acha o que está escrito no card: o nome com a praça e com o código das versões. */

const roteiro = (claquete: string, praca: string) => ({ id: 'rot1', meta: { claquete, praca, titulo: '', redator: '', editor: '', programa: '', dataExibicao: '2026-12-28' } }) as unknown as Resumo;
const comCard = (claquete: string, praca: string) => ({ status: [], designers: [], card: { id: 'p1', claquete, praca, atracao: '', designers: ['Bia Arte'], exibe: '2026-12-28' } }) as unknown as Andamento;

describe('bateNaAgenda', () => {
  const casos: [string, Resumo, Andamento | undefined, string][] = [
    ['Produção de SP', roteiro('', 'SP'), comCard('Feira 28/12 (AH)', 'SP'), 'Feira 28/12 SP (AH)'],
    ['Produção do Rio', roteiro('', 'RJ'), comCard('Feira 28/12 (AH)', 'RJ'), 'RIO Feira 28/12 (AH)'],
    ['roteiro sem Produção, de SP', roteiro('Feira 28/12 (AH)', 'SP'), undefined, 'Feira 28/12 SP (AH)'],
    ['o código escrito duas vezes no nome aparece uma', roteiro('', 'SP'), comCard('Dobro 28/12 AH (AH)', 'SP'), 'Dobro 28/12 SP (AH)'],
  ];

  it.each(casos)('%s: pelo nome inteiro como aparece e pela praça', (_, r, a, visto) => {
    const praca = visto.startsWith('RIO') ? 'RIO' : 'SP';
    for (const termo of [visto, praca, `${visto.includes('Dobro') ? 'dobro' : 'feira'} ${praca}`]) expect(bateNaAgenda(termo, r, a), termo).toBe(true);
  });

  it('continua achando pelo nome guardado e não acha a praça dos outros', () => {
    const [, r, a] = casos[0];
    expect(bateNaAgenda('feira 28/12', r, a)).toBe(true);
    expect(bateNaAgenda('bia sp', r, a)).toBe(true);
    expect(bateNaAgenda('RIO', r, a)).toBe(false);
  });
});
