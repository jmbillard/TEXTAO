// @vitest-environment node
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { atracaoPelaClaquete, criarAtracaoDaProducao } from '../servidor/atracao-da-producao.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes } from '../servidor/producoes.mjs';
import { atracaoPelaEstrutura } from '../src/modelo/estruturaDaClaquete';
import { PRACAS_DE_FABRICA } from '../src/modelo/pracas';

/* #648: a atração da Produção, em todas as saídas do módulo das Produções. A regra de antes de ela ter um módulo só fica
   copiada aqui como referência, com as quatro fontes (a escolhida no card, a do Roteiro, a da claquete e o título do
   filme) cruzadas em milhares de Produções. Quem trocar a ordem de duas fontes vê este teste falhar. */

const PROGRAMAS = [
  { nome: 'Novela Inventada', chaves: ['NOVELA INV', 'NINV'] },
  { nome: 'Sessão Inventada', chaves: ['SESSAO INVENTADA', 'S.INV'] },
  { nome: 'Jogo de Mentira', chaves: ['JOGO'] },
  { nome: 'Festa Inventada', chaves: ['FESTA'] },
  { nome: 'Festa de Faz de Conta', chaves: ['FESTA'] },
  { nome: 'O Farol (2019)', chaves: ['FAROL'] },
];
const ESCOLHIDAS = [null, '', 'Escolhida Inventada', ' Com Espaço '];
const METAS = [null, '{}', '{"programa":"Do Roteiro","redator":"Rui Inventado"}', '{"programa":"  Com Folga  "}', '{"programa":"   "}', 'null', '{ilegível'];
const FILMES = [null, '', ' O Farol (2019) ', 'Filme Inventado (2001)', 'Sessão Inventada'];
const CLAQUETES = [
  '',
  'NOVELA INV 5/12',
  'RIO NOVELA INV 5/12',
  'S.INV 5/12',
  'SESSAO INVENTADA 5/12 - O FAROL',
  'SESSAO DESCONHECIDA 5/12 - O FAROL',
  'FILME DA TARDE 5/12',
  'FESTA 5/12',
  'COISA NENHUMA (NOVELA INV) 5/12',
  'CHAMADA JOGO DE MENTIRA 5/12 SP',
  'FAROL 5/12',
];

type Linha = { id: string; claquete: string; etapa: string; arquivada: boolean; escolhida: string | null; meta: string | null; filme: string | null };

/* ---------- a regra antiga, copiada ---------- */

const pelaClaquete = (claquete: string) => atracaoPelaEstrutura(claquete, PROGRAMAS as never, PRACAS_DE_FABRICA).naCabeca[0] ?? '';
const SESSAO_ANTES_DO_FILME = /\S\s+\d{1,2}\/\d{1,2}\s+-\s+\S/;
function programaDe(l: Linha) {
  try {
    return String(JSON.parse(l.meta ?? 'null')?.programa ?? '').trim();
  } catch {
    return '';
  }
}
const naTelaAntiga = (l: Linha) => l.escolhida ?? (programaDe(l) || pelaClaquete(l.claquete) || (SESSAO_ANTES_DO_FILME.test(l.claquete) ? '' : (l.filme ?? '').trim()));
const doFilmeAntiga = (l: Linha) => l.escolhida === null && !programaDe(l) && !pelaClaquete(l.claquete) && !!naTelaAntiga(l);
const doPadeiroAntiga = (l: Linha) => l.escolhida ?? (programaDe(l) || (l.filme ?? '').trim() || pelaClaquete(l.claquete));
const contadaAntiga = (l: Linha) => programaDe(l) || pelaClaquete(l.claquete);
const vemDeAntiga = (l: Linha, ehDela: (n: unknown) => boolean) => (l.escolhida !== null ? 'escolhida' : programaDe(l) ? 'roteiro' : ehDela(l.filme) ? 'filme' : 'claquete');

/* ---------- as Produções inventadas ---------- */

