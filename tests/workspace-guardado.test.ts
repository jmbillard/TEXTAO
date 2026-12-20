import { beforeEach, describe, expect, it } from 'vitest';
import { abrirNaDecupagem, guardarWorkspace, workspaceGuardado } from '../src/ui/folha/workspaceGuardado';

/* O workspace da Dock (#610): o roteiro novo da etapa abre na Decupagem só ele; os outros seguem o último escolhido. */

beforeEach(() => localStorage.clear());

describe('o workspace guardado', () => {
  it('sem nada guardado, a Escrita', () => {
    expect(workspaceGuardado('r1')).toBe('escrita');
  });
  it('o roteiro novo da etapa abre na Decupagem; os outros não mudam', () => {
    guardarWorkspace('revisao', null);
    abrirNaDecupagem('novo');
    expect(workspaceGuardado('novo')).toBe('decupagem');
    expect(workspaceGuardado('outro')).toBe('revisao');
  });
  it('a escolha na Dock vale para todos, também para o roteiro que abriu na Decupagem', () => {
    abrirNaDecupagem('novo');
    guardarWorkspace('escrita', 'novo');
    expect(workspaceGuardado('novo')).toBe('escrita');
  });
});
