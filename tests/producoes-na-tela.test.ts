import { describe, expect, it } from 'vitest';
import { CHAVE_DOS_TAMANHOS_POR_PRACA, tamanhosDasPracasDe, tamanhosDaPraca, girarNaPraca, recusaDosTamanhosPorPraca, LARGURA_DO_TAMANHO, larguraDasColunas, larguraDaPraca, CHAVE_DAS_COMPACTAS, CHAVE_DOS_TAMANHOS, PRACAS_ABERTAS_NO_CELULAR, TAMANHOS_DE_INICIO, girarOTamanho, proximoTamanho, recusaDasCompactas, recusaDosTamanhos, tamanhosDe, CHAVE_DO_FILTRO, COLUNAS_DO_BLOCO, blocoVazio, chaveDoDia, diaRecolhido, diasDaColuna, diasDe, lembrarODia, naFrente, naOrdemDaPilha, ordemComAsAbertas, recusaDosDias, abertasComOsMeus, abertasNoComeco, quantasCabem, abrirAPraca, diasDoEntregue, filtroDe, moverAPraca, naOrdem, nomeDoFiltro, ordemDe, recusaDoFiltro, soDaCampanha, type CardDaProducao } from '../src/modelo/producoesPorPraca.ts';

/* A tela de produções (#159): as praças abertas (#412: todas no computador; no celular, no máximo 3), a ordem das praças
   arrumada arrastando, as colunas compactas e o Entregue com as divisórias por dia. A regra é pura; a tela só desenha. */

const M = PRACAS_ABERTAS_NO_CELULAR;

