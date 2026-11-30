import { describe, expect, it } from 'vitest';
import { cadastroDaBusca } from '../src/modelo/cadastroNaBusca';

// #281: o "Cadastrar «nome»" do seletor de atração (o card, o pedido avulso, a revisão)
const ATRACOES = ['Festa na Praça', 'Domingo Show', 'A Casa da Colina'];

describe('cadastroDaBusca', () => {
  it('a busca vazia não oferece cadastrar', () => {
    expect(cadastroDaBusca('', ATRACOES)).toBeNull();
    expect(cadastroDaBusca('   ', ATRACOES)).toBeNull();
  });
  it('o nome que já existe (sem caixa nem acento) não é cadastrado de novo', () => {
    expect(cadastroDaBusca('festa na praca', ATRACOES)).toBeNull();
    expect(cadastroDaBusca('  DOMINGO   SHOW ', ATRACOES)).toBeNull();
  });
  it('o nome novo vai como foi escrito, com os espaços arrumados', () => {
    expect(cadastroDaBusca('  Arraial   da Vila ', ATRACOES)).toEqual({ nome: 'Arraial da Vila', parecida: null });
  });
  it('o pedaço de um nome que existe também pode ser cadastrado', () => {
    expect(cadastroDaBusca('Festa', ATRACOES)).toEqual({ nome: 'Festa', parecida: null });
  });
  it('a grafia parecida com uma cadastrada traz a parecida (a escolha à vista antes de cadastrar outra)', () => {
    expect(cadastroDaBusca('Domngo Show', ATRACOES)).toEqual({ nome: 'Domngo Show', parecida: 'Domingo Show' });
    expect(cadastroDaBusca('Casa da Colina', ATRACOES)).toEqual({ nome: 'Casa da Colina', parecida: 'A Casa da Colina' });
  });
});
