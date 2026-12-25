import { describe, expect, it } from 'vitest';
import { buscarNaPauta, claquetesParaEscolher, cruzarComAProducao, linhaDaPauta, type ProducaoNaPauta } from '../src/modelo/pauta';
import { MARCA_TODAS, pracasRegistradas, semPracaNoFim } from '../src/modelo/pracas';
import { semAcento } from '../src/modelo/vocabularios';
import { claqueteParaBuscar, versoesDaClaqueteParaEscolher } from '../src/ui/Apelido';
import { linhaParaBuscar } from '../src/ui/pecasDaPauta';

/* A busca acha a claquete pelo nome como a tela o mostra, com a praça e o código, e pelo nome guardado. Nomes fictícios. */
const semPraca = (chave: string) => semPracaNoFim(chave, pracasRegistradas(), [MARCA_TODAS]);
const card = (id: string, praca: string): ProducaoNaPauta => ({ id, claquete: 'Feira Azul 28/12', praca, etapa: 'entrada', letra: 'A', letraEVersao: '', designers: ['Clara Inventada'], exibicao: '2026-12-28', artes: null, versoesLidas: [], entradaEm: '2026-12-20T12:00:00Z' }) as unknown as ProducaoNaPauta;
const linha = (texto: string, praca: string) => cruzarComAProducao([linhaDaPauta({ id: praca, claquete: texto, data: '2026-12-26' })!], [card(praca, praca)], semPraca)[0];
const acha = (termo: string, texto: string, praca: string) => buscarNaPauta([linha(texto, praca)], termo, linhaParaBuscar).length === 1;

describe('a busca pelo nome como aparece na tela', () => {
  it('na Pauta, com o "SP" que só a tela escreve e o código, e pelo nome guardado', () => {
    for (const t of ['Feira Azul 28/12 SP', 'feira azul 28/12 SP (AH)', 'Feira Azul 28/12 (AH)', 'Feira Azul 28/12', 'clara']) expect(acha(t, 'Feira Azul 28/12 (AH)', 'SP'), t).toBe(true);
    for (const t of ['RIO Feira Azul 28/12', 'Feira Azul 28/12']) expect(acha(t, 'Feira Azul 28/12', 'RJ'), t).toBe(true);
    expect(acha('Feira Azul 28/12 SP', 'Feira Azul 28/12', 'G5')).toBe(false);
  });

  it('nas listas das claquetes, com e sem a praça', () => {
    const [sp] = claquetesParaEscolher([card('sp', 'SP')], '2026-12-26', semPraca);
    const lido = claqueteParaBuscar(sp.claquete, versoesDaClaqueteParaEscolher({ ...sp, planilha: 'Feira Azul 28/12 (AH)' }), true);
    for (const t of ['Feira Azul 28/12 SP', 'Feira Azul 28/12 SP (AH)', 'Feira Azul 28/12 (AH)', 'Feira Azul 28/12']) expect(lido.includes(semAcento(t)), t).toBe(true);
  });
});
