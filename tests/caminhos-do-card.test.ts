import { describe, expect, it } from 'vitest';
import { ajusteCom, caminhosDoCard, fraseDoAjuste, juntarNaBase, lerAjusteDosCaminhos, lerSubpastas, pastasDaAtracao, raizesDasPastas, partesQueCabem, referenciasSobABase, subpastaDoTexto } from '../src/modelo/caminhosDoCard';
import { baseDaEdicao } from '../src/modelo/basesDaEdicao';
import { linhaDoTempoDoCard } from '../src/modelo/linhaDoTempo';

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

describe('a saída com uma base e subpastas com rótulo (#249)', () => {
  it('juntar a subpasta na base: no separador da base, sem barra repetida', () => {
    expect(juntarNaBase('\\\\arte-srv\\PROMO\\OUTPUT\\VEM', 'SERVIÇO')).toBe('\\\\arte-srv\\PROMO\\OUTPUT\\VEM\\SERVIÇO');
    expect(juntarNaBase('\\\\arte-srv\\PROMO\\OUTPUT\\VEM\\', '\\CRÉDITOS/FINAL\\')).toBe('\\\\arte-srv\\PROMO\\OUTPUT\\VEM\\CRÉDITOS\\FINAL');
    expect(juntarNaBase('/Volumes/PROMO/OUTPUT/VEM/', 'SERVIÇO\\HOJE')).toBe('/Volumes/PROMO/OUTPUT/VEM/SERVIÇO/HOJE');
    expect(juntarNaBase('', 'SERVIÇO')).toBe('');
  });

  it('cada subpasta mostra o caminho inteiro (a base + a subpasta), com os tokens trocados, e o seu texto para copiar', () => {
    const pastas = { ...VEM, subpastas: [{ rotulo: 'SERVIÇO', caminho: 'SERVIÇO' }, { rotulo: 'CRÉDITOS', caminho: '{ano}\\CRÉDITOS' }] };
    const c = caminhosDoCard({ claquete: 'VEM PRO SHOW 1/12', pastas, raizes: RAIZES, sistema: 'win', contexto: { atracao: 'Vem pro Show', agora: new Date(2026, 10, 29) } });
    expect(c.subpastas.map((s) => [s.rotulo, s.caminho.texto])).toEqual([
      ['SERVIÇO', `${VEM.saida}\\SERVIÇO`],
      ['CRÉDITOS', `${VEM.saida}\\2026\\CRÉDITOS`],
    ]);
    expect(c.subpastas[0].caminho.partes.at(-1)).toEqual({ texto: 'SERVIÇO', fim: true });
    // a base continua sendo a saída da arte
    expect(c.saida.texto).toBe(VEM.saida);
  });

  it('a saída solta: um caminho inteiramente diferente, com o seu rótulo', () => {
    const pastas = { ...VEM, subpastas: [{ rotulo: 'REDES', caminho: '\\\\outro-srv\\SOCIAL\\{atracao}', solta: true as const }] };
    const c = caminhosDoCard({ claquete: 'VEM PRO SHOW 1/12', pastas, raizes: RAIZES, sistema: 'win', contexto: { atracao: 'Vem pro Show' } });
    expect(c.subpastas).toHaveLength(1);
    expect(c.subpastas[0]).toMatchObject({ rotulo: 'REDES', solta: true });
    expect(c.subpastas[0].caminho.texto).toBe('\\\\outro-srv\\SOCIAL\\VEM PRO SHOW');
  });

  it('sem a base (a atração sem pasta de saída), a subpasta fica incompleta e não se copia', () => {
    const c = caminhosDoCard({ claquete: 'X 1/12', pastas: { saida: '', projeto: '', subpastas: [{ rotulo: 'SERVIÇO', caminho: 'SERVIÇO' }] }, raizes: RAIZES, sistema: 'win' });
    expect(c.subpastas[0].caminho.completo).toBe(false);
    expect(c.subpastas[0].caminho.texto).toBe('');
  });

  it('as subpastas lidas: o rótulo e o caminho limpos, o rótulo vazio vira o fim do caminho, a sem caminho sai', () => {
    expect(lerSubpastas([{ rotulo: '  SERVIÇO ', caminho: ' SERVIÇO ' }, { rotulo: '', caminho: 'A\\CRÉDITOS' }, { rotulo: 'X', caminho: '  ' }, 'lixo', { rotulo: 'S', caminho: 'Z:\\S', solta: true }])).toEqual([
      { rotulo: 'SERVIÇO', caminho: 'SERVIÇO' },
      { rotulo: 'CRÉDITOS', caminho: 'A\\CRÉDITOS' },
      { rotulo: 'S', caminho: 'Z:\\S', solta: true },
    ]);
    expect(lerSubpastas('nada')).toEqual([]);
    expect(lerSubpastas(Array.from({ length: 30 }, (_, i) => ({ rotulo: `S${i}`, caminho: `S${i}` })))).toHaveLength(12);
  });
});