const EM = new Date(Date.now() - 86_400_000).toISOString();
const DESDE = new Date(Date.now() - 30 * 86_400_000).toISOString();
const linhas: Linha[] = [];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let producoes: any;
const daClaquete = (claquete: string) => atracaoPelaClaquete(claquete, PROGRAMAS, PRACAS_DE_FABRICA);

beforeAll(() => {
  const db = abrirBanco(':memory:');
  producoes = criarProducoes(db, { atracao: criarAtracaoDaProducao({ programas: () => PROGRAMAS, pracas: () => PRACAS_DE_FABRICA }) });
  const roteiro = db.prepare("INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, criado_em, atualizado_em) VALUES (?, 'a@exemplo.com', 'A', ?, '{}', ?, ?)");
  const producao = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, atracao, filme_titulo, roteiro_id, arquivada, prazo_em, entrada_em, entrega_em, criada_em, atualizada_em) VALUES (?, ?, 'SP', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
  // com o prazo definido, nenhuma leitura calcula o prazo sugerido
  db.exec('BEGIN');
  const ETAPAS = ['entrada', 'produzindo', 'entregue'];
  for (const escolhida of ESCOLHIDAS)
    for (const meta of METAS)
      for (const filme of FILMES)
        for (const claquete of CLAQUETES)
          for (const n of [0, 1]) {
            const id = `p${linhas.length}`;
            const etapa = ETAPAS[linhas.length % 3];
            const arquivada = n === 1 && linhas.length % 7 === 0;
            if (meta !== null) roteiro.run(`r-${id}`, meta, EM, EM);
            producao.run(id, claquete, etapa, escolhida, filme, meta === null ? null : `r-${id}`, arquivada ? 1 : 0, EM, EM, etapa === 'entregue' ? EM : null, EM, EM);
            linhas.push({ id, claquete, etapa, arquivada, escolhida, meta, filme });
          }
  db.exec('COMMIT');
});

/** A atração de cada Produção que a saída trouxe, pelo id, e a que a regra antiga dá para as mesmas. */
const lidas = (saida: Record<string, unknown>[], campo = 'atracao', id = 'id') => Object.fromEntries(saida.map((c) => [c[id], c[campo] ?? '']));
const esperadas = (quais: (l: Linha) => boolean, regra: (l: Linha) => unknown) => Object.fromEntries(linhas.filter(quais).map((l) => [l.id, regra(l)]));
const naoArquivada = (l: Linha) => !l.arquivada;
const confereNaTela = (saida: Record<string, unknown>[], quais = naoArquivada) => {
  expect(lidas(saida)).toEqual(esperadas(quais, naTelaAntiga));
  expect(lidas(saida, 'atracaoDoFilme')).toEqual(esperadas(quais, (l) => doFilmeAntiga(l) || ''));
};

