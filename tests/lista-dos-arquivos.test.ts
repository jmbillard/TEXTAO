import { describe, expect, it } from 'vitest';
import { comORegistrado, listaDosArquivos, materialDaDecupagem } from '../src/modelo/arquivoAdicionado';
import { arquivosDosTextos, origemPeloArquivo } from '../src/modelo/materialDoRoteiro';

/* A lista de Arquivos da escrita (19/12/2026, Jean: o redator arrasta os arquivos para a tela, e o editor continua
   reconhecendo os caminhos do texto): os registrados somados aos caminhos citados, cada um dizendo se está no texto.
   Caminhos e nomes inventados. */

const BRUTO = '\\\\srv-ficticio\\PROMO\\BRASA\\CAM_A_014.mxf';
const VINHETA = '\\\\srv-ficticio\\PROMO\\BRASA\\VINHETA.mp4';
const registrar = (caminhos: string[]) => caminhos.reduce((d, c, i) => comORegistrado(d, c, { nome: c.split('\\').pop()!, tamanho: 10 }, 1000 + i), {});

describe('a lista de Arquivos', () => {
  it('o registrado entra na lista sem estar no texto', () => {
    const lista = listaDosArquivos([], registrar([BRUTO]));
    expect(lista).toEqual([expect.objectContaining({ nome: 'CAM_A_014.mxf', caminho: BRUTO, registrado: true, citado: false, trecho: -1 })]);
  });

  it('o caminho só do texto continua na lista, como sempre', () => {
    const lista = listaDosArquivos(arquivosDosTextos([`do bruto em ${BRUTO}`]), undefined);
    expect(lista).toEqual([expect.objectContaining({ nome: 'CAM_A_014.mxf', registrado: false, citado: true, trecho: 0 })]);
  });

  it('o registrado citado no texto é um item só, citado, na ordem dos registrados', () => {
    const doTexto = arquivosDosTextos([`a vinheta ${VINHETA}`, `do bruto ${BRUTO}`, 'CAMINHO: \\\\srv-ficticio\\PROMO\\OUTRA', 'e o OUTRO.mov']);
    const lista = listaDosArquivos(doTexto, registrar([BRUTO, VINHETA]));
    expect(lista.map((a) => [a.nome, a.registrado, a.citado])).toEqual([
      ['CAM_A_014.mxf', true, true],
      ['VINHETA.mp4', true, true],
      // a pasta do "CAMINHO:" e o arquivo citado só no texto, depois
      ['OUTRA', false, true],
      ['OUTRO.mov', false, true],
    ]);
  });

  it('o nome escrito sem a pasta é o registrado de mesmo nome', () => {
    const lista = listaDosArquivos(arquivosDosTextos(['do bruto CAM_A_014.mxf']), registrar([BRUTO]));
    expect(lista).toEqual([expect.objectContaining({ caminho: BRUTO, registrado: true, citado: true, trecho: 0, aConfirmar: false })]);
  });

  it('gravar de novo o mesmo caminho troca os dados e guarda a ordem', () => {
    const antes = registrar([BRUTO, VINHETA]);
    const depois = comORegistrado(antes, BRUTO, { nome: 'CAM_A_014.mxf', tamanho: 99 }, 5000);
    expect(listaDosArquivos([], depois).map((a) => a.nome)).toEqual(['CAM_A_014.mxf', 'VINHETA.mp4']);
    expect(Object.values(depois).find((d) => d.caminho === BRUTO)?.tamanho).toBe(99);
  });

  it('o registrado fora do texto não é a origem por posição de um TC', () => {
    const lista = listaDosArquivos(arquivosDosTextos(['a abertura', `do bruto ${BRUTO}`]), registrar([VINHETA, BRUTO]));
    expect(origemPeloArquivo(lista, 1).origem).toBe('CAM_A_014.mxf');
  });
});

describe('#610: o material da Decupagem', () => {
  const doc = (...linhas: string[]) => ({ type: 'doc', content: linhas.map((t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] })) });
  it('lê trecho a trecho: o caminho no fim de um trecho não cola no começo do outro', () => {
    expect(materialDaDecupagem(doc(`do bruto em ${BRUTO}`, 'TRILHA SOBE.'), undefined)).toEqual([{ nome: 'CAM_A_014.mxf', caminho: BRUTO }]);
  });
  it('os registrados antes, e cada arquivo uma vez só', () => {
    expect(materialDaDecupagem(doc(`a vinheta ${VINHETA}`, `de novo ${VINHETA}`), registrar([BRUTO]))).toEqual([
      { nome: 'CAM_A_014.mxf', caminho: BRUTO },
      { nome: 'VINHETA.mp4', caminho: VINHETA },
    ]);
  });
});