describe('a exceção do card × a atração (#249): o caminho ajustado à mão vale só neste card', () => {
  const ATRACAO = { ...VEM, subpastas: [{ rotulo: 'SERVIÇO', caminho: 'SERVIÇO' }] };
  const contexto = { atracao: 'Vem pro Show', tipo: 'Variedades', praca: 'RJ' };

  it('sem ajuste, tudo vem da atração e nada está ajustado', () => {
    const c = caminhosDoCard({ claquete: 'VEM PRO SHOW 1/12', pastas: ATRACAO, raizes: RAIZES, sistema: 'win', contexto });
    expect(c.ajustados).toEqual([]);
    expect(c.bases.texto).toBe('EDIT RJ\\VARIEDADES\\VEM PRO SHOW\\VEM PRO SHOW 1-12');
  });

  it('a saída ajustada vale sobre a da atração, e as subpastas da atração entram nela', () => {
    const ajuste = { saida: '\\\\arte-srv\\PROMO\\ESPECIAL\\{atracao}' };
    const c = caminhosDoCard({ claquete: 'VEM PRO SHOW 1/12', pastas: ATRACAO, raizes: RAIZES, sistema: 'win', contexto, ajuste });
    expect(c.saida.texto).toBe('\\\\arte-srv\\PROMO\\ESPECIAL\\VEM PRO SHOW');
    expect(c.subpastas[0].caminho.texto).toBe('\\\\arte-srv\\PROMO\\ESPECIAL\\VEM PRO SHOW\\SERVIÇO');
    expect(c.ajustados).toEqual(['saida']);
    // o projeto continua o da atração
    expect(c.projeto.texto).toBe(`${VEM.projeto}\\VEM PRO SHOW 1-12.aep`);
  });

  it('as subpastas ajustadas trocam as da atração (a lista vazia tira todas)', () => {
    const duas = [{ rotulo: 'SERVIÇO', caminho: 'SERVIÇO' }, { rotulo: 'CRÉDITOS', caminho: 'CRÉDITOS' }];
    expect(caminhosDoCard({ claquete: 'V 1/12', pastas: ATRACAO, raizes: RAIZES, sistema: 'win', contexto, ajuste: { subpastas: duas } }).subpastas.map((s) => s.rotulo)).toEqual(['SERVIÇO', 'CRÉDITOS']);
    const nenhuma = caminhosDoCard({ claquete: 'V 1/12', pastas: ATRACAO, raizes: RAIZES, sistema: 'win', contexto, ajuste: { subpastas: [] } });
    expect(nenhuma.subpastas).toEqual([]);
    expect(nenhuma.ajustados).toEqual(['subpastas']);
  });

  it('o projeto ajustado: a pasta ganha o .aep da claquete; o caminho que já termina em .aep fica como está', () => {
    const pasta = caminhosDoCard({ claquete: 'VEM PRO SHOW 1/12', pastas: ATRACAO, raizes: RAIZES, sistema: 'win', contexto, ajuste: { projeto: 'Z:\\PROJ' } });
    expect(pasta.projeto.texto).toBe('Z:\\PROJ\\VEM PRO SHOW 1-12.aep');
    const arquivo = caminhosDoCard({ claquete: 'VEM PRO SHOW 1/12', pastas: ATRACAO, raizes: RAIZES, sistema: 'win', contexto, ajuste: { projeto: 'Z:\\PROJ\\OUTRO.aep' } });
    expect(arquivo.projeto.texto).toBe('Z:\\PROJ\\OUTRO.aep');
  });

  it('as bases ajustadas: a regra com os tokens, ou um caminho inteiro', () => {
    const regra = caminhosDoCard({ claquete: 'VEM PRO SHOW 1/12', pastas: ATRACAO, raizes: RAIZES, sistema: 'win', contexto, ajuste: { bases: '{edit}\\ESPECIAIS\\{claquete}' } });
    expect(regra.bases.texto).toBe('EDIT RJ\\ESPECIAIS\\VEM PRO SHOW 1-12');
    expect(regra.bases.partes.at(-1)).toEqual({ texto: 'VEM PRO SHOW 1-12', fim: true });
    const inteiro = caminhosDoCard({ claquete: 'VEM PRO SHOW 1/12', pastas: ATRACAO, raizes: RAIZES, sistema: 'win', contexto, ajuste: { bases: '\\\\edit-srv\\BASES\\{claquete}' } });
    expect(inteiro.bases.texto).toBe('\\\\edit-srv\\BASES\\VEM PRO SHOW 1-12');
    expect(inteiro.ajustados).toEqual(['bases']);
  });

  it('o ajuste vale mesmo sem a atração ligada', () => {
    const c = caminhosDoCard({ claquete: 'X 1/12', pastas: null, raizes: RAIZES, sistema: 'win', ajuste: { saida: 'Z:\\SAIDA' } });
    expect(c.saida.texto).toBe('Z:\\SAIDA');
  });

  it('ajustar e voltar ao da atração, um caminho por vez', () => {
    const um = ajusteCom(null, 'saida', '  Z:\\SAIDA ');
    expect(um).toEqual({ saida: 'Z:\\SAIDA' });
    const dois = ajusteCom(um, 'subpastas', [{ rotulo: 'SERVIÇO', caminho: 'SERVIÇO' }]);
    expect(dois).toEqual({ saida: 'Z:\\SAIDA', subpastas: [{ rotulo: 'SERVIÇO', caminho: 'SERVIÇO' }] });
    expect(ajusteCom(dois, 'saida', null)).toEqual({ subpastas: [{ rotulo: 'SERVIÇO', caminho: 'SERVIÇO' }] });
    // o vazio é voltar ao da atração; sem nada ajustado, nenhum ajuste
    expect(ajusteCom(um, 'saida', '')).toBeNull();
  });

  it('o ajuste lido do banco (o JSON) ou do pedido: só o que vale', () => {
    expect(lerAjusteDosCaminhos('{"saida":"Z:\\\\S","nada":1,"projeto":""}')).toEqual({ saida: 'Z:\\S' });
    expect(lerAjusteDosCaminhos({ subpastas: [] })).toEqual({ subpastas: [] });
    expect(lerAjusteDosCaminhos('não é json')).toBeNull();
    expect(lerAjusteDosCaminhos(null)).toBeNull();
    expect(lerAjusteDosCaminhos({ saida: 'x'.repeat(900) })?.saida).toHaveLength(400);
  });

  it('a frase da linha do tempo', () => {
    expect(fraseDoAjuste(null, '{"saida":"Z:\\\\S"}')).toBe('ajustou a saída da arte deste card');
    expect(fraseDoAjuste('{"saida":"Z:\\\\S"}', '{"saida":"Z:\\\\S","subpastas":[]}')).toBe('ajustou as subpastas da saída deste card');
    expect(fraseDoAjuste('{"saida":"Z:\\\\S","projeto":"Z:\\\\P"}', '{"projeto":"Z:\\\\P"}')).toBe('voltou a saída da arte ao da atração');
    expect(fraseDoAjuste('{"bases":"X"}', null)).toBe('voltou as bases ao da atração');
  });
});

