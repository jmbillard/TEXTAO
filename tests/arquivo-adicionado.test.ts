import { describe, expect, it } from 'vitest';
import { caminhoParaOTexto, caminhoProposto, caminhoQueOTextoLe, ehPastaLocal, chaveDoTamanho, dadosComOCaminhoNovo, dataNaTela, duracaoNaTela, ehTextoDeRoteiro, extensaoDe, previaDoArquivo, tcsQuePerdemAOrigem, oQueTirarDoTrecho, tipoDeMaterial, pastaParaOAdicionado, tamanhoDoMaterial, tamanhoNaTela, textoParaInserir } from '../src/modelo/arquivoAdicionado';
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
    const arquivos = arquivosDosTextos(['USE \\\\srv-ficticio\\PROMO\\NOVELA\\CAP_077 E DEPOIS', 'CENA_12.mov aqui']);
    expect(pastaParaOAdicionado(arquivos)).toBe('\\\\srv-ficticio\\PROMO\\NOVELA');
    expect(caminhoProposto(pastaParaOAdicionado(arquivos), 'CENA_99.mov')).toBe('\\\\srv-ficticio\\PROMO\\NOVELA\\CENA_99.mov');
    expect(caminhoProposto('', 'CENA_99.mov')).toBe('CENA_99.mov');
    expect(caminhoProposto('/Volumes/MC/', 'a.wav')).toBe('/Volumes/MC/a.wav');
  });

  it('diz se o texto lê o caminho inteiro como arquivo (o resto entra entre aspas)', () => {
    expect(caminhoQueOTextoLe('\\\\srv-ficticio\\PROMO\\CENA_99.mov')).toBe(true);
    expect(caminhoQueOTextoLe('/Volumes/PROMO_MC/CENA.mxf')).toBe(true);
    expect(caminhoQueOTextoLe('CENA_99.mov')).toBe(true);
    expect(caminhoQueOTextoLe('M:\\PROMO\\CENA.mov')).toBe(true);
    expect(caminhoQueOTextoLe('\\\\srv\\PASTA COM ESPACO\\a.mov')).toBe(false);
    expect(caminhoQueOTextoLe('')).toBe(false);
  });

  it('soma só os tamanhos dos caminhos que estão no texto, cada um uma vez', () => {
    const arquivos = arquivosDosTextos(['\\\\srv\\P\\A.mov e \\\\srv\\P\\A.mov', '\\\\srv\\P\\B.mov']);
    const tamanhos = { [chaveDoTamanho('\\\\srv\\P\\a.MOV')]: { nome: 'A.mov', tamanho: 5_000_000_000 }, [chaveDoTamanho('\\\\srv\\P\\B.mov')]: { nome: 'B.mov', tamanho: 3_000_000_000 }, [chaveDoTamanho('\\\\srv\\P\\SAIU.mov')]: { nome: 'SAIU.mov', tamanho: 9e9 } };
    expect(tamanhoDoMaterial(arquivos, tamanhos)).toBe(8_000_000_000);
    expect(tamanhoDoMaterial(arquivos, undefined)).toBe(0);
    expect(estadoDosArquivos(arquivos, 8e9)).toBe('8 GB de material · 1 citado mais de uma vez');
  });

  it('põe espaço só onde o caminho colaria na palavra', () => {
    expect(textoParaInserir('X.mov', 'USE', 'AQUI')).toBe(' X.mov ');
    expect(textoParaInserir('X.mov', 'USE ', ' AQUI')).toBe('X.mov');
    expect(textoParaInserir(' X.mov ', '', '')).toBe('X.mov ');
    expect(textoParaInserir('"/a b/X.mov"', 'USE', '')).toBe(' "/a b/X.mov" ');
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

describe('os dados do arquivo', () => {
  it('lê a duração, a data e o que o navegador mostra', () => {
    expect([duracaoNaTela(42), duracaoNaTela(725), duracaoNaTela(3723)]).toEqual(['0:42', '12:05', '1:02:03']);
    expect(dataNaTela(new Date(2026, 11, 19, 10).getTime())).toBe('19/12/2026');
    expect(['a.mp4', 'b.MOV', 'c.png', 'd.mxf', 'e.wav'].map((n) => previaDoArquivo(n))).toEqual(['video', 'video', 'imagem', null, null]);
    expect(extensaoDe('CAM_A_014.mxf')).toBe('MXF');
  });
  it('o caminho editado leva os dados para a chave nova', () => {
    const d = { [chaveDoTamanho('\\\\srv\\A.mov')]: { nome: 'A.mov', tamanho: 10 } };
    expect(dadosComOCaminhoNovo(d, '\\\\srv\\A.mov', '\\\\srv\\X\\A.mov')).toEqual({ [chaveDoTamanho('\\\\srv\\X\\A.mov')]: { nome: 'A.mov', tamanho: 10 } });
  });
  it('os TCs que tinham o arquivo como origem e perderam', () => {
    const antes = [{ tcs: ['00:01:00:00'], origem: 'A.mxf' }, { tcs: ['00:02:00:00'], origem: 'B.mxf' }];
    const depois = [{ tcs: ['00:01:00:00'], origem: 'B.mxf' }, { tcs: ['00:02:00:00'], origem: 'B.mxf' }];
    expect(tcsQuePerdemAOrigem(antes, depois, 'A.mxf')).toEqual([{ tc: '00:01:00:00', arquivo: 'A.mxf' }]);
  });
});

describe('o caminho como o redator escreve', () => {
  it('entra como foi escrito quando o texto o lê; senão, entre aspas', () => {
    expect(caminhoParaOTexto('\\\\srv\\P\\A.mov')).toBe('\\\\srv\\P\\A.mov');
    expect(caminhoParaOTexto('M:\\PROMO\\A.mov')).toBe('M:\\PROMO\\A.mov');
    expect(caminhoParaOTexto('/Users/fulano/Downloads/Meu take.mov')).toBe('"/Users/fulano/Downloads/Meu take.mov"');
    expect(caminhoParaOTexto('Downloads/take.mov')).toBe('"Downloads/take.mov"');
    expect(caminhoParaOTexto('"já com aspas/a b.mov"')).toBe('"já com aspas/a b.mov"');
    for (const c of ['/Users/fulano/Downloads/Meu take.mov', 'Downloads/take.mov', 'M:\\PROMO\\A.mov']) {
      const t = `USE ${caminhoParaOTexto(c)} AQUI`;
      expect(arquivosDosTextos([t]).map((a) => a.caminho)).toEqual([c]);
    }
  });
  it('avisa da pasta deste computador', () => {
    expect(['/Users/fulano/Downloads/a.mov', 'C:\\Users\\ana\\a.mov', '~/Desktop/a.mov', 'D:\\Downloads\\a.mov'].map(ehPastaLocal)).toEqual([true, true, true, true]);
    expect(['\\\\srv\\P\\a.mov', '/Volumes/MC/a.mov', 'M:\\PROMO\\a.mov'].map(ehPastaLocal)).toEqual([false, false, false]);
  });
  it('o letreiro entre aspas com data ou endereço de site não é caminho', () => {
    expect(arquivosDosTextos(['ESTREIA "26/12 NO GLOBOPLAY.COM"'])).toEqual([]);
    expect(arquivosDosTextos(['VEJA "SITE/PROMO.COM.BR"'])).toEqual([]);
    expect(arquivosDosTextos(['USE "BRASA/EP08/fogo final.mov" AQUI']).map((a) => a.caminho)).toEqual(['BRASA/EP08/fogo final.mov']);
  });
  it('o caminho entre aspas sai com as aspas', () => {
    const t = 'USE "/Users/a/Meu take.mov" AQUI';
    const ini = t.indexOf('/Users');
    const r = oQueTirarDoTrecho(t, ini, ini + '/Users/a/Meu take.mov'.length);
    expect(t.slice(0, r.ini) + t.slice(r.fim)).toBe('USE AQUI');
  });
});
