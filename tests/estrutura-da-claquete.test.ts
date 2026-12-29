// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { atracaoPelaEstrutura, estruturaDaClaquete, lerOCodigoNoFim, pareceCodigo } from '../src/modelo/estruturaDaClaquete';
import { chaveSemAsVersoes, claqueteComAsVersoes, nomeSemOCodigo } from '../src/modelo/versoesDoRoteiro';
import { propostaDaClaquete } from '../src/modelo/correcaoDeGrafia';
import { cruzarComAProducao, linhaDaPauta, type ProducaoNaPauta } from '../src/modelo/pauta';
import { valoresDosTokens } from '../src/modelo/tokensDoCaminho';
import { acharPrograma, atracoesDaKeyEmConflito, atracoesSugeridasPorDentro, registrarVocabulario } from '../src/modelo/vocabularios';
// @ts-expect-error módulo JS sem tipos
import { atracaoPelaClaquete } from '../servidor/atracao-da-producao.mjs';

/* A estrutura da claquete (GLOSSARY, "Estrutura da claquete"; #448): a cabeça, fora do parêntese, é onde a key vale; o
   complemento, entre parênteses, é parte do nome e diferencia as peças; o que está dentro dele só sugere a atração. O
   parêntese só sai do nome quando é o código das versões (o conhecido ou o que parece código). As claquetes e as keys
   são as do Teable (o usuário liberou o texto delas nos testes). */

/** As atrações e as keys como o cadastro tem (KEY_atracoes). */
const ATRACOES = [
  { nome: 'Futebol', chaves: ['FUT', 'FUTEBOL'] },
  { nome: 'Campeonato Brasileiro Masculino', chaves: ['FUT BRASILEIRAO'] },
  { nome: 'Vertical', chaves: ['VERT'] },
  { nome: 'Quem Ama Cuida', chaves: ['QUEM AMA'] },
  { nome: 'Fórmula 1', chaves: ['F1'] },
  { nome: 'Fantástico', chaves: ['FANT'] },
  { nome: 'Domingão com Huck', chaves: ['DOMINGAO'] },
  { nome: 'Sessão da Tarde', chaves: ['S TARDE', 'STARDE'] },
  { nome: 'Chef de Alto Nível', chaves: ['CHEF'] },
  { nome: 'Terra Nostra', chaves: ['NOSTRA'] },
  { nome: 'Coração Acelerado', chaves: ['CORACAO'] },
];

describe('estruturaDaClaquete: a cabeça fora do parêntese e o complemento dentro', () => {
  it('os exemplos do glossário', () => {
    expect(estruturaDaClaquete('Fant(Interpol)')).toEqual({ cabeca: 'Fant', complementos: ['Interpol'] });
    expect(estruturaDaClaquete('Domingao(dp Fut) 6/12')).toEqual({ cabeca: 'Domingao', complementos: ['dp Fut'] });
    expect(estruturaDaClaquete('Vert(Quem Ama/F1)')).toEqual({ cabeca: 'Vert', complementos: ['Quem Ama/F1'] });
    expect(estruturaDaClaquete('Gala 6/12 (Making Maes)')).toEqual({ cabeca: 'Gala 6/12', complementos: ['Making Maes'] });
  });

  it('o código das versões e o ano entre parênteses não são complemento', () => {
    expect(estruturaDaClaquete('S.Tarde 4/12 (H)')).toEqual({ cabeca: 'S.Tarde 4/12', complementos: [] });
    expect(estruturaDaClaquete('Fant(Maes)6/12-2 (N)')).toEqual({ cabeca: 'Fant', complementos: ['Maes'] });
    expect(estruturaDaClaquete('Vale 30/9-2(A/H)')).toEqual({ cabeca: 'Vale 30/9-2', complementos: [] });
    expect(estruturaDaClaquete('Copa(Clima)2026 (TEA)')).toEqual({ cabeca: 'Copa', complementos: ['Clima', 'TEA'] });
    expect(estruturaDaClaquete('VEM AI (2027)')).toEqual({ cabeca: 'VEM AI', complementos: [] });
  });

  it('sem parêntese, a claquete inteira é a cabeça; o parêntese aberto vai até o fim', () => {
    expect(estruturaDaClaquete('RIO SUMMER BEATS 5/12')).toEqual({ cabeca: 'RIO SUMMER BEATS 5/12', complementos: [] });
    expect(estruturaDaClaquete('Fant(Interpol')).toEqual({ cabeca: 'Fant', complementos: ['Interpol'] });
    expect(estruturaDaClaquete('(FANT CAVALINHOS)')).toEqual({ cabeca: '', complementos: ['FANT CAVALINHOS'] });
  });
});

