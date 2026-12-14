import { describe, expect, it } from 'vitest';
import { acharCampo, acharLista, acharOpcao, casar, conferirPracas, desfazerAMao, estadoDasPracas, ligarPeloNome, nomeComparavel } from '../src/modelo/ligarPeloNome';
import { PRACAS_DE_FABRICA as TODAS_DE_FABRICA } from '../src/modelo/pracas';

/* As praças do Trello de fábrica (sem os Filmes e os VTs, #282, que não têm opção; à parte, no fim). */
const PRACAS_DE_FABRICA = TODAS_DE_FABRICA.filter((p) => !p.semOpcao);

/* Listas, campos e opções fictícios: os ids e os nomes de verdade ficam só no Trello. */
const lista = (id: string, nome: string, arquivada = false) => ({ id, nome, arquivada });
const praca = (sigla: string) => PRACAS_DE_FABRICA.find((p) => p.sigla === sigla)!;

describe('o nome comparável', () => {
  it('sem caixa, acento, pontuação e espaços repetidos', () => {
    expect(nomeComparavel('  Praça ')).toBe('PRACA');
    expect(nomeComparavel('PROMO SP · ENTRADA')).toBe('PROMO SP ENTRADA');
    expect(nomeComparavel('Saída-SP!!')).toBe('SAIDA SP');
  });
});

describe('casar: um, nenhum, dobro', () => {
  const itens = [{ id: 'a', nome: 'X' }, { id: 'b', nome: 'Y' }, { id: 'c', nome: 'Y' }];
  it('um só liga; nenhum e mais de um viram exceção', () => {
    expect(casar(itens, (i) => i.nome === 'X')).toEqual({ como: 'um', id: 'a' });
    expect(casar(itens, (i) => i.nome === 'Z')).toEqual({ como: 'nenhum' });
    expect(casar(itens, (i) => i.nome === 'Y')).toEqual({ como: 'dobro', ids: ['b', 'c'] });
  });
});

describe('as listas da praça', () => {
  const listas = [
    lista('l1', 'SP ENTRADA'),
    lista('l2', 'SP Entregue'),
    lista('l3', 'RIO ENTRADA'),
    lista('l4', 'Rio · Pronto'),
    lista('l5', 'IN ENTRADA'),
    lista('l6', 'IN ENTREGUE'),
    lista('l7', 'IN ENTREGUE (2025)'),
    lista('l8', 'ESPECIAL ENTRADA'),
    lista('l9', 'SP ENTRADA antiga', true),
    lista('l10', 'SAÍDA RIO'),
  ];
  it('a entrada: a sigla ou uma palavra da regra, e ENTRADA; só listas abertas', () => {
    expect(acharLista(listas, praca('SP'), 'entrada')).toEqual({ como: 'um', id: 'l1' });
    expect(acharLista(listas, praca('RJ'), 'entrada')).toEqual({ como: 'um', id: 'l3' });
    expect(acharLista(listas, praca('IN'), 'entrada')).toEqual({ como: 'um', id: 'l5' });
  });
  it('a saída: com SAÍDA, ENTREGUE ou PRONTO; duas viram dobro', () => {
    expect(acharLista(listas, praca('SP'), 'saida')).toEqual({ como: 'um', id: 'l2' });
    expect(acharLista(listas, praca('RJ'), 'saida')).toEqual({ como: 'dobro', ids: ['l4', 'l10'] });
    expect(acharLista(listas, praca('IN'), 'saida')).toEqual({ como: 'dobro', ids: ['l6', 'l7'] });
  });
  it('a palavra inteira: "ESPECIAL" não é SP; a G5 (sem regra) não acha lista com G5', () => {
    expect(acharLista([lista('x', 'ESPECIAL ENTRADA')], praca('SP'), 'entrada')).toEqual({ como: 'nenhum' });
    expect(acharLista(listas, praca('G5'), 'entrada')).toEqual({ como: 'nenhum' });
  });
});

