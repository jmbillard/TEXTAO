import { describe, expect, it } from 'vitest';
import { PASTA_DOS_NUMEROS, SEM_PASTA, buscarNoBanco, exibicaoEmDestaque, pastaDoFilme, pastasDoBanco } from '../src/modelo/bancoDeFilmes';
import { FORMAS_DA_AGENDA, formaDaAgenda, recusaDaFormaDaAgenda, type ExibicaoDoFilme, type FilmeDaAgenda } from '../src/modelo/agendaDeFilmes';

/* O banco de filmes (#420): o cadastro inteiro, agrupado pela pasta do caminho gravado do filme (ADR 0011), não por
   uma letra recalculada do título. Títulos, caminhos e sessões inventados. */

const HOJE = '2026-12-02';
const ex = (id: string, dia: string, sessao: string): ExibicaoDoFilme => ({ id, dia, hora: null, sessao, inedito: false, trello: null, producao: null });
const filme = (id: string, titulo: string, pasta: string | null, o: Partial<FilmeDaAgenda> = {}): FilmeDaAgenda => {
  const caminho = (raiz: string) => (pasta === null ? '' : `${raiz}\\_${pasta}_\\${titulo.toUpperCase()}`);
  return { id, titulo, ano: 2014, pasta: titulo.toUpperCase(), projeto: { win: caminho('X:\\EXEMPLO\\FILMES\\TITULOS'), mac: '' }, output: { win: caminho('Y:\\EXEMPLO\\OUTPUT'), mac: '' }, poster: null, exibicoes: [], ...o };
};

describe('a pasta do filme no banco (#420)', () => {
  it('a pasta da letra do caminho gravado, mesmo quando a letra do título daria outra', () => {
    // "O Último Trem": a regra sem o artigo daria _U_, mas o arquivo está em _O_ e é lá que ele aparece
    expect(pastaDoFilme(filme('f1', 'O Último Trem', 'O'))).toBe('O');
    expect(pastaDoFilme(filme('f2', 'Viagem ao Farol', 'V'))).toBe('V');
  });

  it('a pasta dos números (#) e o caminho do Mac quando o do Windows falta', () => {
    expect(pastaDoFilme(filme('f1', '12 Horas', '#'))).toBe(PASTA_DOS_NUMEROS);
    expect(pastaDoFilme(filme('f2', 'Corrida no Gelo', null, { projeto: { win: '', mac: '/Volumes/EXEMPLO/FILMES/TITULOS/_C_/CORRIDA NO GELO (2019)' } }))).toBe('C');
  });

  it('o Projeto vale primeiro; sem ele, o Output', () => {
    expect(pastaDoFilme(filme('f1', 'Noite Antiga', 'N', { projeto: { win: '', mac: '' } }))).toBe('N');
  });

  it('sem caminho, ou com um caminho sem a pasta da letra, "Sem pasta"', () => {
    expect(pastaDoFilme(filme('f1', 'A Sala Escura', null))).toBe(SEM_PASTA);
    expect(pastaDoFilme(filme('f2', 'A Sala Escura', null, { projeto: { win: 'P:\\FILMES\\A SALA ESCURA', mac: '' } }))).toBe(SEM_PASTA);
  });
});

describe('as pastas do banco (#420)', () => {
  const BANCO = [
    filme('f1', 'Viagem ao Farol', 'V'),
    filme('f2', 'O Último Trem', 'O'),
    filme('f3', 'Os Outros Dias', 'O'),
    filme('f4', '12 Horas', '#'),
    filme('f5', 'A Sala Escura', null),
    filme('f6', 'Onda Alta', 'O'),
    filme('f7', 'Ária', 'A'),
    filme('f8', 'Abismo', 'A'),
  ];

  it('as letras em ordem, depois "0–9" e por fim "Sem pasta"', () => {
    const pastas = pastasDoBanco(BANCO);
    expect(pastas.map((p) => [p.chave, p.nome, p.filmes.length])).toEqual([
      ['A', 'A', 2],
      ['O', 'O', 3],
      ['V', 'V', 1],
      ['#', '0–9', 1],
      ['', 'Sem pasta', 1],
    ]);
  });

  it('dentro da pasta, pelo título sem o artigo (como a letra da pasta), sem diferença de acento', () => {
    const pastas = pastasDoBanco(BANCO);
    expect(pastas[0].filmes.map((f) => f.titulo)).toEqual(['Abismo', 'Ária']);
    expect(pastas[1].filmes.map((f) => f.titulo)).toEqual(['Onda Alta', 'Os Outros Dias', 'O Último Trem']);
  });

  // #518: a letra do {letra} voltou a ser a do Padeiro; a ordem do banco (o mesmo nome sem o artigo) é a de antes do
  // #518, com o "AN" como artigo
  it('a ordem dentro da pasta tira o AN, o O e o THE da frente, como antes do #518', () => {
    const pastas = pastasDoBanco([filme('g1', 'Jardim Falso', 'I'), filme('g2', 'An Ilha Falsa', 'I'), filme('g3', 'Hotel de Teste', 'I'), filme('g4', 'The Inverno Falso', 'I'), filme('g5', "O'Ilhéu", 'I')]);
    expect(pastas[0].filmes.map((f) => f.titulo)).toEqual(['Hotel de Teste', 'An Ilha Falsa', "O'Ilhéu", 'The Inverno Falso', 'Jardim Falso']);
  });

  it('sem filmes, nenhuma pasta', () => {
    expect(pastasDoBanco([])).toEqual([]);
  });
});

describe('a busca no banco (#420)', () => {
  const BANCO = [
    filme('f1', 'Viagem ao Farol', 'V', { ano: 2021, exibicoes: [ex('e1', '2026-11-20', 'Corujão'), ex('e2', '2026-12-05', 'Tela Quente')] }),
    filme('f2', 'Corrida no Gelo', 'C', { ano: 2019, exibicoes: [ex('e3', '2026-11-28', 'Corujão')] }),
    filme('f3', 'Noite Antiga', 'N', { ano: null }),
  ];

  it('pelo título, pelo ano e pela sessão, sem acento; todas as palavras; em ordem de título', () => {
    expect(buscarNoBanco(BANCO, 'corujao').map((f) => f.id)).toEqual(['f2', 'f1']);
    expect(buscarNoBanco(BANCO, 'farol 2021').map((f) => f.id)).toEqual(['f1']);
    expect(buscarNoBanco(BANCO, 'noite').map((f) => f.id)).toEqual(['f3']);
    expect(buscarNoBanco(BANCO, '  ')).toEqual([]);
  });

  it('a exibição em destaque: a da sessão buscada; senão a próxima; senão a última; sem nenhuma, null', () => {
    const [farol, gelo, noite] = BANCO;
    expect(exibicaoEmDestaque(farol, HOJE, '')?.id).toBe('e2');
    expect(exibicaoEmDestaque(farol, HOJE, 'corujao')?.id).toBe('e1');
    expect(exibicaoEmDestaque(gelo, HOJE, '')?.id).toBe('e3');
    expect(exibicaoEmDestaque(noite, HOJE, '')).toBeNull();
  });
});

describe('o banco é a terceira forma da agenda (#420)', () => {
  it('"por data · por sessão · banco", e a escolha do banco fica lembrada', () => {
    expect(FORMAS_DA_AGENDA).toEqual(['data', 'sessao', 'banco']);
    expect(formaDaAgenda({ 'filmes.agenda': 'banco' })).toBe('banco');
    expect(recusaDaFormaDaAgenda('banco')).toBeNull();
    expect(formaDaAgenda({ 'filmes.agenda': 'outra' })).toBe('data');
  });
});