describe('as praças abertas (#412: todas no computador; no celular, no máximo 3)', () => {
  it('#412: ao abrir a tela no computador, todas as não recolhidas, na ordem da tela, sem limite', () => {
    expect(abertasNoComeco(['G5', 'RJ', 'SP', 'INTER'], [])).toEqual(['G5', 'RJ', 'SP', 'INTER']);
    expect(abertasNoComeco(['G5', 'RJ', 'SP', 'INTER'], ['RJ'])).toEqual(['G5', 'SP', 'INTER']);
    // mesmo sem lugar para todas: a área rola para o lado, como no Trello
    expect(abertasNoComeco(['G5', 'RJ', 'SP', 'INTER', 'BH', 'DF'], ['RJ'], 2)).toEqual(['G5', 'SP', 'INTER', 'BH', 'DF']);
  });

  it('#419: os Filmes e os VTs (as praças sem opção no Trello) abrem junto com as praças, mesmo sem lugar sobrando', () => {
    const pracas = ['G5', 'FILMES', 'VTS', 'RJ', 'SP'];
    const semOpcao = ['FILMES', 'VTS'];
    expect(abertasNoComeco(pracas, [], 2, semOpcao)).toEqual(pracas);
    // continuam recolhíveis como qualquer bloco: a recolhida fica de fora
    expect(abertasNoComeco(pracas, ['VTS'], 2, semOpcao)).toEqual(['G5', 'FILMES', 'RJ', 'SP']);
    // no celular, até 3: as praças primeiro, e os Filmes e os VTs no lugar que sobra
    expect(abertasNoComeco(pracas, [], M, semOpcao, M)).toEqual(['G5', 'RJ', 'SP']);
    expect(abertasNoComeco(pracas, ['RJ'], M, semOpcao, M)).toEqual(['G5', 'FILMES', 'SP']);
    // com "meus cards" sem card da pessoa em nenhuma, as de sempre: os Filmes e os VTs também
    const bloco = (praca: string) => ({ praca, nome: praca, semOpcao: semOpcao.includes(praca) || undefined, colunas: { entrada: [], produzindo: [], entregue: [] } });
    expect(abertasComOsMeus(pracas.map(bloco), [], 2)).toEqual(pracas);
  });

  it('no celular, como antes: as não recolhidas, na ordem da tela, até 3', () => {
    expect(abertasNoComeco(['G5', 'RJ', 'SP', 'INTER'], [], M, [], M)).toEqual(['G5', 'RJ', 'SP']);
    expect(abertasNoComeco(['G5', 'RJ', 'SP', 'INTER'], ['RJ'], M, [], M)).toEqual(['G5', 'SP', 'INTER']);
    expect(abertasNoComeco(['G5', 'RJ', 'SP', 'INTER'], ['G5', 'RJ', 'SP', 'INTER'], M, [], M)).toEqual(['G5', 'RJ', 'SP']);
  });

  it('#210: com lugar sobrando, as recolhidas também abrem, até o que couber (nunca tudo fechado)', () => {
    expect(abertasNoComeco(['G5', 'RJ'], ['G5', 'RJ'], 3)).toEqual(['G5', 'RJ']);
    // com lugar para 2: as não recolhidas primeiro, e a ordem da tela
    expect(abertasNoComeco(['G5', 'RJ', 'SP', 'INTER'], ['G5', 'RJ', 'SP'], 2)).toEqual(['G5', 'INTER']);
    // sem lugar nem para uma, uma abre assim mesmo (a área rola para o lado)
    expect(abertasNoComeco(['G5', 'RJ'], ['G5', 'RJ'], 0)).toEqual(['G5']);
    expect(abertasNoComeco([], [], 3)).toEqual([]);
  });

  it('#266: com "meus cards", abrem só as praças em que a pessoa tem card (no celular, até 3)', () => {
    const card = { id: 'x' } as CardDaProducao;
    const bloco = (praca: string, n: number) => ({ praca, nome: praca, colunas: { entrada: [], produzindo: Array.from({ length: n }, () => card), entregue: [] } });
    // o SP recolhido pela pessoa, mas é lá que está o card dela: abre o SP e fecha as vazias
    expect(abertasComOsMeus([bloco('G5', 0), bloco('RJ', 0), bloco('SP', 1), bloco('INTER', 0)], ['SP'], 2)).toEqual(['SP']);
    expect(abertasComOsMeus([bloco('G5', 1), bloco('RJ', 0), bloco('SP', 2)], ['G5', 'SP'], 3)).toEqual(['G5', 'SP']);
    // #412: mais praças com card do que cabem: todas, na ordem da tela; no celular, as primeiras 3
    const quatro = [bloco('G5', 1), bloco('RJ', 1), bloco('SP', 1), bloco('INTER', 1)];
    expect(abertasComOsMeus(quatro, [], 2)).toEqual(['G5', 'RJ', 'SP', 'INTER']);
    expect(abertasComOsMeus(quatro, [], M, M)).toEqual(['G5', 'RJ', 'SP']);
    // nenhum card dela: as de sempre
    expect(abertasComOsMeus([bloco('G5', 0), bloco('RJ', 0), bloco('SP', 0)], ['G5'], 2)).toEqual(['RJ', 'SP']);
  });

  it('#210: quantas praças abertas cabem na largura, com as outras fechadas ao lado', () => {
    const medidas = { aberta: 420, fechada: 64, vao: 12 };
    // 1392 px: 3 abertas e 1 fechada (3·420 + 64 + 3·12 = 1360)
    expect(quantasCabem(1392, 4, medidas)).toBe(3);
    // 1060 px: 2 abertas e 2 fechadas (840 + 128 + 36 = 1004); 3 não (1360)
    expect(quantasCabem(1060, 4, medidas)).toBe(2);
    expect(quantasCabem(1872, 4, medidas)).toBe(4);
    expect(quantasCabem(300, 4, medidas)).toBe(0);
    expect(quantasCabem(1000, 0, medidas)).toBe(0);
    // #284: as fechadas ficam numa coluna só, à esquerda: com seis praças, cabem três abertas (1260 + 24 + 64 + 12)
    expect(quantasCabem(1392, 6, medidas)).toBe(3);
  });

  it('#412: no computador, abrir mais uma não fecha nenhuma; no celular, abrir a quarta fecha a aberta há mais tempo', () => {
    expect(abrirAPraca(['G5', 'RJ', 'SP'], 'INTER')).toEqual(['G5', 'RJ', 'SP', 'INTER']);
    expect(abrirAPraca(['G5', 'RJ', 'SP', 'INTER', 'BH'], 'DF')).toEqual(['G5', 'RJ', 'SP', 'INTER', 'BH', 'DF']);
    expect(abrirAPraca(['G5', 'RJ', 'SP'], 'INTER', M)).toEqual(['RJ', 'SP', 'INTER']);
    expect(abrirAPraca(['G5', 'RJ'], 'SP', M)).toEqual(['G5', 'RJ', 'SP']);
    expect(abrirAPraca(['G5', 'RJ', 'SP'], 'G5', M)).toEqual(['RJ', 'SP', 'G5']);
  });
});