describe('o campo, pelo nome e pelo tipo, e as opções', () => {
  const campos = [
    { id: 'c1', nome: 'Praça', tipo: 'list', opcoes: [{ id: 'o1', nome: 'G5' }, { id: 'o2', nome: 'SP' }, { id: 'o3', nome: 'Rio' }, { id: 'o4', nome: 'Internacional' }, { id: 'o5', nome: 'sp ' }] },
    { id: 'c2', nome: 'Prioridade', tipo: 'list', opcoes: [] },
    { id: 'c3', nome: 'Projeto', tipo: 'text', opcoes: [] },
    { id: 'c4', nome: 'Projeto', tipo: 'list', opcoes: [] },
  ];
  it('o campo só liga com o tipo certo', () => {
    expect(acharCampo(campos, 'PRACA', 'list')).toEqual({ como: 'um', id: 'c1' });
    expect(acharCampo(campos, 'Projeto', 'text')).toEqual({ como: 'um', id: 'c3' });
    expect(acharCampo(campos, 'Prioridade', 'text')).toEqual({ como: 'nenhum' });
    expect(acharCampo([...campos, { id: 'c5', nome: 'praca', tipo: 'list', opcoes: [] }], 'Praça', 'list')).toEqual({ como: 'dobro', ids: ['c1', 'c5'] });
  });
  it('a opção: a sigla ou o nome da praça', () => {
    const campo = campos[0];
    expect(acharOpcao(campo, praca('G5'))).toEqual({ como: 'um', id: 'o1' });
    expect(acharOpcao(campo, praca('RJ'))).toEqual({ como: 'um', id: 'o3' });
    expect(acharOpcao(campo, praca('IN'))).toEqual({ como: 'um', id: 'o4' });
    expect(acharOpcao(campo, praca('SP'))).toEqual({ como: 'dobro', ids: ['o2', 'o5'] });
    expect(acharOpcao(undefined, praca('SP'))).toEqual({ como: 'nenhum' });
  });
});

/* ---------- o estado da seção Praças ---------- */

const QUADRO = {
  listas: [
    lista('lSP', 'SP ENTRADA'),
    lista('lSPs', 'SP ENTREGUE'),
    lista('lRJ', 'RIO ENTRADA'),
    lista('lRJs', 'RIO ENTREGUE'),
    lista('lIN', 'IN ENTRADA'),
    lista('lINs', 'IN ENTREGUE'),
    lista('lINs2', 'IN ENTREGUE (2025)'),
    lista('lVelha', 'SP ENTRADA 2024', true),
  ],
  campos: [{ id: 'cPraca', nome: 'Praça', tipo: 'list', opcoes: [{ id: 'oG5', nome: 'G5' }, { id: 'oSP', nome: 'SP' }, { id: 'oRJ', nome: 'RJ' }, { id: 'oIN', nome: 'IN' }] }],
};
/** As praças de fábrica com os ids dados (o que veio do Portainer ou foi salvo). */
const comIds = (ids: Record<string, Partial<Record<'entrada' | 'saida' | 'opcao', string>>>) =>
  PRACAS_DE_FABRICA.map((p) => ({ ...p, entrada: '', saida: '', opcao: '', ...ids[p.sigla] }));
const ligacao = (e: ReturnType<typeof estadoDasPracas>, chave: string) => [e.campo, ...e.pracas.flatMap((p) => [p.entrada, p.saida, p.opcao])].find((l) => l.chave === chave)!;

describe('ligar pelo nome as praças', () => {
  it('na primeira vez, sem nada do Portainer: liga o que acha um só; o resto fica vazio', () => {
    const r = ligarPeloNome({ pracas: comIds({}), campoPraca: '', aMao: [] }, QUADRO, { primeiraVez: true });
    expect(r.campoPraca).toBe('cPraca');
    expect(r.pracas.map((p) => [p.sigla, p.entrada, p.saida, p.opcao])).toEqual([
      ['G5', '', '', 'oG5'],
      ['RJ', 'lRJ', 'lRJs', 'oRJ'],
      ['SP', 'lSP', 'lSPs', 'oSP'],
      ['IN', 'lIN', '', 'oIN'],
    ]);
    expect(r.aMao).toEqual([]);
  });

  it('na primeira vez, com o Portainer: o id que o nome não acharia (a G5 nas listas do RJ) fica ligado à mão', () => {
    const portainer = comIds({ G5: { entrada: 'lRJ', saida: 'lRJs', opcao: 'oG5' }, SP: { entrada: 'lSP' } });
    const r = ligarPeloNome({ pracas: portainer, campoPraca: 'cPraca', aMao: [] }, QUADRO, { primeiraVez: true });
    expect(r.pracas[0]).toMatchObject({ entrada: 'lRJ', saida: 'lRJs', opcao: 'oG5' });
    expect(r.aMao).toEqual(['G5.entrada', 'G5.saida']);
  });

  it('depois de salvo, o id guardado vale mesmo que o nome tenha mudado (renomear não quebra)', () => {
    const renomeado = { ...QUADRO, listas: QUADRO.listas.map((l) => (l.id === 'lSP' ? { ...l, nome: 'SÃO PAULO · CHEGOU' } : l)) };
    const r = ligarPeloNome({ pracas: comIds({ SP: { entrada: 'lSP' } }), campoPraca: 'cPraca', aMao: [] }, renomeado, { primeiraVez: false });
    expect(r.pracas[2].entrada).toBe('lSP');
    expect(r.aMao).toEqual([]);
    expect(ligacao(estadoDasPracas(r, renomeado), 'SP.entrada')).toMatchObject({ como: 'nome', problema: '', nome: 'SÃO PAULO · CHEGOU' });
  });
});

