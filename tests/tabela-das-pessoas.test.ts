import { describe, expect, it } from 'vitest';
import { PAPEIS_INICIAIS, PERMISSOES, TEMAS_DAS_PERMISSOES, TODAS, permissoesDoPapel } from '../src/modelo/papeis';
import { contagensDasPessoas, estadoDaMarcacao, marcavel, mudancasDoGrupo, pessoasDaTabela, proximaOrdem, type PessoaDaTabela } from '../src/modelo/tabelaDasPessoas';

/* A tabela das Pessoas (#219): os filtros por papel e por praça, a busca, a ordenação pelas colunas, quem se marca e a
   ação em grupo (o papel ou as praças de várias pessoas, com a volta para o desfazer). E-mails inventados. */

const PAPEIS = [
  { id: 'admin', nome: 'Administrador' },
  { id: 'designer', nome: 'Designer' },
  { id: 'editor', nome: 'Editor' },
];
const p = (email: string, nome: string, papel: string, extra: Partial<PessoaDaTabela> = {}): PessoaDaTabela => ({ email, nome, papel, pracas: null, entrouEm: '2026-11-01T10:00:00Z', mestra: false, ...extra });
const PESSOAS = [
  p('vitor@x.com', 'Vítor Rangel', 'editor', { pracas: ['SP'] }),
  p('ana@x.com', 'Ana Prado', 'designer', { entrouEm: '' }),
  p('eu@x.com', 'Lia Moraes', 'admin', { eu: true }),
  p('mestra@x.com', 'Heitor Moura', 'admin', { mestra: true, entrouEm: '2026-10-01T10:00:00Z' }),
  p('bia@x.com', 'Bia Ávila', 'editor', { pracas: ['RJ', 'SP'], entrouEm: '2026-11-20T10:00:00Z' }),
];
const emails = (l: PessoaDaTabela[]) => l.map((x) => x.email);
const SEM_FILTRO = { papel: null, praca: null, busca: '' };
const PELO_NOME = { coluna: 'nome', sentido: 'asc' } as const;

describe('a tabela das pessoas', () => {
  it('pelo nome, sem caixa e sem acento; ao contrário, de baixo para cima', () => {
    expect(emails(pessoasDaTabela(PESSOAS, PAPEIS, SEM_FILTRO, PELO_NOME))).toEqual(['ana@x.com', 'bia@x.com', 'mestra@x.com', 'eu@x.com', 'vitor@x.com']);
    expect(emails(pessoasDaTabela(PESSOAS, PAPEIS, SEM_FILTRO, { coluna: 'nome', sentido: 'desc' }))[0]).toBe('vitor@x.com');
  });

  it('pelo papel, na ordem dos papéis, e o nome dentro de cada um', () => {
    expect(emails(pessoasDaTabela(PESSOAS, PAPEIS, SEM_FILTRO, { coluna: 'papel', sentido: 'asc' }))).toEqual(['mestra@x.com', 'eu@x.com', 'ana@x.com', 'bia@x.com', 'vitor@x.com']);
  });

  it('pelas praças: todas primeiro, depois as limitadas; por quando entrou: quem ainda não entrou no fim', () => {
    expect(emails(pessoasDaTabela(PESSOAS, PAPEIS, SEM_FILTRO, { coluna: 'pracas', sentido: 'asc' }))).toEqual(['ana@x.com', 'mestra@x.com', 'eu@x.com', 'bia@x.com', 'vitor@x.com']);
    expect(emails(pessoasDaTabela(PESSOAS, PAPEIS, SEM_FILTRO, { coluna: 'entrou', sentido: 'asc' }))).toEqual(['mestra@x.com', 'eu@x.com', 'vitor@x.com', 'bia@x.com', 'ana@x.com']);
    // ao contrário, quem entrou por último primeiro; quem não entrou continua no fim
    expect(emails(pessoasDaTabela(PESSOAS, PAPEIS, SEM_FILTRO, { coluna: 'entrou', sentido: 'desc' }))).toEqual(['bia@x.com', 'vitor@x.com', 'eu@x.com', 'mestra@x.com', 'ana@x.com']);
  });

  it('o clique na coluna: a mesma inverte, outra começa de cima', () => {
    expect(proximaOrdem(PELO_NOME, 'nome')).toEqual({ coluna: 'nome', sentido: 'desc' });
    expect(proximaOrdem({ coluna: 'nome', sentido: 'desc' }, 'nome')).toEqual(PELO_NOME);
    expect(proximaOrdem({ coluna: 'nome', sentido: 'desc' }, 'papel')).toEqual({ coluna: 'papel', sentido: 'asc' });
  });

  it('os filtros: o papel, a praça (a sigla na lista da pessoa; "todas", quem não tem limite) e a busca, juntos', () => {
    expect(emails(pessoasDaTabela(PESSOAS, PAPEIS, { ...SEM_FILTRO, papel: 'editor' }, PELO_NOME))).toEqual(['bia@x.com', 'vitor@x.com']);
    expect(emails(pessoasDaTabela(PESSOAS, PAPEIS, { ...SEM_FILTRO, praca: 'SP' }, PELO_NOME))).toEqual(['bia@x.com', 'vitor@x.com']);
    expect(emails(pessoasDaTabela(PESSOAS, PAPEIS, { ...SEM_FILTRO, praca: 'RJ' }, PELO_NOME))).toEqual(['bia@x.com']);
    expect(emails(pessoasDaTabela(PESSOAS, PAPEIS, { ...SEM_FILTRO, praca: 'todas' }, PELO_NOME))).toEqual(['ana@x.com', 'mestra@x.com', 'eu@x.com']);
    // a busca olha o nome, o e-mail e o papel, sem acento
    expect(emails(pessoasDaTabela(PESSOAS, PAPEIS, { ...SEM_FILTRO, busca: 'avila' }, PELO_NOME))).toEqual(['bia@x.com']);
    expect(emails(pessoasDaTabela(PESSOAS, PAPEIS, { ...SEM_FILTRO, busca: 'ADMINISTRADOR' }, PELO_NOME))).toEqual(['mestra@x.com', 'eu@x.com']);
    expect(emails(pessoasDaTabela(PESSOAS, PAPEIS, { papel: 'editor', praca: 'RJ', busca: 'vitor' }, PELO_NOME))).toEqual([]);
  });

  it('as contagens dos filtros: por papel e por praça (todas: sem limite)', () => {
    const c = contagensDasPessoas(PESSOAS);
    expect(c.porPapel).toEqual({ editor: 2, designer: 1, admin: 2 });
    expect(c.porPraca).toEqual({ todas: 3, SP: 2, RJ: 1 });
  });
});

