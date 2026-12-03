import { afterEach, describe, expect, it } from 'vitest';
import { nomeDaSigla, nomesDosTipos, nomeSubtipo, siglaDoTipo, SUBTIPOS_ARTE, subtiposDeArte, tiposDaArte, usarNomesNeutros } from '../src/modelo/tipos';
import { registrarDemonstracao } from '../src/dados/demonstracao';

/* Nenhum nome real na demonstração (#436): os tipos de arte que trazem o nome da emissora aparecem com um nome neutro.
   Vale só na demonstração: fora dela, o vocabulário do PROMeiro é o de sempre. */

const NOME_REAL = /globo/i;
afterEach(() => usarNomesNeutros(false));

describe('os nomes dos tipos de arte na demonstração (#436)', () => {
  it('fora da demonstração, o vocabulário é o de sempre', () => {
    expect(subtiposDeArte()).toEqual(SUBTIPOS_ARTE);
    expect(nomeSubtipo('logo')).toBe('Logo Globo');
    expect(siglaDoTipo('logo')).toBe('LOGO GLOBO');
    expect(nomeDaSigla('LOGO GLOBO')).toBe('Logo Globo');
  });

  it('na demonstração, nenhum tipo traz nome real: o logo vira "Logo da emissora"', () => {
    usarNomesNeutros(true);
    const tipos = subtiposDeArte();
    expect(tipos.map((t) => t.id)).toEqual(SUBTIPOS_ARTE.map((t) => t.id));
    expect(tipos.filter((t) => NOME_REAL.test(`${t.nome} ${t.curto} ${t.sigla}`))).toEqual([]);
    expect(tipos.find((t) => t.id === 'logo')).toEqual({ id: 'logo', nome: 'Logo da emissora', curto: 'Logo da emissora', sigla: 'LOGO' });
    expect(nomeSubtipo('logo')).toBe('Logo da emissora');
    expect(nomesDosTipos('foto,logo')).toBe('Logo da emissora + Foto');
    expect(siglaDoTipo('logo')).toBe('LOGO');
    expect(nomeDaSigla('LOGO')).toBe('Logo da emissora');
    // o que o roteiro guarda (o id do tipo) é o mesmo
    expect(tiposDaArte('logo')).toEqual(['logo']);
  });

  it('os outros tipos ficam com o nome de sempre', () => {
    usarNomesNeutros(true);
    expect(subtiposDeArte().filter((t) => t.id !== 'logo')).toEqual(SUBTIPOS_ARTE.filter((t) => t.id !== 'logo'));
  });

  it('o navegador liga os nomes neutros quando o servidor diz que é a demonstração, e desliga fora dela', () => {
    registrarDemonstracao({ passou: true, pessoas: [] });
    expect(nomeSubtipo('logo')).toBe('Logo da emissora');
    registrarDemonstracao(undefined);
    expect(nomeSubtipo('logo')).toBe('Logo Globo');
  });
});
