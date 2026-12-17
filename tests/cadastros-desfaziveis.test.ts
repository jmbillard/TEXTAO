import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarCadastrosDesfaziveis } from '../servidor/cadastros-desfaziveis.mjs';

// #281: o desfazer do cadastro de uma atração, num lugar só
describe('cadastrosDesfaziveis', () => {
  const novo = () => {
    let t = 0;
    const c = criarCadastrosDesfaziveis({ prazo: 60_000, agora: () => t });
    return { c, passar: (ms: number) => (t += ms) };
  };
  it('só quem cadastrou desfaz, e só dentro do prazo', () => {
    const { c, passar } = novo();
    c.cadastrou('recA', 'Festa Junina', 'ana@x');
    expect(c.podeDesfazer('recA', 'bia@x')).toBe(false);
    expect(c.podeDesfazer('recA', 'ana@x')).toBe(true);
    passar(60_001);
    expect(c.podeDesfazer('recA', 'ana@x')).toBe(false);
  });
  it('anota o que ganhou a atração com o que tinha antes (o primeiro antes vale), e só a recém-cadastrada', () => {
    const { c } = novo();
    c.cadastrou('recA', 'Festa Junina', 'ana@x');
    c.roteiroMudou('r1', '', 'Festa Junina');
    c.roteiroMudou('r2', 'Show da Noite', 'festa junina');
    c.roteiroMudou('r2', 'Festa Junina', 'Festa Junina');
    c.roteiroMudou('r3', '', 'Outra Atração');
    c.producaoMudou('p1', 'Domingo Show', 'Festa Junina');
    expect(c.desfazer('recA')).toEqual({ nome: 'Festa Junina', roteiros: [{ id: 'r1', antes: '' }, { id: 'r2', antes: 'Show da Noite' }], producoes: [{ id: 'p1', antes: 'Domingo Show' }] });
    // a Produção sem escolha (null) volta sem escolha
    c.cadastrou('recB', 'Show da Laje', 'ana@x');
    c.producaoMudou('p2', null, 'Show da Laje');
    expect(c.cadastrouAgora('show da laje', 'ana@x')).toBe(true);
    expect(c.cadastrouAgora('Show da Laje', 'bia@x')).toBe(false);
    expect(c.desfazer('recB')?.producoes).toEqual([{ id: 'p2', antes: null }]);
    // desfeito, não há mais o que desfazer
    expect(c.desfazer('recA')).toBeNull();
    expect(c.podeDesfazer('recA', 'ana@x')).toBe(false);
  });
});