describe('pareceCodigo: só as letras soltas e as grafias do universo (#442) parecem código', () => {
  it('as letras e os códigos inteiros, com barra, espaço, mais ou traço no meio', () => {
    for (const bruto of ['A/H', 'DIA / P', 'P/N', 'MES | DIA', 'AH DP', 'PNAHDP', 'N/A/H', 'NAH+DP', 'aa', 'MM', 'H', 'PRO', 'Manut', 'MNT/H']) expect(pareceCodigo(bruto), bruto).toBe(true);
  });

  it('palavras e abreviações fora do universo não parecem código: são complemento', () => {
    for (const bruto of ['Making Maes', 'Interpol', 'Trailer', 'INST', 'PIL', 'GERAL', 'Hoje', 'XYZ', 'dp Fut', 'Quem Ama/F1', '']) expect(pareceCodigo(bruto), bruto).toBe(false);
  });

  it('segue o universo da Configuração: o código criado pelo admin parece código, e a letra tirada deixa de parecer', () => {
    const universo = [
      { id: 'a', codigo: 'A', significado: 'amanhã' },
      { id: 'h', codigo: 'H', significado: 'hoje' },
      { id: 'inst', codigo: 'INST', significado: 'institucional' },
    ];
    expect(pareceCodigo('INST / A', universo)).toBe(true);
    expect(pareceCodigo('A/H', universo)).toBe(true);
    expect(pareceCodigo('DIA / P', universo)).toBe(false);
    expect(lerOCodigoNoFim('Gala 6/12 (INST)', '', universo).semVersao).toBe('Gala 6/12');
    expect(lerOCodigoNoFim('Gala 6/12 (INST)', '').semVersao).toBe('Gala 6/12 (INST)');
  });
});

describe('lerOCodigoNoFim: só o código sai do nome', () => {
  it('o parêntese que não parece código fica no nome, sem versão', () => {
    expect(lerOCodigoNoFim('Gala 6/12 (Making Maes)', '')).toEqual({ versoes: [], semVersao: 'Gala 6/12 (Making Maes)' });
    expect(lerOCodigoNoFim('Fant(Interpol)', '')).toEqual({ versoes: [], semVersao: 'Fant(Interpol)' });
  });

  it('o código conhecido e o que parece código saem', () => {
    expect(lerOCodigoNoFim('S.Tarde 4/12 (H)', '').semVersao).toBe('S.Tarde 4/12');
    expect(lerOCodigoNoFim('Vale 30/9-2(A/H)', '')).toEqual({ versoes: [{ codigo: 'A/H', rotulo: 'A/H', conhecida: false }], semVersao: 'Vale 30/9-2' });
  });
});

