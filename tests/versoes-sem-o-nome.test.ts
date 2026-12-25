import { afterEach, describe, expect, it } from 'vitest';
import { CODIGOS_DE_FABRICA, registrarCodigosDeVersao } from '../src/modelo/codigosDeVersao';
import { chaveSemAsVersoes, nomeNaTela, nomeSemOCodigoSolto, versoesDaChamada, versoesDoRoteiro } from '../src/modelo/versoesDoRoteiro';
import { lerVersoes } from '../src/modelo/pauta';
import { chaveDaClaquete, chaveDaClaqueteNoPadrao, claqueteDoArquivo, dataDaClaquete, lerDataDaClaquete } from '../src/modelo/vocabularios';

/* #334: o PROMeiro para de adivinhar pelo nome do arquivo que entra na Fila (a claquete). Do nome saem só a data, a
   letra da chamada e a versão do roteiro ("D", "B V2": versionamento, nunca a versão da chamada D). As versões da
   chamada (M D P N A H) vêm, nesta ordem (#442): a planilha da edição (a claquete da linha da pauta), à mão no apelido
   (o código digitado nele conta como à mão), o código entre parênteses no nome (decisão do usuário: o que está escrito na
   claquete aparece em toda lista) e as artes do roteiro.
   Claquetes, planilhas e artes fictícias; 1/12/2026 é uma terça, 3/12 uma quinta. */

const DIA = '2026-12-03';
const HOJE = '2026-12-01';
const lidas = (artes: string[], claquete: string) => versoesDoRoteiro(artes, claquete, HOJE);
const codigo = (v: { lista: { codigo: string }[] }) => v.lista.map((x) => x.codigo).join('');
const nada = { lista: [], de: null };

describe('do nome da claquete, só o código entre parênteses no fim é versão da chamada', () => {
  it('CCXP, o ano e o "VT2" no nome não viram versão nem código cru', () => {
    for (const claquete of ['CCXP 3/12 (CCXP)', 'CCXP 2026 VT2 3/12', 'VT CCXP 2026 3/12', 'VEM AI (2027)', 'CCXP 3/12 (2026)'])
      expect(versoesDaChamada({ lidas: [], claquete, apelido: '', dia: DIA }), claquete).toEqual(nada);
  });

  it('o "(AH)" no fim do nome, sem a planilha, aparece e vale sobre o roteiro', () => {
    for (const claquete of ['CCXP 3/12 (AH)', 'CHEF(FUT)3/11 (AH)']) {
      const v = versoesDaChamada({ lidas: lidas(['HOJE'], claquete), claquete, apelido: '', dia: DIA });
      expect([codigo(v), v.de], claquete).toEqual(['AH', 'nome']);
    }
  });

  it('o código solto ou no meio do nome não é versão: valem as artes', () => {
    for (const claquete of ['CCXP(AH) 3/12', 'CCXP 3/12 AH']) expect(versoesDaChamada({ lidas: [], claquete, apelido: '', dia: DIA }), claquete).toEqual(nada);
    const v = versoesDaChamada({ lidas: lidas(['HOJE'], 'CCXP 3/12 AH'), claquete: 'CCXP 3/12 AH', apelido: '', dia: DIA });
    expect([codigo(v), v.de]).toEqual(['H', 'roteiro']);
  });

  it('o "D" e o "B V2" no nome são a letra da chamada e a versão do roteiro, nunca a versão D (dia)', () => {
    for (const claquete of ['CCXP 3/12 D', 'CCXP 3/12 B V2', 'CCXP 3/12 B', 'CCXP 3/12-2 D'])
      expect(versoesDaChamada({ lidas: [], claquete, apelido: '', dia: DIA }), claquete).toEqual(nada);
  });
});