describe('a largura da coluna é fixa pelo tamanho dos cards dela (#454; antes, em frações, #450)', () => {
  const todas = (t: 'compacto' | 'medio' | 'completo') => ({ entrada: t, produzindo: t, entregue: t }) as const;
  const larguraDe = (k: 'entrada' | 'produzindo' | 'entregue', t: 'compacto' | 'medio' | 'completo') => larguraDasColunas([], { ...TAMANHOS_DE_INICIO, [k]: t }).split(' ')[COLUNAS_DO_BLOCO.indexOf(k)];

  it('de início: a Entrada no médio, a Produzindo no completo e a Entregue no compacto, em larguras fixas', () => {
    expect(larguraDasColunas([], TAMANHOS_DE_INICIO)).toBe('var(--coluna-media) var(--coluna-completa) var(--coluna-compacta)');
    expect(larguraDaPraca([], TAMANHOS_DE_INICIO)).toBe('calc(var(--coluna-media) + var(--coluna-completa) + var(--coluna-compacta) + var(--bloco-por-dentro))');
  });
  it('em qualquer coluna: a largura é a do tamanho, a mesma nas três', () => {
    for (const k of COLUNAS_DO_BLOCO) {
      expect(larguraDe(k, 'completo')).toBe('var(--coluna-completa)');
      expect(larguraDe(k, 'medio')).toBe('var(--coluna-media)');
      expect(larguraDe(k, 'compacto')).toBe('var(--coluna-compacta)');
    }
    expect(Object.keys(LARGURA_DO_TAMANHO)).toEqual(['compacto', 'medio', 'completo']);
  });
  it('sem fração: nada de fr nas larguras, a praça não estica nem encolhe com a vizinha', () => {
    for (const t of ['compacto', 'medio', 'completo'] as const) {
      expect(larguraDasColunas([], todas(t))).not.toMatch(/fr|minmax/);
      expect(larguraDaPraca([], todas(t))).not.toMatch(/fr|minmax/);
    }
  });
  it('a coluna sem cards fica fina, qualquer que seja o tamanho', () => {
    expect(larguraDasColunas(['entrada'], todas('completo'))).toBe('var(--coluna-fina) var(--coluna-completa) var(--coluna-completa)');
  });
  it('a largura da praça é a soma das colunas dela (as finas contam como finas) e as margens', () => {
    expect(larguraDaPraca([], todas('completo'))).toBe('calc(var(--coluna-completa) + var(--coluna-completa) + var(--coluna-completa) + var(--bloco-por-dentro))');
    expect(larguraDaPraca(['entregue'], todas('compacto'))).toBe('calc(var(--coluna-compacta) + var(--coluna-compacta) + var(--coluna-fina) + var(--bloco-por-dentro))');
  });
});

