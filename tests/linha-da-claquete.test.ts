import { describe, expect, it } from 'vitest';
import { aceitarNaLinha, atracaoDaLinha, claqueteDaLinha, dataDaLinha, lerALinha, linhaDaClaquete, sugestoesDaLinha, vocabularioDoApp, type VocabularioDaLinha } from '../src/modelo/linhaDaClaquete';

// nomes fictícios, no formato do cadastro
const V: VocabularioDaLinha = {
  atracoes: [
    { nome: 'Fantástico', chaves: ['fant'] },
    { nome: 'Avenida Brasil', chaves: ['avenida'] },
    { nome: 'Avenida Brasil 2', chaves: ['avenida2'] },
    { nome: 'Tela Quente', chaves: ['tela quente'] },
    { nome: 'Flor de Sal', chaves: ['flor de sal'] },
    { nome: 'Desafio da Brasa', chaves: ['brasa'] },
  ],
  redatores: ['Bia Fontes', 'Bia Ferraz', 'Caio Teste'],
  pracas: [
    { sigla: 'RJ', nomes: ['rj', 'rio de janeiro'] },
    { sigla: 'SP', nomes: ['sp', 'sao paulo'] },
  ],
};

const ler = (linha: string) => {
  const { achados, complemento } = lerALinha(linha, V, new Date(2026, 11, 19));
  const vivos = achados.filter((a) => !a.trocado);
  const valor = (c: string) => vivos.find((a) => a.campo === c)?.valor;
  const programa = atracaoDaLinha(achados, V) ?? '';
  return { achados: vivos.map((a) => `${a.campo}:${linha.slice(a.de, a.ate)}`), valor, complemento, programa, claquete: claqueteDaLinha(achados, complemento, programa, V) };
};

describe('a linha livre da claquete', () => {
  it('lê a duração, a key, a classificação e a praça, e o resto vira o complemento', () => {
    const r = ler('45s fant A12 RJ interpol');
    expect(r.achados).toEqual(['duracao:45s', 'atracao:fant', 'selo:A12', 'praca:RJ']);
    expect(r.valor('duracao')).toBe('45');
    expect(r.programa).toBe('Fantástico');
    expect(r.claquete).toBe('FANT(INTERPOL)');
  });

  it('o complemento entre parênteses não ganha outro par (rodada 8, item 1)', () => {
    expect(ler('avenida2 (prologo)').claquete).toBe('AVENIDA2(PROLOGO)');
    expect(ler('avenida2 (prologo').claquete).toBe('AVENIDA2(PROLOGO)');
  });

  it('o parêntese aberto colado na key não desfaz a atração (item 2), e fechado vira a claquete inteira', () => {
    expect(ler('avenida2(').achados).toEqual(['atracao:avenida2']);
    const fechado = ler('avenida2(prologo)');
    expect(fechado.achados).toEqual(['claquete:avenida2(prologo)']);
    expect(fechado.programa).toBe('Avenida Brasil 2');
  });

  it('a claquete de duas palavras só quando é key conhecida ou o número da atração', () => {
    expect(ler('tela quente(filme)').achados).toEqual(['claquete:tela quente(filme)']);
    expect(ler('avenida 2(prologo)').valor('claquete')).toBe('AVENIDA2(PROLOGO)');
    expect(ler('45s fant(interpol)').achados).toEqual(['duracao:45s', 'claquete:fant(interpol)']);
    expect(ler('rj fant(interpol) 20/12').achados).toEqual(['praca:rj', 'claquete:fant(interpol) 20/12']);
  });

  it('o campo escrito duas vezes: vale o último', () => {
    const { achados } = lerALinha('45s fant 30s', V);
    expect(achados.filter((a) => a.campo === 'duracao').map((a) => !!a.trocado)).toEqual([true, false]);
  });
});

