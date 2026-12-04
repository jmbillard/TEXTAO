import { describe, expect, it } from 'vitest';
import { nomeDoCadastro } from '../src/modelo/nomeDoCadastro';

const cadastro = [{ email: 'lia@empresa.com', nome: 'Lia Souza Prado' }, { email: 'beto@empresa.com', nome: '  ' }];

describe('nomeDoCadastro (#467)', () => {
  it('usa o nome do cadastro, não o do login', () => {
    expect(nomeDoCadastro('Lia@Empresa.com', 'lia.s', cadastro)).toBe('Lia Souza Prado');
  });
  it('sem cadastro, cai no nome do login', () => {
    expect(nomeDoCadastro('caio@empresa.com', 'Caio', cadastro)).toBe('Caio');
  });
  it('cadastro com nome vazio também cai no login', () => {
    expect(nomeDoCadastro('beto@empresa.com', 'Beto', cadastro)).toBe('Beto');
  });
  it('sem nada, não inventa', () => {
    expect(nomeDoCadastro(undefined, undefined, cadastro)).toBeUndefined();
  });
});
