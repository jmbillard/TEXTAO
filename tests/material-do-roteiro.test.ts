import { describe, expect, it } from 'vitest';
import { arquivosDoRoteiro, caminhoNaTela, comMontagem, decupagemDaEdicao, montagemLimpa } from '../src/modelo/materialDoRoteiro';
import type { NoJSON } from '../src/modelo/tipos';

/* A vista da edição (#460, F7): o Material (os arquivos e as pastas do texto, com a pasta tirada do roteiro a
   confirmar), o caminho com o ponto de montagem deste computador e a decupagem com todo TC e a origem. */

const par = (texto: string, tipo: string, confirmado = true): NoJSON => ({ type: 'paragraph', attrs: { tipo, confirmado }, content: texto ? [{ type: 'text', text: texto }] : [] });
const doc = (...ps: NoJSON[]): NoJSON => ({ type: 'doc', content: ps });

const MC = 'Projects / Main / PROMOCOES / FANTASTICO / INGEST / INTERPOL_EP03';

describe('caminhoNaTela', () => {
  it('tira o espaço em volta da barra do caminho do MC', () => {
    expect(caminhoNaTela(MC)).toBe('Projects/Main/PROMOCOES/FANTASTICO/INGEST/INTERPOL_EP03');
  });
});

describe('arquivosDoRoteiro', () => {
  it('lista as pastas e os arquivos na ordem do texto, com o trecho de cada um', () => {
    const lista = arquivosDoRoteiro(doc(par('MATERIAL DISPONÍVEL NO MC, CAMINHO:', 'producao'), par(MC, 'producao'), par('Do bruto: \\\\srv\\brutos\\CAM_A_014.mxf', 'edicao')));
    expect(lista.map((a) => [a.nome, a.trecho])).toEqual([
      ['INTERPOL_EP03', 1],
      ['CAM_A_014.mxf', 2],
    ]);
    expect(lista[0].caminho).toBe('Projects/Main/PROMOCOES/FANTASTICO/INGEST/INTERPOL_EP03');
    expect(lista[1].caminho).toBe('\\\\srv\\brutos\\CAM_A_014.mxf');
    expect(lista.every((a) => !a.aConfirmar && !a.semPasta)).toBe(true);
  });

  it('o arquivo sem pasta ganha a pasta citada no roteiro (o "CAMINHO:"), a confirmar', () => {
    const [, arquivo] = arquivosDoRoteiro(doc(par('MATERIAL DISPONÍVEL NO MC, CAMINHO:', 'producao'), par(MC, 'producao'), par('Arquivos: FANT_INTERPOL_EP03_v2.mxf', 'producao')));
    expect(arquivo).toMatchObject({ nome: 'FANT_INTERPOL_EP03_v2.mxf', aConfirmar: true, semPasta: false });
    expect(arquivo.caminho).toBe('Projects/Main/PROMOCOES/FANTASTICO/INGEST/INTERPOL_EP03/FANT_INTERPOL_EP03_v2.mxf');
  });

  it('o nome igual ao de uma pasta já citada fica dentro dela', () => {
    const [, nome] = arquivosDoRoteiro(doc(par(MC, 'producao'), par('Abrir INTERPOL_EP03_v2.mxf', 'edicao')));
    expect(nome.caminho).toBe('Projects/Main/PROMOCOES/FANTASTICO/INGEST/INTERPOL_EP03/INTERPOL_EP03_v2.mxf');
    expect(nome.aConfirmar).toBe(true);
  });

  it('sem pasta nenhuma no roteiro, o arquivo fica sem pasta', () => {
    const [a] = arquivosDoRoteiro(doc(par('Use CENA_12.mov', 'edicao')));
    expect(a).toMatchObject({ nome: 'CENA_12.mov', caminho: 'CENA_12.mov', aConfirmar: false, semPasta: true });
  });
});

