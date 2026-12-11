import { describe, expect, it } from 'vitest';
import { designersComAsArtes, opcoesDaArte, porNaArte, tirarDaArte, tirarDoCard } from '../src/modelo/designerDaArte';

/* O designer da arte (#541, verbete do glossário): a soma dos designers do card, pôr e tirar numa arte e tirar a pessoa
   do card. Pessoas inventadas. */

describe('designersComAsArtes', () => {
  it('soma aos designers do card quem tem arte, sem repetir (pelo nome comparável) e na ordem em que aparecem', () => {
    expect(designersComAsArtes(['Ana Exemplo'], [['ana exemplo', 'Duda Rascunho'], [], ['Edu Provisório', 'Duda Rascunho']])).toEqual(['Ana Exemplo', 'Duda Rascunho', 'Edu Provisório']);
  });
  it('a arte sem ninguém não muda nada', () => {
    expect(designersComAsArtes(['Ana Exemplo'], [[], []])).toEqual(['Ana Exemplo']);
  });
});

describe('pôr e tirar na arte', () => {
  it('pôr acrescenta no fim, uma vez só', () => {
    expect(porNaArte(['Ana Exemplo'], 'Duda Rascunho')).toEqual(['Ana Exemplo', 'Duda Rascunho']);
    expect(porNaArte(['Ana Exemplo'], 'ANA EXEMPLO')).toEqual(['Ana Exemplo']);
  });
  it('tirar tira só a pessoa', () => {
    expect(tirarDaArte(['Ana Exemplo', 'Duda Rascunho'], 'duda rascunho')).toEqual(['Ana Exemplo']);
    expect(tirarDaArte([], 'Duda Rascunho')).toEqual([]);
  });
});

describe('tirarDoCard', () => {
  it('tira a pessoa de todas as artes e diz de quais saiu', () => {
    const r = tirarDoCard({ hoje: ['Ana Exemplo', 'Duda Rascunho'], sabado: ['Duda Rascunho'], domingo: ['Edu Provisório'] }, 'Duda Rascunho');
    expect(r.artes).toEqual({ hoje: ['Ana Exemplo'], domingo: ['Edu Provisório'] });
    expect(r.de).toEqual(['hoje', 'sabado']);
  });
  it('quem não tem arte sai sem mexer nas artes', () => {
    const artes = { hoje: ['Ana Exemplo'] };
    expect(tirarDoCard(artes, 'Gui Modelo')).toEqual({ artes, de: [] });
  });
});

describe('opcoesDaArte', () => {
  it('primeiro os designers do card, depois os outros com "entra no card"; a sua linha diz "você"', () => {
    expect(opcoesDaArte(['Ana Exemplo', 'Duda Rascunho'], ['Duda Rascunho', 'Flávia Esboço', 'Ana Exemplo'], 'Ana Exemplo')).toEqual([
      { id: 'Ana Exemplo', nome: 'Ana Exemplo', nota: 'você', desligada: false },
      { id: 'Duda Rascunho', nome: 'Duda Rascunho', nota: '', desligada: false },
      { id: 'Flávia Esboço', nome: 'Flávia Esboço', nota: 'entra no card', desligada: false },
    ]);
  });
});
