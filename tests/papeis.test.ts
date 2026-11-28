// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PAPEIS_INICIAIS, PERMISSOES, TODAS, idDoPapel, nomeDoPapel, papelDeAntes, permissoesLimpas, pode, recusaDaTroca, travada } from '../src/modelo/papeis';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { QUEM_CHEGA, criarPapeis } from '../servidor/papeis.mjs';

/* Os papéis (#203): a lista fixa de permissões, a matriz dos papéis iniciais, a semeadura de uma vez e as regras que
   não deixam ninguém trancado fora. E-mails inventados. */

const de = (id: string) => PAPEIS_INICIAIS.find((p) => p.id === id)!.permissoes;

describe('a lista de permissões (o levantamento de toda checagem de papel)', () => {
  it('é fixa, na ordem da tela, sem repetir, cada uma com nome e o que é', () => {
    expect(TODAS).toEqual(['ver', 'revisar', 'filmes', 'escrever', 'escrever-da-equipe', 'editar', 'comentar', 'producoes', 'campanhas', 'cadastrar', 'ilhas', 'pauta', 'cadastros', 'apagar', 'acervo', 'manutencao', 'roteiros-de-todos', 'configuracao']);
    expect(new Set(TODAS).size).toBe(TODAS.length);
    for (const p of PERMISSOES) expect(p.nome && p.oque).toBeTruthy();
  });

  it('a matriz dos papéis iniciais: o que cada papel antigo podia no dia da troca', () => {
    expect(PAPEIS_INICIAIS.map((p) => [p.id, p.nome])).toEqual([
      ['admin', 'Administrador'],
      ['produtor', 'Produtor'],
      ['designer', 'Designer'],
      ['redator', 'Redator'],
      ['editor', 'Editor'],
      ['convidado', 'Convidado'],
    ]);
    expect(de('admin')).toEqual(TODAS);
    // o Produtor (a coordenação de antes) nasce no topo: tudo, menos a Configuração
    expect(de('produtor')).toEqual(TODAS.filter((p) => p !== 'configuracao'));
    expect(de('designer')).toEqual(['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'producoes', 'campanhas']);
    expect(de('redator')).toEqual(['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'escrever', 'campanhas']);
    expect(de('editor')).toEqual(['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'editar']);
    expect(de('convidado')).toEqual([]);
  });

  it('pode: pela lista de permissões da pessoa', () => {
    expect(pode({ permissoes: ['ver', 'pauta'] }, 'pauta')).toBe(true);
    expect(pode({ permissoes: ['ver'] }, 'pauta')).toBe(false);
    expect(pode(null, 'ver')).toBe(false);
  });
});

describe('o que não se muda', () => {
  it('o administrador sempre tem a Configuração; o Convidado nunca tem nada', () => {
    expect(travada('admin', 'configuracao')).toBeTruthy();
    expect(travada('admin', 'pauta')).toBeNull();
    expect(travada('convidado', 'ver')).toBeTruthy();
    expect(permissoesLimpas('admin', ['ver'])).toEqual(['ver', 'configuracao']);
    expect(permissoesLimpas('convidado', ['ver', 'revisar'])).toEqual([]);
    expect(permissoesLimpas('designer', ['revisar', 'xyz', 'ver', 'ver'])).toEqual(['ver', 'revisar']);
  });

  it('o nome do papel não repete (sem caixa e acento) e o id sai do nome', () => {
    const outros = [{ id: 'designer', nome: 'Designer' }];
    expect(nomeDoPapel('  designér ', outros)).toEqual({ erro: 'Já existe o papel Designer.' });
    expect(nomeDoPapel('Designer', outros, 'designer')).toEqual({ nome: 'Designer' });
    expect(nomeDoPapel('  ', outros)).toEqual({ erro: 'Dê um nome para o papel.' });
    expect(idDoPapel('Designer 4', ['designer'])).toBe('designer-4');
    expect(idDoPapel('Designer', ['designer'])).toBe('designer-2');
  });

  it('ninguém muda o próprio papel, a chave-mestra não sai e sempre sobra um administrador', () => {
    const base = { eu: 'chefe@x.com', admins: ['chefe@x.com', 'ana@x.com'], mestra: [] as string[] };
    expect(recusaDaTroca({ ...base, email: 'chefe@x.com', papel: 'designer' })).toMatch(/próprio papel/);
    expect(recusaDaTroca({ ...base, email: 'ana@x.com', papel: 'designer' })).toBeNull();
    expect(recusaDaTroca({ ...base, admins: ['ana@x.com'], eu: 'bia@x.com', email: 'ana@x.com', papel: 'designer' })).toMatch(/nenhum administrador/);
    expect(recusaDaTroca({ ...base, mestra: ['ana@x.com'], email: 'ana@x.com', papel: 'designer' })).toMatch(/chave-mestra/);
  });

  it('o papel de antes: o de cima quando a pessoa era mais de uma coisa', () => {
    expect(papelDeAntes({ admin: true, coordenacao: true })).toBe('admin');
    expect(papelDeAntes({ coordenacao: true, editor: true })).toBe('produtor');
    expect(papelDeAntes({ designer: true, redator: true })).toBe('designer');
    expect(papelDeAntes({ redator: true, editor: true })).toBe('redator');
    expect(papelDeAntes({ editor: true })).toBe('editor');
    expect(papelDeAntes({})).toBe('convidado');
  });
});

describe('no SQLite do PROMeiro', () => {
  const novo = (mestra = 'mestra@x.com', doTeable: Record<string, unknown> = {}) => criarPapeis(abrirBanco(':memory:'), { env: () => ({ CADASTRO_ADMINS: mestra }), okDoTeable: (e: string) => doTeable[e] ?? null });
  beforeEach(() => {
    QUEM_CHEGA.papel = 'convidado';
  });
  afterEach(() => {
    QUEM_CHEGA.papel = 'designer';
  });

  it('os papéis iniciais entram uma vez; quem entra pela primeira vez é Convidado, esperando', () => {
    const p = novo();
    expect(p.papeis().map((x: { id: string }) => x.id)).toEqual(['admin', 'produtor', 'designer', 'redator', 'editor', 'convidado']);
    expect(p.entrou('nova@x.com', 'Nova Pessoa')).toBe(true);
    expect(p.entrou('nova@x.com', 'Nova Pessoa')).toBe(false);
    expect(p.daPessoa('nova@x.com')).toEqual({ papel: { id: 'convidado', nome: 'Convidado' }, permissoes: [], ok: false });
    expect(p.esperando()).toBe(1);
    expect(p.pessoas().find((x: { email: string }) => x.email === 'nova@x.com')).toMatchObject({ grupo: 'esperando', esperando: true, ok: false });
    // a chave-mestra é sempre administradora, também sem estar nas pessoas
    expect(p.daPessoa('mestra@x.com').papel.id).toBe('admin');
  });

  it('o Convidado com o OK vê tudo, sem mexer: das tabelas do Teable ou dado à mão; ignorar e desfazer', () => {
    const p = novo('mestra@x.com', { 'edi@x.com': { fonte: 'editor', nome: 'Edu', dica: 'editor no Teable · EDU' } });
    p.entrou('edi@x.com', 'Edu');
    p.entrou('fora@x.com', 'Fora');
    expect(p.daPessoa('edi@x.com')).toMatchObject({ papel: { id: 'convidado' }, permissoes: ['ver'], ok: true });
    expect(p.daPessoa('fora@x.com').permissoes).toEqual([]);
    // quem está na tabela e nunca entrou aparece também, com a dica de onde veio
    const lista = p.pessoas([{ email: 'nunca@x.com', nome: 'Nina', fonte: 'designer', dica: 'designer no Teable' }]);
    expect(lista.find((x: { email: string }) => x.email === 'nunca@x.com')).toMatchObject({ nome: 'Nina', grupo: 'comOk', dica: 'designer no Teable', entrouEm: '' });
    expect(lista.find((x: { email: string }) => x.email === 'fora@x.com')).toMatchObject({ grupo: 'esperando' });
    p.darOk('fora@x.com', 'mestra@x.com');
    expect(p.daPessoa('fora@x.com').permissoes).toEqual(['ver']);
    p.ignorar('edi@x.com', 'mestra@x.com');
    expect(p.pessoas().find((x: { email: string }) => x.email === 'edi@x.com').grupo).toBe('ignorada');
    p.ignorar('edi@x.com', 'mestra@x.com', true);
    expect(p.pessoas().find((x: { email: string }) => x.email === 'edi@x.com').grupo).toBe('comOk');
  });

  it('a semeadura dá o papel de antes uma vez só; o Convidado que já entrou ganha o dele', () => {
    const p = novo();
    p.entrou('red@x.com', 'Rui Redator');
    const contagem = p.semear({ admins: ['adm@x.com'], coordenacao: ['coord@x.com'], designers: [{ email: 'des@x.com', nome: 'Dani' }], redatores: [{ email: 'red@x.com' }], editores: [{ email: 'edi@x.com' }, { email: 'coord@x.com' }], usuarios: [{ email: 'nada@x.com', nome: 'Ninguém' }] });
    expect(contagem).toEqual({ admin: 1, produtor: 1, designer: 1, redator: 1, editor: 1, convidado: 1 });
    expect(['adm', 'coord', 'des', 'red', 'edi', 'nada'].map((n) => p.daPessoa(`${n}@x.com`).papel.id)).toEqual(['admin', 'produtor', 'designer', 'redator', 'editor', 'convidado']);
    expect(p.semeado()).toBe(true);
    // de novo, nada muda
    expect(p.semear({ designers: [{ email: 'nada@x.com' }] })).toBeNull();
    expect(p.daPessoa('nada@x.com').papel.id).toBe('convidado');
  });

  it('criar, renomear, mudar a permissão e apagar um papel; quem tinha volta a esperar', () => {
    const p = novo();
    const d4 = p.criar({ nome: 'Designer 4', permissoes: ['ver', 'revisar'] }, 'mestra@x.com');
    expect(d4).toMatchObject({ id: 'designer-4', nome: 'Designer 4', permissoes: ['ver', 'revisar'], fixo: false });
    p.atribuir('ana@x.com', 'designer-4', 'mestra@x.com', 'Ana');
    expect(p.daPessoa('ana@x.com').permissoes).toEqual(['ver', 'revisar']);
    p.mudarPermissao('designer-4', 'campanhas', true);
    expect(p.daPessoa('ana@x.com').permissoes).toEqual(['ver', 'revisar', 'campanhas']);
    expect(p.renomear('designer-4', 'Arte 4').papel.nome).toBe('Arte 4');
    expect(() => p.apagar('admin')).toThrow(/não se apaga/);
    expect(() => p.mudarPermissao('admin', 'configuracao', false)).toThrow(/sempre tem a Configuração/);
    expect(p.apagar('designer-4')).toBe(1);
    expect(p.daPessoa('ana@x.com').papel.id).toBe('convidado');
    expect(p.esperando()).toBe(1);
  });
});
