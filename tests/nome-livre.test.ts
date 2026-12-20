import { describe, expect, it } from 'vitest';
import { nomeLivre, usarONome } from '../src/modelo/nomeLivre';

/* O nome livre da lista de nomes (o "Usar «nome»"): só o que não é igual a um nome da lista. Nomes inventados. */
const NOMES = ['Maria Clara Santos', 'Ana Paula Inventada', 'Júlio Pires'];

describe('nomeLivre', () => {
  it('oferece o nome que só começa ou só se parece com um da lista', () => {
    expect(nomeLivre('Ana', NOMES)).toBe('Ana');
    expect(nomeLivre('  maria santos ', NOMES)).toBe('maria santos');
  });
  it('não oferece o igual a um da lista, sem caixa e sem acento, nem a busca vazia', () => {
    expect(nomeLivre('julio pires', NOMES)).toBe('');
    expect(nomeLivre('MARIA CLARA SANTOS', NOMES)).toBe('');
    expect(nomeLivre('   ', NOMES)).toBe('');
  });
  it('o texto da opção', () => expect(usarONome('Ana')).toBe('Usar “Ana”'));
});
