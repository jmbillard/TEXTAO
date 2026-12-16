import { describe, expect, it } from 'vitest';
import { claqueteDeHoje, escolherNoTitulo, etapaPeloTitulo, marcadaDaEtapa, mesesDoCalendario, sugestoesDoTitulo, ultimoDoTitulo, type ClaqueteExistente, type ContextoDoTitulo } from '../src/modelo/claqueteDoTitulo';

/* O título da folha é a claquete (#460): o autocompletar na ordem atração → data, o "(" dos complementos, o que vem
   depois da data e o "-2". Atrações, keys e claquetes inventadas. */

const ATRACOES = [
  { nome: 'Novela das Águas', keys: ['AGUAS'], categoria: 'Novelas' },
  { nome: 'Novela do Vento', keys: ['VENTO'], categoria: 'Novelas' },
  { nome: 'Domingo Animado', keys: ['DOMANI', 'DOMINGO'], categoria: 'Programas' },
  { nome: 'Futebol da Várzea', keys: ['VARZEA'], categoria: 'Esportes' },
];

let n = 0;
const ex = (claquete: string, atracao: string, em: string, extra: Partial<ClaqueteExistente> = {}): ClaqueteExistente => ({ claquete, atracao, em: `${em}T12:00:00.000Z`, roteiro: `r${++n}`, ...extra });
const vezes = (k: number, f: (i: number) => ClaqueteExistente) => Array.from({ length: k }, (_, i) => f(i));

const ctx = (existentes: ClaqueteExistente[] = []): ContextoDoTitulo => ({ atracoes: ATRACOES, existentes, hoje: '2026-12-16' });
const nomes = (l: { nome: string }[]) => l.map((s) => s.nome);

describe('a atração, no começo do título', () => {
  it('acha pela key e pelo começo do nome, sem acento; a key inteira vem antes', () => {
    expect(nomes(sugestoesDoTitulo('vento', null, ctx()))).toEqual(['Novela do Vento']);
    expect(nomes(sugestoesDoTitulo('agu', null, ctx()))).toEqual(['Novela das Águas']);
    expect(nomes(sugestoesDoTitulo('nov', null, ctx()))).toEqual(['Novela do Vento', 'Novela das Águas']);
    expect(nomes(sugestoesDoTitulo('domingo', null, ctx()))[0]).toBe('Domingo Animado');
    expect(sugestoesDoTitulo('', null, ctx())).toEqual([]);
  });

  it('a nota é a key; a claquete recente parecida vem depois, uma por modelo (sem a data)', () => {
    const c = ctx([ex('VENTO(CENAS)14/12', 'Novela do Vento', '2026-12-14'), ex('VENTO(CENAS)10/12', 'Novela do Vento', '2026-12-10'), ex('VENTO 9/12', 'Novela do Vento', '2026-12-09')]);
    const l = sugestoesDoTitulo('vent', null, c);
    expect(l.map((s) => [s.tipo, s.nome, s.nota])).toEqual([
      ['atracao', 'Novela do Vento', 'VENTO'],
      ['claquete', 'VENTO(CENAS)14/12', 'Novela do Vento · 14/12'],
      ['claquete', 'VENTO 9/12', 'Novela do Vento · 9/12'],
    ]);
  });

  it('escolhida, o título fica com a key e a lista passa à data; a claquete recente traz a atração e o complemento, nunca a data', () => {
    const c = ctx([ex('VENTO(CENAS)14/12', 'Novela do Vento', '2026-12-14')]);
    const [atracao, claquete] = sugestoesDoTitulo('vent', null, c);
    expect(escolherNoTitulo(atracao, null, 'vent', c)).toEqual({ titulo: 'VENTO', etapa: { atracao: 'Novela do Vento', fase: 'data' } });
    expect(escolherNoTitulo(claquete, null, 'vent', c)).toEqual({ titulo: 'VENTO(CENAS)', etapa: { atracao: 'Novela do Vento', fase: 'data' } });
  });
});

