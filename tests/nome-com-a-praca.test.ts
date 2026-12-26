import { createElement, Fragment, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { claqueteComPraca, cruzarComAProducao, lerVersoesConhecidas, linhaDaPauta, type ProducaoNaPauta } from '../src/modelo/pauta';
import { chaveSemPraca, comAPraca, pracaNaLinha, pracasRegistradas } from '../src/modelo/pracas';
import { NomeDaClaquete } from '../src/ui/Apelido';
import { nomeNaLinhaFina } from '../src/ui/pecasDaPauta';

/* O nome com a praça, igual na linha da Pauta e nas listas: a praça e o código uma vez só, sem traço solto. Nomes fictícios. */
const semPraca = (chave: string) => chaveSemPraca(chave, pracasRegistradas());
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
    // a letra e a versão, antes e depois da praça
    ['Feira 26/12 - D', 'SP', 'Feira 26/12 SP D'],
    ['Feira 26/12 - D', 'G5', 'Feira 26/12 D'],
    ['Feira 26/12 SP - D', 'SP', 'Feira 26/12 SP D'],
    ['Feira 26/12 SP V1', 'SP', 'Feira 26/12 SP'],
    ['Feira 26/12 SP B V2', 'SP', 'Feira 26/12 SP B V2'],
    ['Feira 26/12 B V2', 'SP', 'Feira 26/12 SP B V2'],
    ['Vem Ai 2027 SP V2', 'SP', 'Vem Ai 2027 SP V2'],
    // depois do traço é sempre letra da chamada; a A não aparece
    ...(['A', 'H', 'M', 'N'] as const).flatMap((letra) =>
      (['SP', 'G5', 'RJ'] as const).map((praca) => [`Feira 26/12 - ${letra}`, praca, `${praca === 'RJ' ? 'RIO ' : ''}Feira 26/12${praca === 'SP' ? ' SP' : ''}${letra === 'A' ? '' : ` ${letra}`}`]),
    ),
    // o Rio
    ['Feira 26/12', 'RJ', 'RIO Feira 26/12'],
    ['RIO Feira 26/12 (AH)', 'RJ', 'RIO Feira 26/12 (AH)'],
    // o "RJ" do nome é texto: não se tira, não se lê, não se troca
    ['Feira 26/12 RJ', 'RJ', 'RIO Feira 26/12 RJ'],
    ['RIO Feira 26/12 RJ', 'RJ', 'RIO Feira 26/12 RJ'],
    ['Feira 26/12 RJ (AH)', 'RJ', 'RIO Feira 26/12 RJ (AH)'],
    ['Feira 26/12 RJ', 'G5', 'Feira 26/12 RJ'],
    ['Feira 26/12 RJ', 'SP', 'Feira 26/12 RJ SP'],
    // o código, uma vez só
    ['Dobro 26/12 AH (AH)', 'G5', 'Dobro 26/12 (AH)'],
    ['Dobro 26/12 AH (AH)', 'SP', 'Dobro 26/12 SP (AH)'],
    // a IN só vale em maiúsculas, num nome com data ou ano
    ['Feira 26/12', 'IN', 'Feira 26/12 IN'],
    ['Feira 26/12 IN', 'IN', 'Feira 26/12 IN'],
  ])('%s, de %s: %s', (claquete, praca, tela) => {
    expect(naLinha(claquete, praca)).toBe(tela);
    expect(naLista(claquete, praca)).toBe(tela);
  });

  it('"Drive In" não é a praça IN', () => {
    for (const nome of ['Drive In', 'DRIVE IN', 'Vem Drive In 2027 in']) expect(pracaNaLinha(nome), nome).toBeNull();
    expect(pracaNaLinha('Vem Ai 2027 IN')).toBe('IN');
    expect(comAPraca('Drive In', 'SP')).toBe('Drive In SP');
    expect(semPraca('DRIVE IN')).toBe('DRIVE IN');
  });

  it('escrever a praça de novo não muda nada', () => {
    for (const nome of ['Feira 26/12', 'Feira 26/12 - D', 'Feira 26/12 B V2', 'Feira 26/12 V1', 'Feira 26/12 AH (AH)', 'Feira 26/12 (DP)', 'Vem Ai 2027 V2', 'Drive In']) {
      for (const praca of ['SP', 'RJ', 'IN', 'G5']) expect(claqueteComPraca(claqueteComPraca(nome, praca), praca), `${nome} ${praca}`).toBe(claqueteComPraca(nome, praca));
    }
  });
});
