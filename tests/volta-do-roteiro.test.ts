import { describe, expect, it } from 'vitest';
import { ehLeituraDoRoteiro, origemDaLeitura, rotuloDaVolta, depoisDoEnvio, type OrigemDaLeitura } from '../src/modelo/voltaDoRoteiro';

/* O voltar do roteiro aberto (#228): leva de volta para de onde a pessoa veio (a Pauta no mesmo dia e na mesma visão,
   as Produções, a campanha…), com o rótulo do destino; sem origem conhecida (o link direto), cai em Roteiros. */

const daPauta: OrigemDaLeitura = { hash: '#/pauta/dia/2026-11-28', rolagem: 420, ficha: 'recPt1' };

describe('o voltar do roteiro aberto (#228)', () => {
  it('as telas que leem o roteiro: o roteiro aberto do Redator e do Editor e o último envio', () => {
    expect(ehLeituraDoRoteiro('#/editor/r/rot-1')).toBe(true);
    expect(ehLeituraDoRoteiro('#/redator/r/rot-1')).toBe(true);
    expect(ehLeituraDoRoteiro('#/roteiros/esc-1/envio')).toBe(true);
    for (const h of ['#/editor', '#/roteiros', '#/roteiros/esc-1', '#/pauta', '']) expect(ehLeituraDoRoteiro(h), h).toBe(false);
  });

  it('a revisão (o editor da fila, #240) usa o mesmo voltar: guarda de onde veio e não troca ao andar na fila', () => {
    expect(ehLeituraDoRoteiro('#/r/rot-1')).toBe(true);
    const daFila = { hash: '#/designer', rolagem: 300 };
    expect(origemDaLeitura(null, daFila, '#/r/rot-1')).toEqual(daFila);
    expect(origemDaLeitura(daFila, { hash: '#/r/rot-1', rolagem: 0 }, '#/r/rot-2')).toEqual(daFila);
    expect(origemDaLeitura(null, daPauta, '#/r/rot-1')).toEqual(daPauta);
  });

  it('#645: só quem chegou pela Fila (também pela comparação, que abre por cima dela) segue para o próximo', () => {
    const daFila = { hash: '#/designer', rolagem: 300 };
    expect(depoisDoEnvio(origemDaLeitura(null, daFila, '#/r/rot-1'))).toBe('proximo');
    expect(origemDaLeitura(null, { hash: '#/comparar/rot-1', rolagem: 80 }, '#/r/rot-1')).toEqual({ hash: '#/designer', rolagem: 80 });
    for (const hash of ['', '#/', '#/designer/producoes', '#/pauta', '#/roteiros']) expect(depoisDoEnvio({ hash, rolagem: 0 }), hash).toBe('voltar');
    // o link direto não tem para onde voltar
    expect(depoisDoEnvio(null)).toBe('ficar');
  });

  it('o rótulo diz o destino', () => {
    expect(rotuloDaVolta('#/pauta')).toBe('Pauta');
    expect(rotuloDaVolta('#/pauta/semana/2026-11-23')).toBe('Pauta');
    expect(rotuloDaVolta('#/pauta/dia/2026-11-28')).toBe('Pauta');
    expect(rotuloDaVolta('#/pauta/montar/2026-11-29')).toBe('Montar a pauta');
    expect(rotuloDaVolta('#/designer/producoes')).toBe('Produções');
    // as Produções da edição (#252): também Produções, não a lista de Roteiros do editor
    expect(rotuloDaVolta('#/editor/producoes')).toBe('Produções');
    expect(rotuloDaVolta('#/campanhas')).toBe('Campanhas');
    expect(rotuloDaVolta('#/campanhas/camp-1')).toBe('Campanha');
    expect(rotuloDaVolta('#/editor')).toBe('Roteiros');
    expect(rotuloDaVolta('#/redator')).toBe('Roteiros');
    expect(rotuloDaVolta('#/roteiros')).toBe('Roteiros');
    expect(rotuloDaVolta('#/filmes')).toBe('Filmes');
    // a raiz é o Hoje (#269)
    expect(rotuloDaVolta('')).toBe('Hoje');
    expect(rotuloDaVolta('#/')).toBe('Hoje');
    expect(rotuloDaVolta('#/designer')).toBe('Fila');
  });

  it('abrir o roteiro guarda de onde veio, com a rolagem e a ficha aberta', () => {
    expect(origemDaLeitura(null, daPauta, '#/editor/r/rot-1')).toEqual(daPauta);
  });

  it('andar entre os roteiros (o anterior, o próximo) não troca a origem', () => {
    expect(origemDaLeitura(daPauta, { hash: '#/editor/r/rot-1', rolagem: 900 }, '#/editor/r/rot-2')).toEqual(daPauta);
  });

  it('abrir de outra tela troca a origem; sair para outra tela a mantém (até abrir de novo)', () => {
    const daProducao = { hash: '#/designer/producoes', rolagem: 0 };
    expect(origemDaLeitura(daPauta, daProducao, '#/roteiros/esc-1/envio')).toEqual(daProducao);
    expect(origemDaLeitura(daPauta, { hash: '#/editor/r/rot-1', rolagem: 0 }, '#/designer/producoes')).toEqual(daPauta);
  });
});

describe('#345: o topo marca a tela de onde a pessoa abriu o roteiro, como o voltar', () => {
  it('cada tela de origem acende o caminho dela no topo', async () => {
    const { caminhoDaVolta } = await import('../src/modelo/voltaDoRoteiro');
    expect(caminhoDaVolta('#/designer/producoes')).toBe('producoes');
    expect(caminhoDaVolta('#/editor/producoes')).toBe('producoes');
    expect(caminhoDaVolta('#/roteiros')).toBe('roteiros');
    expect(caminhoDaVolta('#/redator')).toBe('roteiros');
    expect(caminhoDaVolta('#/')).toBe('hoje');
    expect(caminhoDaVolta('')).toBe('hoje');
    expect(caminhoDaVolta('#/designer')).toBe('agenda');
    expect(caminhoDaVolta('#/pauta/dia/2026-11-28')).toBe('pauta');
    expect(caminhoDaVolta('#/pauta/montar/2026-11-28')).toBe('pauta');
    expect(caminhoDaVolta('#/campanhas')).toBe('campanhas');
    expect(caminhoDaVolta('#/campanhas/c1')).toBe('campanhas');
    expect(caminhoDaVolta('#/filmes')).toBe('filmes');
    // a tela fora dos caminhos não acende nenhum
    expect(caminhoDaVolta('#/configuracao')).toBeNull();
  });
});

describe('o que a pessoa via na Fila mora na origem (#645)', () => {
  const daFila = { hash: '#/designer', rolagem: 0, recorte: { ids: ['r1', 'r2'] } };
  const em = (hash: string) => ({ hash, rolagem: 0 });

  it('de um roteiro para outro, continua', () => {
    expect(origemDaLeitura(daFila, em('#/r/r1'), '#/r/r2')).toBe(daFila);
  });

  it('entrando por outra tela, a busca de antes não vale', () => {
    expect(origemDaLeitura(daFila, em('#/'), '#/r/r2')).not.toHaveProperty('recorte');
    expect(origemDaLeitura(daFila, em('#/designer/producoes'), '#/r/r2')).not.toHaveProperty('recorte');
  });
});
