import { describe, expect, it } from 'vitest';
import { demandaNoPadrao } from '../src/modelo/escala';
import { versoesDaChamada } from '../src/modelo/versoesDoRoteiro';
import { chaveNoDia, colunasDoDia, contaDoEditor, cruzarComAProducao, infoNoPadrao, linhaDaPauta, producoesComDia, resumoDaPauta, soAsQueCasam, tipoDaLinha, type LinhaDaPauta, type ProducaoNaPauta } from '../src/modelo/pauta';

/* Só as claquetes que casam com uma Produção (#199, ADR 0008): a Pauta mostra a claquete que casa (pela chave do
   cruzamento: exata, sem a versão, sem a praça), a info e o aviso; a tarefa e a claquete sem Produção ficam de fora,
   listadas à parte. A info vai com a claquete de antes: a de uma claquete de fora sai com ela. Nomes inventados. */

let n = 0;
const linha = (texto: string, editor = 'Rita Fontes', dia = '2026-11-27', anotacao: unknown = null): LinhaDaPauta =>
  linhaDaPauta({ id: `r${++n}`, claquete: texto, editor: editor ? { id: `rec${editor}`, title: editor } : null, data: `${dia}T03:00:00.000Z`, expediente_inicio: `${dia}T09:00:00.000Z`, expediente_fim: `${dia}T18:00:00.000Z`, anotacao })!;
const producao = (claquete: string, etapa: ProducaoNaPauta['etapa'] = 'entrada', praca = ''): ProducaoNaPauta => ({ id: `p-${claquete}`, claquete, praca, etapa, artes: null, designers: [], alta: false, entradaEm: '2026-11-20T12:00:00.000Z', entregaEm: null });
const semPraca = (chave: string) => chave.replace(/ (SP|RJ|REDE)$/, '');
const cruzar = (ls: LinhaDaPauta[], ps: ProducaoNaPauta[]) => cruzarComAProducao(ls, ps, semPraca);

