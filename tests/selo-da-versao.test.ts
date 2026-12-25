/* #508: o selo da versão. A letra e a versão do roteiro escritas no fim do nome ("VEM AI 2027 V2", "… B", "… B V2")
   saem do texto do nome na tela e aparecem só no selo da versão, que sempre aparece quando há o que dizer (a regra antiga,
   "não de novo, se o nome já diz", saiu). O nome guardado não muda. E o card mostra a versão do roteiro, a mesma do
   título, e não a conta das cópias do texto. Nomes inventados. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { letraEVersaoNoFimDoNome } from '../src/modelo/letraEVersao';
import { nomeESeloNaTela } from '../src/modelo/versoesDoRoteiro';
import { NomeDaClaquete, SeloDaVersao } from '../src/ui/Apelido';
import { sobreAVersao } from '../src/ui/TextoDoCard';

const html = (el: ReturnType<typeof createElement>) => {
  const d = document.createElement('div');
  d.innerHTML = renderToStaticMarkup(el);
  return d;
};

describe('a letra e a versão no fim do nome (#508)', () => {
  it('lê "V2", "B" e "B V2" no fim, e o nome sem elas', () => {
    expect(letraEVersaoNoFimDoNome('FESTA FICT 2027 V2')).toEqual({ nome: 'FESTA FICT 2027', marca: 'V2' });
    expect(letraEVersaoNoFimDoNome('FESTA FICT 2027 B')).toEqual({ nome: 'FESTA FICT 2027', marca: 'B' });
    expect(letraEVersaoNoFimDoNome('FESTA FICT 2027 B V2')).toEqual({ nome: 'FESTA FICT 2027', marca: 'B V2' });
    expect(letraEVersaoNoFimDoNome('FESTA FICT 2027_v3')).toEqual({ nome: 'FESTA FICT 2027', marca: 'V3' });
    // a V1 escrita sai do nome e não vira selo
    expect(letraEVersaoNoFimDoNome('FESTA FICT 2027 V1')).toEqual({ nome: 'FESTA FICT 2027', marca: '' });
  });

  it('não lê o que é do nome: a A sozinha, a letra no meio, o "VT2", o nome que é só a versão', () => {
    for (const nome of ['PLANO A', 'PLANO B 27/11', 'CCXP 2026 VT2', 'V2', 'FESTA FICT 2027']) expect(letraEVersaoNoFimDoNome(nome)).toBeNull();
    // "PLANO A V2": a A fica no nome, a V2 vai no selo
    expect(letraEVersaoNoFimDoNome('PLANO A V2')).toEqual({ nome: 'PLANO A', marca: 'V2' });
  });
});

describe('o nome e o selo da versão na tela (#508)', () => {
  it('"FESTA FICT 2027 V2" aparece como "FESTA FICT 2027" com o selo V2, também sem a versão guardada', () => {
    // o caso real: o roteiro entrou como novo (sem a versão guardada), e só o nome dizia V2
    expect(nomeESeloNaTela('FESTA FICT 2027 V2')).toEqual({ nome: 'FESTA FICT 2027', selo: 'V2' });
    // com a versão guardada, o selo é a dela, e o nome não repete
    expect(nomeESeloNaTela('FESTA FICT 2027 V2', 'V2')).toEqual({ nome: 'FESTA FICT 2027', selo: 'V2' });
    expect(nomeESeloNaTela('FESTA FICT 2027 V2', 'B')).toEqual({ nome: 'FESTA FICT 2027', selo: 'B' });
    expect(nomeESeloNaTela('FESTA FICT 2027', 'B V2')).toEqual({ nome: 'FESTA FICT 2027', selo: 'B V2' });
    expect(nomeESeloNaTela('FESTA FICT 2027')).toEqual({ nome: 'FESTA FICT 2027', selo: '' });
  });

  it('o código das versões da chamada sai antes, e a praça fica no fim', () => {
    expect(nomeESeloNaTela('FUT 27/11 B V2 (AH)')).toEqual({ nome: 'FUT 27/11', selo: 'B V2' });
    expect(nomeESeloNaTela('FUT 27/11 V2 RJ')).toEqual({ nome: 'FUT 27/11 RJ', selo: 'V2' });
    // o traço que separava a letra sai com ela
    expect(nomeESeloNaTela('Feira 26/12 - D')).toEqual({ nome: 'Feira 26/12', selo: 'D' });
    expect(nomeESeloNaTela('Feira 26/12 - D SP')).toEqual({ nome: 'Feira 26/12 SP', selo: 'D' });
  });

  it('o NomeDaClaquete escreve o nome sem a versão e põe o selo da versão no fim (sempre, mesmo quando o nome dizia)', () => {
    const d = html(createElement(NomeDaClaquete, { nome: 'FESTA FICT 2027 V2' }));
    expect(d.textContent).toBe('FESTA FICT 2027 V2');
    expect(d.querySelector('.selo-da-versao')?.textContent).toBe('V2');
    const comAGuardada = html(createElement(NomeDaClaquete, { nome: 'FESTA FICT 2027 B V2', marca: 'B V2' }));
    expect(comAGuardada.querySelectorAll('.selo-da-versao')).toHaveLength(1);
    expect(comAGuardada.textContent).toBe('FESTA FICT 2027 B V2');
    // o título do card põe o selo ele mesmo
    expect(html(createElement(NomeDaClaquete, { nome: 'FESTA FICT 2027 V2', comSelo: false })).textContent).toBe('FESTA FICT 2027');
  });

  it('a A V1 não tem selo', () => {
    expect(html(createElement(SeloDaVersao, { marca: '' })).innerHTML).toBe('');
  });
});

describe('a linha curta do texto no card mostra a versão do roteiro, não o número da cópia (#508)', () => {
  it('a cópia 7 da V2 diz V2; a da V1 não diz versão', () => {
    const copia = { n: 7, criadoEm: '2026-12-03T20:47:00.000Z' };
    expect(sobreAVersao(copia, 'V2').n).toBe('V2');
    expect(sobreAVersao(copia, '').n).toBe('');
  });
});