describe('o estado: só as exceções à mostra', () => {
  const salvo = {
    pracas: comIds({ G5: { entrada: 'lRJ', saida: 'lRJs', opcao: 'oG5' }, RJ: { entrada: 'lRJ', saida: 'lRJs', opcao: 'oRJ' }, SP: { entrada: 'lVelha', saida: 'lSumiu', opcao: 'oSP' }, IN: { entrada: 'lIN', opcao: 'oIN' } }),
    campoPraca: 'cPraca',
    aMao: ['G5.entrada', 'G5.saida'],
  };
  const e = estadoDasPracas(salvo, QUADRO);

  it('cada ligação diz como foi ligada e o que há de errado', () => {
    expect(ligacao(e, 'campo')).toMatchObject({ id: 'cPraca', nome: 'Praça', como: 'nome', problema: '' });
    expect(ligacao(e, 'G5.entrada')).toMatchObject({ nome: 'RIO ENTRADA', como: 'mao', problema: '', divididaCom: 'RJ' });
    expect(ligacao(e, 'RJ.entrada')).toMatchObject({ como: 'nome', divididaCom: 'G5' });
    expect(ligacao(e, 'SP.entrada')).toMatchObject({ problema: 'arquivada', nome: 'SP ENTRADA 2024' });
    expect(ligacao(e, 'SP.saida')).toMatchObject({ problema: 'sumiu', nome: '' });
    expect(ligacao(e, 'IN.saida')).toMatchObject({ id: '', como: '', problema: 'dobro', candidatos: ['lINs', 'lINs2'] });
  });

  it('as exceções: o problema e o ligado à mão; a linha de estado conta', () => {
    expect(e.excecoes.map((l) => l.chave)).toEqual(['G5.entrada', 'G5.saida', 'SP.entrada', 'SP.saida', 'IN.saida']);
    expect(e.resumo).toBe('4 praças · 2 sumiram · 1 em dobro · 2 à mão');
    const tudo = estadoDasPracas(ligarPeloNome({ ...salvo, pracas: comIds({ G5: { entrada: 'lRJ', saida: 'lRJs' }, SP: { entrada: 'lSP' } }) }, { ...QUADRO, listas: QUADRO.listas.filter((l) => l.id !== 'lINs2') }, { primeiraVez: false }), QUADRO);
    expect(tudo.resumo).toBe('4 praças · tudo ligado · 2 à mão');
  });

  it('sem o campo Praça, a opção de cada praça não acha nada', () => {
    const semCampo = estadoDasPracas({ ...salvo, campoPraca: '' }, { ...QUADRO, campos: [] });
    expect(ligacao(semCampo, 'campo')).toMatchObject({ problema: 'nenhum' });
    expect(ligacao(semCampo, 'SP.opcao')).toMatchObject({ problema: 'sumiu' });
  });
});

/* ---------- conferir antes de salvar ---------- */