describe('o autocompletar da linha (item 4)', () => {
  const sug = (linha: string) => sugestoesDaLinha(linha, lerALinha(linha, V).achados, V);
  it('abre com várias opções, e a primeira é a que o Tab confirma', () => {
    const s = sug('avenida bra');
    expect(s.map((x) => x.valor)).toEqual(['Avenida Brasil', 'Avenida Brasil 2']);
    expect(aceitarNaLinha('avenida bra', s[0])).toBe('Avenida Brasil ');
  });
  it('abre também com uma opção só', () => {
    const s = sug('caio tes');
    expect(s.map((x) => x.valor)).toEqual(['Caio Teste']);
    expect(aceitarNaLinha('caio tes', s[0])).toBe('Caio Teste ');
  });
  it('o nome ou a key já inteiros não abrem a lista', () => {
    expect(sug('fant')).toEqual([]);
    expect(sug('Caio Teste')).toEqual([]);
  });
  it('o "a1" sugere as classificações', () => {
    expect(sug('fant a1').map((x) => x.valor)).toEqual(['A10', 'A12', 'A14', 'A16', 'A18']);
  });
});

describe('a etapa que volta preenchida (item 6)', () => {
  it('a linha da claquete pronta, lida de volta, dá a mesma claquete', () => {
    const c = { titulo: 'FANT(INTERPOL)', programa: 'Fantástico', redator: 'Caio Teste', praca: 'RJ', selo: 'A12', duracaoAlvoSeg: 45 };
    const linha = linhaDaClaquete(c, V);
    expect(linha).toBe('45s FANT(INTERPOL) A12 RJ Caio Teste');
    const r = ler(linha);
    expect([r.claquete, r.programa, r.valor('redator'), r.valor('praca'), r.valor('selo'), r.valor('duracao')]).toEqual(['FANT(INTERPOL)', 'Fantástico', 'Caio Teste', 'RJ', 'A12', '45']);
  });
  it('só a key vira a atração na linha', () => {
    expect(linhaDaClaquete({ titulo: 'FANT', programa: 'Fantástico', duracaoAlvoSeg: 90 }, V)).toBe('90s FANT');
  });
});

describe('ida e volta da linha, keys de uma e de várias palavras', () => {
  const ida = (c: Parameters<typeof linhaDaClaquete>[0]) => {
    const linha = linhaDaClaquete(c, V);
    const r = ler(linha);
    return { linha, titulo: r.claquete, programa: r.programa, praca: r.valor('praca'), selo: r.valor('selo'), duracao: r.valor('duracao') };
  };
  it.each([
    ['uma palavra', 'Fantástico', 'FANT(INTERPOL)'],
    ['uma palavra, com a data', 'Desafio da Brasa', 'BRASA(FINAL)21/12'],
    ['duas palavras', 'Tela Quente', 'TELA QUENTE(FILME)'],
    ['três palavras', 'Flor de Sal', 'FLOR DE SAL(ESTREIA)'],
    ['a key com o número', 'Avenida Brasil 2', 'AVENIDA2(PROLOGO)'],
  ])('%s', (_, programa, titulo) => {
    const volta = ida({ titulo, programa, redator: '', praca: 'RJ', selo: 'A12', duracaoAlvoSeg: 30 });
    expect(volta).toMatchObject({ titulo, programa, praca: 'RJ', selo: 'A12', duracao: '30' });
  });
  it('a key sozinha de várias palavras volta como a atração', () => {
    const volta = ida({ titulo: 'FLOR DE SAL', programa: 'Flor de Sal', redator: '', praca: '', selo: '', duracaoAlvoSeg: 30 });
    expect(volta).toMatchObject({ linha: '30s FLOR DE SAL', titulo: 'FLOR DE SAL', programa: 'Flor de Sal' });
  });
  it('escrita à mão: "30s Flor de Sal A12 RJ estreia" monta FLOR DE SAL(ESTREIA)', () => {
    expect(ler('30s Flor de Sal A12 RJ estreia')).toMatchObject({ claquete: 'FLOR DE SAL(ESTREIA)', programa: 'Flor de Sal' });
  });
  it('a palavra de antes não entra na claquete de várias palavras', () => {
    expect(ler('45s flor de sal(estreia)').achados).toEqual(['duracao:45s', 'claquete:flor de sal(estreia)']);
    expect(ler('45s avenida 2(prologo)').valor('claquete')).toBe('AVENIDA2(PROLOGO)');
  });
});