describe('a marcação e a ação em grupo', () => {
  it('você e a chave-mestra não se marcam', () => {
    expect(PESSOAS.filter(marcavel).map((x) => x.email)).toEqual(['vitor@x.com', 'ana@x.com', 'bia@x.com']);
  });

  it('o estado da caixa do topo: nenhuma, algumas ou todas as que estão à vista', () => {
    const vis = PESSOAS.filter((x) => x.papel === 'editor');
    expect(estadoDaMarcacao(vis, new Set())).toBe('nenhuma');
    expect(estadoDaMarcacao(vis, new Set(['bia@x.com', 'ana@x.com']))).toBe('algumas');
    expect(estadoDaMarcacao(vis, new Set(['bia@x.com', 'vitor@x.com']))).toBe('todas');
    expect(estadoDaMarcacao(PESSOAS.filter((x) => !marcavel(x)), new Set())).toBe('nenhuma');
  });

  it('mudar o papel de várias: só quem muda de verdade; a volta devolve o de antes de cada uma', () => {
    const r = mudancasDoGrupo(PESSOAS, new Set(['vitor@x.com', 'ana@x.com', 'bia@x.com', 'eu@x.com']), { papel: 'editor' });
    expect(r.ida).toEqual([{ email: 'ana@x.com', papel: 'editor' }]);
    expect(r.volta).toEqual([{ email: 'ana@x.com', papel: 'designer' }]);
  });

  it('mudar as praças de várias: todas (null) ou só uma; a volta devolve as de cada uma', () => {
    const r = mudancasDoGrupo(PESSOAS, new Set(['vitor@x.com', 'ana@x.com', 'bia@x.com']), { pracas: ['SP'] });
    expect(r.ida).toEqual([
      { email: 'ana@x.com', pracas: ['SP'] },
      { email: 'bia@x.com', pracas: ['SP'] },
    ]);
    expect(r.volta).toEqual([
      { email: 'ana@x.com', pracas: null },
      { email: 'bia@x.com', pracas: ['RJ', 'SP'] },
    ]);
    expect(mudancasDoGrupo(PESSOAS, new Set(['vitor@x.com']), { pracas: null }).ida).toEqual([{ email: 'vitor@x.com', pracas: null }]);
  });
});