describe('a data, depois da atração', () => {
  it('hoje, amanhã, o dia da exibição e "outro dia"; a data entra colada no parêntese ou depois de um espaço', () => {
    const c = { ...ctx(), exibicoes: { 'Novela do Vento': '2026-12-20' } };
    const l = sugestoesDoTitulo('VENTO', { atracao: 'Novela do Vento', fase: 'data' }, c);
    expect(l.map((s) => [s.nome, s.nota, s.titulo])).toEqual([
      ['16/12', 'hoje', 'VENTO 16/12'],
      ['17/12', 'amanhã', 'VENTO 17/12'],
      ['20/12', 'dia da exibição', 'VENTO 20/12'],
      ['outro dia', 'no calendário', 'VENTO'],
    ]);
    expect(sugestoesDoTitulo('VENTO(CENAS)', { atracao: 'Novela do Vento', fase: 'data' }, ctx())[0].titulo).toBe('VENTO(CENAS)16/12');
  });

  it('a exibição de hoje junta as notas', () => {
    const c = { ...ctx(), exibicoes: { 'Novela do Vento': '2026-12-16' } };
    expect(sugestoesDoTitulo('VENTO', { atracao: 'Novela do Vento', fase: 'data' }, c)[0].nota).toBe('hoje · dia da exibição');
  });

  it('"outro dia" abre o calendário de cinco semanas desde a segunda, com os dias que passaram fora', () => {
    const d = escolherNoTitulo({ tipo: 'outro-dia', nome: 'outro dia', nota: '', titulo: 'VENTO' }, { atracao: 'Novela do Vento', fase: 'data' }, 'VENTO', ctx());
    expect(d.etapa).toEqual({ atracao: 'Novela do Vento', fase: 'calendario' });
    const dias = sugestoesDoTitulo('VENTO', d.etapa, ctx());
    expect(dias).toHaveLength(35);
    expect(dias[0]).toMatchObject({ nome: '14', passou: true, titulo: '' });
    expect(dias[2]).toMatchObject({ nome: '16', nota: 'hoje', titulo: 'VENTO 16/12' });
    expect(dias[20].titulo).toBe('VENTO 3/1');
    // a grade passa para janeiro: o mês em cima diz os dois, e o dia 1 leva o mês
    expect(dias[18]).toMatchObject({ nome: '1/1', titulo: 'VENTO 1/1' });
    expect(mesesDoCalendario('2026-12-16')).toBe('dezembro e janeiro');
    expect(mesesDoCalendario('2026-02-02')).toBe('fevereiro e março');
    // começa no dia de depois de amanhã: hoje e amanhã já estavam na lista de antes
    expect(marcadaDaEtapa(d.etapa, dias)).toBe(4);
  });

  it('escolhida a data, sem o que vir depois, a claquete fica pronta', () => {
    const [hoje] = sugestoesDoTitulo('VENTO', { atracao: 'Novela do Vento', fase: 'data' }, ctx());
    expect(escolherNoTitulo(hoje, { atracao: 'Novela do Vento', fase: 'data' }, 'VENTO', ctx())).toEqual({ titulo: 'VENTO 16/12', etapa: null });
  });
});