describe('P15 (teste de uso, 19/12/2026): a linha entende o que se escreve do jeito que vier', () => {
  it('a pontuação não esconde a palavra, o número da lista é a duração e o L é o Livre', () => {
    const l = ler('praça RJ, 30 fant L');
    expect([l.valor('praca'), l.valor('duracao'), l.valor('selo'), l.programa]).toEqual(['RJ', '30', 'Livre', 'Fantástico']);
    expect(l.complemento).toBe('');
    // "30 segundos" também; o número fora da lista não vira duração
    expect(ler('30 segundos fant').valor('duracao')).toBe('30');
    expect(ler('fant interpol 37').valor('duracao')).toBeUndefined();
  });

  it('o dia da semana, o amanhã e o D/M são a data; as palavras de ligação e os nomes dos campos não vão para o título', () => {
    // 19/12/2026 é um sábado: "sábado" é hoje; "domingo", amanhã
    expect(ler('fant interpol este sábado').valor('data')).toBe('19/12');
    expect(ler('fant interpol domingo').valor('data')).toBe('20/12');
    expect(ler('fant amanhã').valor('data')).toBe('20/12');
    const l = ler('fant de interpol do brasil, classificação A12 dia 26/12');
    expect(l.complemento).toBe('interpol do brasil');
    expect(l.claquete).toBe('FANT(INTERPOL DO BRASIL)26/12');
  });

  it('com a atração já reconhecida, a linha não sugere outra', () => {
    const linha = 'fant ave';
    expect(sugestoesDaLinha(linha, lerALinha(linha, V).achados, V).filter((s) => s.campo === 'atracao')).toEqual([]);
  });
});

describe('#610: a linha não lê palavra comum como dado', () => {
  it('a praça só pela palavra solta: "no rio" é parte da frase, e os Filmes não são praça da claquete', () => {
    const app = { ...vocabularioDoApp(), atracoes: V.atracoes };
    const { achados } = lerALinha('fant estreia de filmes no rio 45s', app);
    expect(achados.filter((a) => !a.trocado).map((a) => `${a.campo}:${a.valor}`)).toEqual(['atracao:Fantástico', 'duracao:45']);
    expect(lerALinha('fant interpol rio', app).achados.find((a) => a.campo === 'praca')?.valor).toBe('RJ');
    expect(ler('fant no RJ').valor('praca')).toBe('RJ');
  });
  it('o número solto depois de artigo ou preposição não é a duração', () => {
    expect(ler('fant os 10 mais').valor('duracao')).toBeUndefined();
    expect(ler('fant os 10 mais').complemento).toBe('10 mais');
    expect(ler('fant 10s').valor('duracao')).toBe('10');
    expect(ler('praça RJ, 30 fant L').valor('duracao')).toBe('30');
  });
});

describe('#610: a data dentro da claquete inteira', () => {
  it('é a data da linha, com o lugar dela', () => {
    const linha = 'FANT(INTERPOL) 20/12';
    const d = dataDaLinha(linha, lerALinha(linha, V).achados);
    expect(d).toEqual({ valor: '20/12', de: 15, ate: 20 });
    expect(dataDaLinha('fant 21/12', lerALinha('fant 21/12', V).achados)).toEqual({ valor: '21/12', de: 5, ate: 10 });
    expect(dataDaLinha('FANT(INTERPOL)', lerALinha('FANT(INTERPOL)', V).achados)).toBeUndefined();
  });
});