describe('conferir: o que não passa e o que muda', () => {
  const antes = { pracas: comIds({ G5: { entrada: 'lRJ', saida: 'lRJs', opcao: 'oG5' }, RJ: { entrada: 'lRJ', saida: 'lRJs', opcao: 'oRJ' }, SP: { entrada: 'lSP', saida: 'lSPs', opcao: 'oSP' }, IN: { entrada: 'lIN', saida: 'lINs', opcao: 'oIN' } }), campoPraca: 'cPraca', aMao: ['G5.entrada', 'G5.saida'] };
  const com = (sigla: string, mudar: Record<string, unknown>) => ({ ...antes, pracas: antes.pracas.map((p) => (p.sigla === sigla ? { ...p, ...mudar } : p)) });

  it('sem mudança, confere e não muda nada', () => {
    const r = conferirPracas(antes, antes, QUADRO);
    expect(r.ok).toBe(true);
    expect(r.muda).toEqual([]);
    expect(r.itens.every((i) => i.tipo === 'ok')).toBe(true);
  });

  it('a regra, a padrão, a ordem e a lista nova aparecem no que muda, com os nomes do Trello', () => {
    const depois = com('SP', { regra: { onde: 'fim', palavras: ['SP', 'PAULISTA'] }, tambem: ['SAMPA'], entrada: 'lIN' });
    depois.pracas = [depois.pracas[0], depois.pracas[2], depois.pracas[1], depois.pracas[3]].map((p) => ({ ...p, padrao: p.sigla === 'SP' }));
    const r = conferirPracas({ ...depois, aMao: [...antes.aMao, 'SP.entrada'] }, antes, QUADRO);
    expect(r.ok).toBe(true);
    expect(r.muda).toEqual([
      { oque: 'Ordem', antes: 'G5, RJ, SP, IN', depois: 'G5, SP, RJ, IN' },
      { oque: 'Praça padrão', antes: 'G5', depois: 'SP' },
      { oque: 'SP: regra', antes: 'termina em SP', depois: 'termina em SP ou PAULISTA' },
      { oque: 'SP: também lida como', antes: '—', depois: 'SAMPA' },
      { oque: 'SP: entrada', antes: 'SP ENTRADA', depois: 'IN ENTRADA (à mão)' },
    ]);
  });

  it('lista arquivada, lista e opção que sumiram, palavra de outra regra: erro, não salva', () => {
    const depois = { ...com('SP', { entrada: 'lVelha', saida: 'lNada', opcao: 'oNada' }) };
    depois.pracas = depois.pracas.map((p) => (p.sigla === 'IN' ? { ...p, regra: { onde: 'fim' as const, palavras: ['IN', 'SP'] } } : p));
    const r = conferirPracas(depois, antes, QUADRO);
    expect(r.ok).toBe(false);
    expect(r.itens.filter((i) => i.tipo === 'erro').map((i) => `${i.titulo}: ${i.detalhe}`)).toEqual([
      'IN: termina em IN ou SP: "SP" já é a regra de SP. Use outra palavra.',
      'SP: entrada: "SP ENTRADA 2024" está arquivada no Trello.',
      'SP: saída: a lista não existe mais no quadro.',
      'SP: opção no campo Praça: a opção não existe mais no campo Praça.',
    ]);
  });

  it('#560: as letras repetidas (ou que não são duas) são recusadas; o nome, as letras e o ícone entram no que muda', () => {
    const repetidas = com('SP', { letras: 'RJ' });
    const r = conferirPracas(repetidas, antes, QUADRO);
    expect(r.ok).toBe(false);
    expect(r.itens.filter((i) => i.tipo === 'erro').map((i) => `${i.titulo}: ${i.detalhe}`)).toEqual(['SP: letras RJ: Rio já usa RJ. Use outras.']);
    expect(conferirPracas(com('SP', { letras: 'S' }), antes, QUADRO).itens.find((i) => i.tipo === 'erro')?.detalhe).toBe('são duas letras. Use outras.');
    const certo = conferirPracas(com('SP', { nome: 'Sampa', letras: 'SA', icone: 'sol' }), antes, QUADRO);
    expect(certo.ok).toBe(true);
    expect(certo.muda).toEqual([
      { oque: 'SP: nome', antes: 'São Paulo', depois: 'Sampa' },
      { oque: 'SP: letras', antes: 'SP', depois: 'SA' },
      { oque: 'SP: ícone', antes: 'pino', depois: 'sol', icone: true },
    ]);
  });

  it('o campo Praça precisa ser um campo de lista; vazio é só aviso', () => {
    const quadro = { ...QUADRO, campos: [...QUADRO.campos, { id: 'cTexto', nome: 'Praça', tipo: 'text', opcoes: [] }] };
    const r = conferirPracas({ ...antes, campoPraca: 'cTexto' }, antes, quadro);
    expect(r.itens.find((i) => i.tipo === 'erro')).toMatchObject({ titulo: 'Campo Praça', detalhe: '"Praça" não é um campo de lista.' });
    const semSaida = conferirPracas(com('IN', { saida: '' }), antes, QUADRO);
    expect(semSaida.ok).toBe(true);
    expect(semSaida.itens.find((i) => i.tipo === 'aviso')).toMatchObject({ titulo: 'IN: saída', detalhe: 'nada ligado: o card fica na entrada.' });
  });
});