describe('os três tamanhos de card de cada coluna (#440; antes, grande e compacta, #412)', () => {
  it('sem escolha, a Entrada no médio, a Produzindo no completo e a Entregue no compacto', () => {
    const deInicio = { entrada: 'medio', produzindo: 'completo', entregue: 'compacto' };
    expect(TAMANHOS_DE_INICIO).toEqual(deInicio);
    expect(tamanhosDe(undefined)).toEqual(deInicio);
    expect(tamanhosDe({})).toEqual(deInicio);
  });

  it('a escolha lembrada vale; a coluna que ela não diz fica no tamanho de início', () => {
    expect(tamanhosDe({ [CHAVE_DOS_TAMANHOS]: { entrada: 'completo', produzindo: 'compacto', entregue: 'medio' } })).toEqual({ entrada: 'completo', produzindo: 'compacto', entregue: 'medio' });
    expect(tamanhosDe({ [CHAVE_DOS_TAMANHOS]: { entregue: 'completo' } })).toEqual({ entrada: 'medio', produzindo: 'completo', entregue: 'completo' });
    // a lembrada que não vale conta como nenhuma escolha
    expect(tamanhosDe({ [CHAVE_DOS_TAMANHOS]: { entrada: 'grande' } })).toEqual(TAMANHOS_DE_INICIO);
    expect(tamanhosDe({ [CHAVE_DOS_TAMANHOS]: 'medio' })).toEqual(TAMANHOS_DE_INICIO);
  });

  it('a escolha antiga (as colunas compactas do #412) vira os tamanhos: a compacta no compacto, a grande como era', () => {
    // a grande da Entrada era o card sem a lista (o médio); a da Produzindo, com a lista (o completo); a da Entregue, o
    // card inteiro sem a lista (o médio)
    expect(tamanhosDe({ [CHAVE_DAS_COMPACTAS]: [] })).toEqual({ entrada: 'medio', produzindo: 'completo', entregue: 'medio' });
    expect(tamanhosDe({ [CHAVE_DAS_COMPACTAS]: ['entrada', 'entregue'] })).toEqual({ entrada: 'compacto', produzindo: 'completo', entregue: 'compacto' });
    expect(tamanhosDe({ [CHAVE_DAS_COMPACTAS]: ['produzindo'] })).toEqual({ entrada: 'medio', produzindo: 'compacto', entregue: 'medio' });
    // a antiga que não vale conta como nenhuma; a nova, quando existe, vence a antiga
    expect(tamanhosDe({ [CHAVE_DAS_COMPACTAS]: ['saida'] })).toEqual(TAMANHOS_DE_INICIO);
    expect(tamanhosDe({ [CHAVE_DAS_COMPACTAS]: ['entrada'], [CHAVE_DOS_TAMANHOS]: { entrada: 'completo' } })).toEqual({ entrada: 'completo', produzindo: 'completo', entregue: 'compacto' });
  });

  it('o botão da coluna gira compacto → médio → completo → compacto, só naquela coluna', () => {
    expect(proximoTamanho('compacto')).toBe('medio');
    expect(proximoTamanho('medio')).toBe('completo');
    expect(proximoTamanho('completo')).toBe('compacto');
    expect(girarOTamanho(TAMANHOS_DE_INICIO, 'entrada')).toEqual({ entrada: 'completo', produzindo: 'completo', entregue: 'compacto' });
    expect(girarOTamanho(TAMANHOS_DE_INICIO, 'produzindo')).toEqual({ entrada: 'medio', produzindo: 'compacto', entregue: 'compacto' });
    expect(girarOTamanho(TAMANHOS_DE_INICIO, 'entregue')).toEqual({ entrada: 'medio', produzindo: 'completo', entregue: 'medio' });
  });

  it('a recusa: só os tamanhos das colunas', () => {
    expect(recusaDosTamanhos({})).toBe('');
    expect(recusaDosTamanhos({ ...TAMANHOS_DE_INICIO })).toBe('');
    expect(recusaDosTamanhos({ entregue: 'completo' })).toBe('');
    for (const ruim of [null, 'medio', [], ['medio'], { saida: 'medio' }, { entrada: 'grande' }, { entrada: 1 }]) expect(recusaDosTamanhos(ruim)).not.toBe('');
  });

  it('a recusa antiga continua (a aba aberta antes da troca ainda manda a lista das compactas)', () => {
    expect(recusaDasCompactas([])).toBe('');
    expect(recusaDasCompactas([...COLUNAS_DO_BLOCO])).toBe('');
    for (const ruim of [null, 'entregue', ['saida'], ['entregue', 'entregue'], [1]]) expect(recusaDasCompactas(ruim)).not.toBe('');
  });
});

