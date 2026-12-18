import { describe, expect, it } from 'vitest';
import { anoDoCaminho, compartilhamentosDasPastas, pastasCalculadas, raizesPorCompartilhamento } from '../src/modelo/pastasDasAtracoes';

/* As pastas das atrações calculadas pelo PROMeiro (#432): a mesma regra das fórmulas da tabela de atrações do Teable.
   Os campos digitados (`projeto` e `output`) dão o caminho no Windows e no Mac e o ano. Os servidores são inventados
   (os de verdade vêm da configuração: PASTAS_SERVIDOR_VFX e PASTAS_SERVIDOR_PROMO_BER). */

const SERVIDORES = { vfx: 'srv-vfx-ficticio', promoBer: 'srv-promo-ficticio' };

describe('o Projeto, como as fórmulas projeto_win e projeto_mac', () => {
  it('tudo até \\VFX\\ vira o servidor do VFX no Windows e /Volumes/VFX/ no Mac', () => {
    expect(pastasCalculadas({ projeto: '//qualquer-coisa/VFX/PROGRAMAS/SHOW INVENTADO/2026' }, SERVIDORES)).toEqual({
      projeto_win: '\\\\srv-vfx-ficticio\\VFX\\PROGRAMAS\\SHOW INVENTADO\\2026',
      projeto_mac: '/Volumes/VFX/PROGRAMAS/SHOW INVENTADO/2026',
      ano_projeto: '2026',
    });
    // o caminho do Mac dá o mesmo
    expect(pastasCalculadas({ projeto: '/Volumes/VFX-1/../VFX/NOVELAS/NOVELA INVENTADA' }, SERVIDORES)).toMatchObject({ projeto_win: '\\\\srv-vfx-ficticio\\VFX\\NOVELAS\\NOVELA INVENTADA', projeto_mac: '/Volumes/VFX/NOVELAS/NOVELA INVENTADA' });
  });

  it('tudo até \\promo_ber\\ (ou \\PROMO_BER\\) vira o servidor do PROMO_BER no Windows e /Volumes/PROMO_BER/ no Mac', () => {
    expect(pastasCalculadas({ projeto: '/Volumes/PROMO_BER/CHAMADAS/FESTA INVENTADA' }, SERVIDORES)).toEqual({
      projeto_win: '\\\\srv-promo-ficticio\\promo_ber\\CHAMADAS\\FESTA INVENTADA',
      projeto_mac: '/Volumes/PROMO_BER/CHAMADAS/FESTA INVENTADA',
      ano_projeto: null,
    });
    expect(pastasCalculadas({ projeto: '\\\\outro\\promo_ber\\X' }, SERVIDORES)).toMatchObject({ projeto_win: '\\\\srv-promo-ficticio\\promo_ber\\X', projeto_mac: '/Volumes/PROMO_BER/X' });
  });

  it('sem os servidores na configuração, o Windows fica com o caminho digitado, só com as barras trocadas', () => {
    expect(pastasCalculadas({ projeto: '//servidor-digitado/VFX/SHOWS/SHOW INVENTADO' })).toMatchObject({ projeto_win: '\\\\servidor-digitado\\VFX\\SHOWS\\SHOW INVENTADO', projeto_mac: '/Volumes/VFX/SHOWS/SHOW INVENTADO' });
  });

  it('os tokens do caminho ficam no valor calculado', () => {
    expect(pastasCalculadas({ projeto: '\\\\x\\VFX\\{categoria}\\{atracao}\\{ano}' }, SERVIDORES)).toEqual({ projeto_win: '\\\\srv-vfx-ficticio\\VFX\\{categoria}\\{atracao}\\{ano}', projeto_mac: '/Volumes/VFX/{categoria}/{atracao}/{ano}', ano_projeto: null });
  });
});

