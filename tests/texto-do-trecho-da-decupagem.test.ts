import { describe, expect, it } from 'vitest';
import { decupagemDoTexto, textoDoTrechoDaDecupagem } from '../src/modelo/decupagem';

/* O texto do trecho que a Decupagem leva para a folha (#610): "nota, TC a TC, em caminho", e a Decupagem do Roteiro lê
   de volta o mesmo TC, a saída e a nota. Caminhos inventados. */

const trecho = { id: 't1', arquivo: 'cena.mp4', caminho: '\\\\srv\\bruto\\cena.mp4', ini: 1, fim: 3.4, usar: true, nota: ' plano aberto ' };

describe('o texto do trecho da Decupagem', () => {
  it('a nota, a entrada e a saída, e o caminho (entre aspas quando tem espaço)', () => {
    expect(textoDoTrechoDaDecupagem(trecho)).toBe('plano aberto, 00:00:01:00 a 00:00:03:12, em \\\\srv\\bruto\\cena.mp4');
    expect(textoDoTrechoDaDecupagem({ ...trecho, nota: '', caminho: '\\\\srv\\bruto\\cena 2.mp4' })).toBe('00:00:01:00 a 00:00:03:12, em "\\\\srv\\bruto\\cena 2.mp4"');
  });

  it('ida e volta: a Decupagem do Roteiro lê o TC, a saída e a nota', () => {
    const [tc] = decupagemDoTexto([{ texto: textoDoTrechoDaDecupagem(trecho), tipo: 'edicao', onde: 0 }]);
    expect({ tc: tc.tc, saida: tc.saida, oque: tc.oque }).toEqual({ tc: '00:00:01:00', saida: '00:00:03:12', oque: 'plano aberto' });
  });
});
