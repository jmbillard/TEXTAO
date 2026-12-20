import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WORKSPACES } from '../src/ui/folha/DockDoEditor';

/* Os ícones do editor de roteiro (#610): cada workspace tem o seu, que não repete o de outra peça (a régua é a da lista
   Decupagem; o visto marca o escolhido ou o feito no app inteiro), e o Aproveitar da decupagem não usa o visto. */

describe('os ícones dos workspaces (#610)', () => {
  it('a Decupagem tem a régua entre a entrada e a saída; a Revisão, os óculos', () => {
    const icone = Object.fromEntries(WORKSPACES.map((w) => [w.id, w.icone]));
    expect(icone).toEqual({ decupagem: 'reguaEntreEntradaESaida', escrita: 'pena', revisao: 'oculos' });
  });

  it('o Aproveitar da decupagem não usa o visto', () => {
    const fonte = readFileSync('src/ui/folha/DecupagemDoZero.tsx', 'utf8');
    expect(fonte).not.toMatch(/nome="certo"/);
  });
});
