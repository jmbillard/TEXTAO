import { describe, expect, it } from 'vitest';
import { caminhoAMao, caminhoDaFicha, caminhosQueValem, lerRegraDosFilmes, pastasDoFilme } from '../src/modelo/caminhosDoFilme';
import { caminhosDoCard, pastasQueValem } from '../src/modelo/caminhosDoCard';

/* #312: os caminhos do filme (o Projeto e o Output), pelo cadastro (os da ficha) ou pela regra com os tokens, como o
   tipo de projeto FILME do Padeiro. Servidores inventados. */

const AGORA = new Date(2026, 11, 1);
const REGRA = { projeto: '\\\\vfx-falso\\FILMES\\TITULOS\\_{letra}_\\{atracao} ({ano_producao})', saida: '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_{letra}_\\{atracao} ({ano_producao})' };
const SHREK = { titulo: 'Shrek', ano_de_producao: 2001, nome_da_pasta: 'SHREK', projeto_win: '\\\\vfx-falso\\FILMES\\TITULOS\\_S_\\SHREK', output_win: '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_S_\\SHREK' };

describe('os caminhos do filme (#312)', () => {
  it('pelo cadastro, como a ficha: a pasta "TÍTULO (ANO)" no último nível', () => {
    expect(caminhoDaFicha(SHREK.projeto_win, SHREK, AGORA)).toBe('\\\\vfx-falso\\FILMES\\TITULOS\\_S_\\SHREK (2001)');
    expect(caminhoDaFicha('cole_aqui_o_caminho', SHREK, AGORA)).toBe('');
    expect(pastasDoFilme(SHREK, REGRA, { agora: AGORA })).toEqual({ projeto: '\\\\vfx-falso\\FILMES\\TITULOS\\_S_\\SHREK (2001)', saida: '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_S_\\SHREK (2001)', origem: 'cadastro' });
  });

  it('pela regra, com os tokens do tipo FILME: a letra sem o artigo, o título como nome de pasta e o ano de produção', () => {
    const f = { titulo: 'O Repórter da Meia-Noite', ano_de_producao: 2023 };
    expect(pastasDoFilme(f, REGRA, { agora: AGORA })).toEqual({ projeto: '\\\\vfx-falso\\FILMES\\TITULOS\\_R_\\O REPORTER DA MEIA NOITE (2023)', saida: '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_R_\\O REPORTER DA MEIA NOITE (2023)', origem: 'regra' });
    // sem o ano, os parênteses somem (como no Padeiro)
    expect(pastasDoFilme({ titulo: '90 Decibéis' }, REGRA, { agora: AGORA }).projeto).toBe('\\\\vfx-falso\\FILMES\\TITULOS\\_#_\\90 DECIBEIS');
  });

  it('o filme que chega depois sai pela regra primeiro; sem regra e sem cadastro, fica "sem regra"', () => {
    expect(pastasDoFilme(SHREK, REGRA, { preferirRegra: true, agora: AGORA })).toMatchObject({ projeto: '\\\\vfx-falso\\FILMES\\TITULOS\\_S_\\SHREK (2001)', origem: 'regra' });
    expect(pastasDoFilme(SHREK, { projeto: '', saida: '' }, { preferirRegra: true, agora: AGORA }).origem).toBe('cadastro');
    expect(pastasDoFilme({ titulo: 'Sem Nada' }, { projeto: '', saida: '' }, { agora: AGORA })).toEqual({ projeto: '', saida: '', origem: 'sem regra' });
    // o token que não se sabe não vira pasta
    expect(pastasDoFilme({ titulo: 'X' }, { projeto: 'P:\\{claquete}', saida: '' }, { agora: AGORA }).origem).toBe('sem regra');
  });

  it('a regra do pedido: dois textos limpos, ou nada', () => {
    expect(lerRegraDosFilmes({ projeto: '  P:\\{atracao} ', saida: 'O:\\x' })).toEqual({ projeto: 'P:\\{atracao}', saida: 'O:\\x' });
    expect(lerRegraDosFilmes({ projeto: 3 })).toBeNull();
    expect(lerRegraDosFilmes('lixo')).toBeNull();
  });

  it('no card, o projeto do filme é a pasta do filme (igual à ficha), sem o .aep da claquete', () => {
    const pastas = { saida: '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_S_\\SHREK (2001)', projeto: '\\\\vfx-falso\\FILMES\\TITULOS\\_S_\\SHREK (2001)', doFilme: true as const };
    const c = caminhosDoCard({ claquete: 'SESSÃO DE SÁBADO 26/12 - SHREK (2001)', pastas, raizes: { saida: '', projeto: '' }, sistema: 'win', contexto: { atracao: 'Sessão de Sábado', praca: 'FILMES' } });
    expect(c.projeto.texto).toBe(pastas.projeto);
    expect(c.saida.texto).toBe(pastas.saida);
    // #349: o projeto da atração também é só a pasta
    const daAtracao = caminhosDoCard({ claquete: 'NOVELA 20/12', pastas: { saida: 'O:\\N', projeto: 'P:\\N' }, raizes: { saida: '', projeto: '' }, sistema: 'win' });
    expect(daAtracao.projeto.texto).toBe('P:\\N');
  });
});