describe('o tamanho dos cards é por praça (#457; antes, o mesmo em todas, #440)', () => {
  const GLOBAL = { entrada: 'compacto', produzindo: 'medio', entregue: 'completo' } as const;

  it('sem escolha da praça, ela começa no tamanho guardado de antes (o global); sem ele, nos de início', () => {
    const t = tamanhosDasPracasDe({ [CHAVE_DOS_TAMANHOS]: GLOBAL });
    expect(tamanhosDaPraca(t, 'G5')).toEqual(GLOBAL);
    expect(tamanhosDaPraca(t, 'SP')).toEqual(GLOBAL);
    expect(tamanhosDaPraca(tamanhosDasPracasDe({}), 'RJ')).toEqual({ entrada: 'medio', produzindo: 'completo', entregue: 'compacto' });
    // a escolha antiga das compactas (#412) também vira o tamanho inicial de todas
    expect(tamanhosDaPraca(tamanhosDasPracasDe({ [CHAVE_DAS_COMPACTAS]: ['produzindo'] }), 'SP')).toEqual({ entrada: 'medio', produzindo: 'compacto', entregue: 'medio' });
  });

  it('a escolha de uma praça vale só nela; a coluna que ela não diz fica no inicial', () => {
    const t = tamanhosDasPracasDe({ [CHAVE_DOS_TAMANHOS]: GLOBAL, [CHAVE_DOS_TAMANHOS_POR_PRACA]: { SP: { entrada: 'completo' }, RJ: { entrada: 'medio', produzindo: 'compacto', entregue: 'medio' } } });
    expect(tamanhosDaPraca(t, 'SP')).toEqual({ entrada: 'completo', produzindo: 'medio', entregue: 'completo' });
    expect(tamanhosDaPraca(t, 'RJ')).toEqual({ entrada: 'medio', produzindo: 'compacto', entregue: 'medio' });
    expect(tamanhosDaPraca(t, 'G5')).toEqual(GLOBAL);
  });

  it('a lembrada que não vale conta como nenhuma escolha por praça', () => {
    for (const ruim of ['SP', [], { SP: { entrada: 'grande' } }, { SP: 'medio' }]) expect(tamanhosDaPraca(tamanhosDasPracasDe({ [CHAVE_DOS_TAMANHOS]: GLOBAL, [CHAVE_DOS_TAMANHOS_POR_PRACA]: ruim }), 'SP')).toEqual(GLOBAL);
  });

  it('girar a coluna de uma praça muda só aquela coluna daquela praça', () => {
    const t = tamanhosDasPracasDe({ [CHAVE_DOS_TAMANHOS]: GLOBAL });
    const n = girarNaPraca(t, 'SP', 'entrada');
    expect(tamanhosDaPraca(n, 'SP')).toEqual({ entrada: 'medio', produzindo: 'medio', entregue: 'completo' });
    expect(tamanhosDaPraca(n, 'G5')).toEqual(GLOBAL);
    expect(tamanhosDaPraca(n, 'RJ')).toEqual(GLOBAL);
    // o que se guarda: só as praças escolhidas, cada uma com as três colunas
    expect(n.pracas).toEqual({ SP: { entrada: 'medio', produzindo: 'medio', entregue: 'completo' } });
    expect(tamanhosDaPraca(girarNaPraca(n, 'SP', 'entrada'), 'SP').entrada).toBe('completo');
  });

  it('a recusa: o mapa das praças, cada uma com os tamanhos das colunas', () => {
    expect(recusaDosTamanhosPorPraca({})).toBe('');
    expect(recusaDosTamanhosPorPraca({ SP: { entrada: 'medio' }, '': { ...TAMANHOS_DE_INICIO } })).toBe('');
    for (const ruim of [null, 'SP', [], { SP: 'medio' }, { SP: { saida: 'medio' } }, { SP: { entrada: 'grande' } }, { ['X'.repeat(41)]: {} }]) expect(recusaDosTamanhosPorPraca(ruim)).not.toBe('');
  });
});

