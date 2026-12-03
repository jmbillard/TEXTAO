/* O "ver como" do Administrador (#276): o seletor troca o Hoje para a visão de outro papel, sem ganhar nem perder
   permissões de verdade. As permissões que valem são as que o Administrador tem e o papel visto também tem. */
import { describe, expect, it } from 'vitest';
import { papeisParaVer, papelVisto, permissoesVistas } from '../src/modelo/verComo';
import { PAPEIS_INICIAIS, TODAS, permissoesDoPapel, type Papel } from '../src/modelo/papeis';

describe('os papéis que o Administrador vê', () => {
  it('todos menos ele, os do dia a dia primeiro, as coordenações, os novos e o Convidado (com o OK) no fim', () => {
    const novo: Papel = { id: 'designer-4', nome: 'Designer 4', permissoes: ['ver', 'producoes'] };
    const lista = papeisParaVer([...PAPEIS_INICIAIS, novo]);
    expect(lista.map((p) => p.id)).toEqual(['designer', 'editor', 'redator', 'produtor', 'produtor-edicao', 'coordenador-de-promo', 'diretor-de-promo', 'coordenador-de-design', 'designer-4', 'convidado']);
    expect(lista.find((p) => p.id === 'convidado')?.permissoes).toEqual(['ver']);
    // com a herança: o Produtor da edição pode tudo o que o Editor pode, e mais
    expect(lista.find((p) => p.id === 'produtor-edicao')?.permissoes).toEqual(permissoesDoPapel('produtor-edicao', PAPEIS_INICIAIS));
    expect(lista.find((p) => p.id === 'produtor-edicao')?.permissoes).toContain('editar');
  });
});

describe('as permissões no "ver como"', () => {
  it('as do papel visto, nunca uma a mais do que quem vê tem', () => {
    const designer = permissoesDoPapel('designer', PAPEIS_INICIAIS);
    expect(permissoesVistas(TODAS, designer)).toEqual(designer);
    expect(permissoesVistas(TODAS, designer)).not.toContain('configuracao');
    expect(permissoesVistas(['ver', 'producoes'], ['ver', 'producoes', 'pauta'])).toEqual(['ver', 'producoes']);
    expect(permissoesVistas(TODAS, ['ver'])).toEqual(['ver']);
  });
});

describe('quem pode ver como outro papel', () => {
  const papeis = papeisParaVer();
  it('o Administrador, pelo papel, e o papel tem de existir', () => {
    expect(papelVisto({ papel: { id: 'admin' } }, 'designer', papeis)).toMatchObject({ papel: { id: 'designer' } });
    expect(papelVisto({ papel: { id: 'admin' } }, ' Convidado ', papeis)).toMatchObject({ papel: { id: 'convidado', permissoes: ['ver'] } });
    expect(papelVisto({ papel: { id: 'admin' } }, 'sumiu', papeis)).toEqual({ status: 400, erro: 'Esse papel não existe mais.' });
  });
  it('nenhum outro papel, nem quem tem muitas permissões', () => {
    for (const id of ['produtor', 'produtor-edicao', 'designer', 'convidado']) expect(papelVisto({ papel: { id } }, 'designer', papeis)).toMatchObject({ status: 403 });
    expect(papelVisto(null, 'designer', papeis)).toMatchObject({ status: 403 });
  });
});