describe('o Output, como as fórmulas output_win e output_mac', () => {
  it('tudo até _PLACE\\ vira o EDIT_IN_PLACE do servidor do VFX', () => {
    expect(pastasCalculadas({ output: '/Volumes/EDIT_IN_PLACE/PROGRAMAS/SHOW INVENTADO 2025' }, SERVIDORES)).toEqual({
      output_win: '\\\\srv-vfx-ficticio\\EDIT_IN_PLACE\\PROGRAMAS\\SHOW INVENTADO 2025',
      output_mac: '/Volumes/EDIT_IN_PLACE/PROGRAMAS/SHOW INVENTADO 2025',
      ano_output: '2025',
    });
    expect(pastasCalculadas({ output: '\\\\x\\EDIT_IN_PLACE\\SHOWS' })).toMatchObject({ output_win: '\\\\x\\EDIT_IN_PLACE\\SHOWS', output_mac: '/Volumes/EDIT_IN_PLACE/SHOWS' });
  });
});

describe('o ano e o que não veio', () => {
  it('o ano são os 4 caracteres a partir do primeiro "20"', () => {
    expect(anoDoCaminho('\\\\x\\VFX\\SHOW\\2026\\B')).toBe('2026');
    expect(anoDoCaminho('/Volumes/VFX/SERIE 20 ANOS/2026')).toBe('20 A');
    expect(anoDoCaminho('/Volumes/VFX/SHOW')).toBe('');
  });

  it('só a pasta digitada é calculada; a apagada apaga as calculadas', () => {
    expect(pastasCalculadas({}, SERVIDORES)).toEqual({});
    expect(pastasCalculadas({ projeto: '' }, SERVIDORES)).toEqual({ projeto_win: null, projeto_mac: null, ano_projeto: null });
  });
});

describe('as raízes e os compartilhamentos das pastas (a página Atrações)', () => {
  const pastas = [
    { projeto: '\\\\srv-a\\VFX\\imagem\\NOVELAS\\FLOR DE SAL\\2026', saida: '\\\\srv-a\\EDIT_IN_PLACE\\PROMO\\saida\\FLOR DE SAL' },
    { projeto: '\\\\srv-a\\VFX\\imagem\\NOVELAS\\VENTO NORTE\\2026', saida: '\\\\srv-a\\EDIT_IN_PLACE\\PROMO\\saida\\VENTO NORTE' },
    { projeto: '/Volumes/PROMO_BER/artes/{atracao}', saida: '' },
    { projeto: '', saida: '' },
  ];

  it('a raiz de cada área em cada compartilhamento é a pasta que as atrações dele dividem', () => {
    expect(raizesPorCompartilhamento(pastas)).toEqual([
      { area: 'projeto', volume: 'VFX', caminho: '\\\\srv-a\\VFX\\imagem\\NOVELAS', atracoes: 2 },
      { area: 'projeto', volume: 'promo_ber', caminho: '/Volumes/PROMO_BER/artes', atracoes: 1 },
      { area: 'output', volume: 'EDIT_IN_PLACE', caminho: '\\\\srv-a\\EDIT_IN_PLACE\\PROMO\\saida', atracoes: 2 },
    ]);
  });

  it('sem pastas, nenhuma raiz', () => {
    expect(raizesPorCompartilhamento([{ projeto: '', saida: '' }])).toEqual([]);
  });

  it('os compartilhamentos: o servidor do Windows sai dos caminhos de rede; o Mac, da regra', () => {
    expect(compartilhamentosDasPastas(pastas)).toEqual([
      { area: 'projeto', volume: 'VFX', win: '\\\\srv-a\\VFX', mac: '/Volumes/VFX', atracoes: 2 },
      { area: 'projeto', volume: 'promo_ber', win: '', mac: '/Volumes/PROMO_BER', atracoes: 1 },
      { area: 'output', volume: 'EDIT_IN_PLACE', win: '\\\\srv-a\\EDIT_IN_PLACE', mac: '/Volumes/EDIT_IN_PLACE', atracoes: 2 },
    ]);
  });
});