describe('a ordem das praças', () => {
  const blocos = ['G5', 'RJ', 'SP', 'INTER'].map((praca) => ({ praca }));
  it('sem ordem, a da Configuração; com ela, a da pessoa, e a praça nova no fim', () => {
    expect(naOrdem(blocos, []).map((b) => b.praca)).toEqual(['G5', 'RJ', 'SP', 'INTER']);
    expect(naOrdem(blocos, ['SP', 'G5']).map((b) => b.praca)).toEqual(['SP', 'G5', 'RJ', 'INTER']);
    expect(naOrdem(blocos, ['INTER', 'XX', 'SP', 'RJ', 'G5']).map((b) => b.praca)).toEqual(['INTER', 'SP', 'RJ', 'G5']);
  });

  it('mover leva a praça para o lugar, com as outras na mesma ordem', () => {
    expect(moverAPraca(['G5', 'RJ', 'SP', 'INTER'], 'SP', 0)).toEqual(['SP', 'G5', 'RJ', 'INTER']);
    expect(moverAPraca(['G5', 'RJ', 'SP', 'INTER'], 'G5', 9)).toEqual(['RJ', 'SP', 'INTER', 'G5']);
    expect(moverAPraca(['G5', 'RJ', 'SP'], 'RJ', 1)).toEqual(['G5', 'RJ', 'SP']);
  });

  it('a ordem lembrada que não vale conta como nenhuma', () => {
    expect(ordemDe({ 'producoes.ordem': ['SP', 'RJ'] })).toEqual(['SP', 'RJ']);
    expect(ordemDe({ 'producoes.ordem': 'SP' })).toEqual([]);
    expect(ordemDe(undefined)).toEqual([]);
  });
});

/* #284: as recolhidas numa pilha à esquerda, na ordem das praças; a que abre vai para a frente das abertas; a vazia não
   abre. */
describe('a pilha das recolhidas', () => {
  const bloco = (praca: string, n = 1, semOpcao = false) => ({ praca, nome: praca, ...(semOpcao ? { semOpcao: true as const } : {}), colunas: { entrada: Array.from({ length: n }, () => ({ id: praca }) as CardDaProducao), produzindo: [], entregue: [] } });

  it('na ordem das praças, com os Filmes e os VTs no fim', () => {
    expect(naOrdemDaPilha([bloco('FILMES', 1, true), bloco('G5'), bloco('VTS', 1, true), bloco('SP')]).map((b) => b.praca)).toEqual(['G5', 'SP', 'FILMES', 'VTS']);
  });

  it('a praça sem nenhuma Produção é vazia', () => {
    expect(blocoVazio(bloco('G5', 0))).toBe(true);
    expect(blocoVazio(bloco('G5', 1))).toBe(false);
  });

  it('abrir leva a praça para a frente; o arrasto das abertas guarda a ordem inteira', () => {
    expect(naFrente(['G5', 'RJ', 'SP', 'INTER'], 'SP')).toEqual(['SP', 'G5', 'RJ', 'INTER']);
    expect(naFrente(['G5', 'RJ'], 'INTER')).toEqual(['INTER', 'G5', 'RJ']);
    expect(ordemComAsAbertas(['G5', 'RJ', 'SP', 'INTER'], ['SP', 'G5'])).toEqual(['SP', 'G5', 'RJ', 'INTER']);
  });
});