describe('o nome ainda dá a data', () => {
  it('a data sai do nome com o ano e o CCXP no meio', () => {
    expect(dataDaClaquete('CCXP 2026 VT2 3/12', new Date('2026-12-01T12:00:00Z'))).toBe('2026-12-03');
    expect(dataDaClaquete('CCXP 3/12 (2026)', new Date('2026-12-01T12:00:00Z'))).toBe('2026-12-03');
    expect(claqueteDoArquivo('CCXP_2026_VT2_3_12.docx', [], HOJE)).toBe('CCXP 2026 VT2 3/12');
  });

  // #342: a leitura é pelo contexto (a mais perto de hoje); com hoje em dezembro, "CCXP_26_3_12" é 3/12
  it('em dezembro, "CCXP_26_3_12" é 3/12 (o 26/3 com a versão 12 cai longe demais)', () => {
    expect(claqueteDoArquivo('CCXP_26_3_12.docx', [], HOJE)).toBe('CCXP 26 3/12');
    expect(claqueteDoArquivo('CCXP26_3_12.docx', [], HOJE)).toBe('CCXP 26 3/12');
    expect(lerDataDaClaquete('CCXP 26 3 12', 'arquivo', [], HOJE)).toMatchObject({ dia: 3, mes: 12 });
  });

  it('a versão do roteiro solta no nome do arquivo continua: "5_12_2" é 5/12, versão 2', () => {
    expect(claqueteDoArquivo('Expedicao_Rio_5_12_2.docx', [], HOJE)).toBe('EXPEDICAO RIO 5/12-2');
    expect(lerDataDaClaquete('SHOW 5 12 2', 'arquivo', [], HOJE)).toMatchObject({ dia: 5, mes: 12, comBarra: '5/12-2' });
  });
});

describe('as versões da planilha da edição', () => {
  it('a claquete da linha da pauta dá as versões, com as etiquetas pela data dela', () => {
    const v = versoesDaChamada({ lidas: [], claquete: 'CCXP 3/12', planilha: 'CCXP 3/12 (AH)', apelido: '', dia: DIA });
    expect([codigo(v), v.de]).toEqual(['AH', 'planilha']);
    expect(v.lista.map((x) => x.rotulo)).toEqual(['amanhã', 'hoje']);
  });

  it('o "(DIA)" e o "(MÊS)" da planilha são as versões D e M; "NAH" depois da data também', () => {
    expect(codigo(versoesDaChamada({ lidas: [], claquete: 'SHOW 28/12 D', planilha: 'SHOW 28/12 (DIA)', apelido: '', dia: DIA }))).toBe('DIA');
    expect(versoesDaChamada({ lidas: [], claquete: 'SHOW 28/12 D', planilha: 'SHOW 28/12 (DIA)', apelido: '', dia: DIA }).lista[0].rotulo).toBe('dia 28');
    expect(codigo(versoesDaChamada({ lidas: [], claquete: 'FESTIVAL 3/1', planilha: 'FESTIVAL 3/1 (MÊS)', apelido: '', dia: DIA }))).toBe('MÊS');
    expect(codigo(versoesDaChamada({ lidas: [], claquete: 'NOVELA 4/12', planilha: 'NOVELA 4/12 NAH', apelido: '', dia: DIA }))).toBe('NAH');
  });

  it('a planilha vale sobre o roteiro e sobre o código do nome', () => {
    const v = versoesDaChamada({ lidas: lidas(['AMANHÃ'], 'CCXP 3/12 (H)'), claquete: 'CCXP 3/12 (H)', planilha: 'CCXP 3/12 (A)', apelido: '', dia: DIA });
    expect([codigo(v), v.de]).toEqual(['A', 'planilha']);
  });

  it('planilha e roteiro discordando: vale a planilha, sem aviso (é transformação, #406)', () => {
    const v = versoesDaChamada({ lidas: lidas(['HOJE', 'AMANHÃ'], 'CCXP 3/12'), claquete: 'CCXP 3/12', planilha: 'CCXP 3/12 (A)', apelido: '', dia: DIA });
    expect(v).toEqual({ lista: [expect.objectContaining({ codigo: 'A' })], de: 'planilha' });
  });

  it('a planilha sem código não decide: vale o roteiro', () => {
    const v = versoesDaChamada({ lidas: lidas(['HOJE'], 'CCXP 3/12'), claquete: 'CCXP 3/12', planilha: 'CCXP 3/12', apelido: '', dia: DIA });
    expect([codigo(v), v.de]).toEqual(['H', 'roteiro']);
  });
});