describe('o "(" abre os complementos', () => {
  const daAtracao = [
    ...vezes(3, (i) => ex(`VENTO(CENAS)${i + 1}/12`, 'Novela do Vento', `2026-12-0${i + 1}`)),
    ...vezes(2, (i) => ex(`VENTO(Prólogo)${i + 5}/12`, 'Novela do Vento', `2026-12-0${i + 5}`)),
    ex('VENTO(ELENCO)8/12', 'Novela do Vento', '2026-12-08'),
    // o código das versões não é complemento
    ex('VENTO 9/12 (AH)', 'Novela do Vento', '2026-12-09'),
  ];
  const daCategoria = [...vezes(2, (i) => ex(`AGUAS(SINOPSE)${i + 1}/11`, 'Novela das Águas', `2026-11-0${i + 1}`)), ex('OUTRA(SINOPSE)3/11', 'Novela de Outra', '2026-11-03')];
  const c = { ...ctx([...daAtracao, ...daCategoria]), atracoes: [...ATRACOES, { nome: 'Novela de Outra', keys: ['OUTRA'], categoria: 'Novelas' }] };

  it('a fase muda pelo que se escreve: "(" aberto pede o complemento, fechado volta à data, a data escrita passa ao depois', () => {
    const e = { atracao: 'Novela do Vento', fase: 'data' } as const;
    expect(etapaPeloTitulo(e, 'VENTO(', ctx())).toEqual({ atracao: 'Novela do Vento', fase: 'complemento' });
    expect(etapaPeloTitulo(e, 'VENTO(CEN', ctx())).toEqual({ atracao: 'Novela do Vento', fase: 'complemento' });
    expect(etapaPeloTitulo({ ...e, fase: 'complemento' }, 'VENTO(CENAS)', ctx())).toEqual(e);
    expect(etapaPeloTitulo(e, 'VENTO 16/12', ctx())).toEqual({ atracao: 'Novela do Vento', fase: 'depois' });
    expect(etapaPeloTitulo(e, 'AGUAS', ctx())).toBeNull();
    expect(etapaPeloTitulo(null, 'VENTO(', ctx())).toBeNull();
  });

  it('os da atração do mais usado ao menos usado, os usados há pouco e os comuns da categoria', () => {
    const l = sugestoesDoTitulo('VENTO(', { atracao: 'Novela do Vento', fase: 'complemento' }, c);
    expect(l.map((s) => [s.nome, s.nota])).toEqual([
      ['(CENAS)', '3 vezes nesta atração'],
      ['(PROLOGO)', '2 vezes nesta atração'],
      ['(ELENCO)', 'usado há pouco nesta atração'],
      ['(SINOPSE)', 'comum nas novelas'],
    ]);
  });

  it('digitar filtra a lista, sem acento e pelo começo; escolhido, a lista volta para a data', () => {
    const l = sugestoesDoTitulo('VENTO(pró', { atracao: 'Novela do Vento', fase: 'complemento' }, c);
    expect(nomes(l)).toEqual(['(PROLOGO)']);
    expect(escolherNoTitulo(l[0], { atracao: 'Novela do Vento', fase: 'complemento' }, 'VENTO(pró', c)).toEqual({ titulo: 'VENTO(PROLOGO)', etapa: { atracao: 'Novela do Vento', fase: 'data' } });
  });

  it('a atração sem histórico não ganha complemento inventado (o prólogo só onde já se usou)', () => {
    expect(sugestoesDoTitulo('VARZEA(', { atracao: 'Futebol da Várzea', fase: 'complemento' }, c)).toEqual([]);
  });

  it('as grafias do mesmo complemento se juntam (#460): "PIL", "Pílulas" e "PILULA" são a pílula, com as três contas', () => {
    const l = sugestoesDoTitulo('VENTO(', { atracao: 'Novela do Vento', fase: 'complemento' }, ctx([ex('VENTO(PIL)1/12', 'Novela do Vento', '2026-12-01'), ex('VENTO(Pílulas)2/12', 'Novela do Vento', '2026-12-02'), ex('VENTO(PILULA)3/12', 'Novela do Vento', '2026-12-03')]));
    expect(l.map((s) => [s.nome, s.nota])).toEqual([['(PILULA)', '3 vezes nesta atração']]);
  });

  it('até 8', () => {
    const muitos = vezes(10, (i) => ex(`VENTO(PARTE ${String.fromCharCode(65 + i)}${String.fromCharCode(65 + i)})1/12`, 'Novela do Vento', '2026-12-01'));
    expect(sugestoesDoTitulo('VENTO(', { atracao: 'Novela do Vento', fase: 'complemento' }, ctx(muitos))).toHaveLength(8);
  });
});

