import { describe, expect, it } from 'vitest';
import { caminhosDoCard, pastasDaAtracao, raizesDasPastas } from '../src/modelo/caminhosDoCard';
import { baseDaEdicao } from '../src/modelo/basesDaEdicao';

/* Os três caminhos do card aberto universal (#233): as bases da edição (a regra do #220, sem o código das versões), a
   saída da arte e o projeto, por enquanto só pelo cadastro das atrações (as pastas da atração). Servidor, volumes e
   atrações inventados. */

const VEM = { saida: '\\\\arte-srv\\PROMO\\OUTPUT\\VEM PRO SHOW', projeto: '\\\\arte-srv\\PROMO\\PROJETOS\\VEM PRO SHOW' };
const RAIZES = { saida: '\\\\arte-srv\\PROMO\\OUTPUT', projeto: '\\\\arte-srv\\PROMO\\PROJETOS' };
const textos = (c: { partes: { texto: string }[] }) => c.partes.map((p) => p.texto);

describe('as pastas da atração, do cadastro', () => {
  it('a saída é o campo que começa com output; o projeto, o que começa com projeto (o do Windows antes)', () => {
    expect(pastasDaAtracao({ projeto_win: VEM.projeto, output_win: VEM.saida })).toEqual(VEM);
    expect(pastasDaAtracao({ projeto_mac: '/Volumes/PROMO/PROJETOS/X', projeto_win: VEM.projeto })).toEqual({ saida: '', projeto: VEM.projeto });
  });
  it('o que o cadastro escreve quando não sabe o caminho não é pasta', () => {
    expect(pastasDaAtracao({ projeto_win: 'cole_aqui_o_caminho', output_win: 'caminho_nao_encontrado' })).toEqual({ saida: '', projeto: '' });
    expect(pastasDaAtracao({})).toEqual({ saida: '', projeto: '' });
  });
});

describe('as raízes, das pastas de todas as atrações', () => {
  it('a pasta de cima mais comum de cada tipo', () => {
    const r = raizesDasPastas([
      VEM,
      { saida: '\\\\arte-srv\\PROMO\\OUTPUT\\CASA DOS TALENTOS', projeto: '\\\\arte-srv\\PROMO\\PROJETOS\\CASA DOS TALENTOS' },
      { saida: '\\\\outro\\VOL\\SAIDAS\\MESA', projeto: '' },
    ]);
    expect(r).toEqual(RAIZES);
  });
  it('a pasta com tokens (#244): a de cima é a que vem antes do primeiro token', () => {
    expect(raizesDasPastas([{ saida: '\\\\arte-srv\\PROMO\\OUTPUT\\{atracao}\\{ano}', projeto: '\\\\arte-srv\\PROMO\\PROJETOS\\_{letra}_\\{atracao}' }])).toEqual(RAIZES);
  });
  it('sem nenhuma pasta, nada', () => {
    expect(raizesDasPastas([{ saida: '', projeto: '' }])).toEqual({ saida: '', projeto: '' });
  });
});