describe('só as claquetes que casam com uma Produção', () => {
  it('fica a claquete que casa; a tarefa e a claquete sem Produção vão para "de fora", na ordem', () => {
    const ls = cruzar([linha('Bola Cheia 29/11 (AH)'), linha('COMUNICAÇÃO'), linha('Terra Viva 30/11'), linha('Mundo Animal 28/11')], [producao('Bola Cheia 29/11'), producao('Mundo Animal 28/11')]);
    const r = soAsQueCasam(ls);
    expect(r.linhas.map((l) => l.texto)).toEqual(['Bola Cheia 29/11 (AH)', 'Mundo Animal 28/11']);
    expect(r.deFora.map((d) => [d.tipo, d.texto, d.editor])).toEqual([
      ['tarefa', 'COMUNICAÇÃO', 'Rita Fontes'],
      ['claquete', 'Terra Viva 30/11', 'Rita Fontes'],
    ]);
  });

  it('casa como o cruzamento: sem a versão e sem a praça', () => {
    const ls = cruzar([linha('Bola Cheia 29/11 (AH)'), linha('Show Rede 30/11 SP')], [producao('Bola Cheia 29/11 RJ', 'entrada', 'RJ'), producao('Show Rede 30/11')]);
    expect(soAsQueCasam(ls).linhas).toHaveLength(2);
  });

  /* A pauta grava "28/12 AH" como "28/12 (AH)" (#118), e a Produção guarda o nome como chegou. */
  it.each([
    ['Circo Verde 28/12 AH', 'Circo Verde 28/12 (AH)'],
    ['Circo Verde 28/12 Dp', 'Circo Verde 28/12 (DP)'],
    ['Circo Verde 28/12 DIA', 'Circo Verde 28/12 (D)'],
    ['Circo Verde 28/12 Manut', 'Circo Verde 28/12 (MNT)'],
    ['Circo Verde 28/12 H', 'Circo Verde 28/12 (H)'],
    ['Circo Verde 28/12 (Vilao) NAH', 'Circo Verde 28/12 (Vilao) (NAH)'],
    ['Circo Verde 28/12 AH', 'Circo Verde 28/12 AH'],
  ])('a Produção "%s" casa com a linha "%s"', (nome, naPauta) => {
    const vizinhas = ['', ' (H)', ' NAH', ' B', ' C', ' D'].map((fim) => producao(`Circo Verde 28/12${fim}`));
    for (const ps of [[producao(nome)], [...vizinhas, producao(nome)], [producao(nome), ...vizinhas]]) expect(cruzar([linha(naPauta)], ps)[0].producoes!.map((p) => p.claquete)).toEqual([nome]);
  });

  it('a Produção de código solto não casa com a linha sem código, com outro código, outra data, outro nome ou outra chamada', () => {
    for (const texto of ['Circo Verde 28/12', 'Circo Verde 28/12 (DIA)', 'Circo Verde 28/12 (H)', 'Circo Verde 28/12 (NAH)', 'Circo Verde 27/12 (AH)', 'Circo Azul 28/12 (AH)', 'Circo Verde 28/12-2 (AH)', 'Circo Verde 28/12 B (AH)', 'Circo Verde 28/12 D (AH)', 'Circo Verde(Vilao)28/12 (AH)'])
      expect(cruzar([linha(texto)], [producao('Circo Verde 28/12 AH')])[0].producoes, texto).toEqual([]);
  });

  it('o "(Mm)" do nome não é o código (M): a claquete acha a Produção dela', () => {
    const [mm, outra] = ['Gala(Mm)7/12', 'Gala 7/12'].map((c) => producao(c));
    for (const texto of ['Gala(Mm)7/12', 'Gala(Mm)7/12 (AH)', 'Gala (Mm) 7/12']) expect(cruzar([linha(texto)], [outra, mm])[0].producoes!.map((p) => p.claquete), texto).toEqual(['Gala(Mm)7/12']);
    expect(cruzar([linha('Gala 7/12 (M)')], [mm, outra])[0].producoes!.map((p) => p.claquete)).toEqual(['Gala 7/12']);
  });

  it('a linha "(MNT)" acha a Produção "Manut" ou "MNT", e sem ela a de sempre; a linha da primeira não acha a manutenção', () => {
    const achadas = (texto: string, ...ps: string[]) => cruzar([linha(texto)], ps.map((c) => producao(c)))[0].producoes!.map((p) => p.claquete);
    for (const nome of ['Circo Verde 28/12 Manut', 'Circo Verde 28/12 MNT']) {
      for (const texto of ['Circo Verde 28/12 (MNT)', 'Circo Verde 28/12 MNT', 'Circo Verde 28/12 Manut']) expect(achadas(texto, nome, 'Circo Verde 28/12'), texto).toEqual([nome]);
      for (const texto of ['Circo Verde 28/12', 'Circo Verde 28/12 (AH)']) expect(achadas(texto, nome), texto).toEqual([]);
    }
    expect(achadas('Circo Verde 28/12 (MNT)', 'Circo Verde 28/12')).toEqual(['Circo Verde 28/12']);
    expect(achadas('Circo Verde 28/12 (MNT)', 'Circo Verde 28/12 (MNT)')).toEqual(['Circo Verde 28/12 (MNT)']);
  });

  it.each(['1/12 MNT SP', '1/12 MNT RJ', '1/12 MNT V2', '1/12 MNT (AH)', '1/12 MNT B', '1/12 MNT - 2', '1/12 Manut SP'])('a "%s" posta no dia acha a própria Produção, e não a primeira', (fim) => {
    const [primeira, dela] = [producao('Circo Verde 1/12'), producao(`Circo Verde ${fim}`)];
    const gravada = demandaNoPadrao(dela.claquete, '2026-11-27');
    expect(cruzar([linha(gravada)], [primeira, dela])[0].producoes!.map((p) => p.claquete)).toEqual([dela.claquete]);
    expect(cruzar([linha(primeira.claquete)], [primeira, dela])[0].producoes!.map((p) => p.claquete)).toEqual([primeira.claquete]);
    const chave = chaveNoDia([primeira, dela], '2026-11-27', (k) => k.replace(/ (SP|RJ|REDE)$/, ''));
    expect(chave(gravada)).not.toBe(chave(primeira.claquete));
  });

  describe('chaveNoDia: a mesma claquete, e a de código solto à parte', () => {
    const DIA = '2026-11-27';
    const chave = (...ps: ProducaoNaPauta[]) => chaveNoDia(ps, DIA, (k) => k.replace(/ (SP|RJ|REDE)$/, ''));
    const [X, N] = [producao('Circo Verde 28/12'), producao('Circo Verde 28/12 N')];

    it.each([['N', '(N)'], ['H', '(H)'], ['Dp', '(DP)'], ['AH', '(AH)'], ['Manut', '(MNT)'], ['MNT', '(MNT)']])('"%s" e a primeira são outras', (fim, gravado) => {
      const de = chave(X, producao(`Circo Verde 28/12 ${fim}`));
      expect(de(`Circo Verde 28/12 ${gravado}`)).not.toBe(de('Circo Verde 28/12'));
      expect(de(`Circo Verde 28/12 ${gravado}`)).toBe(de(`Circo Verde 28/12 ${fim}`));
      expect(de('Circo Verde 28/12 (NAH)')).toBe(de('Circo Verde 28/12 REDE'));
    });

    it('sem a Produção de código solto viva e perto do dia, o código não separa', () => {
      for (const ps of [[X], [X, { ...N, etapa: 'arquivada' as const }], [X, { ...N, entradaEm: '2026-01-05T12:00:00.000Z' }]]) expect(chave(...ps)('Circo Verde 28/12 (N)')).toBe(chave(...ps)('Circo Verde 28/12'));
    });

    it('producoesComDia: a linha "(N)" é só da "N", também com a primeira noutra praça', () => {
      const ps = [producao('Circo Verde 28/12', 'entrada', 'SP'), producao('Circo Verde 28/12 N', 'entrada', 'RJ')];
      const comDia = (texto: string) => [...producoesComDia(cruzar([linha(texto)], ps))];
      expect(comDia('Circo Verde 28/12 (N)')).toEqual([ps[1].id]);
      expect(comDia('Circo Verde 28/12 (AH)')).toEqual([ps[0].id]);
      expect([...producoesComDia(cruzar([linha('Circo Verde 28/12 (N)')], ps.slice(0, 1)))]).toEqual([ps[0].id]);
    });
  });

  describe('a de código solto não toma a linha de quem já casava', () => {
    const [SOLTA, NO_PADRAO, SEM_CODIGO] = ['Circo Verde 28/12 AH', 'Circo Verde 28/12 (AH)', 'Circo Verde 28/12'];
    /** As achadas pela linha "(AH)", nas duas ordens da lista e com cada uma entrando por último. */
    const achadas = (...ps: ProducaoNaPauta[]) => {
      const casos = [ps, [...ps].reverse()].flatMap((lista) => ps.map((ultima) => lista.map((p) => (p === ultima ? { ...p, entradaEm: '2026-11-21T12:00:00.000Z' } : p))));
      const lidas = casos.map((lista) => cruzar([linha(NO_PADRAO)], lista)[0].producoes!.map((p) => [p.praca, p.claquete].filter(Boolean).join(': ')).join(', '));
      return [...new Set(lidas)];
    };

    it('arquivada, ela perde para a viva, e a viva ganha da arquivada', () => {
      expect(achadas(producao(SOLTA, 'arquivada'), producao(SEM_CODIGO))).toEqual([SEM_CODIGO]);
      expect(achadas(producao(SOLTA, 'arquivada'), producao(NO_PADRAO))).toEqual([NO_PADRAO]);
      expect(achadas(producao(SOLTA), producao(SEM_CODIGO, 'arquivada'))).toEqual([SOLTA]);
      expect(achadas(producao(SOLTA), producao(NO_PADRAO, 'arquivada'))).toEqual([SOLTA]);
      expect(achadas({ ...producao(SOLTA, 'arquivada'), id: 'velha' }, producao('Circo Verde 28/12  AH'))).toEqual(['Circo Verde 28/12  AH']);
    });

    it.each(['entrada', 'arquivada'] as const)('as duas na mesma etapa (%s): ganha a de nome igual ao gravado; contra a sem código, a de código solto', (etapa) => {
      expect(achadas(producao(SOLTA, etapa), producao(NO_PADRAO, etapa))).toEqual([NO_PADRAO]);
      expect(achadas(producao(SOLTA, etapa), producao(SEM_CODIGO, etapa))).toEqual([SOLTA]);
    });

    it('em praças separadas, a linha acha a da praça dela', () => {
      const [rj, sp] = [producao(SOLTA, 'entrada', 'RJ'), producao(NO_PADRAO, 'entrada', 'SP')];
      expect(cruzar([linha('Circo Verde 28/12 SP (AH)'), linha('RIO Circo Verde 28/12 (AH)')], [rj, sp]).map((l) => l.producoes!.map((p) => p.praca))).toEqual([['SP'], ['RJ']]);
    });

    it('o espaço no fim do nome não faz do código entre parênteses um código solto', () => {
      const ps = [{ ...producao(`${NO_PADRAO} `), entradaEm: '2026-11-19T12:00:00.000Z' }, producao(SEM_CODIGO)];
      expect(cruzar([linha(NO_PADRAO)], ps)[0].producoes!.map((p) => p.claquete)).toEqual([SEM_CODIGO]);
    });
  });

  it('a linha com código continua casando com a Produção sem código no nome; a "(D)" não casa com a chamada D', () => {
    const achada = (texto: string, ...ps: string[]) => cruzar([linha(texto)], ps.map((c) => producao(c)))[0].producoes!.map((p) => p.claquete);
    expect(achada('Circo Verde 28/12 (AH)', 'Circo Verde 28/12', 'Circo Verde 28/12 H')).toEqual(['Circo Verde 28/12']);
    expect(achada('Circo Verde 28/12 (D)', 'Circo Verde 28/12 D')).toEqual([]);
    expect(achada('Circo Verde 28/12 (D)', 'Circo Verde 28/12 D', 'Circo Verde 28/12')).toEqual(['Circo Verde 28/12']);
  });

  it.each(['B', 'C', 'D', 'E'])('a chamada %s gravada na pauta continua sendo ela: não vira código nem casa com outra chamada', (letra) => {
    const nome = `Luta Livre 25/11 ${letra}`;
    expect(demandaNoPadrao(nome, '2026-11-27')).toBe(nome);
    const l = linha(nome);
    expect([l.versoes, l.semVersao]).toEqual([[], nome]);
    const outras = ['', ' B', ' C', ' D', ' E', ' (D)', ' DIA', ' AH'].map((fim) => `Luta Livre 25/11${fim}`).filter((c) => c !== nome);
    expect(cruzar([l], [...outras, nome].map((c) => producao(c)))[0].producoes!.map((p) => p.claquete)).toEqual([nome]);
    expect(cruzar([l], outras.map((c) => producao(c)))[0].producoes).toEqual([]);
    expect(versoesDaChamada({ lidas: [], claquete: nome, planilha: nome, apelido: '', dia: '2026-11-27' }).lista).toEqual([]);
  });

  it('o código por extenso ou entre parênteses continua virando o do padrão', () => {
    expect(['Luta Livre 25/11 DIA', 'Luta Livre 25/11 (DIA)', 'Luta Livre 25/11 D (DIA)', 'Luta Livre 25/11 H'].map((t) => demandaNoPadrao(t, '2026-11-27'))).toEqual(['Luta Livre 25/11 (D)', 'Luta Livre 25/11 (D)', 'Luta Livre 25/11 D (D)', 'Luta Livre 25/11 (H)']);
  });

  it('o aviso e o recado do dia ficam, mesmo sem claquete', () => {
    const ls = cruzar([linha('VEM DE CARRO', 'Rita Fontes', '2026-11-27', true), linha('Reunião às 10h', '', '2026-11-27', true), linha('CALHAUS')], []);
    const r = soAsQueCasam(ls);
    expect(r.linhas.map((l) => [l.tipo, l.texto])).toEqual([
      ['aviso', 'VEM DE CARRO'],
      ['aviso', 'Reunião às 10h'],
    ]);
  });

  it('a info vai com a claquete de antes: a da claquete de fora sai com ela; a do começo e a depois da tarefa ficam na posição', () => {
    const ls = cruzar(
      [linha('REDATOR VAI ACOMPANHAR'), linha('Terra Viva 30/11'), linha('TRANSFORMAR DA A B'), linha('Bola Cheia 29/11'), linha('ENTRA SÁBADO'), linha('CALHAUS'), linha('PROMO VAI INDICAR')],
      [producao('Bola Cheia 29/11')],
    );
    const r = soAsQueCasam(ls);
    expect(r.deFora.find((d) => d.texto === 'Terra Viva 30/11')!.infos).toEqual(['TRANSFORMAR DA A B']);
    const [c] = colunasDoDia(r.linhas);
    expect(c.itens.map((l) => [l.texto, l.infos])).toEqual([['Bola Cheia 29/11', ['ENTRA SÁBADO']]]);
    expect(c.infos).toEqual(['REDATOR VAI ACOMPANHAR', 'PROMO VAI INDICAR']);
  });

  it('a frase partida segue a info de cima, mesmo com cara de tarefa', () => {
    const ls = cruzar([linha('Bola Cheia 29/11'), linha('DEVEMOS EDITAR SEGUNDO A'), linha('PREMIAÇÃO'), linha('Terra Viva 30/11'), linha('DEVEMOS EDITAR SEGUNDO A'), linha('PREMIAÇÃO')], [producao('Bola Cheia 29/11')]);
    const r = soAsQueCasam(ls);
    expect(r.deFora.map((d) => [d.texto, d.infos])).toEqual([['Terra Viva 30/11', ['DEVEMOS EDITAR SEGUNDO A PREMIAÇÃO']]]);
    const [c] = colunasDoDia(r.linhas);
    expect(c.itens.map((l) => [l.texto, l.infos])).toEqual([['Bola Cheia 29/11', ['DEVEMOS EDITAR SEGUNDO A PREMIAÇÃO']]]);
  });

  it('cada posição é uma: a claquete de fora de um editor não leva a info de outro', () => {
    const ls = cruzar([linha('Terra Viva 30/11', 'Rita Fontes'), linha('ENTRA SÁBADO', 'Otto Pires'), linha('Terra Viva 30/11', 'Rita Fontes', '2026-11-28'), linha('ENTRA SÁBADO', 'Rita Fontes', '2026-11-27')], []);
    const r = soAsQueCasam(ls);
    expect(r.linhas.map((l) => [l.editor, l.texto])).toEqual([['Otto Pires', 'ENTRA SÁBADO']]);
  });

  it('a contagem do dia conta só as claquetes que casam', () => {
    const ls = cruzar([linha('Bola Cheia 29/11'), linha('Terra Viva 30/11'), linha('COMUNICAÇÃO'), linha('Mundo Animal 28/11')], [producao('Bola Cheia 29/11', 'entregue'), producao('Mundo Animal 28/11', 'produzindo')]);
    const [c] = colunasDoDia(soAsQueCasam(ls).linhas);
    expect(contaDoEditor(c.itens)).toEqual({ feitas: 1, total: 2, bolinhas: [true, false] });
  });
});

