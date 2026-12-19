import { describe, expect, it } from 'vitest';
import { caminhoProposto, caminhoQueOTextoLe, chaveDoTamanho, ehTextoDeRoteiro, oQueTirarDoTrecho, tipoDeMaterial, pastaParaOAdicionado, tamanhoDoMaterial, tamanhoNaTela, textoParaInserir } from '../src/modelo/arquivoAdicionado';
import { arquivosDosTextos } from '../src/modelo/materialDoRoteiro';
import { estadoDosArquivos } from '../src/modelo/estadoDasListas';

describe('o arquivo adicionado pelos Arquivos', () => {
  it('lê o tamanho de 1000 em 1000, com vírgula', () => {
    expect(tamanhoNaTela(0)).toBe('0 bytes');
    expect(tamanhoNaTela(950)).toBe('950 bytes');
    expect(tamanhoNaTela(12_300)).toBe('12 KB');
    expect(tamanhoNaTela(1_250_000)).toBe('1,3 MB');
    expect(tamanhoNaTela(8_000_000_000)).toBe('8 GB');
    expect(tamanhoNaTela(15_400_000_000)).toBe('15 GB');
    expect(tamanhoNaTela(2_500_000_000_000)).toBe('2,5 TB');
  });

  it('propõe a pasta do último arquivo citado com pasta', () => {
    const arquivos = arquivosDosTextos(['USE \\\\srv-mc\\PROMO\\NOVELA\\CAP_077 E DEPOIS', 'CENA_12.mov aqui']);
    expect(pastaParaOAdicionado(arquivos)).toBe('\\\\srv-mc\\PROMO\\NOVELA');
    expect(caminhoProposto(pastaParaOAdicionado(arquivos), 'CENA_99.mov')).toBe('\\\\srv-mc\\PROMO\\NOVELA\\CENA_99.mov');
    expect(caminhoProposto('', 'CENA_99.mov')).toBe('CENA_99.mov');
    expect(caminhoProposto('/Volumes/MC/', 'a.wav')).toBe('/Volumes/MC/a.wav');
  });

  it('só aceita o caminho que o texto lê inteiro como arquivo', () => {
    expect(caminhoQueOTextoLe('\\\\srv-mc\\PROMO\\CENA_99.mov')).toBe(true);
    expect(caminhoQueOTextoLe('/Volumes/PROMO_MC/CENA.mxf')).toBe(true);
    expect(caminhoQueOTextoLe('CENA_99.mov')).toBe(true);
    expect(caminhoQueOTextoLe('M:\\PROMO\\CENA.mov')).toBe(false);
    expect(caminhoQueOTextoLe('\\\\srv\\PASTA COM ESPACO\\a.mov')).toBe(false);
    expect(caminhoQueOTextoLe('')).toBe(false);
  });

  it('soma só os tamanhos dos caminhos que estão no texto, cada um uma vez', () => {
    const arquivos = arquivosDosTextos(['\\\\srv\\P\\A.mov e \\\\srv\\P\\A.mov', '\\\\srv\\P\\B.mov']);
    const tamanhos = { [chaveDoTamanho('\\\\srv\\P\\a.MOV')]: 5_000_000_000, [chaveDoTamanho('\\\\srv\\P\\B.mov')]: 3_000_000_000, [chaveDoTamanho('\\\\srv\\P\\SAIU.mov')]: 9e9 };
    expect(tamanhoDoMaterial(arquivos, tamanhos)).toBe(8_000_000_000);
    expect(tamanhoDoMaterial(arquivos, undefined)).toBe(0);
    expect(estadoDosArquivos(arquivos, 8e9)).toBe('8 GB de material · 1 citado mais de uma vez');
  });

  it('põe espaço só onde o caminho colaria na palavra', () => {
    expect(textoParaInserir('X.mov', 'USE', 'AQUI')).toBe(' X.mov ');
    expect(textoParaInserir('X.mov', 'USE ', ' AQUI')).toBe('X.mov');
    expect(textoParaInserir(' X.mov ', '', '')).toBe('X.mov');
  });
});

describe('o tirar arquivo da lista', () => {
  it('apaga a citação com um espaço vizinho', () => {
    const t = 'USE A.mov DEPOIS';
    const r = oQueTirarDoTrecho(t, 4, 9);
    expect(t.slice(0, r.ini) + t.slice(r.fim)).toBe('USE DEPOIS');
    expect(r.vazio).toBe(false);
    const fim = 'USE A.mov';
    const r2 = oQueTirarDoTrecho(fim, 4, 9);
    expect(fim.slice(0, r2.ini) + fim.slice(r2.fim)).toBe('USE');
  });
  it('diz quando o trecho fica vazio', () => {
    const so = '\\\\srv\\P\\A.mov';
    expect(oQueTirarDoTrecho(so, 0, so.length).vazio).toBe(true);
    expect(oQueTirarDoTrecho(' A.mov ', 1, 6).vazio).toBe(true);
  });
});

describe('o arquivo solto na folha', () => {
  it('o texto de roteiro segue o começar; o resto é material', () => {
    expect(['a.docx', 'B.PDF', 'c.rtf', 'd.txt'].map(ehTextoDeRoteiro)).toEqual([true, true, true, true]);
    expect(['TAKE_03.mp4', 'som.wav', 'ref.png', 'sem-extensao'].map(ehTextoDeRoteiro)).toEqual([false, false, false, false]);
    expect(['video/mp4', 'audio/wav', 'image/png', 'application/pdf'].map(tipoDeMaterial)).toEqual([true, true, true, false]);
  });
});
