import { describe, expect, it } from 'vitest';
import { estadoDoTopo } from '../src/ui/topoQueVolta';

/* A barra do topo da Configuração (#232): rola junto com a página e, na volta (rolando para cima), reaparece presa no
   alto, animada; rolando para baixo de novo, sai. Perto do alto, fica no lugar dela; presa, só volta ao lugar no alto da
   página, onde não pula. */

describe('o estado da barra do topo pela rolagem', () => {
  const ALTURA = 76;
  it('no alto da página (até a altura da barra), no lugar', () => {
    expect(estadoDoTopo({ y: 0, estado: 'no-lugar' }, 76, ALTURA)).toBe('no-lugar');
    expect(estadoDoTopo({ y: 300, estado: 'voltou' }, 0, ALTURA)).toBe('no-lugar');
    expect(estadoDoTopo({ y: 300, estado: 'escondido' }, 0, ALTURA)).toBe('no-lugar');
  });
  it('presa, ela só volta ao lugar no alto da página: antes, pularia para onde a rolagem a deixou', () => {
    expect(estadoDoTopo({ y: 300, estado: 'voltou' }, 40, ALTURA)).toBe('voltou');
    expect(estadoDoTopo({ y: 40, estado: 'voltou' }, 2, ALTURA)).toBe('voltou');
    // escondida perto do alto, subindo: volta deslizando, em vez de aparecer de uma vez no lugar
    expect(estadoDoTopo({ y: 300, estado: 'escondido' }, 40, ALTURA)).toBe('voltou');
  });
  it('rolando para baixo, depois da barra, ela some', () => {
    expect(estadoDoTopo({ y: 60, estado: 'no-lugar' }, 200, ALTURA)).toBe('escondido');
    expect(estadoDoTopo({ y: 300, estado: 'voltou' }, 340, ALTURA)).toBe('escondido');
  });
  it('rolando para cima, ela volta presa no alto', () => {
    expect(estadoDoTopo({ y: 900, estado: 'escondido' }, 860, ALTURA)).toBe('voltou');
  });
  it('um tremido de poucos pixels não troca nada', () => {
    expect(estadoDoTopo({ y: 900, estado: 'escondido' }, 897, ALTURA)).toBe('escondido');
    expect(estadoDoTopo({ y: 900, estado: 'voltou' }, 903, ALTURA)).toBe('voltou');
  });
  it('#411: no fim da página, a rolagem que desce sozinha (a página encolheu) não traz a barra de volta', () => {
    // escondida, a página ficou 8 px mais curta: o navegador puxa a rolagem do fim (305) para o novo fim (297)
    expect(estadoDoTopo({ y: 305, estado: 'escondido' }, 297, ALTURA, true)).toBe('escondido');
    // a pessoa rolando para cima a partir do fim: volta
    expect(estadoDoTopo({ y: 305, estado: 'escondido' }, 260, ALTURA, false)).toBe('voltou');
  });

  it('com um menu aberto ou a busca em uso, não some: rolando para baixo, continua à vista', () => {
    expect(estadoDoTopo({ y: 0, estado: 'no-lugar' }, 40, ALTURA, false, true)).toBe('voltou');
    expect(estadoDoTopo({ y: 300, estado: 'voltou' }, 500, ALTURA, false, true)).toBe('voltou');
    expect(estadoDoTopo({ y: 300, estado: 'voltou' }, 0, ALTURA, false, true)).toBe('no-lugar');
  });
});