describe('atracaoPelaEstrutura: de fora para dentro', () => {
  it('a key da cabeça vale, mesmo que uma key mais longa atravesse o parêntese', () => {
    expect(atracaoPelaEstrutura('Fut(Brasileirao)21/11', ATRACOES)).toEqual({ naCabeca: ['Futebol'], sugeridas: [] });
    expect(atracaoPelaEstrutura('Fut Brasileirao 21/11', ATRACOES)).toEqual({ naCabeca: ['Campeonato Brasileiro Masculino'], sugeridas: [] });
  });

  it('os exemplos do glossário', () => {
    expect(atracaoPelaEstrutura('Fant(Interpol)', ATRACOES).naCabeca).toEqual(['Fantástico']);
    expect(atracaoPelaEstrutura('S.Tarde 4/12 (H)', ATRACOES).naCabeca).toEqual(['Sessão da Tarde']);
    expect(atracaoPelaEstrutura('Domingao(dp Fut) 6/12', ATRACOES)).toEqual({ naCabeca: ['Domingão com Huck'], sugeridas: [] });
    expect(atracaoPelaEstrutura('Vert(Quem Ama/F1)', ATRACOES)).toEqual({ naCabeca: ['Vertical'], sugeridas: [] });
    expect(atracaoPelaEstrutura('Gala 6/12 (Making Maes)', ATRACOES)).toEqual({ naCabeca: [], sugeridas: [] });
  });

  it('sem key na cabeça, a de dentro é só sugerida, na ordem em que aparece', () => {
    expect(atracaoPelaEstrutura('Novelas(Quem Ama)', ATRACOES)).toEqual({ naCabeca: [], sugeridas: ['Quem Ama Cuida'] });
    expect(atracaoPelaEstrutura('Vt Pre Upfront(F1)', ATRACOES)).toEqual({ naCabeca: [], sugeridas: ['Fórmula 1'] });
    expect(atracaoPelaEstrutura('Novelas(Quem Ama/F1)', ATRACOES)).toEqual({ naCabeca: [], sugeridas: ['Quem Ama Cuida', 'Fórmula 1'] });
    expect(atracaoPelaEstrutura('Premio Msw(Fant(Interpol))', ATRACOES)).toEqual({ naCabeca: [], sugeridas: ['Fantástico'] });
  });

  it('a key que começa na cabeça e entra no parêntese também é só sugerida, antes das de dentro', () => {
    const atracoes = [...ATRACOES, { nome: 'Falas Negras', chaves: ['FALAS NEGRAS'] }, { nome: 'Falas da Vida', chaves: ['FALAS VIDA'] }];
    expect(atracaoPelaEstrutura('Falas(Negras)20/11', atracoes)).toEqual({ naCabeca: [], sugeridas: ['Falas Negras'] });
    expect(atracaoPelaEstrutura('Falas Negras 20/11', atracoes).naCabeca).toEqual(['Falas Negras']);
  });

  it('a praça na frente não é cabeça: "Rio Fut(…)" é do Futebol e "Rio(Chef)" tem a atração no parêntese', () => {
    expect(atracaoPelaEstrutura('Rio Fut(Brasileirao)21/11', ATRACOES).naCabeca).toEqual(['Futebol']);
    expect(atracaoPelaEstrutura('Rio(Chef)Manut', ATRACOES)).toEqual({ naCabeca: ['Chef de Alto Nível'], sugeridas: [] });
  });

  it('o nome da atração (8 letras ou mais) vale na cabeça e só sugere dentro do complemento', () => {
    const atracoes = [{ nome: 'Festival de Inverno', chaves: [] }];
    expect(atracaoPelaEstrutura('Rio Festival de Inverno 26/9', atracoes).naCabeca).toEqual(['Festival de Inverno']);
    expect(atracaoPelaEstrutura('Vt Encontro(Festival de Inverno)', atracoes)).toEqual({ naCabeca: [], sugeridas: ['Festival de Inverno'] });
  });

  it('a mesma key em duas atrações: as duas na cabeça (o conflito do #220)', () => {
    const atracoes = [...ATRACOES, { nome: 'Coração de Ouro', chaves: ['CORACAO'] }];
    expect(atracaoPelaEstrutura('Coracao(Barretos)', atracoes).naCabeca).toEqual(['Coração Acelerado', 'Coração de Ouro']);
  });
});

