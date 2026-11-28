// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PAPEIS_INICIAIS, PERMISSOES, TODAS, idDoPapel, nomeDoPapel, papelDaSemeadura, permissoesLimpas, pode, pracasLimpas, recusaDaClaquete, recusaDaPraca, recusaDaTroca, travada } from '../src/modelo/papeis';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { QUEM_CHEGA, criarPapeis } from '../servidor/papeis.mjs';

/* Os papéis (#203): a lista fixa de permissões, a matriz dos papéis iniciais, a semeadura de uma vez e as regras que
   não deixam ninguém trancado fora. E-mails inventados. */

const de = (id: string) => PAPEIS_INICIAIS.find((p) => p.id === id)!.permissoes;

describe('a lista de permissões (o levantamento de toda checagem de papel)', () => {
  it('é fixa, na ordem da tela, sem repetir, cada uma com nome e o que é', () => {
    expect(TODAS).toEqual(['ver', 'revisar', 'filmes', 'escrever', 'escrever-da-equipe', 'editar', 'comentar', 'producoes', 'campanhas', 'cadastrar', 'ilhas', 'pauta', 'cadastros', 'apagar', 'acervo', 'manutencao', 'ver-arquivo', 'excluir-arquivo', 'roteiros-de-todos', 'configuracao']);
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
    expect(de('designer')).toEqual(['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'producoes', 'campanhas']);
    expect(de('redator')).toEqual(['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'escrever', 'campanhas']);
    expect(de('editor')).toEqual(['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo', 'editar']);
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

  it('a semeadura: o administrador e a coordenação ficam no topo; uma tabela só dá o papel; duas, só o OK, com a dica', () => {
    expect(papelDaSemeadura({ admin: true, coordenacao: true })).toEqual({ papel: 'admin', ok: true, dica: '' });
    expect(papelDaSemeadura({ coordenacao: true, editor: true })).toEqual({ papel: 'produtor', ok: true, dica: '' });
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
    expect(recusaDaPraca(sp, 'producoes', 'RJ')).toBe('só para quem é do SP');
    expect(recusaDaPraca({ ...sp, pracas: ['SP', 'RJ', 'INTER'] }, 'pauta', 'G5')).toBe('só para quem é de SP, RJ ou INTER');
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
    expect(p.papeis().map((x: { id: string }) => x.id)).toEqual(['admin', 'produtor', 'designer', 'redator', 'editor', 'convidado']);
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
    expect(contagem).toEqual({ admin: 1, produtor: 1, designer: 1, redator: 1, editor: 1, escolher: 1, convidado: 1 });
    expect(['adm', 'coord', 'des', 'red', 'edi', 'duplo', 'nada'].map((n) => p.daPessoa(`${n}@x.com`).papel.id)).toEqual(['admin', 'produtor', 'designer', 'redator', 'editor', 'convidado', 'convidado']);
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

describe('a claquete do Montar a pauta é da praça das Produções dela (#212)', () => {
  const sp = { permissoes: ['pauta'], pracas: ['SP'] };
  it('basta uma praça ser da pessoa; sem praça, só quem tem todas', () => {
    expect(recusaDaClaquete(sp, ['SP'])).toBeNull();
    expect(recusaDaClaquete(sp, ['rj', 'sp'])).toBeNull();
    expect(recusaDaClaquete(sp, ['RJ'])).toBe('é do RJ: só para quem é do SP');
    expect(recusaDaClaquete({ ...sp, pracas: ['SP', 'G5'] }, ['RJ', 'INTER'])).toBe('é de INTER e RJ: só para quem é de SP ou G5');
    expect(recusaDaClaquete(sp, [])).toBe('não tem praça: só para quem é de todas as praças');
    expect(recusaDaClaquete(sp, [''])).toBe('não tem praça: só para quem é de todas as praças');
    // todas as praças, ou sem a pauta (a rota já recusa), não é recusado aqui
    expect(recusaDaClaquete({ ...sp, pracas: null }, [])).toBeNull();
    expect(recusaDaClaquete({ permissoes: ['ver'], pracas: ['SP'] }, ['RJ'])).toBeNull();
  });
});
