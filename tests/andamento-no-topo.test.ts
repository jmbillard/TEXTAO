/* #634: no Andamento, o que falta no Portainer se diz uma vez, no aviso do topo; a linha do resumo não repete. */
import { describe, expect, it } from 'vitest';
import { resumoNoTopoDoAndamento } from '../src/ui/Andamento';

const dados = (falta: string[]) => ({ falta, foraDoAr: null, painel: null, lidoEm: null, etapas: [] }) as unknown as Parameters<typeof resumoNoTopoDoAndamento>[0];

describe('o resumo no topo do Andamento (#634)', () => {
  it('com o que falta no Portainer e sem leitura, a linha fica vazia: quem diz é o aviso', () => {
    const r = resumoNoTopoDoAndamento(dados(['GITHUB_TOKEN', 'GITHUB_REPO']));
    expect([r.destaque, r.partes]).toEqual(['', []]);
  });

  it('sem nada faltando, a linha é a de sempre', () => {
    expect(resumoNoTopoDoAndamento(dados([])).partes).toEqual(['nenhuma leitura do GitHub ainda']);
  });
});