describe('a pauta manda sobre o feito à mão (#442)', () => {
  it('a planilha vale sobre as versões à mão; sem ela, as à mão valem sobre o roteiro', () => {
    const v = versoesDaChamada({ lidas: lidas(['AMANHÃ'], 'CCXP 3/12'), claquete: 'CCXP 3/12', planilha: 'CCXP 3/12 (H)', apelido: '', mao: 'N', dia: DIA });
    expect([codigo(v), v.de]).toEqual(['H', 'planilha']);
    const semPlanilha = versoesDaChamada({ lidas: lidas(['AMANHÃ'], 'CCXP 3/12'), claquete: 'CCXP 3/12', apelido: '', mao: 'N', dia: DIA });
    expect([codigo(semPlanilha), semPlanilha.de]).toEqual(['N', 'mao']);
  });

  it('o código digitado no apelido não vence a planilha', () => {
    const v = versoesDaChamada({ lidas: [], claquete: 'CCXP 3/12', planilha: 'CCXP 3/12 (H)', apelido: 'A CCXP 3/12 (AH)', dia: DIA });
    expect([codigo(v), v.de]).toEqual(['H', 'planilha']);
  });

  it('o apelido sem código não decide: vale a planilha', () => {
    const v = versoesDaChamada({ lidas: [], claquete: 'CCXP 3/12', planilha: 'CCXP 3/12 (H)', apelido: 'A CCXP', dia: DIA });
    expect([codigo(v), v.de]).toEqual(['H', 'planilha']);
  });
});

describe('nomeNaTela: o nome como está, sem o código das versões entre parênteses (o sufixo toma o lugar dele)', () => {
  it('tira só o código conhecido entre parênteses no fim, também antes da praça', () => {
    expect(nomeNaTela('CCXP 3/12 (AH)')).toBe('CCXP 3/12');
    expect(nomeNaTela('Show 27/11 (H) RJ')).toBe('Show 27/11 RJ');
  });

  it('a letra A depois da data nunca aparece', () => {
    expect(['CCXP 3/12 A', 'CCXP 3/12 A V2', 'CCXP 3/12 A RJ', 'CCXP 3/12 A (AH)', 'Vitamina A', 'Copa 3/12 Serie A'].map(nomeNaTela)).toEqual(['CCXP 3/12', 'CCXP 3/12 V2', 'CCXP 3/12 RJ', 'CCXP 3/12', 'Vitamina A', 'Copa 3/12 Serie A']);
  });

  it('a letra, a versão do roteiro, o ano e o código que o PROMeiro não conhece ficam no nome', () => {
    for (const nome of ['CCXP 3/12 D', 'CCXP 3/12 B V2', 'CCXP 3/12 AH', 'CCXP 3/12 (CCXP)', 'VEM AI (2027)', 'CCXP 2026 VT2 3/12']) expect(nomeNaTela(nome)).toBe(nome);
  });
});