describe('os temas das permissões (a tabela dos papéis)', () => {
  it('cada permissão em um tema só, e os temas na ordem da tela', () => {
    expect(TEMAS_DAS_PERMISSOES.map((t) => t.nome)).toEqual(['Roteiros', 'Filmes e produção', 'Pauta', 'Escala', 'Cadastros', 'Arquivo e manutenção', 'Configuração']);
    const todas = TEMAS_DAS_PERMISSOES.flatMap((t) => t.permissoes);
    expect([...todas].sort()).toEqual([...TODAS].sort());
    expect(new Set(todas).size).toBe(TODAS.length);
  });

  // #370: "Pauta é o que fazer. Escala é quando fazer." A ilha (onde) vai com a escala, como no glossário.
  it('a Pauta (o que cada um faz) e a Escala (quando e onde cada um trabalha) são temas separados', () => {
    const doTema = (nome: string) => TEMAS_DAS_PERMISSOES.find((t) => t.nome === nome)?.permissoes;
    expect(doTema('Pauta')).toEqual(['pauta']);
    expect(doTema('Escala')).toEqual(['ilhas', 'escala-edicao', 'escala-arte']);
    expect(doTema('Pauta e escala')).toBeUndefined();
  });

  it('o nome e a ajuda das permissões da Escala não chamam de pauta o que é escala', () => {
    const da = (id: string) => PERMISSOES.find((p) => p.id === id)!;
    for (const id of TEMAS_DAS_PERMISSOES.find((t) => t.nome === 'Escala')!.permissoes) expect(`${da(id).nome} ${da(id).oque}`).not.toMatch(/pauta/i);
    // a pauta é o que cada um edita; o que ela leva da escala da edição (as ausências) é dito como da escala
    expect(da('pauta').oque).toMatch(/escala da edição/);
    expect(da('ilhas').oque).toMatch(/escala da edição/);
  });

  it('separar os temas não muda nada nos papéis: cada um mantém exatamente as mesmas permissões (#370)', () => {
    const de = (id: string) => permissoesDoPapel(id, PAPEIS_INICIAIS);
    expect(TODAS).toEqual(['ver', 'revisar', 'filmes', 'escrever', 'escrever-da-equipe', 'editar', 'comentar', 'aprovar-roteiro', 'producoes', 'prazo', 'pedir-arte', 'campanhas', 'cadastrar', 'ilhas', 'pauta', 'escala-edicao', 'escala-arte', 'cadastros', 'apagar', 'acervo', 'manutencao', 'ver-arquivo', 'excluir-arquivo', 'roteiros-de-todos', 'configuracao']);
    expect(Object.fromEntries(PAPEIS_INICIAIS.map((p) => [p.id, de(p.id)]))).toEqual({
      admin: TODAS,
      'produtor-edicao': ['ver', 'revisar', 'filmes', 'escrever-da-equipe', 'editar', 'comentar', 'prazo', 'pedir-arte', 'campanhas', 'cadastrar', 'ilhas', 'pauta', 'escala-edicao', 'ver-arquivo', 'roteiros-de-todos'],
      produtor: ['ver', 'revisar', 'filmes', 'comentar', 'producoes', 'prazo', 'pedir-arte', 'campanhas', 'cadastrar', 'escala-arte', 'cadastros', 'apagar', 'acervo', 'manutencao', 'ver-arquivo', 'excluir-arquivo', 'roteiros-de-todos'],
      designer: ['ver', 'revisar', 'filmes', 'comentar', 'producoes', 'pedir-arte', 'campanhas', 'cadastrar', 'ver-arquivo'],
      redator: ['ver', 'revisar', 'filmes', 'escrever', 'comentar', 'campanhas', 'cadastrar', 'ver-arquivo'],
      editor: ['ver', 'revisar', 'filmes', 'editar', 'comentar', 'pedir-arte', 'cadastrar', 'ver-arquivo'],
      convidado: [],
      'coordenador-de-promo': ['ver', 'revisar', 'filmes', 'escrever', 'escrever-da-equipe', 'comentar', 'aprovar-roteiro', 'campanhas', 'cadastrar', 'ver-arquivo', 'roteiros-de-todos'],
      'diretor-de-promo': ['ver', 'revisar', 'filmes', 'escrever', 'escrever-da-equipe', 'comentar', 'aprovar-roteiro', 'campanhas', 'cadastrar', 'ver-arquivo', 'roteiros-de-todos'],
      'coordenador-de-design': ['ver', 'revisar', 'filmes', 'comentar', 'producoes', 'prazo', 'pedir-arte', 'campanhas', 'cadastrar', 'escala-arte', 'cadastros', 'apagar', 'acervo', 'manutencao', 'ver-arquivo', 'excluir-arquivo', 'roteiros-de-todos'],
    });
  });
});