describe('depois da data', () => {
  const finais = [...vezes(6, (i) => ex(`DOMANI ${i + 1}/11 REDE`, 'Domingo Animado', `2026-11-0${i + 1}`)), ...vezes(4, (i) => ex(`DOMANI ${i + 10}/11 SP`, 'Domingo Animado', `2026-11-${i + 10}`)), ...vezes(20, (i) => ex(`DOMANI ${i + 1}/10`, 'Domingo Animado', `2026-10-${String(i + 1).padStart(2, '0')}`))];
  const e = { atracao: 'Domingo Animado', fase: 'depois' } as const;

  it('os finais que a atração usa 5 vezes ou mais, sem nenhum marcado', () => {
    const l = sugestoesDoTitulo('DOMANI 16/12', e, ctx(finais));
    expect(l.map((s) => [s.nome, s.nota, s.titulo])).toEqual([['REDE', '6 vezes nesta atração', 'DOMANI 16/12 REDE']]);
    expect(marcadaDaEtapa(e, l)).toBe(-1);
  });

  it('o final abaixo de 4% das claquetes da atração não entra', () => {
    const muitas = [...finais, ...vezes(150, (i) => ex(`DOMANI ${(i % 28) + 1}/9`, 'Domingo Animado', '2026-09-01'))];
    expect(sugestoesDoTitulo('DOMANI 16/12', e, ctx(muitas))).toEqual([]);
  });

  it('o "-2" só quando já existe uma claquete igual até a data, com o primeiro número livre', () => {
    const c = ctx([ex('Vento(Cenas) 16/12', 'Novela do Vento', '2026-12-16')]);
    const l = sugestoesDoTitulo('VENTO(CENAS)16/12', { atracao: 'Novela do Vento', fase: 'depois' }, c);
    expect(l.map((s) => [s.nome, s.nota, s.titulo])).toEqual([['-2', 'já existe VENTO(CENAS)16/12', 'VENTO(CENAS)16/12-2']]);
    const c3 = ctx([ex('VENTO(CENAS)16/12', 'Novela do Vento', '2026-12-16'), ex('VENTO(CENAS)16/12-2', 'Novela do Vento', '2026-12-16')]);
    expect(sugestoesDoTitulo('VENTO(CENAS)16/12', { atracao: 'Novela do Vento', fase: 'depois' }, c3).map((s) => [s.nome, s.nota])).toEqual([['-3', 'já existe até o -2']]);
    expect(sugestoesDoTitulo('VENTO(CENAS)17/12', { atracao: 'Novela do Vento', fase: 'depois' }, c3)).toEqual([]);
  });

  it('a claquete do roteiro aberto não conta como "já existe" (P3)', () => {
    const c = { ...ctx([ex('VENTO(CENAS)16/12', 'Novela do Vento', '2026-12-16', { roteiro: 'aberto' })]), roteiroAberto: 'aberto' };
    expect(sugestoesDoTitulo('VENTO(CENAS)16/12', { atracao: 'Novela do Vento', fase: 'depois' }, c)).toEqual([]);
  });

  it('a letra da chamada e a versão do roteiro nunca são propostas', () => {
    const c = ctx(vezes(8, (i) => ex(`VENTO ${i + 1}/12 B V2`, 'Novela do Vento', `2026-12-0${i + 1}`)));
    expect(sugestoesDoTitulo('VENTO 16/12', { atracao: 'Novela do Vento', fase: 'depois' }, c)).toEqual([]);
  });

  it('escolhida a data, a lista propõe o depois quando há o que propor; o -2 escolhido segue para os finais', () => {
    const c = ctx([...finais, ex('DOMANI 16/12', 'Domingo Animado', '2026-12-16')]);
    const [hoje] = sugestoesDoTitulo('DOMANI', { atracao: 'Domingo Animado', fase: 'data' }, c);
    const d = escolherNoTitulo(hoje, { atracao: 'Domingo Animado', fase: 'data' }, 'DOMANI', c);
    expect(d).toEqual({ titulo: 'DOMANI 16/12', etapa: e });
    const l = sugestoesDoTitulo(d.titulo, e, c);
    expect(nomes(l)).toEqual(['-2', 'REDE']);
    const d2 = escolherNoTitulo(l[0], e, d.titulo, c);
    expect(d2).toEqual({ titulo: 'DOMANI 16/12-2', etapa: e });
    expect(sugestoesDoTitulo(d2.titulo, e, c).map((s) => s.titulo)).toEqual(['DOMANI 16/12-2 REDE']);
    expect(escolherNoTitulo(sugestoesDoTitulo(d2.titulo, e, c)[0], e, d2.titulo, c)).toEqual({ titulo: 'DOMANI 16/12-2 REDE', etapa: null });
  });
});

describe('a partir do último', () => {
  const existentes = [ex('VENTO(CENAS)16/12', 'Novela do Vento', '2026-12-16', { roteiro: 'hoje' }), ex('VENTO(CENAS)14/12', 'Novela do Vento', '2026-12-14', { roteiro: 'ultimo' }), ex('VENTO(CENAS)12/12', 'Novela do Vento', '2026-12-12', { roteiro: 'antes' }), ex('VENTO 13/12', 'Novela do Vento', '2026-12-13', { roteiro: 'sem-complemento' })];

  it('o último roteiro da mesma atração e do mesmo complemento, de antes de hoje e que se pode ler', () => {
    expect(ultimoDoTitulo('VENTO(CENAS)', ctx(existentes))?.roteiro).toBe('ultimo');
    expect(ultimoDoTitulo('vento(cenas) 16/12', ctx(existentes))?.roteiro).toBe('ultimo');
    expect(ultimoDoTitulo('VENTO', ctx(existentes))?.roteiro).toBe('sem-complemento');
    expect(ultimoDoTitulo('VENTO(CENAS)', ctx([{ ...existentes[1], roteiro: undefined }]))).toBeNull();
    expect(ultimoDoTitulo('', ctx(existentes))).toBeNull();
    expect(ultimoDoTitulo('VENTO(ELENCO)', ctx(existentes))).toBeNull();
  });

  it('o roteiro aberto não é o último dele mesmo', () => {
    expect(ultimoDoTitulo('VENTO(CENAS)', { ...ctx(existentes), roteiroAberto: 'ultimo' })?.roteiro).toBe('antes');
  });

  it('a claquete nova leva a data de hoje', () => {
    expect(claqueteDeHoje('VENTO(CENAS)14/12', '2026-12-16')).toBe('VENTO(CENAS)16/12');
    expect(claqueteDeHoje('VENTO 13/12 REDE', '2026-12-16')).toBe('VENTO 16/12');
  });
});
