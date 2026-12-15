import { describe, expect, it } from 'vitest';
import { comoTimecode, decupagemDaEscrita, tcCurto, trechosComTexto } from '../src/modelo/decupagemDaEscrita';

/* A decupagem da folha de escrita (a C do protótipo do editor, #460): cada TC do roteiro uma vez, na ordem do material,
   com o que é, quem fala e o trecho onde aparece. */

const trechos = (...t: (string | [string, 'sonora'])[]) => t.map((x, i) => (typeof x === 'string' ? { texto: x, sonora: false, onde: i * 10 } : { texto: x[0], sonora: true, onde: i * 10 }));

describe('a decupagem da folha de escrita', () => {
  it('o ponto do material vira HH:MM:SS:FF, e o curto volta como no texto', () => {
    expect(comoTimecode('03.59')).toBe('00:03:59:00');
    expect(comoTimecode('1:02:03')).toBe('01:02:03:00');
    expect(comoTimecode('00:12:41:08')).toBe('00:12:41:08');
    expect(tcCurto('00:03:59:00')).toBe('03:59');
    expect(tcCurto('00:12:41:08')).toBe('00:12:41:08');
  });

  it('a imagem: o TC no começo do trecho e a descrição depois', () => {
    expect(decupagemDaEscrita(trechos('04:39 Luvas analisam arma'))).toEqual([{ tc: '00:04:39:00', oque: 'Luvas analisam arma', quem: '', tipo: 'imagem', onde: 0, vezes: 1, trecho: 1 }]);
  });

  it('a fala: na sonora, quem fala sai do texto', () => {
    const [t] = decupagemDaEscrita(trechos(['03:00 Valdecy: Nosso banco de dados', 'sonora']));
    expect(t).toMatchObject({ tc: '00:03:00:00', oque: 'Nosso banco de dados', quem: 'Valdecy', tipo: 'fala' });
  });

  it('na ordem do material, cada TC uma vez, com as vezes e o trecho (os vazios não contam)', () => {
    const lidos = decupagemDaEscrita(trechos('LOCUÇÃO SEM TC', '', '05:30 Mãos com luvas', '02:59 Braçadeira', 'de novo 02:59'));
    expect(lidos.map((t) => [tcCurto(t.tc), t.trecho, t.vezes])).toEqual([
      ['02:59', 3, 2],
      ['05:30', 2, 1],
    ]);
    expect(trechosComTexto(trechos('a', ' ', 'b'))).toBe(2);
  });

  it('o "aos 1\'20\'\'" não é ponto do material; sem TC, nada', () => {
    expect(decupagemDaEscrita(trechos("Close na brasa aos 1'20''", 'NESTE SÁBADO, A BRASA DECIDE.'))).toEqual([]);
  });
});