describe('o navegador segue as pastas que o servidor manda (#390)', () => {
  const doFilme = { saida: 'O:\\FILMES\\SHREK (2001)', projeto: 'P:\\FILMES\\SHREK (2001)', doFilme: true as const };
  const daTarde = { saida: 'O:\\SESSAO DA TARDE', projeto: 'P:\\SESSAO DA TARDE' };

  it('as do filme, quando o servidor diz (com ou sem atração); as da atração, só com a atração ligada', () => {
    expect(pastasQueValem({ atracao: 'Sessão de Sábado', pastas: doFilme })).toBe(doFilme);
    expect(pastasQueValem({ atracao: '', pastas: doFilme })).toBe(doFilme);
    expect(pastasQueValem({ atracao: 'Sessão da Tarde', pastas: daTarde })).toBe(daTarde);
    expect(pastasQueValem({ atracao: '', pastas: daTarde })).toBeNull();
    expect(pastasQueValem({ atracao: 'Sessão da Tarde', pastas: null })).toBeNull();
  });

  it('a Sessão da Tarde ligada ao filme: o servidor manda as dela, sem o "do filme", e o card mostra a saída dela', () => {
    const c = caminhosDoCard({ claquete: 'SESSAO DA TARDE 03/12', pastas: pastasQueValem({ atracao: 'Sessão da Tarde', pastas: daTarde }), raizes: { saida: '', projeto: '' }, sistema: 'win', contexto: { atracao: 'Sessão da Tarde', praca: 'SP' } });
    expect(c.saida.texto).toBe(daTarde.saida);
  });
});

describe('o automático e o à mão (#518)', () => {
  const ESTREIA = { titulo: 'A Falsa Estreia', ano_de_producao: 2025 };
  it('o automático segue o título e o ano; o à mão vale sobre ele, cada caminho por si', () => {
    const auto = caminhosQueValem(ESTREIA, {}, REGRA, AGORA);
    expect(auto).toEqual({ projeto: { caminho: '\\\\vfx-falso\\FILMES\\TITULOS\\_F_\\A FALSA ESTREIA (2025)', aMao: null }, saida: { caminho: '\\\\out-falso\\ARTE RJ\\FILMES\\TITULOS\\_F_\\A FALSA ESTREIA (2025)', aMao: null } });
    const mao = caminhosQueValem(ESTREIA, { projeto: 'P:\\A MAO' }, REGRA, AGORA);
    expect(mao).toEqual({ ...auto, projeto: { caminho: 'P:\\A MAO', aMao: 'P:\\A MAO' } });
  });

  it('o à mão com tokens: guarda o cru (o que o lápis edita) e mostra o resolvido pelo filme', () => {
    const mao = caminhosQueValem(ESTREIA, { saida: 'S:\\MINHA\\{atracao}' }, REGRA, AGORA);
    expect(mao.saida).toEqual({ caminho: 'S:\\MINHA\\A FALSA ESTREIA', aMao: 'S:\\MINHA\\{atracao}' });
  });

  it('o vazio e o igual ao automático são o automático, comparados com os tokens trocados', () => {
    expect(caminhoAMao('  ', 'P:\\X', ESTREIA, AGORA)).toBeNull();
    expect(caminhoAMao(' P:\\X ', 'P:\\X', ESTREIA, AGORA)).toBeNull();
    expect(caminhoAMao('P:\\Y', 'P:\\X', ESTREIA, AGORA)).toBe('P:\\Y');
    expect(caminhoAMao(3, 'P:\\X', ESTREIA, AGORA)).toBeNull();
    // a regra escrita à mão dá o automático: é o automático; com tokens e outra pasta, fica cru
    const auto = caminhosQueValem(ESTREIA, {}, REGRA, AGORA).projeto.caminho;
    expect(caminhoAMao(REGRA.projeto, auto, ESTREIA, AGORA)).toBeNull();
    expect(caminhoAMao('P:\\OUTRA\\{atracao}', auto, ESTREIA, AGORA)).toBe('P:\\OUTRA\\{atracao}');
  });
});