describe('nomeSemOCodigoSolto: nas listas da pauta, o código solto do nome dá lugar ao sufixo', () => {
  const doCodigo = (c: string) => lerVersoes(`X 3/12 (${c})`, DIA).versoes;

  it('sai o código solto depois da data, também antes da praça, e o que está entre parênteses', () => {
    expect(nomeSemOCodigoSolto('Feira 28/12 AH', doCodigo('AH'))).toBe('Feira 28/12');
    expect(nomeSemOCodigoSolto('Feira 28/12 AH RJ', doCodigo('AH'))).toBe('Feira 28/12 RJ');
    expect(nomeSemOCodigoSolto('Feira 28/12 (AH)', doCodigo('AH'))).toBe('Feira 28/12');
    expect(nomeSemOCodigoSolto('Feira 28/12 H', doCodigo('H'))).toBe('Feira 28/12');
    // a planilha diz outro código: o do nome também sai
    expect(nomeSemOCodigoSolto('Feira 28/12 NAH', doCodigo('AH'))).toBe('Feira 28/12');
  });

  it('no nome da Produção, a letra sozinha é a da chamada e fica', () => {
    for (const letra of ['D', 'M', 'P', 'N', 'H']) for (const praca of ['', ' RJ']) expect(nomeSemOCodigoSolto(`Feira 28/12 ${letra}${praca}`, doCodigo(letra), true)).toBe(`Feira 28/12 ${letra}${praca}`);
    expect(nomeSemOCodigoSolto('Feira 28/12 AH', doCodigo('AH'), true)).toBe('Feira 28/12');
    expect(nomeSemOCodigoSolto('Copa 28/12 Serie A', doCodigo('A'), true)).toBe('Copa 28/12 Serie A');
  });

  it('fica a letra da chamada, o complemento, e o nome inteiro quando não há sufixo', () => {
    expect(nomeSemOCodigoSolto('Feira 28/12 D', doCodigo('AH'))).toBe('Feira 28/12 D');
    expect(nomeSemOCodigoSolto('Feira 28/12 B V2', doCodigo('AH'))).toBe('Feira 28/12 B V2');
    // D é a quarta chamada: fica também quando o código é o "dia"; escrito por extenso, é o código
    expect(nomeSemOCodigoSolto('Feira 28/12 D', doCodigo('DIA'))).toBe('Feira 28/12 D');
    expect(nomeSemOCodigoSolto('Feira 28/12 D RJ', doCodigo('D'))).toBe('Feira 28/12 D RJ');
    expect(nomeSemOCodigoSolto('Feira 28/12 D AH', doCodigo('AH'))).toBe('Feira 28/12 D');
    expect(nomeSemOCodigoSolto('Feira 28/12 DIA', doCodigo('D'))).toBe('Feira 28/12');
    expect(nomeSemOCodigoSolto('Fant(Making Maes)', doCodigo('AH'))).toBe('Fant(Making Maes)');
    expect(nomeSemOCodigoSolto('Feira 28/12 AH', [])).toBe('Feira 28/12 AH');
  });
});

describe('nomeSemOCodigoSolto com um código de uma letra criado na Configuração', () => {
  afterEach(() => registrarCodigosDeVersao(null));

  it('a letra da chamada fica, mesmo igual ao código', () => {
    registrarCodigosDeVersao([...CODIGOS_DE_FABRICA, ...['B', 'C', 'E'].map((codigo) => ({ id: codigo, codigo, significado: 'inventado' }))]);
    for (const letra of ['B', 'C', 'E']) {
      const { versoes } = lerVersoes(`X 3/12 (${letra})`, DIA);
      expect(versoes.map((v) => v.codigo)).toEqual([letra]);
      expect(nomeSemOCodigoSolto(`Feira 28/12 ${letra}`, versoes)).toBe(`Feira 28/12 ${letra}`);
    }
  });
});