describe('o ajuste na linha do tempo do card (#249)', () => {
  it('quem ajustou e o quê', () => {
    const itens = linhaDoTempoDoCard([{ tipo: 'campo', campo: 'caminhos', antes: null, depois: '{"subpastas":[]}', quem: 'Ana Souza', quando: '2026-11-29T15:00:00.000Z', origem: 'PROMeiro' }]);
    expect(itens.map((i) => i.texto)).toEqual(['Ana Souza ajustou as subpastas da saída deste card']);
  });
});

describe('a subpasta por /nome + Enter (#254)', () => {
  it('o nome da pasta é o rótulo; várias pastas ficam juntas, com o rótulo na última', () => {
    expect(subpastaDoTexto('/SERVIÇO')).toEqual({ rotulo: 'SERVIÇO', caminho: 'SERVIÇO' });
    expect(subpastaDoTexto('  \\2026/CRÉDITOS/ ')).toEqual({ rotulo: 'CRÉDITOS', caminho: '2026\\CRÉDITOS' });
    expect(subpastaDoTexto('/{ano}')).toEqual({ rotulo: '{ano}', caminho: '{ano}' });
    expect(subpastaDoTexto(' / ')).toBeNull();
  });
  it('o caminho inteiro vira a saída solta', () => {
    expect(subpastaDoTexto('\\\\outro-srv\\SOCIAL\\REDES')).toEqual({ rotulo: 'REDES', caminho: '\\\\outro-srv\\SOCIAL\\REDES', solta: true });
    expect(subpastaDoTexto('/Volumes/SOCIAL/REDES')).toEqual({ rotulo: 'REDES', caminho: '/Volumes/SOCIAL/REDES', solta: true });
    expect(subpastaDoTexto('Z:\\SOCIAL')).toMatchObject({ solta: true });
  });
  it('o autocompletar sugere o que existe embaixo da base, como /PASTA', () => {
    const refs = referenciasSobABase('\\\\arte-srv\\PROMO\\OUTPUT\\VEM', ['//arte-srv/PROMO/OUTPUT/VEM/SERVIÇO/HOJE', '\\\\arte-srv\\PROMO\\OUTPUT\\VEM\\CRÉDITOS', '\\\\arte-srv\\PROMO\\OUTPUT\\OUTRA\\X']);
    expect(refs.slice(0, 2)).toEqual(['/SERVIÇO/HOJE', '/CRÉDITOS']);
    expect(refs).toContain('\\\\arte-srv\\PROMO\\OUTPUT\\OUTRA\\X');
  });
});