describe('desfazer o ligado à mão', () => {
  it('volta o que o nome acha (um só) ou fica vazio, e sai das marcadas', () => {
    const c = { pracas: comIds({ G5: { entrada: 'lRJ', saida: 'lRJs' }, SP: { entrada: 'lIN' } }), campoPraca: 'cPraca', aMao: ['G5.entrada', 'G5.saida', 'SP.entrada'] };
    const r = desfazerAMao(c, QUADRO, ['G5.entrada', 'G5.saida', 'SP.entrada']);
    expect(r.pracas.map((p) => [p.sigla, p.entrada, p.saida])).toEqual([
      ['G5', '', ''],
      ['RJ', '', ''],
      ['SP', 'lSP', ''],
      ['IN', '', ''],
    ]);
    expect(r.aMao).toEqual([]);
  });
});

describe('conferir: a praça que nunca é reconhecida', () => {
  it('sem regra nem "também lida como", e sem ser a padrão: aviso', () => {
    const c = { pracas: comIds({}).map((p) => (p.sigla === 'SP' ? { ...p, regra: null } : p)), campoPraca: 'cPraca', aMao: [] };
    const r = conferirPracas(c, c, QUADRO);
    expect(r.itens.find((i) => i.titulo === 'SP: sem regra')).toMatchObject({ tipo: 'aviso', detalhe: 'nenhuma claquete vai ser de SP.' });
  });
});

describe('a praça sem opção no Trello (#282: os Filmes, os VTs)', () => {
  const ligadas = comIds({ G5: { entrada: 'lRJ', saida: 'lRJs', opcao: 'oG5' }, RJ: { entrada: 'lRJ', saida: 'lRJs', opcao: 'oRJ' }, SP: { entrada: 'lSP', saida: 'lSPs', opcao: 'oSP' }, IN: { entrada: 'lIN', saida: 'lINs', opcao: 'oIN' } });
  const semOpcao = TODAS_DE_FABRICA.filter((p) => p.semOpcao).map((p) => ({ ...p }));
  const antes = { pracas: ligadas, campoPraca: 'cPraca', aMao: ['G5.entrada', 'G5.saida'] };
  const comElas = { ...antes, pracas: [ligadas[0], ...semOpcao, ...ligadas.slice(1)] };

  it('sem opção e sem lista não é exceção: a lista vazia é a da praça do card', () => {
    const e = estadoDasPracas(comElas, QUADRO);
    expect(e.excecoes.filter((l) => /^(FILMES|VTS)\./.test(l.chave))).toEqual([]);
    expect(e.pracas.find((p) => p.sigla === 'VTS')!.opcao).toMatchObject({ id: '', problema: '', como: '' });
    expect(e.resumo).toMatch(/^6 praças/);
  });

  it('ligar pelo nome não procura opção para ela', () => {
    const l = ligarPeloNome({ ...comElas, pracas: comElas.pracas.map((p) => (p.semOpcao ? { ...p, opcao: '' } : p)) }, QUADRO, { primeiraVez: false });
    expect(l.pracas.filter((p) => p.semOpcao).map((p) => p.opcao)).toEqual(['', '']);
  });

  it('a nova passa na conferência sem lista e sem opção, e o que muda diz que é sem opção no Trello (nenhuma opção a criar)', () => {
    const r = conferirPracas(comElas, antes, QUADRO);
    expect(r.ok).toBe(true);
    expect(r.itens.filter((i) => i.titulo.endsWith('sem opção no Trello')).map((i) => i.titulo)).toEqual(['FILMES: sem opção no Trello', 'VTS: sem opção no Trello']);
    expect(r.muda.filter((m) => m.oque.startsWith('Praça nova'))).toEqual([
      { oque: 'Praça nova FILMES', antes: '—', depois: 'tem a etiqueta FILMES ou FILME · sem opção no Trello · depois de G5' },
      { oque: 'Praça nova VTS', antes: '—', depois: 'começa com VT ou RIO VT · sem opção no Trello · depois de FILMES' },
    ]);
    expect(r.muda.some((m) => m.oque === 'Campo Praça')).toBe(false);
    // nenhuma claquete muda de praça por ela
    const comClaquetes = conferirPracas(comElas, antes, QUADRO, { dias: 90, claquetes: ['VT FESTA 3/12', 'RIO VT CONVENCAO', 'SHOW SP'] });
    expect(comClaquetes.claquetes?.mudam).toEqual([]);
  });

  it('com a lista escolhida (uma que já existe), ela vale e é conferida como as outras', () => {
    const r = conferirPracas({ ...comElas, pracas: comElas.pracas.map((p) => (p.sigla === 'FILMES' ? { ...p, entrada: 'lVelha' } : p)) }, antes, QUADRO);
    expect(r.ok).toBe(false);
    expect(r.itens.find((i) => i.titulo === 'FILMES: entrada')).toMatchObject({ tipo: 'erro' });
  });
});