describe('as divisórias por dia em todas as colunas (#284)', () => {
  const card = (id: string, campos: Partial<CardDaProducao>): CardDaProducao => ({
    id, claquete: id, atracao: '', praca: 'SP', etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: null, entregues: 0 }, alta: false, prazo: null, semCard: false, entregaEm: null, ...campos,
  });
  const hoje = '2026-11-27';

  it('a Entrada pelo dia em que entrou, do mais novo para o mais velho (sem ele, a exibição; sem nada, hoje)', () => {
    const dias = diasDaColuna([card('a', { entradaEm: '2026-11-25T15:00:00Z' }), card('b', { entradaEm: '2026-11-27T01:00:00Z' }), card('c', { exibe: '2026-11-28' }), card('d', {})], 'entrada', hoje);
    expect(dias.map((d) => [d.dia, d.cards.map((c) => c.id)])).toEqual([
      ['2026-11-28', ['c']],
      ['2026-11-27', ['d']],
      ['2026-11-26', ['b']],
      ['2026-11-25', ['a']],
    ]);
  });

  it('a Produzindo pelo prazo e, sem prazo, pela exibição, do mais perto ao mais longe, com o sem data no fim', () => {
    const dias = diasDaColuna([card('a', { prazo: '2026-11-30T15:00:00Z' }), card('b', { exibe: '2026-11-28' }), card('c', {}), card('d', { prazo: '2026-11-26T15:00:00Z' }), card('e', { prazo: '2026-11-28T12:00:00Z', exibe: '2026-12-01' })], 'produzindo', hoje);
    expect(dias.map((d) => [d.dia, d.cards.map((c) => c.id)])).toEqual([
      ['2026-11-26', ['d']],
      ['2026-11-28', ['e', 'b']],
      ['2026-11-30', ['a']],
      [null, ['c']],
    ]);
  });

  it('o Entregue começa com os 3 dias mais novos abertos e os mais antigos recolhidos; a escolha da pessoa vale', () => {
    expect(['2026-11-27', '2026-11-26', '2026-11-25', '2026-11-24', '2026-11-21'].map((d) => diaRecolhido('SP', 'entregue', d, hoje, {}))).toEqual([false, false, false, true, true]);
    expect(diaRecolhido('SP', 'entrada', '2026-11-20', hoje, {})).toBe(false);
    expect(diaRecolhido('SP', 'produzindo', null, hoje, {})).toBe(false);
    const lembrados = { [chaveDoDia('SP', 'entregue', '2026-11-24')]: false, [chaveDoDia('SP', 'produzindo', null)]: true };
    expect(diaRecolhido('SP', 'entregue', '2026-11-24', hoje, lembrados)).toBe(false);
    expect(diaRecolhido('SP', 'produzindo', null, hoje, lembrados)).toBe(true);
    expect(diaRecolhido('RJ', 'produzindo', null, hoje, lembrados)).toBe(false);
  });

  it('lembrar guarda só o que difere do começo e esquece os dias que já saíram da tela', () => {
    expect(lembrarODia({}, 'SP', 'entrada', '2026-11-27', true, hoje)).toEqual({ 'SP/entrada/2026-11-27': true });
    expect(lembrarODia({ 'SP/entrada/2026-11-27': true }, 'SP', 'entrada', '2026-11-27', false, hoje)).toEqual({});
    expect(lembrarODia({}, 'SP', 'entregue', '2026-11-22', false, hoje)).toEqual({ 'SP/entregue/2026-11-22': false });
    expect(lembrarODia({ 'SP/entrada/2026-10-01': true, 'G5/produzindo/sem-data': true }, 'RJ', 'entrada', hoje, true, hoje)).toEqual({ 'G5/produzindo/sem-data': true, 'RJ/entrada/2026-11-27': true });
  });

  it('o lembrado que não vale conta como nenhum', () => {
    expect(diasDe({ 'producoes.dias': { 'SP/entrada/2026-11-27': true } })).toEqual({ 'SP/entrada/2026-11-27': true });
    expect(diasDe({ 'producoes.dias': ['SP'] })).toEqual({});
    expect(diasDe({ 'producoes.dias': { x: 'sim' } })).toEqual({});
    expect(diasDe(undefined)).toEqual({});
    expect(recusaDosDias({})).toBe('');
    expect(recusaDosDias(null)).not.toBe('');
  });
});

describe('o Entregue com as divisórias por dia', () => {
  const card = (id: string, entregaEm: string | null, prazo: string | null = null): CardDaProducao => ({
    id, claquete: id, atracao: '', praca: 'SP', etapa: 'entregue', marcador: '', designers: [], artes: { aProduzir: null, entregues: 0 }, alta: false, prazo, semCard: false, entregaEm,
  });

  it('agrupa pelo dia da entrega em São Paulo, do mais novo para o mais velho; sem o instante, hoje', () => {
    const dias = diasDoEntregue(
      [
        card('a', '2026-11-25T15:00:00Z'),
        // 01h em UTC ainda é dia 26 à noite em São Paulo
        card('b', '2026-11-27T01:00:00Z'),
        card('c', null),
        card('d', '2026-11-27T14:00:00Z', '2026-11-28'),
        card('e', '2026-11-27T13:00:00Z', '2026-11-27'),
      ],
      '2026-11-27',
    );
    expect(dias.map((d) => [d.dia, d.cards.map((c) => c.id)])).toEqual([
      ['2026-11-27', ['e', 'd', 'c']],
      ['2026-11-26', ['b']],
      ['2026-11-25', ['a']],
    ]);
  });
});