describe('a atração da Produção é a da regra antiga em todas as saídas', () => {
  it('são milhares de Produções, e cada fonte decide dezenas delas', () => {
    expect(linhas.length).toBeGreaterThan(3000);
    const doFilme = linhas.filter(doFilmeAntiga).length;
    const daClaqueteSo = linhas.filter((l) => l.escolhida === null && !programaDe(l) && pelaClaquete(l.claquete)).length;
    expect(Math.min(doFilme, daClaqueteSo)).toBeGreaterThan(50);
  });

  it('a tela de Produções, uma só, várias e o pedido avulso', () => {
    confereNaTela(producoes.naTela(DESDE, daClaquete));
    const ids = linhas.map((l) => l.id);
    confereNaTela(ids.map((id) => producoes.umaNaTela(id, daClaquete)).filter(Boolean));
    confereNaTela([...producoes.variasNaTela(ids, daClaquete).values()]);
    confereNaTela(producoes.paraOPedido(DESDE, EM.slice(0, 10), daClaquete));
  });

  it('a página da campanha, também a arquivada', () => {
    confereNaTela(linhas.map((l) => producoes.daCampanha(l.id, daClaquete)), () => true);
  });

  it('a Agenda da Fila', () => {
    const { cards } = producoes.naAgenda({ de: '2000-01-01', ate: '2999-12-31', criterio: 'entrada', atracaoDaClaquete: daClaquete });
    confereNaTela(cards.map((c: { andamento: { card: Record<string, unknown> } }) => c.andamento.card));
  });

  it('a busca acha pela atração e a mostra', () => {
    for (const termo of ['novela inventada', 'farol', 'escolhida', 'do roteiro', 'filme inventado']) {
      const palavras = termo.split(' ');
      const bate = (l: Linha) => {
        const texto = [l.claquete, naTelaAntiga(l), l.meta?.includes('Rui') ? 'Rui Inventado' : ''].join(' ').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/);
        return !l.arquivada && palavras.every((p) => texto.some((t) => t.startsWith(p)));
      };
      const { cards, total } = producoes.naBusca(termo, { porPagina: 10_000, atracaoDaClaquete: daClaquete });
      expect(total, termo).toBeGreaterThan(0);
      confereNaTela(cards, bate);
    }
  });

  it('a Pauta', () => {
    confereNaTela(producoes.naPauta(DESDE, daClaquete), () => true);
  });

  it('quem não diz de onde ler a claquete recebe a mesma atração: a Pauta repartida, a pedida pelo id e a campanha', () => {
    confereNaTela(producoes.naPauta(DESDE), () => true);
    confereNaTela(producoes.naPautaRepartida(DESDE), () => true);
    confereNaTela(producoes.naPautaPorId(linhas.map((l) => l.id)), () => true);
    confereNaTela(linhas.map((l) => producoes.daCampanha(l.id)), () => true);
    confereNaTela(producoes.naTela(DESDE));
  });

  it('as Pendências, com a escolhida à parte', () => {
    const lista = producoes.dasPendencias(DESDE, daClaquete);
    expect(lidas(lista)).toEqual(esperadas(naoArquivada, naTelaAntiga));
    expect(Object.fromEntries(lista.map((p: Record<string, unknown>) => [p.id, p.escolhida]))).toEqual(esperadas(naoArquivada, (l) => l.escolhida));
    expect(lidas(linhas.map((l) => producoes.umaDasPendencias(l.id, daClaquete)))).toEqual(esperadas(() => true, naTelaAntiga));
  });

  it('a lista do Padeiro e o índice do buscar, na ordem do Padeiro', () => {
    expect(lidas(producoes.paraOPadeiro(daClaquete), 'atr', 'producao')).toEqual(esperadas((l) => !l.arquivada && l.etapa !== 'entregue', doPadeiroAntiga));
    expect(lidas(producoes.noIndice(DESDE, daClaquete), 'atr', 'producao')).toEqual(esperadas(() => true, doPadeiroAntiga));
  });

  it('quem mostra a atração e de onde o nome vem (renomear, juntar e separar)', () => {
    for (const nome of ['Sessão Inventada', 'O Farol (2019)', 'Do Roteiro', 'Escolhida Inventada', 'Novela Inventada']) {
      const ehDela = (n: unknown) => String(n ?? '').trim() === nome;
      const achadas = producoes.comAAtracao(ehDela, daClaquete);
      expect(achadas.length, nome).toBeGreaterThan(0);
      expect(Object.fromEntries(achadas.map((c: Record<string, unknown>) => [c.id, [c.nome, c.vemDe]]))).toEqual(esperadas((l) => ehDela(naTelaAntiga(l)), (l) => [naTelaAntiga(l), vemDeAntiga(l, ehDela)]));
    }
  });

  it('a contagem da Correção de grafia', () => {
    const conta: Record<string, number> = {};
    for (const nome of linhas.map(contadaAntiga).filter(Boolean)) conta[nome] = (conta[nome] ?? 0) + 1;
    expect(producoes.porAtracao(daClaquete)).toEqual(conta);
  });
});