describe('o caminho numa linha só, truncado no início (#254)', () => {
  it('cabe inteiro: sem o "…"', () => {
    expect(partesQueCabem([50, 40, 30], 10, 120)).toEqual({ desde: 0, quebra: false });
  });
  it('não cabe: as últimas partes que couberem, depois do "…", cortando na fronteira', () => {
    expect(partesQueCabem([50, 40, 30], 10, 85)).toEqual({ desde: 1, quebra: false });
    expect(partesQueCabem([50, 40, 30], 10, 60)).toEqual({ desde: 2, quebra: false });
    // a primeira nunca fica sozinha atrás do "…": se só faltava ela, o "…" a troca
    expect(partesQueCabem([50, 40, 30], 10, 119)).toEqual({ desde: 1, quebra: false });
  });
  it('nem a última cabe sozinha: ela aparece e quebra dentro da caixa', () => {
    expect(partesQueCabem([50, 40, 300], 10, 120)).toEqual({ desde: 2, quebra: true });
  });
  it('#260: a raiz (a primeira parte, uma unidade só) aparece inteira quando cabe e é a primeira a virar o "…"', () => {
    // "\\servidor\PROMO" (60) · OUTPUT (40) · FESTA (30): cabe tudo, com a raiz
    expect(partesQueCabem([60, 40, 30], 10, 130)).toEqual({ desde: 0, quebra: false });
    // um pixel a menos: a raiz sai inteira (nunca pela metade) e o "…" fica no lugar dela
    expect(partesQueCabem([60, 40, 30], 10, 129)).toEqual({ desde: 1, quebra: false });
    // só a raiz: ela aparece
    expect(partesQueCabem([60], 10, 500)).toEqual({ desde: 0, quebra: false });
  });
});