describe('a chave dos cruzamentos não muda (#334 trava o que já batia)', () => {
  const casos: [string, string, string, string][] = [
    // claquete, chaveDaClaquete (a do Teable), chaveDaClaqueteNoPadrao, chaveSemAsVersoes (sem praças)
    ['CHEF(FUT)3/11 (AH)', 'CHEF FUT 3 11', 'CHEF FUT 3 11', 'CHEF FUT 3 11'],
    ['CHEF(FUT)3/11', 'CHEF FUT 3 11', 'CHEF FUT 3 11', 'CHEF FUT 3 11'],
    ['Chef(Fut)3/11 AH', 'CHEF FUT 3 11 AH', 'CHEF FUT 3 11 AH', 'CHEF FUT 3 11'],
    // #448: o parêntese que não é código é complemento e fica na chave
    ['CCXP 3/12 (CCXP)', 'CCXP 3 12 CCXP', 'CCXP 3 12 CCXP', 'CCXP 3 12 CCXP'],
    ['CCXP 2026 VT2 3/12', 'CCXP 2026 VT2 3 12', 'CCXP 2026 VT2 3 12', 'CCXP 2026 VT2 3 12'],
    ['CCXP(AH) 3/12', 'CCXP 3 12', 'CCXP 3 12', 'CCXP 3 12'],
    ['VEM AI (2027)', 'VEM AI 2027', 'VEM AI 2027', 'VEM AI 2027'],
    ['SHOW 27/11 (H) RJ', 'SHOW 27 11 RJ', 'SHOW 27 11 RJ', 'SHOW 27 11 RJ'],
    // a letra da chamada fica na chave, o D como o B
    ['SHOW 27/11 D', 'SHOW 27 11 D', 'SHOW 27 11 D', 'SHOW 27 11 D'],
    ['SHOW 27/11 B', 'SHOW 27 11 B', 'SHOW 27 11 B', 'SHOW 27 11 B'],
    ['SHOW 27/11 B V2', 'SHOW 27 11 B', 'SHOW 27 11 B', 'SHOW 27 11 B'],
    ['TERRA 20/11-2 (AH)', 'TERRA 20 11 2', 'TERRA 20 11 2', 'TERRA 20 11 2'],
    ['FESTIVAL 3/1 (MES)', 'FESTIVAL 3 1', 'FESTIVAL 3 1', 'FESTIVAL 3 1'],
    ['NOVELA SOL 4/12 NAH SP', 'NOVELA SOL 4 12 NAH SP', 'NOVELA SOL 4 12 NAH SP', 'NOVELA SOL 4 12 NAH SP'],
    ['FESTIVAL 3/1 (M)', 'FESTIVAL 3 1 M', 'FESTIVAL 3 1', 'FESTIVAL 3 1'],
    ['FESTIVAL 3/1 (DMN) SP', 'FESTIVAL 3 1 DMN SP', 'FESTIVAL 3 1 SP', 'FESTIVAL 3 1 SP'],
    // o "(Mm)" do nome não é o (M)
    ['Gala(Mm)7/2', 'GALA MM 7 2', 'GALA MM 7 2', 'GALA MM 7 2'],
    ['Gala (Mm) 7/2 (AH)', 'GALA MM 7 2', 'GALA MM 7 2', 'GALA MM 7 2'],
    ['Gala(Md)7/2 (M)', 'GALA MD 7 2 M', 'GALA MD 7 2', 'GALA MD 7 2'],
    ['QUEM AMA 20/11 (MNT)', 'QUEM AMA 20 11', 'QUEM AMA 20 11', 'QUEM AMA 20 11'],
  ];
  it.each(casos)('%s', (claquete, teable, noPadrao, doApelido) => {
    expect([chaveDaClaquete(claquete), chaveDaClaqueteNoPadrao(claquete), chaveSemAsVersoes(claquete, [])]).toEqual([teable, noPadrao, doApelido]);
  });

  it('a leitura da linha da planilha continua a mesma: o código no fim, entre parênteses ou depois da data', () => {
    expect(lerVersoes('NOVELA 4/12 NAH', DIA).versoes.map((v) => v.codigo)).toEqual(['N', 'A', 'H']);
    expect(lerVersoes('SHOW 28/12 (DIA)', DIA).versoes.map((v) => v.codigo)).toEqual(['DIA']);
    expect(lerVersoes('VEM AI (2027)', DIA).versoes).toEqual([]);
  });
});
