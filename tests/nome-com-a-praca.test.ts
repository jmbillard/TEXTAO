import { createElement, Fragment, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { claqueteComPraca, cruzarComAProducao, lerVersoesConhecidas, linhaDaPauta, type ProducaoNaPauta } from '../src/modelo/pauta';
import { MARCA_TODAS, pracasRegistradas, semPracaNoFim } from '../src/modelo/pracas';
import { NomeDaClaquete } from '../src/ui/Apelido';
import { nomeNaLinhaFina } from '../src/ui/pecasDaPauta';

/* O nome com a praça, igual na linha da Pauta e nas listas: a praça e o código uma vez só, sem traço solto. Nomes fictícios. */
const semPraca = (chave: string) => semPracaNoFim(chave, pracasRegistradas(), [MARCA_TODAS]);
const texto = (no: ReactNode) => renderToStaticMarkup(createElement(Fragment, null, no)).replace(/<[^>]*>/g, '').trim();
const naLinha = (claquete: string, praca: string) => {
  const card = { id: 'p', claquete, praca, etapa: 'entrada', letra: 'A', letraEVersao: '', designers: [], exibicao: '', artes: null, versoesLidas: [], entradaEm: null } as unknown as ProducaoNaPauta;
  return texto(nomeNaLinhaFina(cruzarComAProducao([linhaDaPauta({ id: 'l', claquete, data: '2026-12-25' })!], [card], semPraca)[0]));
};
const naLista = (claquete: string, praca: string) => {
  const { versoes: lista } = lerVersoesConhecidas(claquete, '');
  return texto(createElement(NomeDaClaquete, { naPauta: true, daProducao: true, nome: claqueteComPraca(claquete, praca), versoes: { lista, de: 'planilha' } }));
};

describe('o nome com a praça na tela', () => {
  it.each([
    ['Feira 26/12 - D', 'SP', 'Feira 26/12 SP D'],
    ['Feira 26/12 - D', 'G5', 'Feira 26/12 D'],
    ['Feira 26/12 B V2', 'SP', 'Feira 26/12 SP B V2'],
    ['Feira 26/12', 'RJ', 'RIO Feira 26/12'],
    ['Feira 26/12 RJ', 'RJ', 'Feira 26/12 RJ'],
    ['RIO Feira 26/12 RJ', 'RJ', 'RIO Feira 26/12'],
    ['Dobro 26/12 AH (AH)', 'G5', 'Dobro 26/12 (AH)'],
    ['Dobro 26/12 AH (AH)', 'SP', 'Dobro 26/12 SP (AH)'],
    ['Feira 26/12', 'IN', 'Feira 26/12 IN'],
  ])('%s, de %s: %s', (claquete, praca, tela) => {
    expect(naLinha(claquete, praca)).toBe(tela);
    expect(naLista(claquete, praca)).toBe(tela);
  });
});