describe('o complemento diferencia as peças (#448)', () => {
  it('na chave dos cruzamentos', () => {
    expect(chaveSemAsVersoes('Gala 6/12 (Making Maes)')).not.toBe(chaveSemAsVersoes('Gala 6/12'));
    expect(chaveSemAsVersoes('Fant(Interpol)')).toBe('FANT INTERPOL');
    expect(chaveSemAsVersoes('Domingao(dp Fut) 6/12')).not.toBe(chaveSemAsVersoes('Domingao 6/12'));
    expect(chaveSemAsVersoes('S.Tarde 4/12 (H)')).toBe(chaveSemAsVersoes('S.Tarde 4/12'));
    expect(chaveSemAsVersoes('Vale 30/9-2(A/H)')).toBe(chaveSemAsVersoes('Vale 30/9-2'));
    expect(chaveSemAsVersoes('Quem Ama(Prologo)7/9 Rede (PRO)')).toBe(chaveSemAsVersoes('Quem Ama(Prologo)7/9 Rede'));
  });

  it('a linha da pauta "Gala 6/12 (Making Maes)" não cruza com a Produção "Gala 6/12"', () => {
    const producao = (claquete: string, id: string): ProducaoNaPauta => ({ id, claquete, praca: 'G5', etapa: 'produzindo', artes: 1, designers: [], alta: false, entradaEm: '2026-12-02T12:00:00Z', entregaEm: null });
    const linha = (claquete: string) => linhaDaPauta({ id: claquete, claquete, data: '2026-12-03' })!;
    const [gala, codigo] = cruzarComAProducao([linha('Gala 6/12 (Making Maes)'), linha('Gala 6/12 (AH)')], [producao('Gala 6/12', 'p1')], (c) => c);
    expect(gala.producoes).toEqual([]);
    expect(codigo.producoes?.map((p) => p.id)).toEqual(['p1']);
    const [comComplemento] = cruzarComAProducao([linha('Gala 6/12 (Making Maes)')], [producao('Gala 6/12 (Making Maes)', 'p2')], (c) => c);
    expect(comComplemento.producoes?.map((p) => p.id)).toEqual(['p2']);
  });

  it('a linha da pauta guarda o complemento no nome, sem versão', () => {
    expect(linhaDaPauta({ id: '1', claquete: 'Gi Nobreza (Trailer)', data: '2026-12-03' })).toMatchObject({ semVersao: 'Gi Nobreza (Trailer)', versoes: [] });
  });

  it('na correção de grafia: o complemento não é apontado; o que parece código, sim', () => {
    expect(propostaDaClaquete('Gala 6/12 (Making Maes)')).toBeNull();
    expect(propostaDaClaquete('Fant(Interpol)')).toBeNull();
    expect(propostaDaClaquete('Vale 30/9-2(A/H)')).toEqual({ tipo: 'nao-reconhecido', de: 'Vale 30/9-2(A/H)', codigo: 'A/H' });
  });

  it('no caminho das pastas, o parêntese fica no nome da claquete', () => {
    expect(nomeSemOCodigo('Gala 6/12 (Making Maes)')).toBe('Gala 6/12 (Making Maes)');
    expect(valoresDosTokens({ claquete: 'Gala 6/12 (Making Maes)' }).claquete).toBe('GALA 6-12 (MAKING MAES)');
    expect(valoresDosTokens({ claquete: 'Fant(Interpol) (AH)' }).claquete).toBe('FANT(INTERPOL)');
  });

  it('trocar o código não apaga o complemento', () => {
    expect(claqueteComAsVersoes('Fant(Interpol)', 'AH')).toBe('Fant(Interpol) (AH)');
    expect(claqueteComAsVersoes('Gala 6/12 (Making Maes) (N)', 'AH')).toBe('Gala 6/12 (Making Maes) (AH)');
  });
});

describe('a atração da claquete no navegador e no servidor segue a estrutura', () => {
  it('a key de dentro do parêntese não decide: só vem sugerida, primeiro na escolha', () => {
    registrarVocabulario({ programas: ATRACOES, redatores: [] });
    expect(acharPrograma('Fut(Brasileirao)21/11')?.nome).toBe('Futebol');
    expect(acharPrograma('Novelas(Quem Ama)')).toBeNull();
    expect(atracoesSugeridasPorDentro('Novelas(Quem Ama)')).toEqual(['Quem Ama Cuida']);
    expect(atracoesSugeridasPorDentro('Vert(Quem Ama/F1)')).toEqual([]);
    expect(atracaoPelaClaquete('Fut(Brasileirao)21/11', ATRACOES)).toBe('Futebol');
    expect(atracaoPelaClaquete('Novelas(Quem Ama)', ATRACOES)).toBe('');
  });

  it('o conflito de key é o da cabeça', () => {
    registrarVocabulario({ programas: [...ATRACOES, { nome: 'Coração de Ouro', chaves: ['CORACAO'] }], redatores: [] });
    expect(atracoesDaKeyEmConflito('Coracao(Barretos)')).toEqual(['Coração Acelerado', 'Coração de Ouro']);
    expect(atracoesDaKeyEmConflito('Novelas(Coracao)')).toEqual([]);
    registrarVocabulario(null);
  });
});
