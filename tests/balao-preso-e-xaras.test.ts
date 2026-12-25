/* O balão preso ao botão (o Montar a pauta): onde ele abre. E os xarás do dia: quem divide o primeiro nome com outra
   pessoa leva a inicial do último. */
import { describe, expect, it } from 'vitest';
import { nomeNoDia, xarasDe } from '../src/modelo/cardResumido';
import { lugarDoPreso } from '../src/ui/BalaoDeEscolha';

const botao = (left: number, top: number) => ({ left, right: left + 40, top, bottom: top + 30 });
const janela = { w: 1000, h: 800 };

describe('onde o balão preso ao botão abre', () => {
  it('pela esquerda do botão e para baixo, quando cabe', () => {
    expect(lugarDoPreso({ ancora: botao(100, 100), largura: 300, altura: 200, pelaEsquerda: true, janela })).toEqual({ left: 100, sobe: false, cabe: 652 });
  });

  it('sem espaço à direita, volta para dentro da janela', () => {
    expect(lugarDoPreso({ ancora: botao(900, 100), largura: 300, altura: 200, pelaEsquerda: true, janela }).left).toBe(640);
    expect(lugarDoPreso({ ancora: botao(10, 100), largura: 300, altura: 200, pelaEsquerda: false, janela }).left).toBe(12);
  });

  it('não passa da esquerda da caixa em volta', () => {
    expect(lugarDoPreso({ ancora: botao(200, 100), largura: 300, altura: 200, pelaEsquerda: false, caixa: { left: 32 }, janela }).left).toBe(32);
    expect(lugarDoPreso({ ancora: botao(600, 100), largura: 300, altura: 200, pelaEsquerda: false, caixa: { left: 32 }, janela }).left).toBe(340);
  });

  it('sem espaço embaixo, abre para cima; sem caber em nenhum lado, fica no maior', () => {
    expect(lugarDoPreso({ ancora: botao(100, 700), largura: 300, altura: 200, pelaEsquerda: true, janela })).toMatchObject({ sobe: true, cabe: 682 });
    expect(lugarDoPreso({ ancora: botao(100, 300), largura: 300, altura: 900, pelaEsquerda: true, janela })).toMatchObject({ sobe: false, cabe: 452 });
  });
});

describe('os xarás do dia', () => {
  const xaras = xarasDe(['Bia Amostra', 'Caio Rascunho', 'Bia  Maquete', 'Caio  Rascunho', '']);
  it('só quem divide o primeiro nome com outra pessoa leva a inicial do último', () => {
    expect(['Bia Amostra', 'Bia Maquete', 'Caio Rascunho', ' Davi Esboço'].map((n) => nomeNoDia(n, xaras))).toEqual(['Bia A.', 'Bia M.', 'Caio', 'Davi']);
  });
});
