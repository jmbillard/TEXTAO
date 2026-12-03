/* A sanfona da semana (#378): as regras puras da peça que a Pauta usa (e a Agenda vai usar, #379). As faixas de
   largura (celular até 700 px, tablet de 701 a 1239 px, computador a partir de 1240 px), qual dia fica aberto, as
   colunas da grade (o dia aberto largo, os fechados dividindo o resto) e o rótulo do dia ("Hoje · TER 1/12"). Datas
   fictícias: 1/12/2026 é uma terça. */
import { describe, expect, it } from 'vitest';
import { colunasDaSanfona, diaEscolhidoNaSanfona, diaMarcadoNaSanfona, faixaDaSanfona, roladaComFolga, rotuloDoDiaNaSanfona, textoDoDiaVazio } from '../src/modelo/sanfona';

const SEMANA = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];
const HOJE = '2026-12-01';

describe('as faixas de largura', () => {
  it('celular até 700 px, tablet de 701 a 1239 px, computador a partir de 1240 px', () => {
    expect(faixaDaSanfona(390)).toBe('celular');
    expect(faixaDaSanfona(700)).toBe('celular');
    expect(faixaDaSanfona(701)).toBe('tablet');
    expect(faixaDaSanfona(1024)).toBe('tablet');
    expect(faixaDaSanfona(1239)).toBe('tablet');
    expect(faixaDaSanfona(1240)).toBe('computador');
    expect(faixaDaSanfona(1920)).toBe('computador');
  });
});

describe('qual dia fica aberto', () => {
  it('o dia pedido, quando é da semana', () => {
    expect(diaEscolhidoNaSanfona(SEMANA, '2026-12-03', HOJE)).toBe('2026-12-03');
  });
  it('sem pedido, hoje, quando hoje é da semana', () => {
    expect(diaEscolhidoNaSanfona(SEMANA, '', HOJE)).toBe(HOJE);
    expect(diaEscolhidoNaSanfona(SEMANA, undefined, HOJE)).toBe(HOJE);
  });
  it('o pedido de fora da semana não vale: hoje, ou a segunda numa semana que não é a de hoje', () => {
    expect(diaEscolhidoNaSanfona(SEMANA, '2026-12-09', HOJE)).toBe(HOJE);
    expect(diaEscolhidoNaSanfona(SEMANA, '', '2026-12-10')).toBe('2026-11-30');
  });
});

describe('as colunas da grade', () => {
  it('o dia aberto ocupa o peso dele; os fechados dividem o resto', () => {
    expect(colunasDaSanfona(SEMANA, HOJE, { peso: 4.8 })).toBe(['minmax(0, 1fr)', 'minmax(0, 4.8fr)', ...Array(5).fill('minmax(0, 1fr)')].join(' '));
  });
  it('o dia espiado abre do mesmo tamanho do aberto', () => {
    const c = colunasDaSanfona(SEMANA, HOJE, { peso: 4.8, espiado: '2026-12-03' }).split(') ').map((x, i, a) => (i < a.length - 1 ? `${x})` : x));
    expect(c[1]).toBe('minmax(0, 4.8fr)');
    expect(c[3]).toBe('minmax(0, 4.8fr)');
    expect(c.filter((x) => x === 'minmax(0, 1fr)')).toHaveLength(5);
  });
  it('espiar o próprio dia aberto não abre outro', () => {
    expect(colunasDaSanfona(SEMANA, HOJE, { peso: 4.8, espiado: HOJE })).toBe(colunasDaSanfona(SEMANA, HOJE, { peso: 4.8 }));
  });
});

describe('o rótulo do dia', () => {
  it('aberto: "Hoje · TER 1/12", "Amanhã · QUA 2/12", "Ontem · SEG 30/11" e "QUI 3/12"', () => {
    expect(rotuloDoDiaNaSanfona(HOJE, HOJE, true)).toBe('Hoje · TER 1/12');
    expect(rotuloDoDiaNaSanfona('2026-12-02', HOJE, true)).toBe('Amanhã · QUA 2/12');
    expect(rotuloDoDiaNaSanfona('2026-11-30', HOJE, true)).toBe('Ontem · SEG 30/11');
    expect(rotuloDoDiaNaSanfona('2026-12-03', HOJE, true)).toBe('QUI 3/12');
  });
  it('fechado: só "QUA 2/12", sem o relativo', () => {
    expect(rotuloDoDiaNaSanfona('2026-12-02', HOJE, false)).toBe('QUA 2/12');
    expect(rotuloDoDiaNaSanfona(HOJE, HOJE, false)).toBe('TER 1/12');
    expect(rotuloDoDiaNaSanfona('2026-12-06', HOJE, false)).toBe('DOM 6/12');
  });
});

describe('o dia vazio', () => {
  it('no dia que passou, sem texto; em hoje e nos dias que vêm, o texto do vazio', () => {
    expect(textoDoDiaVazio('2026-11-30', HOJE, 'nada ainda')).toBe('');
    expect(textoDoDiaVazio(HOJE, HOJE, 'nada ainda')).toBe('nada ainda');
    expect(textoDoDiaVazio('2026-12-03', HOJE, 'nada ainda')).toBe('nada ainda');
  });
});

describe('o dia marcado no seletor (#455)', () => {
  it('nas colunas, todos os dias à vista: o marcado é hoje, nunca o escolhido (o escolhido é só do celular)', () => {
    expect(diaMarcadoNaSanfona(SEMANA, { emColunas: true, escolhido: '2026-12-04', hoje: HOJE })).toBe(HOJE);
  });
  it('nas colunas, numa semana sem hoje, nenhum dia marcado', () => {
    expect(diaMarcadoNaSanfona(SEMANA, { emColunas: true, escolhido: '2026-11-30', hoje: '2026-12-09' })).toBeNull();
  });
  it('um dia por vez (o celular): o marcado é o escolhido', () => {
    expect(diaMarcadoNaSanfona(SEMANA, { emColunas: false, escolhido: '2026-12-04', hoje: HOJE })).toBe('2026-12-04');
  });
});

describe('a coluna rolada (#455, a mesma folga das Produções, #452)', () => {
  it('liga acima de 2 px', () => {
    expect(roladaComFolga(false, 1)).toBe(false);
    expect(roladaComFolga(false, 3)).toBe(true);
  });
  it('já rolada, só desliga perto do zero (o vaivém de poucos px não pisca)', () => {
    expect(roladaComFolga(true, 1)).toBe(true);
    expect(roladaComFolga(true, 0)).toBe(false);
  });
});