describe('a leitura da atração com o cadastro de agora', () => {
  afterEach(() => vi.restoreAllMocks());
  const lista = () => structuredClone(PROGRAMAS);
  const montada = () => {
    const agora = { programas: lista, pracas: PRACAS_DE_FABRICA };
    return { agora, atracao: criarAtracaoDaProducao({ programas: () => agora.programas(), pracas: () => agora.pracas }) };
  };

  it('com o mesmo conteúdo, a leitura é a mesma: a claquete já lida não é interpretada de novo', () => {
    const { atracao } = montada();
    expect(atracao.comoAgora()).toBe(atracao.comoAgora());
  });

  it('o cadastro mudado aparece na leitura seguinte, e a de antes continua como era', () => {
    const { agora, atracao } = montada();
    const antes = atracao.comoAgora();
    expect(antes.daClaquete('NOVELA INV 5/12')).toBe('Novela Inventada');
    agora.programas = () => [{ nome: 'Novela de Nome Novo', chaves: ['NOVELA INV'] }];
    expect(atracao.comoAgora().daClaquete('NOVELA INV 5/12')).toBe('Novela de Nome Novo');
    expect(antes.daClaquete('NOVELA INV 5/12')).toBe('Novela Inventada');
    expect(antes.daClaquete('RIO NOVELA INV 6/12')).toBe('Novela Inventada');
  });

  it('as praças trocadas na Configuração valem na leitura seguinte', () => {
    const { agora, atracao } = montada();
    expect(atracao.comoAgora().daClaquete('Vila Nova Novela Inv 5/12')).toBe('');
    agora.pracas = [...PRACAS_DE_FABRICA, { ...PRACAS_DE_FABRICA[3], sigla: 'VN', nome: 'Vila Nova', regra: { onde: 'comeco', palavras: ['VILA NOVA'] } }];
    expect(atracao.comoAgora().daClaquete('Vila Nova Novela Inv 5/12')).toBe('Novela Inventada');
  });

  it('com o cadastro fora do ar vale a última lista boa, com um aviso só; sem nenhuma, a claquete não acha', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { agora, atracao } = montada();
    agora.programas = () => {
      throw new Error('fora do ar');
    };
    expect(atracao.comoAgora().da({ atracao: null, claquete: 'NOVELA INV 5/12', filme_titulo: 'O Farol (2019)' })).toEqual({ nome: 'O Farol (2019)', vemDe: 'filme' });
    agora.programas = lista;
    atracao.comoAgora();
    agora.programas = () => {
      throw new Error('fora do ar');
    };
    expect([atracao.comoAgora(), atracao.comoAgora()].map((l) => l.daClaquete('NOVELA INV 5/12'))).toEqual(['Novela Inventada', 'Novela Inventada']);
    expect(aviso).toHaveBeenCalledTimes(2);
  });

  it('sem as duas funções, para na partida', () => {
    expect(() => criarAtracaoDaProducao()).toThrow(TypeError);
    expect(() => criarAtracaoDaProducao({ programas: lista })).toThrow(TypeError);
  });
});

describe('a Pauta repartida segue o cadastro', () => {
  it('é a mesma lista enquanto nada muda, e outra com a atração nova depois de o cadastro mudar', () => {
    const db = abrirBanco(':memory:');
    let programas = [{ nome: 'Novela Inventada', chaves: ['NINV'] }];
    const p = criarProducoes(db, { atracao: criarAtracaoDaProducao({ programas: () => programas, pracas: () => PRACAS_DE_FABRICA }) });
    p.guardarPelaVersao(() => 1);
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, entrada_em, criada_em, atualizada_em) VALUES ('p', 'NINV 5/12', 'SP', 'entrada', ?, ?, ?)").run(EM, EM, EM);
    const antes = p.naPautaRepartida(DESDE);
    expect([antes[0].atracao, p.naPautaRepartida(DESDE) === antes]).toEqual(['Novela Inventada', true]);
    programas = [{ nome: 'Novela de Nome Novo', chaves: ['NINV'] }];
    expect(p.naPautaRepartida(DESDE)[0].atracao).toBe('Novela de Nome Novo');
  });
});