/* O filtro por campanha (#179): a pessoa escolhe uma campanha e as praças de sempre mostram só as Produções dela (as
   contagens saem das colunas, então acompanham). A escolha fica lembrada por pessoa, com a chave `producoes.campanha`. */
describe('o filtro por campanha', () => {
  const card = (id: string, praca: string, etapa: CardDaProducao['etapa'], campanhas: { id: string; nome: string }[] = []): CardDaProducao => ({
    id, claquete: id, atracao: '', praca, etapa, marcador: '', designers: [], artes: { aProduzir: null, entregues: 0 }, alta: false, prazo: null, semCard: false, entregaEm: null, campanhas,
  });
  const lanc = { id: 'cp-lanc', nome: 'Lançamento' };
  const aesp = { id: 'cp-aesp', nome: 'AESP' };
  const tela = {
    entregueDias: 3,
    voce: { designer: null },
    blocos: [
      { praca: 'SP', nome: 'São Paulo', colunas: { entrada: [card('a', 'SP', 'entrada', [lanc]), card('b', 'SP', 'entrada')], produzindo: [card('c', 'SP', 'produzindo', [aesp, lanc])], entregue: [card('d', 'SP', 'entregue', [aesp])] } },
      { praca: 'RJ', nome: 'Rio', colunas: { entrada: [card('e', 'RJ', 'entrada')], produzindo: [], entregue: [] } },
    ],
  };
  const ids = (t: typeof tela) => t.blocos.map((b) => [b.praca, COLUNAS_DO_BLOCO.map((k) => b.colunas[k].map((c) => c.id))]);

  it('sem filtro, a tela como veio; com ele, só as da campanha, nas mesmas praças (também as que ficam vazias)', () => {
    expect(soDaCampanha(tela, null)).toBe(tela);
    expect(ids(soDaCampanha(tela, 'cp-lanc'))).toEqual([['SP', [['a'], ['c'], []]], ['RJ', [[], [], []]]]);
    expect(ids(soDaCampanha(tela, 'cp-aesp'))).toEqual([['SP', [[], ['c'], ['d']]], ['RJ', [[], [], []]]]);
    expect(ids(soDaCampanha(tela, 'cp-sumiu'))).toEqual([['SP', [[], [], []]], ['RJ', [[], [], []]]]);
  });

  it('o nome que vale é o das etiquetas da tela (a renomeada), e sem nenhuma, o lembrado', () => {
    expect(nomeDoFiltro({ id: 'cp-lanc', nome: 'Antigo' }, tela)).toBe('Lançamento');
    expect(nomeDoFiltro({ id: 'cp-sumiu', nome: 'Lembrado' }, tela)).toBe('Lembrado');
  });

  it('lembrado por pessoa: a campanha ou nenhuma; o que não vale conta como nenhuma', () => {
    expect(filtroDe({ [CHAVE_DO_FILTRO]: lanc })).toEqual(lanc);
    expect(filtroDe({ [CHAVE_DO_FILTRO]: null })).toBeNull();
    expect(filtroDe({ [CHAVE_DO_FILTRO]: { id: 1 } })).toBeNull();
    expect(filtroDe(undefined)).toBeNull();
    expect(recusaDoFiltro(lanc)).toBe('');
    expect(recusaDoFiltro(null)).toBe('');
    for (const ruim of ['cp-lanc', { id: '', nome: 'x' }, { id: 'x' }, { id: 'x'.repeat(65), nome: 'x' }, { id: 'x', nome: 'x'.repeat(81) }]) expect(recusaDoFiltro(ruim)).toBe('Filtro da campanha inválido: mande a campanha ({ id, nome }) ou null.');
  });
});