describe('a saída da arte e o projeto pela atração', () => {
  it('no Windows: a raiz do servidor numa parte, as pastas e o fim em destaque; o projeto é o .aep da claquete, sem o código das versões', () => {
    const c = caminhosDoCard({ claquete: 'VEM PRO SHOW 1/12 (H)', pastas: VEM, raizes: RAIZES, sistema: 'win' });
    expect(textos(c.saida)).toEqual(['\\\\arte-srv\\PROMO', 'OUTPUT', 'VEM PRO SHOW']);
    expect(c.saida.partes.at(-1)).toEqual({ texto: 'VEM PRO SHOW', fim: true });
    expect(c.saida.completo).toBe(true);
    expect(c.saida.texto).toBe(VEM.saida);
    expect(textos(c.projeto)).toEqual(['\\\\arte-srv\\PROMO', 'PROJETOS', 'VEM PRO SHOW', 'VEM PRO SHOW 1-12.aep']);
    expect(c.projeto.texto).toBe(`${VEM.projeto}\\VEM PRO SHOW 1-12.aep`);
  });

  it('no Mac: o volume montado em /Volumes', () => {
    const c = caminhosDoCard({ claquete: 'VEM PRO SHOW 1/12', pastas: VEM, raizes: RAIZES, sistema: 'mac' });
    expect(c.saida.texto).toBe('/Volumes/PROMO/OUTPUT/VEM PRO SHOW');
    expect(textos(c.saida)[0]).toBe('/Volumes/PROMO');
    expect(c.projeto.texto).toBe('/Volumes/PROMO/PROJETOS/VEM PRO SHOW/VEM PRO SHOW 1-12.aep');
    expect(c.saida.sistema).toBe('mac');
  });

  it('a pasta que só existe num sistema (a letra do disco) fica nele, e o resultado diz qual', () => {
    const c = caminhosDoCard({ claquete: 'X 1/12', pastas: { saida: 'Z:\\OUTPUT\\X', projeto: '' }, raizes: { saida: '', projeto: '' }, sistema: 'mac' });
    expect(c.saida.sistema).toBe('win');
    expect(c.saida.texto).toBe('Z:\\OUTPUT\\X');
  });

  it('sem atração: a raiz conhecida e o pedaço que falta ("atração"), incompleto e sem texto para copiar', () => {
    const c = caminhosDoCard({ claquete: 'VEM PRO SHOW 1/12', pastas: null, raizes: RAIZES, sistema: 'win' });
    expect(textos(c.saida)).toEqual(['\\\\arte-srv\\PROMO', 'OUTPUT', 'atração']);
    expect(c.saida.partes.at(-1)).toEqual({ texto: 'atração', falta: true });
    expect(c.saida.completo).toBe(false);
    expect(c.saida.texto).toBe('');
    expect(textos(c.projeto)).toEqual(['\\\\arte-srv\\PROMO', 'PROJETOS', 'atração']);
  });

  it('a atração sem a pasta de um tipo: só esse fica incompleto', () => {
    const c = caminhosDoCard({ claquete: 'VEM PRO SHOW 1/12', pastas: { saida: VEM.saida, projeto: '' }, raizes: RAIZES, sistema: 'win' });
    expect(c.saida.completo).toBe(true);
    expect(c.projeto.completo).toBe(false);
  });

  it('sem raiz nenhuma, só o pedaço que falta', () => {
    const c = caminhosDoCard({ claquete: 'X', pastas: null, raizes: { saida: '', projeto: '' }, sistema: 'win' });
    expect(textos(c.saida)).toEqual(['atração']);
  });
});

describe('os tokens nas pastas da atração (#244): o card mostra o caminho já resolvido', () => {
  const COM_TOKENS = { saida: '\\\\arte-srv\\PROMO\\OUTPUT\\{atracao}\\{ano}', projeto: '\\\\arte-srv\\PROMO\\PROJETOS\\_{letra}_\\{atracao}' };
  it('os tokens trocados pela atração, pela categoria e pela hora', () => {
    const c = caminhosDoCard({ claquete: 'VEM PRO SHOW 1/12', pastas: COM_TOKENS, raizes: RAIZES, sistema: 'win', contexto: { atracao: 'Vem pro Show', tipo: 'Variedades', agora: new Date(2026, 10, 29) } });
    expect(c.saida.texto).toBe('\\\\arte-srv\\PROMO\\OUTPUT\\VEM PRO SHOW\\2026');
    expect(c.projeto.texto).toBe('\\\\arte-srv\\PROMO\\PROJETOS\\_V_\\VEM PRO SHOW\\VEM PRO SHOW 1-12.aep');
  });
  it('o token que não se sabe fica tracejado, e o caminho não se copia', () => {
    const c = caminhosDoCard({ claquete: 'X 1/12', pastas: { saida: '\\\\arte-srv\\PROMO\\OUTPUT\\{ano_producao}x\\{nada}', projeto: '' }, raizes: RAIZES, sistema: 'win', contexto: { atracao: 'X', agora: new Date(2026, 10, 29) } });
    expect(c.saida.partes.at(-1)).toEqual({ texto: '{nada}', falta: true });
    expect(c.saida.completo).toBe(false);
    expect(c.saida.texto).toBe('');
  });
});

describe('as bases sem o código das versões (#233), iguais em todo lugar', () => {
  it('a claquete com (H) entra sem ele', () => {
    const b = baseDaEdicao({ praca: 'G5', categoria: 'Variedades', atracao: 'Vem pro Show', claquete: 'VEM PRO SHOW 1/12 (H)' });
    expect(b.partes.at(-1)).toEqual({ texto: 'VEM PRO SHOW 1-12', claquete: true });
    expect(b.win).toBe('EDIT RJ\\VARIEDADES\\VEM PRO SHOW\\VEM PRO SHOW 1-12');
  });
  it('com a praça depois do código, sai só o código', () => {
    expect(baseDaEdicao({ praca: 'SP', categoria: 'Esporte', atracao: 'Arena', claquete: 'ARENA 6/12 (AH) SP' }).partes.at(-1)?.texto).toBe('ARENA 6-12 SP');
  });
});