describe('#515: o que veio de um roteiro é claquete, com ou sem data no nome', () => {
  const doRoteiro = (claquete: string, praca = ''): ProducaoNaPauta => ({ ...producao(claquete, 'entrada', praca), roteiro: `rot-${claquete}` });

  it('a claquete sem data (ano e versão no fim) que casa com uma Produção de um roteiro fica na Pauta como claquete', () => {
    const ls = cruzar([linha('Festival Fict 2027 V2'), linha('Mostra Fict 2027 B'), linha('COMUNICAÇÃO')], [doRoteiro('Festival Fict 2027 V2'), doRoteiro('Mostra Fict 2027 B')]);
    expect(ls.map((l) => [l.texto, l.tipo, l.producoes?.length ?? 0])).toEqual([
      ['Festival Fict 2027 V2', 'claquete', 1],
      ['Mostra Fict 2027 B', 'claquete', 1],
      ['COMUNICAÇÃO', 'tarefa', 0],
    ]);
    const r = soAsQueCasam(ls);
    expect(r.linhas.map((l) => l.texto)).toEqual(['Festival Fict 2027 V2', 'Mostra Fict 2027 B']);
    expect(r.deFora.map((d) => [d.tipo, d.texto])).toEqual([['tarefa', 'COMUNICAÇÃO']]);
  });

  it('casa como a claquete com data: sem a praça e com as versões da chamada', () => {
    const [l] = cruzar([linha('Festival Fict 2027 (A)')], [doRoteiro('Festival Fict 2027 SP', 'SP')]);
    expect(l.tipo).toBe('claquete');
    expect([l.semVersao, l.nome]).toEqual(['Festival Fict 2027 SP', 'Festival Fict 2027 SP (A)']);
    expect(l.versoes.map((v) => v.codigo)).toEqual(['A']);
    expect(l.producoes?.map((p) => p.praca)).toEqual(['SP']);
  });

  it('a tarefa que só casa com uma Produção sem roteiro continua tarefa', () => {
    const [l] = cruzar([linha('Festival Fict 2027')], [producao('Festival Fict 2027')]);
    expect(l.tipo).toBe('tarefa');
    expect(l.producoes).toBeUndefined();
  });

  it('a tarefa do rascunho que não vira claquete sai no cruzamento: não continua a info publicada nem conta no resumo', () => {
    const doRascunho = (texto: string, editor?: string): LinhaDaPauta => ({ ...linha(texto, editor), noRascunho: true });
    const ls = cruzar([linha('Festival Fict 2027'), linha('INFORMAÇÕES COM A ANA,'), doRascunho('COMUNICAÇÃO'), doRascunho('PROJETO CALHAUS', ''), doRascunho('Mostra Fict 2027 B')], [doRoteiro('Festival Fict 2027'), doRoteiro('Mostra Fict 2027 B')]);
    expect(ls.map((l) => [l.texto, l.tipo])).toEqual([
      ['Festival Fict 2027', 'claquete'],
      ['INFORMAÇÕES COM A ANA,', 'info'],
      ['Mostra Fict 2027 B', 'claquete'],
    ]);
    expect(soAsQueCasam(ls).linhas.map((l) => l.texto)).toEqual(['Festival Fict 2027', 'INFORMAÇÕES COM A ANA,', 'Mostra Fict 2027 B']);
    expect(resumoDaPauta(ls, null).semEditor).toBe(0);
  });

  it('a tarefa publicada que não vira claquete fica, e continua a info de cima (a frase partida)', () => {
    const ls = cruzar([linha('INFORMAÇÕES COM A ANA,'), linha('COMUNICAÇÃO')], []);
    expect(soAsQueCasam(ls).linhas.map((l) => l.texto)).toEqual(['INFORMAÇÕES COM A ANA,', 'COMUNICAÇÃO']);
  });
});

describe('a info do Montar a pauta', () => {
  it('a que o PROMeiro não leria como info ganha "OBS:" (não vira tarefa, que ficaria fora da Pauta); a que já é, fica', () => {
    expect(infoNoPadrao('  Cuidado   com o áudio ')).toBe('OBS: Cuidado com o áudio');
    expect(infoNoPadrao('VIRA B')).toBe('VIRA B');
    expect(infoNoPadrao('REDATOR VAI ACOMPANHAR')).toBe('REDATOR VAI ACOMPANHAR');
    expect(infoNoPadrao('')).toBe('');
    for (const t of ['Cuidado com o áudio', 'Festa no sábado', 'COMUNICAÇÃO']) expect(tipoDaLinha(infoNoPadrao(t), null)).toBe('info');
  });
});