describe('comMontagem', () => {
  it('põe o ponto de montagem na frente do caminho do MC', () => {
    expect(comMontagem('Projects/Main/X.mxf', '/Volumes/PROMO_MC')).toBe('/Volumes/PROMO_MC/Projects/Main/X.mxf');
  });
  it('no Windows, com a barra invertida', () => {
    expect(comMontagem('Projects/Main/X.mxf', 'M:\\')).toBe('M:\\Projects\\Main\\X.mxf');
  });
  it('o caminho que já é inteiro (servidor, volume, letra) fica como está', () => {
    for (const c of ['\\\\srv\\brutos\\A.mxf', '/Volumes/OUTRO/A.mxf', 'M:\\A.mxf', 'smb://srv/a.mxf']) expect(comMontagem(c, '/Volumes/PROMO_MC')).toBe(c);
  });
  it('sem ponto de montagem, o caminho fica como está', () => {
    expect(comMontagem('Projects/Main/X.mxf', '')).toBe('Projects/Main/X.mxf');
  });
  it('o arquivo sozinho, sem pasta, não ganha o ponto', () => {
    expect(comMontagem('CENA_12.mov', '/Volumes/PROMO_MC')).toBe('CENA_12.mov');
  });
});

describe('montagemLimpa', () => {
  it('tira o espaço e a barra do fim, menos a da raiz', () => {
    expect(montagemLimpa('  /Volumes/PROMO_MC/ ')).toBe('/Volumes/PROMO_MC');
    expect(montagemLimpa('M:\\')).toBe('M:\\');
    expect(montagemLimpa('/')).toBe('/');
  });
});

describe('decupagemDaEdicao', () => {
  it('todo TC, o de fala e o de imagem, com a origem do arquivo citado', () => {
    const linhas = decupagemDaEdicao(
      doc(
        par('Do bruto: \\\\srv\\brutos\\CAM_A_014.mxf', 'edicao'),
        par('00:02 Cenas de aeroporto', 'edicao'),
        par('QUANDO A GENTE PISA EM UM AEROPORTO.', 'locucao'),
        par('03:00 Valdecy: Nosso banco de dados tem 150 milhões de registros.', 'sonora'),
      ),
    );
    expect(linhas).toEqual([
      { n: 1, tcs: ['00:00:02:00'], origem: 'CAM_A_014.mxf', origemIncerta: false, fala: 'Cenas de aeroporto', quem: '', tipo: 'imagem' },
      { n: 2, tcs: ['00:03:00:00'], origem: 'CAM_A_014.mxf', origemIncerta: false, fala: 'Nosso banco de dados tem 150 milhões de registros.', quem: 'Valdecy', tipo: 'fala' },
    ]);
  });

  it('a origem do próprio TC vem primeiro; com mais de um arquivo, o de cima, incerta', () => {
    const linhas = decupagemDaEdicao(
      doc(par('Arquivos: A_01.mxf', 'producao'), par('Arquivos: B_02.mxf', 'producao'), par('(Cap.77/bl03) 13.35 Ana: Eu volto.', 'sonora'), par('00:40 Porta abrindo', 'edicao')),
    );
    expect(linhas.map((l) => ('grupo' in l ? [] : [l.origem, l.origemIncerta]))).toEqual([
      ['Cap.77/bl03', false],
      ['B_02.mxf', true],
    ]);
  });

  it('a sonora sem TC também entra (a edição procura a fala)', () => {
    const [l] = decupagemDaEdicao(doc(par('Beto off: O programa teve acesso a imagens inéditas!', 'sonora')));
    expect(l).toMatchObject({ tcs: [], quem: 'Beto off', fala: 'O programa teve acesso a imagens inéditas!', tipo: 'fala' });
  });

  it('o "aos 1\'20\'\'" é tempo da chamada, não TC', () => {
    expect(decupagemDaEdicao(doc(par("Corta aos 1'20'' para a arte", 'edicao')))).toEqual([]);
  });

  it('longa (mais de 8), separa as falas das imagens, cada grupo numerado do 1', () => {
    const imagens = Array.from({ length: 6 }, (_, i) => par(`00:0${i} Imagem ${i}`, 'edicao'));
    const falas = Array.from({ length: 3 }, (_, i) => par(`01:0${i} Pessoa ${i}: fala ${i}`, 'sonora'));
    const linhas = decupagemDaEdicao(doc(...imagens, ...falas));
    expect(linhas.filter((l) => 'grupo' in l).map((l) => ('grupo' in l ? l.grupo : ''))).toEqual(['Falas · 3', 'Imagens · 6']);
    expect(linhas[1]).toMatchObject({ n: 1, quem: 'Pessoa 0' });
    expect(linhas[5]).toMatchObject({ n: 1, fala: 'Imagem 0' });
  });
});
