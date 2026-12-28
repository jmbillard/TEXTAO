// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PAPEIS_INICIAIS, PERMISSOES, TODAS, basesDe, leOsRoteirosDeTodos, funcoesMisturadas, recusaDaMistura, idDoPapel, permissoesDoPapel, permissoesHerdadas, recusaDaHeranca, nomeDoPapel, papelDaSemeadura, permissoesLimpas, pode, pracasLimpas, recusaDaClaquete, recusaDaPraca, recusaDaTroca, travada, batePonto, semPontoDe, fazPlantao, semPlantaoDe } from '../src/modelo/papeis';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { QUEM_CHEGA, criarPapeis } from '../servidor/papeis.mjs';

/* Os papéis (#203): a lista fixa de permissões, a matriz dos papéis iniciais, a semeadura de uma vez e as regras que
   não deixam ninguém trancado fora. E-mails inventados. */

const de = (id: string) => permissoesDoPapel(id, PAPEIS_INICIAIS);
const naOrdem = (lista: string[]) => TODAS.filter((p) => lista.includes(p));

describe('a lista de permissões (o levantamento de toda checagem de papel)', () => {
  it('é fixa, na ordem da tela, sem repetir, cada uma com nome e o que é', () => {
    expect(TODAS).toEqual(['ver', 'revisar', 'filmes', 'escrever', 'escrever-da-equipe', 'editar', 'comentar', 'aprovar-roteiro', 'producoes', 'prazo', 'pedir-arte', 'campanhas', 'cadastrar', 'ilhas', 'pauta', 'escala-edicao', 'escala-arte', 'cadastros', 'apagar', 'acervo', 'manutencao', 'ver-arquivo', 'excluir-arquivo', 'roteiros-de-todos', 'configuracao']);
    expect(new Set(TODAS).size).toBe(TODAS.length);
    for (const p of PERMISSOES) expect(p.nome && p.oque).toBeTruthy();
  });

  it('a matriz dos papéis iniciais: o que cada papel antigo podia no dia da troca', () => {
    expect(PAPEIS_INICIAIS.map((p) => [p.id, p.nome])).toEqual([
      ['admin', 'Administrador'],
      ['produtor-edicao', 'Produtor da edição'],
      ['produtor', 'Produtor do design'],
      ['designer', 'Designer'],
      ['redator', 'Redator'],
      ['editor', 'Editor'],
      ['convidado', 'Convidado'],
      ['coordenador-de-promo', 'Coordenador de promo'],
      ['diretor-de-promo', 'Diretor de promo'],
      ['coordenador-de-design', 'Coordenador de design'],
    ]);
    expect(de('admin')).toEqual(TODAS);
    // os dois Produtores (#215): o Editor e o Designer, e mais o que cada um soma
    expect(PAPEIS_INICIAIS.find((p) => p.id === 'produtor-edicao')!.herda).toBe('editor');
    expect(de('produtor-edicao')).toEqual(['ver', 'revisar', 'filmes', 'escrever-da-equipe', 'editar', 'comentar', 'prazo', 'pedir-arte', 'campanhas', 'cadastrar', 'ilhas', 'pauta', 'escala-edicao', 'ver-arquivo', 'roteiros-de-todos']);
    expect(PAPEIS_INICIAIS.find((p) => p.id === 'produtor')!.herda).toBe('designer');
    expect(de('produtor')).toEqual(['ver', 'revisar', 'filmes', 'comentar', 'producoes', 'prazo', 'pedir-arte', 'campanhas', 'cadastrar', 'escala-arte', 'cadastros', 'apagar', 'acervo', 'manutencao', 'ver-arquivo', 'excluir-arquivo', 'roteiros-de-todos']);
    expect(de('designer')).toEqual(naOrdem(['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'producoes', 'pedir-arte', 'campanhas']));
    expect(de('redator')).toEqual(naOrdem(['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'escrever', 'campanhas']));
    expect(de('editor')).toEqual(naOrdem(['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'editar', 'pedir-arte']));
    expect(de('convidado')).toEqual([]);
    // #431: os dois aprovadores, o Redator e mais o aprovar roteiro, escrever nos roteiros da equipe e os roteiros de todos
    for (const id of ['coordenador-de-promo', 'diretor-de-promo']) {
      expect(PAPEIS_INICIAIS.find((p) => p.id === id)!.herda, id).toBe('redator');
      expect(de(id), id).toEqual(naOrdem([...de('redator'), 'aprovar-roteiro', 'comentar', 'escrever-da-equipe', 'roteiros-de-todos']));
    }
    // #438: o Coordenador de design nasce como tudo do Produtor do design, sem nada a mais
    expect(PAPEIS_INICIAIS.find((p) => p.id === 'coordenador-de-design')).toMatchObject({ herda: 'produtor', permissoes: [] });
    expect(de('coordenador-de-design')).toEqual(de('produtor'));
  });

  it('pode: pela lista de permissões da pessoa', () => {
    expect(pode({ permissoes: ['ver', 'pauta'] }, 'pauta')).toBe(true);
    expect(pode({ permissoes: ['ver'] }, 'pauta')).toBe(false);
    expect(pode(null, 'ver')).toBe(false);
  });
});

describe('quem lê os roteiros de todos (a aba Todos dos Roteiros)', () => {
  const quem = (id: string) => ({ permissoes: de(id) });
  it('o designer lê, como o administrador, os Produtores e os aprovadores; o redator e o editor, não', () => {
    for (const id of ['admin', 'designer', 'produtor', 'coordenador-de-design', 'produtor-edicao', 'coordenador-de-promo', 'diretor-de-promo']) expect(leOsRoteirosDeTodos(quem(id)), id).toBe(true);
    for (const id of ['redator', 'editor', 'convidado']) expect(leOsRoteirosDeTodos(quem(id)), id).toBe(false);
    expect(leOsRoteirosDeTodos(null)).toBe(false);
  });

  it('o designer só lê: não escreve, não escreve no roteiro dos outros, não aprova, não edita nem ganha as áreas', () => {
    for (const p of ['escrever', 'escrever-da-equipe', 'aprovar-roteiro', 'editar', 'roteiros-de-todos'] as const) expect(pode(quem('designer'), p), p).toBe(false);
  });
});

describe('a herança (#215): tudo o que a base pode, e mais', () => {
  const papeis = [
    { id: 'editor', nome: 'Editor', permissoes: ['ver', 'editar'] as const },
    { id: 'chefe', nome: 'Chefe', herda: 'editor', permissoes: ['pauta'] as const },
    { id: 'sub', nome: 'Sub', herda: 'chefe', permissoes: ['ilhas'] as const },
    { id: 'solto', nome: 'Solto', permissoes: [] as const },
  ].map((p) => ({ ...p, permissoes: [...p.permissoes] }));

  it('vale no pode(): o papel tem as da base (também a base da base) e as a mais', () => {
    expect(basesDe('sub', papeis)).toEqual(['chefe', 'editor']);
    expect(permissoesHerdadas('sub', papeis)).toEqual(['ver', 'editar', 'pauta']);
    expect(permissoesDoPapel('sub', papeis)).toEqual(['ver', 'editar', 'ilhas', 'pauta']);
    expect(pode({ permissoes: permissoesDoPapel('chefe', papeis) }, 'editar')).toBe(true);
    expect(pode({ permissoes: permissoesDoPapel('chefe', papeis) }, 'ilhas')).toBe(false);
  });

  it('a base que ganha uma permissão dá a quem herda', () => {
    const mais = papeis.map((p) => (p.id === 'editor' ? { ...p, permissoes: [...p.permissoes, 'comentar' as const] } : p));
    expect(pode({ permissoes: permissoesDoPapel('sub', mais) }, 'comentar')).toBe(true);
  });

  it('o ciclo é recusado, e o banco com um ciclo não trava', () => {
    expect(recusaDaHeranca('editor', 'sub', papeis)).toMatch(/volta/);
    expect(recusaDaHeranca('chefe', 'chefe', papeis)).toMatch(/dele mesmo/);
    expect(recusaDaHeranca('solto', 'sub', papeis)).toBeNull();
    expect(recusaDaHeranca('solto', null, papeis)).toBeNull();
    expect(recusaDaHeranca('admin', 'editor', [...papeis, { id: 'admin', nome: 'Administrador', permissoes: [] }])).toBeTruthy();
    expect(recusaDaHeranca('solto', 'convidado', [...papeis, { id: 'convidado', nome: 'Convidado', permissoes: [] }])).toBeTruthy();
    const ciclo = [{ id: 'a', nome: 'A', herda: 'b', permissoes: ['ver' as const] }, { id: 'b', nome: 'B', herda: 'a', permissoes: ['pauta' as const] }];
    expect(permissoesDoPapel('a', ciclo)).toEqual(['ver', 'pauta']);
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

  it('a semeadura: o administrador e a coordenação ficam no topo; uma tabela só dá o papel; duas, só o OK, com a dica', () => {
    expect(papelDaSemeadura({ admin: true, coordenacao: true })).toEqual({ papel: 'admin', ok: true, dica: '' });
    expect(papelDaSemeadura({ coordenacao: true, editor: true })).toEqual({ papel: 'produtor-edicao', ok: true, dica: '' });
    expect(papelDaSemeadura({ editor: true })).toEqual({ papel: 'editor', ok: true, dica: '' });
    expect(papelDaSemeadura({ designer: true, redator: true })).toEqual({ papel: 'convidado', ok: true, dica: 'designer e redator no Teable' });
    expect(papelDaSemeadura({ designer: true, redator: true, editor: true }).dica).toBe('designer, editor e redator no Teable');
    expect(papelDaSemeadura({})).toEqual({ papel: 'convidado', ok: false, dica: '' });
  });
});

describe('a praça fica na pessoa e limita só o que muda as coisas', () => {
  const sp = { permissoes: ['ver', 'pauta', 'producoes', 'cadastrar'], pracas: ['SP'] };
  it('as permissões com praça valem só nas praças da pessoa; as outras, em todas', () => {
    expect(pode(sp, 'producoes', 'SP')).toBe(true);
    expect(pode(sp, 'producoes', 'rj')).toBe(false);
    expect(recusaDaPraca(sp, 'producoes', 'RJ')).toBe('só para quem é de SP');
    expect(recusaDaPraca({ ...sp, pracas: ['SP', 'RJ', 'IN'] }, 'pauta', 'G5')).toBe('só para quem é de SP, RJ ou IN');
    // cadastrar não tem praça; ver nunca se limita
    expect(pode(sp, 'cadastrar', 'RJ')).toBe(true);
    expect(pode(sp, 'ver', 'RJ')).toBe(true);
    // todas (null) e sem praça no pedido
    expect(pode({ ...sp, pracas: null }, 'producoes', 'RJ')).toBe(true);
    expect(pode(sp, 'producoes')).toBe(true);
  });
  it('as praças limpas: null é todas; a lista sem caixa e sem repetir', () => {
    expect(pracasLimpas(null)).toBeNull();
    expect(pracasLimpas('todas')).toBeNull();
    expect(pracasLimpas(['sp', 'SP', ' rj ', 'x y'])).toEqual(['SP', 'RJ']);
  });
});

describe('no SQLite do PROMeiro', () => {
  const novo = (mestra = 'mestra@x.com') => criarPapeis(abrirBanco(':memory:'), { env: () => ({ CADASTRO_ADMINS: mestra }) });
  const da = (p: { pessoas: () => { email: string }[] }, email: string) => p.pessoas().find((x) => x.email === email) as Record<string, unknown>;
  beforeEach(() => {
    QUEM_CHEGA.papel = 'convidado';
  });
  afterEach(() => {
    QUEM_CHEGA.papel = 'designer';
  });

  it('os papéis iniciais entram uma vez; quem entra pela primeira vez é Convidado sem OK, esperando', () => {
    const p = novo();
    expect(p.papeis().map((x: { id: string }) => x.id)).toEqual(['admin', 'produtor-edicao', 'produtor', 'designer', 'redator', 'editor', 'convidado', 'coordenador-de-promo', 'diretor-de-promo', 'coordenador-de-design']);
    p.entrou('nova@x.com', 'Nova Pessoa');
    expect(p.daPessoa('nova@x.com')).toEqual({ papel: { id: 'convidado', nome: 'Convidado' }, permissoes: [], pracas: null, ok: false });
    expect(p.esperando()).toBe(1);
    expect(da(p, 'nova@x.com')).toMatchObject({ grupo: 'esperando', ok: false, nome: 'Nova Pessoa' });
    // a chave-mestra é sempre administradora, também sem estar nas pessoas
    expect(p.daPessoa('mestra@x.com').papel.id).toBe('admin');
  });

  it('o OK à mão (vê tudo, sem mexer), o ignorar e o desfazer', () => {
    const p = novo();
    p.entrou('fora@x.com', 'Fora');
    p.darOk('fora@x.com', 'mestra@x.com');
    expect(p.daPessoa('fora@x.com')).toMatchObject({ permissoes: ['ver'], ok: true });
    expect(da(p, 'fora@x.com').grupo).toBe('comOk');
    p.ignorar('fora@x.com');
    expect(da(p, 'fora@x.com').grupo).toBe('ignorada');
    p.ignorar('fora@x.com', true);
    expect(da(p, 'fora@x.com').grupo).toBe('comOk');
  });

  it('adicionar antes de entrar: o papel, o OK e as praças esperam a pessoa, que cai com eles', () => {
    const p = novo();
    p.atribuir('futura@x.com', 'produtor', 'mestra@x.com', 'Futura');
    p.mudarPracas('futura@x.com', ['rj']);
    expect(da(p, 'futura@x.com')).toMatchObject({ papel: 'produtor', pracas: ['RJ'], entrouEm: '', nome: 'Futura' });
    p.entrou('futura@x.com', 'Futura Login');
    expect(p.daPessoa('futura@x.com')).toMatchObject({ papel: { id: 'produtor' }, pracas: ['RJ'] });
    expect(da(p, 'futura@x.com').entrouEm).not.toBe('');
    expect(() => p.mudarPracas('futura@x.com', [])).toThrow(/pelo menos uma praça/);
    p.mudarPracas('futura@x.com', null);
    expect(p.daPessoa('futura@x.com').pracas).toBeNull();
  });

  it('a semeadura, uma vez só: o papel de antes; em duas tabelas, só o OK com a dica; o editor leva a praça', () => {
    const p = novo();
    p.entrou('red@x.com', 'Rui Redator');
    const contagem = p.semear({
      admins: ['adm@x.com'],
      coordenacao: ['coord@x.com'],
      designers: [{ email: 'des@x.com', nome: 'Dani' }, { email: 'duplo@x.com' }],
      redatores: [{ email: 'red@x.com' }, { email: 'duplo@x.com' }],
      editores: [{ email: 'edi@x.com', praca: 'rj' }, { email: 'coord@x.com' }],
      usuarios: [{ email: 'nada@x.com', nome: 'Ninguém' }],
    });
    expect(contagem).toEqual({ admin: 1, 'produtor-edicao': 1, designer: 1, redator: 1, editor: 1, escolher: 1, convidado: 1 });
    expect(['adm', 'coord', 'des', 'red', 'edi', 'duplo', 'nada'].map((n) => p.daPessoa(`${n}@x.com`).papel.id)).toEqual(['admin', 'produtor-edicao', 'designer', 'redator', 'editor', 'convidado', 'convidado']);
    expect(p.daPessoa('edi@x.com').pracas).toEqual(['RJ']);
    expect(p.daPessoa('duplo@x.com')).toMatchObject({ permissoes: ['ver'], ok: true });
    expect(da(p, 'duplo@x.com')).toMatchObject({ grupo: 'comOk', dica: 'designer e redator no Teable' });
    expect(da(p, 'nada@x.com').grupo).toBe('esperando');
    expect(p.semeado()).toBe(true);
    // de novo, nada muda
    expect(p.semear({ designers: [{ email: 'nada@x.com' }] })).toBeNull();
    expect(p.daPessoa('nada@x.com').papel.id).toBe('convidado');
  });

  it('criar, renomear, mudar a permissão e apagar um papel; quem tinha volta a Convidado', () => {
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
  });
});

describe('a herança no SQLite (#215)', () => {
  const novo = () => criarPapeis(abrirBanco(':memory:'), { env: () => ({ CADASTRO_ADMINS: 'mestra@x.com' }) });

  it('o papel de base: as que vêm dele travadas, e a base que ganha dá a quem herda', () => {
    const p = novo();
    const chefe = p.criar({ nome: 'Chefe', permissoes: ['ver', 'pauta'], herda: 'editor' }, 'mestra@x.com');
    // o "ver" já vem do Editor: não fica nas a mais
    expect(chefe).toMatchObject({ herda: 'editor', proprias: ['pauta'], herdadas: ['ver', 'revisar', 'filmes', 'editar', 'comentar', 'pedir-arte', 'cadastrar', 'ver-arquivo'] });
    p.atribuir('ana@x.com', 'chefe', 'mestra@x.com');
    expect(p.daPessoa('ana@x.com').permissoes).toContain('editar');
    expect(() => p.mudarPermissao('chefe', 'editar', false)).toThrow(/vem do Editor/);
    p.mudarPermissao('editor', 'ilhas', true);
    expect(p.daPessoa('ana@x.com').permissoes).toContain('ilhas');
    // o ciclo é recusado; a base de outro não se apaga
    expect(() => p.mudarBase('editor', 'chefe')).toThrow(/volta/);
    expect(() => p.mudarBase('admin', 'editor')).toThrow(/já pode tudo/);
    const sub = p.criar({ nome: 'Sub', herda: 'chefe' }, 'mestra@x.com');
    expect(() => p.apagar('chefe')).toThrow(/Sub herda dele/);
    // tirar a base não tira nada: fica tudo como a mais
    const antes = p.daPessoa('ana@x.com').permissoes;
    expect(p.mudarBase('chefe', null).papel).toMatchObject({ herda: null, herdadas: [], permissoes: antes, proprias: antes });
    expect(p.umPapel(sub.id).permissoes).toEqual(antes);
  });

  /** O banco de antes do #215: a tabela papeis sem a herança, com o Produtor no topo. */
  const bancoDeAntes = () => {
    const db = abrirBanco(':memory:');
    db.exec('CREATE TABLE papeis (id TEXT PRIMARY KEY, nome TEXT NOT NULL, ordem INTEGER NOT NULL, permissoes TEXT NOT NULL, criado_por TEXT, criado_em TEXT NOT NULL, semeado_em TEXT)');
    const antes = [
      ['admin', 'Administrador', TODAS],
      ['produtor', 'Produtor', TODAS.filter((x) => x !== 'configuracao')],
      ['designer', 'Designer', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'producoes', 'campanhas']],
      ['redator', 'Redator', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'escrever', 'campanhas']],
      ['editor', 'Editor', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'editar']],
      ['convidado', 'Convidado', []],
    ] as const;
    antes.forEach(([id, nome, lista], i) => db.prepare('INSERT INTO papeis (id, nome, ordem, permissoes, criado_em, semeado_em) VALUES (?, ?, ?, ?, ?, ?)').run(id, nome, i, JSON.stringify(lista), '2026-11-01', id === 'admin' ? '2026-11-01' : null));
    return db;
  };

  it('a migração: o Produtor vazio vira o Produtor do design (o Designer, e mais), e o Produtor da edição nasce vazio; de novo, nada muda', () => {
    const db = bancoDeAntes();
    const p = criarPapeis(db, { env: () => ({ CADASTRO_ADMINS: 'mestra@x.com' }) });
    expect(p.papeis().map((x: { id: string; nome: string; pessoas: number }) => [x.id, x.nome, x.pessoas])).toEqual([
      ['admin', 'Administrador', 1],
      ['produtor-edicao', 'Produtor da edição', 0],
      ['produtor', 'Produtor do design', 0],
      ['designer', 'Designer', 0],
      ['redator', 'Redator', 0],
      ['editor', 'Editor', 0],
      ['convidado', 'Convidado', 0],
      ['coordenador-de-promo', 'Coordenador de promo', 0],
      ['diretor-de-promo', 'Diretor de promo', 0],
      ['coordenador-de-design', 'Coordenador de design', 0],
    ]);
    const inicial = (id: string) => ({ herda: PAPEIS_INICIAIS.find((x) => x.id === id)!.herda, permissoes: de(id) });
    // o Produtor de antes podia tudo, as ilhas junto: o ajuste do #218 as mantém
    expect(p.umPapel('produtor')).toMatchObject({ herda: 'designer', permissoes: naOrdem([...de('produtor'), 'ilhas']) });
    expect(p.umPapel('produtor-edicao')).toMatchObject(inicial('produtor-edicao'));
    expect(p.semeado()).toBe(true);
    // idempotente: o administrador muda, a partida seguinte não desfaz
    p.renomear('produtor', 'Produção da arte');
    p.mudarBase('produtor', null);
    const depois = criarPapeis(db, { env: () => ({ CADASTRO_ADMINS: 'mestra@x.com' }) });
    expect(depois.umPapel('produtor')).toMatchObject({ nome: 'Produção da arte', herda: null });
    expect(depois.papeis()).toHaveLength(10);
  });

  it('a migração não tira acesso: quem já é Produtor fica no Produtor do design, com tudo o que podia', () => {
    const db = abrirBanco(':memory:');
    db.exec('CREATE TABLE papeis (id TEXT PRIMARY KEY, nome TEXT NOT NULL, ordem INTEGER NOT NULL, permissoes TEXT NOT NULL, criado_por TEXT, criado_em TEXT NOT NULL, semeado_em TEXT)');
    db.prepare('INSERT INTO papeis (id, nome, ordem, permissoes, criado_em) VALUES (?, ?, ?, ?, ?)').run('produtor', 'Produtor', 1, JSON.stringify(TODAS.filter((x) => x !== 'configuracao')), '2026-11-01');
    db.prepare('INSERT INTO papeis (id, nome, ordem, permissoes, criado_em) VALUES (?, ?, ?, ?, ?)').run('designer', 'Designer', 2, JSON.stringify(['ver', 'revisar', 'producoes']), '2026-11-01');
    for (const c of ['papel', 'papel_por', 'papel_em', 'ok_por', 'ok_em', 'ignorada_em', 'dica', 'pracas']) db.exec(`ALTER TABLE usuarios ADD COLUMN ${c} TEXT`);
    db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel) VALUES ('pri@x.com', 'Pri', '2026-11-01', 'produtor')").run();
    const p = criarPapeis(db, { env: () => ({}) });
    expect(p.daPessoa('pri@x.com')).toMatchObject({ papel: { id: 'produtor', nome: 'Produtor do design' }, permissoes: TODAS.filter((x) => x !== 'configuracao') });
    expect(p.umPapel('produtor')).toMatchObject({ herda: 'designer', herdadas: ['ver', 'revisar', 'producoes', 'prazo', 'pedir-arte'] });
    expect(p.umPapel('produtor').proprias).not.toContain('producoes');
    expect(p.comOPapel('produtor-edicao')).toEqual([]);
  });
});

describe('o ajuste dos papéis (#218): as ilhas inteiras na permissão das ilhas, e as campanhas no Produtor da edição', () => {
  /** O banco depois do #215 e antes do #218: o Produtor da edição sem as campanhas, e um papel que apaga sem as ilhas. */
  const bancoDoDia215 = () => {
    const db = abrirBanco(':memory:');
    db.exec('CREATE TABLE papeis (id TEXT PRIMARY KEY, nome TEXT NOT NULL, ordem INTEGER NOT NULL, permissoes TEXT NOT NULL, criado_por TEXT, criado_em TEXT NOT NULL, semeado_em TEXT, herda TEXT)');
    const antes: [string, string, string[], string | null][] = [
      ['admin', 'Administrador', [...TODAS], null],
      ['produtor-edicao', 'Produtor da edição', ['escrever-da-equipe', 'ilhas', 'pauta', 'roteiros-de-todos'], 'editor'],
      ['produtor', 'Produtor do design', ['cadastros', 'apagar', 'acervo', 'manutencao', 'excluir-arquivo', 'roteiros-de-todos'], 'designer'],
      ['designer', 'Designer', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'producoes', 'campanhas'], null],
      ['redator', 'Redator', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'escrever', 'campanhas'], null],
      ['editor', 'Editor', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'editar'], null],
      ['convidado', 'Convidado', [], null],
    ];
    antes.forEach(([id, nome, lista, herda], i) => db.prepare('INSERT INTO papeis (id, nome, ordem, permissoes, criado_em, semeado_em, herda) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, nome, i, JSON.stringify(lista), '2026-11-20', '2026-11-20', herda));
    return db;
  };
  const env = () => ({ CADASTRO_ADMINS: 'mestra@x.com' });

  it('a migração não tira acesso de ninguém: quem apagava (e removia ilhas) ganha as ilhas; o Produtor da edição, as campanhas', () => {
    const db = bancoDoDia215();
    const p = criarPapeis(db, { env });
    expect(p.umPapel('produtor-edicao').permissoes).toContain('campanhas');
    // (e o prazo, da migração do #222, e a Escala da edição, do #373, que rodam depois)
    expect(p.umPapel('produtor-edicao').proprias).toEqual(['escrever-da-equipe', 'prazo', 'campanhas', 'ilhas', 'pauta', 'escala-edicao', 'roteiros-de-todos']);
    // o Produtor do design apagava, e por isso removia ilhas: continua removendo, agora pelas ilhas
    expect(p.umPapel('produtor').permissoes).toEqual(expect.arrayContaining(['apagar', 'ilhas']));
    // quem não apagava não ganha nada
    expect(p.umPapel('designer').permissoes).not.toContain('ilhas');
    expect(p.umPapel('editor').permissoes).not.toContain('ilhas');
    // uma vez só: o administrador desliga, e a partida seguinte não liga de novo
    p.mudarPermissao('produtor', 'ilhas', false);
    p.mudarPermissao('produtor-edicao', 'campanhas', false);
    const depois = criarPapeis(db, { env });
    expect(depois.umPapel('produtor').permissoes).not.toContain('ilhas');
    expect(depois.umPapel('produtor-edicao').permissoes).not.toContain('campanhas');
  });

  it('o banco novo nasce com os iniciais certos, e a migração não mexe neles', () => {
    const p = criarPapeis(abrirBanco(':memory:'), { env });
    expect(p.umPapel('produtor-edicao').permissoes).toEqual(de('produtor-edicao'));
    expect(p.umPapel('produtor').permissoes).toEqual(de('produtor'));
    expect(p.umPapel('produtor').permissoes).not.toContain('ilhas');
  });

  it('remover e juntar ilhas são das ilhas, não do apagar', () => {
    expect(PERMISSOES.find((x) => x.id === 'ilhas')!.oque).toMatch(/juntar e remover/);
    expect(PERMISSOES.find((x) => x.id === 'apagar')!.oque).not.toMatch(/ilhas/);
  });
});

describe('o prazo da Produção (#222): a permissão nova', () => {
  /** O banco depois do #218 e antes do #222: ninguém tem o prazo; o designer atribui arte (e mudava o prazo). */
  const bancoDoDia218 = () => {
    const db = abrirBanco(':memory:');
    db.exec('CREATE TABLE papeis (id TEXT PRIMARY KEY, nome TEXT NOT NULL, ordem INTEGER NOT NULL, permissoes TEXT NOT NULL, criado_por TEXT, criado_em TEXT NOT NULL, semeado_em TEXT, herda TEXT)');
    db.exec('CREATE TABLE papeis_migracoes (nome TEXT PRIMARY KEY, em TEXT NOT NULL)');
    db.prepare("INSERT INTO papeis_migracoes (nome, em) VALUES ('ilhas-e-campanhas-218', '2026-11-27')").run();
    const antes: [string, string, string[], string | null][] = [
      ['admin', 'Administrador', TODAS.filter((x) => x !== 'prazo'), null],
      ['produtor-edicao', 'Produtor da edição', ['escrever-da-equipe', 'campanhas', 'ilhas', 'pauta', 'roteiros-de-todos'], 'editor'],
      ['produtor', 'Produtor do design', ['cadastros', 'apagar', 'acervo', 'manutencao', 'excluir-arquivo', 'roteiros-de-todos'], 'designer'],
      ['designer', 'Designer', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'producoes', 'campanhas'], null],
      ['redator', 'Redator', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'escrever', 'campanhas'], null],
      ['editor', 'Editor', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'editar'], null],
      ['convidado', 'Convidado', [], null],
    ];
    antes.forEach(([id, nome, lista, herda], i) => db.prepare('INSERT INTO papeis (id, nome, ordem, permissoes, criado_em, semeado_em, herda) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, nome, i, JSON.stringify(lista), '2026-11-20', '2026-11-20', herda));
    return db;
  };
  const env = () => ({ CADASTRO_ADMINS: 'mestra@x.com' });

  it('nasce nos dois Produtores e no administrador; o designer, o redator e o editor novos não têm', () => {
    const p = criarPapeis(abrirBanco(':memory:'), { env });
    for (const id of ['admin', 'produtor-edicao', 'produtor']) expect(p.umPapel(id).permissoes).toContain('prazo');
    for (const id of ['designer', 'redator', 'editor', 'convidado']) expect(p.umPapel(id).permissoes).not.toContain('prazo');
    // vale só na praça da pessoa, como mexer nas Produções
    expect(pode({ permissoes: ['prazo'], pracas: ['SP'] }, 'prazo', 'RJ')).toBe(false);
  });

  it('a migração roda uma vez e não tira acesso: os Produtores e quem atribuía arte (e mudava o prazo) ganham o prazo', () => {
    const db = bancoDoDia218();
    const p = criarPapeis(db, { env });
    expect(p.umPapel('produtor-edicao').proprias).toContain('prazo');
    // o designer mudava o prazo no card aberto: continua; o Produtor do design ganha pela base
    expect(p.umPapel('designer').proprias).toContain('prazo');
    expect(p.umPapel('produtor').permissoes).toContain('prazo');
    expect(p.umPapel('admin').permissoes).toContain('prazo');
    // quem não mexia nas Produções não ganha
    expect(p.umPapel('redator').permissoes).not.toContain('prazo');
    expect(p.umPapel('editor').permissoes).not.toContain('prazo');
    // uma vez só: o administrador desliga, e a partida seguinte não liga de novo
    p.mudarPermissao('designer', 'prazo', false);
    expect(criarPapeis(db, { env }).umPapel('designer').permissoes).not.toContain('prazo');
  });
});

describe('a escala da arte (#224): a permissão nova', () => {
  /** O banco depois do #222 e antes do #224: ninguém tem a escala da arte. */
  const bancoDoDia222 = () => {
    const db = abrirBanco(':memory:');
    db.exec('CREATE TABLE papeis (id TEXT PRIMARY KEY, nome TEXT NOT NULL, ordem INTEGER NOT NULL, permissoes TEXT NOT NULL, criado_por TEXT, criado_em TEXT NOT NULL, semeado_em TEXT, herda TEXT)');
    db.exec('CREATE TABLE papeis_migracoes (nome TEXT PRIMARY KEY, em TEXT NOT NULL)');
    for (const m of ['ilhas-e-campanhas-218', 'prazo-222']) db.prepare("INSERT INTO papeis_migracoes (nome, em) VALUES (?, '2026-11-28')").run(m);
    const antes: [string, string, string[], string | null][] = [
      ['admin', 'Administrador', TODAS.filter((x) => x !== 'escala-arte'), null],
      ['produtor-edicao', 'Produtor da edição', ['escrever-da-equipe', 'prazo', 'campanhas', 'ilhas', 'pauta', 'roteiros-de-todos'], 'editor'],
      ['produtor', 'Produtor do design', ['prazo', 'cadastros', 'apagar', 'acervo', 'manutencao', 'excluir-arquivo', 'roteiros-de-todos'], 'designer'],
      ['designer', 'Designer', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'producoes', 'prazo', 'campanhas'], null],
      ['redator', 'Redator', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'escrever', 'campanhas'], null],
      ['editor', 'Editor', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'editar'], null],
      ['convidado', 'Convidado', [], null],
    ];
    antes.forEach(([id, nome, lista, herda], i) => db.prepare('INSERT INTO papeis (id, nome, ordem, permissoes, criado_em, semeado_em, herda) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, nome, i, JSON.stringify(lista), '2026-11-20', '2026-11-20', herda));
    return db;
  };
  const env = () => ({ CADASTRO_ADMINS: 'mestra@x.com' });

  it('nasce no Produtor do design e no administrador; ninguém mais', () => {
    const p = criarPapeis(abrirBanco(':memory:'), { env });
    for (const id of ['admin', 'produtor']) expect(p.umPapel(id).permissoes).toContain('escala-arte');
    for (const id of ['produtor-edicao', 'designer', 'redator', 'editor', 'convidado']) expect(p.umPapel(id).permissoes).not.toContain('escala-arte');
    // não tem praça: a escala da arte é uma só
    expect(pode({ permissoes: ['escala-arte'], pracas: ['SP'] }, 'escala-arte', 'RJ')).toBe(true);
  });

  it('a migração roda uma vez e não tira acesso de ninguém: o Produtor do design e o administrador ganham', () => {
    const db = bancoDoDia222();
    const p = criarPapeis(db, { env });
    expect(p.umPapel('produtor').proprias).toContain('escala-arte');
    expect(p.umPapel('admin').permissoes).toContain('escala-arte');
    expect(p.umPapel('designer').permissoes).not.toContain('escala-arte');
    // o que já tinham fica
    expect(p.umPapel('produtor').proprias).toEqual(expect.arrayContaining(['prazo', 'cadastros', 'apagar']));
    // uma vez só: o administrador desliga, e a partida seguinte não liga de novo
    p.mudarPermissao('produtor', 'escala-arte', false);
    expect(criarPapeis(db, { env }).umPapel('produtor').permissoes).not.toContain('escala-arte');
  });
});

describe('pedir arte (#211): a permissão nova do pedido avulso', () => {
  /** O banco depois do #224 e antes do #211: ninguém pede arte; um papel criado à mão atribui arte. */
  const bancoDoDia224 = () => {
    const db = abrirBanco(':memory:');
    db.exec('CREATE TABLE papeis (id TEXT PRIMARY KEY, nome TEXT NOT NULL, ordem INTEGER NOT NULL, permissoes TEXT NOT NULL, criado_por TEXT, criado_em TEXT NOT NULL, semeado_em TEXT, herda TEXT)');
    db.exec('CREATE TABLE papeis_migracoes (nome TEXT PRIMARY KEY, em TEXT NOT NULL)');
    for (const m of ['ilhas-e-campanhas-218', 'prazo-222', 'escala-arte-224']) db.prepare("INSERT INTO papeis_migracoes (nome, em) VALUES (?, '2026-11-28')").run(m);
    const antes: [string, string, string[], string | null][] = [
      ['admin', 'Administrador', TODAS.filter((x) => x !== 'pedir-arte'), null],
      ['produtor-edicao', 'Produtor da edição', ['escrever-da-equipe', 'prazo', 'campanhas', 'ilhas', 'pauta', 'roteiros-de-todos'], 'editor'],
      ['produtor', 'Produtor do design', ['prazo', 'escala-arte', 'cadastros', 'apagar', 'acervo', 'manutencao', 'excluir-arquivo', 'roteiros-de-todos'], 'designer'],
      ['designer', 'Designer', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'producoes', 'prazo', 'campanhas'], null],
      ['redator', 'Redator', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'escrever', 'campanhas'], null],
      ['editor', 'Editor', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'editar'], null],
      ['arte-sp', 'Arte SP', ['ver', 'producoes'], null],
      ['convidado', 'Convidado', [], null],
    ];
    antes.forEach(([id, nome, lista, herda], i) => db.prepare('INSERT INTO papeis (id, nome, ordem, permissoes, criado_em, semeado_em, herda) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, nome, i, JSON.stringify(lista), '2026-11-20', '2026-11-20', herda));
    return db;
  };
  const env = () => ({ CADASTRO_ADMINS: 'mestra@x.com' });

  it('nasce no Designer, no Editor, nos dois Produtores (pela base) e no administrador; o Redator continua pela Fila', () => {
    const p = criarPapeis(abrirBanco(':memory:'), { env });
    for (const id of ['admin', 'produtor', 'produtor-edicao', 'designer', 'editor']) expect(p.umPapel(id).permissoes, id).toContain('pedir-arte');
    for (const id of ['redator', 'convidado']) expect(p.umPapel(id).permissoes, id).not.toContain('pedir-arte');
    // os Produtores ganham pela base, não como a mais
    expect(p.umPapel('produtor').proprias).not.toContain('pedir-arte');
    // tem praça: pede só na praça da pessoa
    expect(pode({ permissoes: ['pedir-arte'], pracas: ['SP'] }, 'pedir-arte', 'RJ')).toBe(false);
    expect(pode({ permissoes: ['pedir-arte'], pracas: ['SP'] }, 'pedir-arte', 'SP')).toBe(true);
  });

  it('a migração roda uma vez e não tira acesso de ninguém: quem atribui arte ou edita ganha, e o que tinham fica', () => {
    const db = bancoDoDia224();
    const p = criarPapeis(db, { env });
    for (const id of ['admin', 'designer', 'editor', 'arte-sp', 'produtor', 'produtor-edicao']) expect(p.umPapel(id).permissoes, id).toContain('pedir-arte');
    expect(p.umPapel('redator').permissoes).not.toContain('pedir-arte');
    // os Produtores, pela base: nada repetido nas a mais (a Escala da edição vem do #373, que roda depois)
    expect(p.umPapel('produtor-edicao').proprias).toEqual(['escrever-da-equipe', 'prazo', 'campanhas', 'ilhas', 'pauta', 'escala-edicao', 'roteiros-de-todos']);
    expect(p.umPapel('designer').proprias).toEqual(expect.arrayContaining(['producoes', 'prazo', 'campanhas']));
    // uma vez só: o administrador desliga, e a partida seguinte não liga de novo
    p.mudarPermissao('editor', 'pedir-arte', false);
    expect(criarPapeis(db, { env }).umPapel('editor').permissoes).not.toContain('pedir-arte');
  });
});

describe('a Escala da edição (#373): separada da pauta', () => {
  /** O banco depois do #211 e antes do #373: a pauta levava junto a escala da edição. Papéis criados à mão: um com a
      pauta numa praça, um que herda do Produtor da edição e um que não monta a pauta. */
  const bancoDoDia211 = () => {
    const db = abrirBanco(':memory:');
    db.exec('CREATE TABLE papeis (id TEXT PRIMARY KEY, nome TEXT NOT NULL, ordem INTEGER NOT NULL, permissoes TEXT NOT NULL, criado_por TEXT, criado_em TEXT NOT NULL, semeado_em TEXT, herda TEXT)');
    db.exec('CREATE TABLE papeis_migracoes (nome TEXT PRIMARY KEY, em TEXT NOT NULL)');
    for (const m of ['ilhas-e-campanhas-218', 'prazo-222', 'escala-arte-224', 'pedir-arte-211']) db.prepare("INSERT INTO papeis_migracoes (nome, em) VALUES (?, '2026-11-30')").run(m);
    const antes: [string, string, string[], string | null][] = [
      ['admin', 'Administrador', TODAS.filter((x) => x !== 'escala-edicao'), null],
      ['produtor-edicao', 'Produtor da edição', ['escrever-da-equipe', 'prazo', 'campanhas', 'ilhas', 'pauta', 'roteiros-de-todos'], 'editor'],
      ['produtor', 'Produtor do design', ['prazo', 'escala-arte', 'cadastros', 'apagar', 'acervo', 'manutencao', 'excluir-arquivo', 'roteiros-de-todos'], 'designer'],
      ['designer', 'Designer', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'producoes', 'pedir-arte', 'campanhas'], null],
      ['redator', 'Redator', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'escrever', 'campanhas'], null],
      ['editor', 'Editor', ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'editar', 'pedir-arte'], null],
      ['pauta-sp', 'Pauta SP', ['ver', 'pauta'], null],
      ['sub-produtor', 'Subprodutor', ['manutencao'], 'produtor-edicao'],
      ['convidado', 'Convidado', [], null],
    ];
    antes.forEach(([id, nome, lista, herda], i) => db.prepare('INSERT INTO papeis (id, nome, ordem, permissoes, criado_em, semeado_em, herda) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, nome, i, JSON.stringify(lista), '2026-11-20', '2026-11-20', herda));
    return { db, antes };
  };
  const env = () => ({ CADASTRO_ADMINS: 'mestra@x.com' });

  it('nasce no Produtor da edição e no administrador; fica no tema Escala', () => {
    const p = criarPapeis(abrirBanco(':memory:'), { env });
    for (const id of ['admin', 'produtor-edicao']) expect(p.umPapel(id).permissoes, id).toContain('escala-edicao');
    for (const id of ['produtor', 'designer', 'redator', 'editor', 'convidado']) expect(p.umPapel(id).permissoes, id).not.toContain('escala-edicao');
    expect(PERMISSOES.find((x) => x.id === 'escala-edicao')!.nome).toBe('Escala da edição');
  });

  it('a migração: quem tinha a pauta ganha a Escala da edição, e cada papel fica com exatamente o acesso de antes', () => {
    const { db, antes } = bancoDoDia211();
    const deAntes = antes.map(([id, nome, permissoes, herda]) => ({ id, nome, permissoes: permissoes as never[], herda }));
    const p = criarPapeis(db, { env });
    for (const [id] of antes) {
      const eram = permissoesDoPapel(id, deAntes);
      // a pauta de antes levava junto a escala da edição: agora são duas, e quem tinha uma tem as duas
      const esperado = eram.includes('pauta') ? naOrdem([...eram, 'escala-edicao']) : eram;
      expect(p.umPapel(id).permissoes, id).toEqual(id === 'convidado' ? [] : esperado);
    }
    // quem herda ganha pela base, sem repetir nas a mais
    expect(p.umPapel('sub-produtor').proprias).toEqual(['manutencao']);
    expect(p.umPapel('pauta-sp').proprias).toEqual(['ver', 'pauta', 'escala-edicao']);
    // uma vez só: o administrador desliga, e a partida seguinte não liga de novo
    p.mudarPermissao('pauta-sp', 'escala-edicao', false);
    expect(criarPapeis(db, { env }).umPapel('pauta-sp').permissoes).toEqual(['ver', 'pauta']);
  });
});

describe('a claquete do Montar a pauta é da praça das Produções dela (#212)', () => {
  const sp = { permissoes: ['pauta'], pracas: ['SP'] };
  it('basta uma praça ser da pessoa; sem praça, só quem tem todas', () => {
    expect(recusaDaClaquete(sp, ['SP'])).toBeNull();
    expect(recusaDaClaquete(sp, ['rj', 'sp'])).toBeNull();
    expect(recusaDaClaquete(sp, ['RJ'])).toBe('é do Rio: só para quem é de SP');
    expect(recusaDaClaquete({ ...sp, pracas: ['SP', 'G5'] }, ['RJ', 'IN'])).toBe('é de IN e RJ: só para quem é de SP ou G5');
    expect(recusaDaClaquete(sp, [])).toBe('não tem praça: só para quem é de todas as praças');
    expect(recusaDaClaquete(sp, [''])).toBe('não tem praça: só para quem é de todas as praças');
    // todas as praças, ou sem a pauta (a rota já recusa), não é recusado aqui
    expect(recusaDaClaquete({ ...sp, pracas: null }, [])).toBeNull();
    expect(recusaDaClaquete({ permissoes: ['ver'], pracas: ['SP'] }, ['RJ'])).toBeNull();
  });
});

describe('o Redator não se mistura (#326): nem com o Editor, nem com o Designer', () => {
  it('as funções de cada papel: escrever (Redator), editar (Editor), atribuir arte (Designer); o Administrador não conta', () => {
    expect(funcoesMisturadas('redator', de('redator'))).toEqual([]);
    expect(funcoesMisturadas('x', ['ver', 'escrever', 'editar'])).toEqual(['Redator', 'Editor']);
    expect(funcoesMisturadas('x', ['escrever', 'producoes'])).toEqual(['Redator', 'Designer']);
    expect(funcoesMisturadas('x', ['escrever', 'editar', 'producoes'])).toEqual(['Redator', 'Editor', 'Designer']);
    // o Editor e o Designer juntos não é mistura do Redator; os Produtores herdam só os da sua equipe
    expect(funcoesMisturadas('x', ['editar', 'producoes'])).toEqual([]);
    for (const p of PAPEIS_INICIAIS) expect(funcoesMisturadas(p.id, de(p.id))).toEqual([]);
    expect(funcoesMisturadas('admin', TODAS)).toEqual([]);
  });

  it('a recusa: o papel (ou quem herda dele) que passaria a misturar; desligar ou o que já misturava antes não é recusado', () => {
    const iniciais = PAPEIS_INICIAIS.map((p) => ({ ...p }));
    const com = (id: string, mudar: (p: (typeof iniciais)[number]) => object) => iniciais.map((p) => (p.id === id ? { ...p, ...mudar(p) } : p));
    expect(recusaDaMistura(iniciais, com('redator', (p) => ({ permissoes: [...p.permissoes, 'editar'] })))).toMatch(/Redator ficaria Redator e Editor/);
    expect(recusaDaMistura(iniciais, com('redator', (p) => ({ permissoes: [...p.permissoes, 'producoes'] })))).toMatch(/Redator e Designer/);
    // pela base: o Redator herdar do Editor; o Editor ganhar o escrever passa ao Produtor da edição, que herda dele
    expect(recusaDaMistura(iniciais, com('redator', () => ({ herda: 'editor' })))).toMatch(/Redator ficaria Redator e Editor/);
    expect(recusaDaMistura(iniciais, com('editor', (p) => ({ permissoes: [...p.permissoes, 'escrever'] })))).toMatch(/não se mistura/);
    // um papel novo
    expect(recusaDaMistura(iniciais, [...iniciais, { id: 'novo', nome: 'Novo', permissoes: ['escrever'], herda: 'designer' }])).toMatch(/Novo ficaria Redator e Designer/);
    // o que não mistura passa; o que já misturava (o conflito de antes) não trava outra mudança, nem o desligar
    expect(recusaDaMistura(iniciais, com('redator', (p) => ({ permissoes: [...p.permissoes, 'pauta'] })))).toBeNull();
    const misturado = com('redator', (p) => ({ permissoes: [...p.permissoes, 'editar', 'producoes'] }));
    expect(recusaDaMistura(misturado, misturado.map((p) => (p.id === 'redator' ? { ...p, permissoes: [...p.permissoes, 'pauta'] } : p)))).toBeNull();
    expect(recusaDaMistura(misturado, misturado.map((p) => (p.id === 'redator' ? { ...p, permissoes: p.permissoes.filter((x) => x !== 'producoes') } : p)))).toBeNull();
    // o Administrador pode tudo
    expect(recusaDaMistura(iniciais, com('admin', () => ({ permissoes: [...TODAS] })))).toBeNull();
  });

  it('no SQLite: criar, ligar e a base recusam a mistura; o papel misturado não se dá a ninguém; o de antes fica como está', () => {
    const db = abrirBanco(':memory:');
    const p = criarPapeis(db, { env: () => ({ CADASTRO_ADMINS: 'mestra@x.com' }) });
    expect(() => p.criar({ nome: 'Redação e edição', permissoes: ['ver', 'escrever', 'editar'] }, 'mestra@x.com')).toThrow(/Redator e Editor/);
    expect(() => p.criar({ nome: 'Arte e texto', permissoes: ['escrever'], herda: 'designer' }, 'mestra@x.com')).toThrow(/Redator e Designer/);
    expect(() => p.mudarPermissao('redator', 'editar', true)).toThrow(/não se mistura/);
    expect(() => p.mudarPermissao('editor', 'escrever', true)).toThrow(/não se mistura/);
    expect(() => p.mudarBase('redator', 'designer')).toThrow(/Redator e Designer/);
    expect(p.umPapel('redator').permissoes).not.toContain('editar');
    // o Editor e o Designer juntos continuam valendo (não é o Redator)
    expect(p.criar({ nome: 'Designer e editora', permissoes: ['editar'], herda: 'designer' }, 'mestra@x.com').permissoes).toEqual(expect.arrayContaining(['editar', 'producoes']));
    // o conflito de antes (o banco já tinha): fica, ninguém muda sozinho; não se dá a mais ninguém; desligar resolve
    db.prepare('UPDATE papeis SET permissoes = ? WHERE id = ?').run(JSON.stringify([...de('redator'), 'editar']), 'redator');
    p.atribuir('caio@x.com', 'editor', 'mestra@x.com');
    db.prepare("UPDATE usuarios SET papel = 'redator' WHERE email = 'caio@x.com'").run();
    expect(p.daPessoa('caio@x.com').permissoes).toEqual(expect.arrayContaining(['escrever', 'editar']));
    expect(() => p.atribuir('bia@x.com', 'redator', 'mestra@x.com')).toThrow(/Redator e Editor/);
    p.mudarPermissao('redator', 'pauta', true);
    p.mudarPermissao('redator', 'editar', false);
    expect(p.umPapel('redator').permissoes).not.toContain('editar');
    p.atribuir('bia@x.com', 'redator', 'mestra@x.com');
    // o Administrador pode tudo e se dá a quem quiser
    p.atribuir('ana@x.com', 'admin', 'mestra@x.com');
    expect(p.daPessoa('ana@x.com').papel.id).toBe('admin');
  });
});

describe('o papel sem ponto (#383): a marca "Bate ponto" no papel', () => {
  const env = () => ({ CADASTRO_ADMINS: 'mestra@x.com' });

  it('bate ponto quando a marca não diz o contrário: os papéis de antes seguem batendo', () => {
    expect(batePonto({ batePonto: false })).toBe(false);
    expect(batePonto({ batePonto: true })).toBe(true);
    expect(batePonto({})).toBe(true);
    expect(batePonto(undefined)).toBe(true);
  });

  it('quem não bate ponto: os e-mails das pessoas com um papel sem ponto, sem caixa', () => {
    const papeis = [{ id: 'designer', batePonto: true }, { id: 'designer-iv', batePonto: false }, { id: 'produtor' }];
    const pessoas = [{ email: 'Ana@x.com', papel: 'designer-iv' }, { email: 'rui@x.com', papel: 'designer' }, { email: 'lia@x.com', papel: 'produtor' }, { email: 'eva@x.com', papel: 'sumiu' }];
    expect(semPontoDe(pessoas, papeis)).toEqual(['ana@x.com']);
  });

  it('no SQLite: os existentes seguem batendo ponto, os novos nascem batendo, e o administrador desliga e liga', () => {
    const db = abrirBanco(':memory:');
    // o banco de antes do #383: a tabela sem a coluna
    db.exec('CREATE TABLE papeis (id TEXT PRIMARY KEY, nome TEXT NOT NULL, ordem INTEGER NOT NULL, permissoes TEXT NOT NULL, criado_por TEXT, criado_em TEXT NOT NULL, semeado_em TEXT, herda TEXT)');
    db.prepare("INSERT INTO papeis (id, nome, ordem, permissoes, criado_em) VALUES ('designer-iv', 'Designer III', 9, '[\"ver\"]', '2026-11-20')").run();
    const p = criarPapeis(db, { env });
    // #394: a migração única tira o ponto do Produtor do design
    // (#438: o Coordenador de design segue o Produtor do design)
    for (const x of p.papeis()) expect(x.batePonto, x.id).toBe(!['produtor', 'coordenador-de-design'].includes(x.id));
    const est = p.criar({ nome: 'Estagiário', permissoes: ['ver'] }, 'mestra@x.com');
    expect(est.batePonto).toBe(true);
    expect(p.mudarPonto('designer-iv', false)).toMatchObject({ papel: { id: 'designer-iv', batePonto: false }, antes: true });
    expect(criarPapeis(db, { env }).umPapel('designer-iv').batePonto).toBe(false);
    // a marca é do papel: quem herda dele não perde o ponto junto
    p.mudarBase('estagiario', 'designer-iv');
    expect(p.umPapel('estagiario').batePonto).toBe(true);
    expect(p.mudarPonto('designer-iv', true).papel.batePonto).toBe(true);
    expect(() => p.mudarPonto('sumiu', false)).toThrow(/não existe/);
  });
});

/* #394: a migração única tira o ponto do Produtor do design e do Designer IV (se existe); a marca "Faz plantão" nasce
   ligada e o administrador a desliga (o Estagiário). */
describe('o ponto e o plantão no papel (#394)', () => {
  const env = () => ({ CADASTRO_ADMINS: 'mestra@x.com' });
  const bancoDeAntes = () => {
    const db = abrirBanco(':memory:');
    db.exec('CREATE TABLE papeis (id TEXT PRIMARY KEY, nome TEXT NOT NULL, ordem INTEGER NOT NULL, permissoes TEXT NOT NULL, criado_por TEXT, criado_em TEXT NOT NULL, semeado_em TEXT, herda TEXT, bate_ponto INTEGER NOT NULL DEFAULT 1)');
    for (const [id, nome] of [['produtor', 'Produtor do design'], ['produtor-edicao', 'Produtor da edição'], ['designer', 'Designer'], ['designer-4', 'Designer IV'], ['estagiario', 'Estagiário']])
      db.prepare("INSERT INTO papeis (id, nome, ordem, permissoes, criado_em) VALUES (?, ?, 9, '[\"ver\"]', '2026-11-20')").run(id, nome);
    return db;
  };

  it('a migração única desliga o "Bate ponto" no Produtor do design e no Designer IV, e só uma vez', () => {
    const db = bancoDeAntes();
    const p = criarPapeis(db, { env });
    const ponto = () => Object.fromEntries(p.papeis().map((x: { id: string; batePonto: boolean }) => [x.id, x.batePonto]));
    expect(ponto()).toMatchObject({ produtor: false, 'designer-4': false, designer: true, estagiario: true, 'produtor-edicao': true });
    // o administrador liga de novo: a migração não volta a desligar
    p.mudarPonto('produtor', true);
    expect(criarPapeis(db, { env }).umPapel('produtor').batePonto).toBe(true);
  });

  it('sem o Designer IV, a migração só mexe no Produtor do design; o "Designer 4" também é ele', () => {
    const db = abrirBanco(':memory:');
    const p = criarPapeis(db, { env });
    expect(p.umPapel('produtor').batePonto).toBe(false);
    expect(p.papeis().filter((x: { batePonto: boolean }) => !x.batePonto).map((x: { id: string }) => x.id)).toEqual(['produtor', 'coordenador-de-design']);
    const db2 = bancoDeAntes();
    db2.prepare("UPDATE papeis SET nome = 'designer 4' WHERE id = 'designer-4'").run();
    expect(criarPapeis(db2, { env }).umPapel('designer-4').batePonto).toBe(false);
  });

  it('"Faz plantão" nasce ligada em todos; o administrador desliga e liga', () => {
    const db = bancoDeAntes();
    const p = criarPapeis(db, { env });
    for (const x of p.papeis()) expect(x.fazPlantao, x.id).toBe(true);
    expect(p.criar({ nome: 'Designer V', permissoes: ['ver'] }, 'mestra@x.com').fazPlantao).toBe(true);
    expect(p.mudarPlantao('estagiario', false)).toMatchObject({ papel: { id: 'estagiario', fazPlantao: false }, antes: true });
    expect(criarPapeis(db, { env }).umPapel('estagiario').fazPlantao).toBe(false);
    expect(p.mudarPlantao('estagiario', true).papel.fazPlantao).toBe(true);
    expect(() => p.mudarPlantao('sumiu', false)).toThrow(/não existe/);
  });

  it('quem não faz plantão: os e-mails das pessoas com um papel sem plantão, sem caixa', () => {
    const papeis = [{ id: 'designer', fazPlantao: true }, { id: 'estagiario', fazPlantao: false }, { id: 'produtor' }];
    const pessoas = [{ email: 'Eva@x.com', papel: 'estagiario' }, { email: 'rui@x.com', papel: 'designer' }, { email: 'lia@x.com', papel: 'produtor' }];
    expect(semPlantaoDe(pessoas, papeis)).toEqual(['eva@x.com']);
    expect(fazPlantao({ fazPlantao: false })).toBe(false);
    expect(fazPlantao({})).toBe(true);
  });
});

/* #431: o Coordenador de promo e o Diretor de promo, os dois papéis de fábrica que aprovam roteiro. Nascem no banco novo
   e, uma vez só, no banco que já existe, sem tocar nos papéis já salvos. */
describe('os papéis de promo (#431): Coordenador e Diretor, com o aprovar roteiro', () => {
  const env = () => ({ CADASTRO_ADMINS: 'mestra@x.com' });
  const PROMO = ['coordenador-de-promo', 'diretor-de-promo'];
  /** O banco depois do #425: os iniciais de antes (o administrador mexido), um papel criado à mão e todas as migrações. */
  const bancoDoDia425 = () => {
    const db = abrirBanco(':memory:');
    criarPapeis(db, { env });
    db.prepare(`DELETE FROM papeis WHERE id IN (${PROMO.map(() => '?').join(', ')})`).run(...PROMO);
    db.prepare("DELETE FROM papeis_migracoes WHERE nome = 'papeis-de-promo-431'").run();
    db.prepare("UPDATE papeis SET permissoes = '[\"ver\",\"escrever\"]' WHERE id = 'redator'").run();
    db.prepare("INSERT INTO papeis (id, nome, ordem, permissoes, criado_em) VALUES ('arte-sp', 'Arte SP', 7, '[\"ver\"]', '2026-11-20')").run();
    return db;
  };
  const linhas = (db: ReturnType<typeof abrirBanco>) => db.prepare('SELECT * FROM papeis ORDER BY id').all() as { id: string }[];

  it('o banco novo nasce com os dois, herdando do Redator, no fim da lista', () => {
    const p = criarPapeis(abrirBanco(':memory:'), { env });
    expect(p.papeis().map((x: { id: string }) => x.id).slice(-3, -1)).toEqual(PROMO);
    for (const id of PROMO) {
      expect(p.umPapel(id), id).toMatchObject({ herda: 'redator', fixo: false, permissoes: de(id) });
      expect(p.umPapel(id).permissoes, id).toContain('aprovar-roteiro');
    }
  });

  it('a migração cria os dois no banco que já existe, uma vez só, sem tocar nos papéis já salvos', () => {
    const db = bancoDoDia425();
    const antes = linhas(db);
    const p = criarPapeis(db, { env });
    expect(linhas(db).filter((l) => !PROMO.includes(l.id))).toEqual(antes);
    // a base é o Redator salvo (o que ele tem hoje), e mais as a mais
    expect(p.umPapel('coordenador-de-promo')).toMatchObject({ nome: 'Coordenador de promo', herda: 'redator', proprias: ['escrever-da-equipe', 'aprovar-roteiro', 'roteiros-de-todos'] });
    expect(p.umPapel('diretor-de-promo').permissoes).toEqual(['ver', 'escrever', 'escrever-da-equipe', 'aprovar-roteiro', 'roteiros-de-todos']);
    // depois do que já havia (o Arte SP, o Convidado)
    expect(p.papeis().map((x: { id: string }) => x.id).slice(-2)).toEqual(PROMO);
    // uma vez só: o administrador apaga um, e a partida seguinte não o recria
    p.apagar('diretor-de-promo');
    expect(criarPapeis(db, { env }).umPapel('diretor-de-promo')).toBeNull();
  });

  it('o papel do mesmo nome criado à mão fica como está, e o de fábrica não nasce', () => {
    const db = bancoDoDia425();
    db.prepare("INSERT INTO papeis (id, nome, ordem, permissoes, criado_em) VALUES ('coord-promo', 'Coordenador de Promo', 8, '[\"ver\"]', '2026-11-20')").run();
    const p = criarPapeis(db, { env });
    expect(p.umPapel('coordenador-de-promo')).toBeNull();
    expect(p.umPapel('coord-promo').permissoes).toEqual(['ver']);
    expect(p.umPapel('diretor-de-promo').herda).toBe('redator');
  });
});

/* #438: o Coordenador de design, no mesmo nível do Produtor do design: nasce como tudo dele, sem nada a mais (o
   administrador liga o que quiser na tabela dos papéis). Nasce no banco novo e, uma vez só, no banco que já existe. */
describe('o Coordenador de design (#438): tudo do Produtor do design', () => {
  const env = () => ({ CADASTRO_ADMINS: 'mestra@x.com' });
  const ID = 'coordenador-de-design';
  /** O banco depois do #431: os iniciais (o Produtor do design mexido), um papel criado à mão e todas as migrações. */
  const bancoDoDia431 = () => {
    const db = abrirBanco(':memory:');
    criarPapeis(db, { env });
    db.prepare('DELETE FROM papeis WHERE id = ?').run(ID);
    db.prepare("DELETE FROM papeis_migracoes WHERE nome = 'coordenador-de-design-438'").run();
    db.prepare("UPDATE papeis SET permissoes = '[\"prazo\",\"acervo\"]' WHERE id = 'produtor'").run();
    db.prepare("INSERT INTO papeis (id, nome, ordem, permissoes, criado_em) VALUES ('arte-sp', 'Arte SP', 20, '[\"ver\"]', '2026-11-20')").run();
    return db;
  };
  const linhas = (db: ReturnType<typeof abrirBanco>) => db.prepare('SELECT * FROM papeis ORDER BY id').all() as { id: string }[];

  it('o banco novo nasce com ele, herdando do Produtor do design, no fim da lista, e ele pode ser dado a uma pessoa', () => {
    const p = criarPapeis(abrirBanco(':memory:'), { env });
    expect(p.papeis().map((x: { id: string }) => x.id).at(-1)).toBe(ID);
    expect(p.umPapel(ID)).toMatchObject({ nome: 'Coordenador de design', herda: 'produtor', fixo: false, proprias: [], permissoes: de('produtor') });
    p.entrou('cora@x.com', 'Cora Lima');
    p.atribuir('cora@x.com', ID, 'mestra@x.com');
    expect(p.daPessoa('cora@x.com')).toMatchObject({ papel: { id: ID, nome: 'Coordenador de design' }, permissoes: de('produtor') });
  });

  it('a migração cria o papel no banco que já existe, uma vez só, sem tocar nos papéis já salvos', () => {
    const db = bancoDoDia431();
    const antes = linhas(db);
    const p = criarPapeis(db, { env });
    expect(linhas(db).filter((l) => l.id !== ID)).toEqual(antes);
    // a base é o Produtor do design salvo (o que ele tem hoje), sem nada a mais
    expect(p.umPapel(ID)).toMatchObject({ nome: 'Coordenador de design', herda: 'produtor', proprias: [] });
    expect(p.umPapel(ID).permissoes).toEqual(p.umPapel('produtor').permissoes);
    // depois do que já havia (o Arte SP)
    expect(p.papeis().map((x: { id: string }) => x.id).at(-1)).toBe(ID);
    // uma vez só: o administrador apaga, e a partida seguinte não o recria
    p.apagar(ID);
    expect(criarPapeis(db, { env }).umPapel(ID)).toBeNull();
  });

  it('o papel do mesmo nome criado à mão fica como está, e o de fábrica não nasce', () => {
    const db = bancoDoDia431();
    db.prepare("INSERT INTO papeis (id, nome, ordem, permissoes, criado_em) VALUES ('coord-design', 'Coordenador de Design', 21, '[\"ver\"]', '2026-11-20')").run();
    const p = criarPapeis(db, { env });
    expect(p.umPapel(ID)).toBeNull();
    expect(p.umPapel('coord-design').permissoes).toEqual(['ver']);
  });
});

/* #438 (decisão do usuário): o Coordenador de design fica igual ao Produtor do design também nas marcas: não bate
   ponto, e o plantão segue o do Produtor do design. No banco novo, nasce assim; no banco em que ele já nasceu (batendo
   ponto e fazendo plantão, como todo papel novo), uma migração única acerta as marcas, só se ninguém mexeu nelas à mão
   (o histórico da Configuração não tem mudança delas). */
describe('o ponto e o plantão do Coordenador de design (#438)', () => {
  const env = () => ({ CADASTRO_ADMINS: 'mestra@x.com' });
  const ID = 'coordenador-de-design';
  /** O banco em que o Coordenador de design já nasceu pela migração do #438, com as marcas de todo papel novo. */
  const bancoComOCoordenador = (plantaoDoProdutor = 1) => {
    const db = abrirBanco(':memory:');
    criarPapeis(db, { env });
    db.prepare('UPDATE papeis SET bate_ponto = 1, faz_plantao = 1 WHERE id = ?').run(ID);
    db.prepare('UPDATE papeis SET faz_plantao = ? WHERE id = ?').run(plantaoDoProdutor, 'produtor');
    db.prepare("DELETE FROM papeis_migracoes WHERE nome = 'ponto-do-coordenador-de-design-438'").run();
    return db;
  };
  const marcas = (p: { umPapel: (id: string) => { batePonto: boolean; fazPlantao: boolean } }, id = ID) => ({ ponto: p.umPapel(id).batePonto, plantao: p.umPapel(id).fazPlantao });

  it('o banco novo: nasce sem ponto e com o plantão do Produtor do design', () => {
    const p = criarPapeis(abrirBanco(':memory:'), { env });
    expect(marcas(p)).toEqual({ ponto: false, plantao: true });
    expect(marcas(p)).toEqual(marcas(p, 'produtor'));
  });

  it('o banco em que ele já nasceu: a migração acerta as marcas pelo Produtor do design, uma vez só', () => {
    const db = bancoComOCoordenador(0);
    const p = criarPapeis(db, { env });
    expect(marcas(p)).toEqual({ ponto: false, plantao: false });
    // o administrador liga de novo: a migração não volta
    p.mudarPonto(ID, true);
    p.mudarPlantao(ID, true);
    expect(marcas(criarPapeis(db, { env }))).toEqual({ ponto: true, plantao: true });
  });

  it('as marcas mexidas à mão (no histórico da Configuração) ficam como estão', () => {
    const db = bancoComOCoordenador(0);
    db.exec('CREATE TABLE IF NOT EXISTS configuracao_historico (id INTEGER PRIMARY KEY AUTOINCREMENT, em TEXT NOT NULL, por TEXT NOT NULL, mudancas TEXT NOT NULL, linhas TEXT NOT NULL, voltou_de INTEGER)');
    db.prepare("INSERT INTO configuracao_historico (em, por, mudancas, linhas) VALUES ('2026-12-02T10:00:00Z', 'mestra@x.com', '[]', ?)").run(JSON.stringify([{ oque: 'Papéis · Coordenador de design · bate ponto', antes: 'sem ponto', depois: 'bate ponto' }]));
    expect(marcas(criarPapeis(db, { env }))).toEqual({ ponto: true, plantao: true });
  });

  it('sem o papel de fábrica (apagado, ou o do mesmo nome criado à mão), nada muda', () => {
    const db = bancoComOCoordenador();
    db.prepare('DELETE FROM papeis WHERE id = ?').run(ID);
    db.prepare("INSERT INTO papeis (id, nome, ordem, permissoes, criado_em) VALUES ('coord-design', 'Coordenador de Design', 21, '[\"ver\"]', '2026-11-20')").run();
    const p = criarPapeis(db, { env });
    expect(p.umPapel(ID)).toBeNull();
    expect(marcas(p, 'coord-design')).toEqual({ ponto: true, plantao: true });
  });
});
