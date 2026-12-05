import { describe, expect, it } from 'vitest';
import { avisoDoEnvio, botaoPrincipal, filaDaRevisao, type EstadoDaRevisao, type NaFila } from '../src/modelo/botaoDaRevisao';

const naFila = (id: string, claquete = '', revisadoPor?: string): NaFila => ({ id, meta: { claquete }, revisadoPor });
/** A fila de revisão em ordem, com o roteiro atual no meio: ANTES, o atual e PROX. */
const FILA = [naFila('antes', 'ANTES'), naFila('atual', 'ATUAL'), naFila('prox', 'PROX')];

/** A revisão de um roteiro novo, com o Trello ligado e conectado, liberada, sem envio, sem tour e sem ninguém na fila. */
const revisao = (mais: Partial<EstadoDaRevisao> = {}): EstadoDaRevisao => ({
  envio: undefined,
  envioAoTrello: true,
  trelloConectado: true,
  tour: false,
  leitura: false,
  liberado: true,
  v2: false,
  naProducao: false,
  ordem: [],
  eu: { email: 'bia@exemplo.com', roteiro: 'atual' },
  presenca: {},
  complexidade: 'Média',
  atalho: 'Ctrl+Enter',
  ...mais,
});

describe('o botão principal da revisão', () => {
  it('o roteiro novo, com o Trello: Enviar, que cria o card', () => {
    expect(botaoPrincipal(revisao())).toMatchObject({
      visivel: true,
      rotulo: 'Enviar',
      dica: 'Cria o card com as artes, os campos e o PDF · complexidade Média (Ctrl+Enter)',
      travado: false,
      acao: 'mandar',
      icone: 'quadro',
    });
  });

  it('com o próximo na fila, o Enviar diz que abre ele depois', () => {
    expect(botaoPrincipal(revisao({ ordem: FILA }))).toMatchObject({
      rotulo: 'Enviar',
      dica: 'Cria o card com as artes, os campos e o PDF · complexidade Média e abre ANTES (Ctrl+Enter)',
      travado: false,
      acao: 'mandar',
    });
  });

  it('a V2: Atualizar, que põe as artes novas no card que já existe', () => {
    expect(botaoPrincipal(revisao({ v2: true }))).toMatchObject({
      visivel: true,
      rotulo: 'Atualizar',
      dica: 'Põe as artes novas no card que já existe · complexidade Média (Ctrl+Enter)',
      travado: false,
      acao: 'mandar',
      icone: 'quadro',
    });
  });

  it('a versão que herdou a Produção: Atualizar, que leva as artes a ela', () => {
    expect(botaoPrincipal(revisao({ envio: { estado: 'herdado' } }))).toMatchObject({
      rotulo: 'Atualizar',
      dica: 'Leva as artes desta versão ao card que já existe · complexidade Média (Ctrl+Enter)',
      travado: false,
      acao: 'mandar',
      icone: 'quadro',
    });
  });

  it('mandando: "Mandando…", travado, e o clique não faz nada', () => {
    expect(botaoPrincipal(revisao({ envio: { estado: 'enviando' } }))).toMatchObject({
      visivel: true,
      rotulo: 'Mandando…',
      dica: 'Cria o card com as artes, os campos e o PDF · complexidade Média (Ctrl+Enter)',
      travado: true,
      acao: 'nada',
      icone: 'quadro',
    });
  });

  it('o envio deu erro: "Tentar de novo", com o erro na dica, e manda de novo', () => {
    expect(botaoPrincipal(revisao({ envio: { estado: 'erro', erro: 'o servidor não respondeu' } }))).toMatchObject({
      rotulo: 'Tentar de novo',
      dica: 'o servidor não respondeu',
      travado: false,
      acao: 'mandar',
      icone: 'quadro',
      erro: true,
    });
    expect(botaoPrincipal(revisao({ envio: { estado: 'erro' } })).dica).toBeUndefined();
  });

  it.each(['enviado', 'duplicado'] as const)('já %s, com o próximo: Próximo, que abre ele', (estado) => {
    expect(botaoPrincipal(revisao({ envio: { estado }, ordem: FILA }))).toMatchObject({
      visivel: true,
      rotulo: 'Próximo',
      dica: 'ANTES (Ctrl+Enter)',
      travado: false,
      acao: 'proximo',
      icone: 'seta',
      vaiMandar: false,
      noTrello: true,
      erro: false,
    });
  });

  it.each(['enviado', 'duplicado'] as const)('já %s, sem o próximo: o botão some e o atalho não faz nada', (estado) => {
    expect(botaoPrincipal(revisao({ envio: { estado } }))).toMatchObject({
      visivel: false,
      rotulo: 'Próximo',
      dica: 'Próximo roteiro (Ctrl+Enter)',
      travado: false,
      acao: 'nada',
      icone: 'seta',
      noTrello: true,
    });
  });

  it('o próximo sem claquete: a dica diz "o próximo" no Enviar e "Próximo roteiro" no Próximo', () => {
    const ordem = [naFila('atual'), naFila('semnome')];
    expect(botaoPrincipal(revisao({ ordem })).dica).toBe('Cria o card com as artes, os campos e o PDF · complexidade Média e abre o próximo (Ctrl+Enter)');
    expect(botaoPrincipal(revisao({ ordem, envio: { estado: 'enviado' } })).dica).toBe('Próximo roteiro (Ctrl+Enter)');
  });
});

describe('a pergunta da produção', () => {
  it('aberta: travado até comparar, e o atalho abre a comparação', () => {
    expect(botaoPrincipal(revisao({ naProducao: true, ordem: FILA }))).toMatchObject({
      visivel: true,
      rotulo: 'Enviar',
      dica: 'Antes, compare com o que já está no Trello e decida',
      travado: true,
      acao: 'comparar',
      icone: 'quadro',
      perguntaProducao: true,
    });
  });

  it('a V2 com a pergunta: Atualizar, também travado até comparar', () => {
    expect(botaoPrincipal(revisao({ naProducao: true, v2: true }))).toMatchObject({ rotulo: 'Atualizar', travado: true, acao: 'comparar', perguntaProducao: true });
  });

  it('já enviado, a pergunta não aparece: Próximo', () => {
    expect(botaoPrincipal(revisao({ naProducao: true, envio: { estado: 'enviado' }, ordem: FILA }))).toMatchObject({
      rotulo: 'Próximo',
      travado: false,
      acao: 'proximo',
      perguntaProducao: false,
    });
  });

  it('sem o envio ligado, não há o que perguntar', () => {
    expect(botaoPrincipal(revisao({ naProducao: true, envioAoTrello: false, trelloConectado: false, ordem: FILA }))).toMatchObject({
      rotulo: 'Próximo',
      travado: false,
      acao: 'proximo',
      perguntaProducao: false,
    });
  });
});

describe('sem o Trello (ADR 0013: o PROMeiro primeiro, conectores opcionais)', () => {
  const semTrello = (mais: Partial<EstadoDaRevisao> = {}) => revisao({ envioAoTrello: false, trelloConectado: false, ...mais });

  it('o roteiro novo, com o próximo: o botão é o Próximo', () => {
    expect(botaoPrincipal(semTrello({ ordem: FILA }))).toMatchObject({
      visivel: true,
      rotulo: 'Próximo',
      dica: 'ANTES (Ctrl+Enter)',
      travado: false,
      acao: 'proximo',
      icone: 'seta',
      vaiMandar: false,
      noTrello: false,
    });
  });

  it('o roteiro novo, sem o próximo: nada para mandar nem para abrir, e o botão some', () => {
    expect(botaoPrincipal(semTrello())).toMatchObject({ visivel: false, rotulo: 'Próximo', travado: false, acao: 'nada', icone: 'seta' });
  });

  it('a versão que herdou a Produção: Atualizar, mesmo sem o Trello (#426)', () => {
    expect(botaoPrincipal(semTrello({ envio: { estado: 'herdado' } }))).toMatchObject({
      visivel: true,
      rotulo: 'Atualizar',
      dica: 'Leva as artes desta versão ao card que já existe · complexidade Média (Ctrl+Enter)',
      travado: false,
      acao: 'mandar',
      icone: 'quadro',
    });
  });

  it('a barra do polegar só fala do Trello quando ele está configurado', () => {
    expect(botaoPrincipal(revisao()).nomeDaBarra).toBe('Enviar ao Trello');
    expect(botaoPrincipal(semTrello()).nomeDaBarra).toBe('Enviar');
    // configurado, mas sem a lista do envio: o nome continua o do Trello
    expect(botaoPrincipal(revisao({ envioAoTrello: false })).nomeDaBarra).toBe('Enviar ao Trello');
  });
});

describe('o exemplo do tour', () => {
  const doTour = (mais: Partial<EstadoDaRevisao> = {}) => revisao({ tour: true, envioAoTrello: false, trelloConectado: false, ...mais });

  it('tem o Enviar mesmo sem o Trello, e quem decide o que ele faz é o tour', () => {
    expect(botaoPrincipal(doTour())).toMatchObject({
      visivel: true,
      rotulo: 'Enviar',
      dica: 'Cria o card com as artes, os campos e o PDF · complexidade Média (Ctrl+Enter)',
      travado: false,
      acao: 'tour',
      icone: 'quadro',
    });
  });

  it('mandando o exemplo: "Mandando…", travado', () => {
    expect(botaoPrincipal(doTour({ envio: { estado: 'enviando' } }))).toMatchObject({ rotulo: 'Mandando…', travado: true, acao: 'nada' });
  });

  it('o exemplo já enviado: Próximo, e o clique continua do tour', () => {
    expect(botaoPrincipal(doTour({ envio: { estado: 'enviado' }, ordem: FILA }))).toMatchObject({ rotulo: 'Próximo', icone: 'seta', acao: 'tour' });
  });
});

describe('a revisão que não pode mandar', () => {
  it('só leitura: Próximo, quando há próximo', () => {
    expect(botaoPrincipal(revisao({ leitura: true, ordem: FILA }))).toMatchObject({ visivel: true, rotulo: 'Próximo', dica: 'ANTES (Ctrl+Enter)', travado: false, acao: 'proximo', icone: 'seta' });
  });

  it('ainda não liberada: travada, e o clique não faz nada', () => {
    expect(botaoPrincipal(revisao({ liberado: false, ordem: FILA }))).toMatchObject({ visivel: true, rotulo: 'Próximo', travado: true, acao: 'nada', icone: 'seta' });
    expect(botaoPrincipal(revisao({ liberado: false, tour: true })).acao).toBe('nada');
  });
});

describe('o próximo para revisar e as setas da fila (filaDaRevisao)', () => {
  const EU = { email: 'bia@exemplo.com', roteiro: 'atual' };
  const ids = (f: ReturnType<typeof filaDaRevisao>) => ({ proximo: f.proximo?.id, restam: f.restam, anterior: f.anterior?.id, seguinte: f.seguinte?.id });

  it('o próximo é o primeiro da ordem, fora o atual; as setas andam ao lado dele', () => {
    expect(ids(filaDaRevisao(FILA, EU, {}))).toEqual({ proximo: 'antes', restam: 2, anterior: 'antes', seguinte: 'prox' });
  });

  it('pula quem alguém já revisou e quem outra pessoa está com aberto; as setas não pulam ninguém', () => {
    const ordem = [naFila('a', 'A', 'Ana'), naFila('atual'), naFila('b', 'B'), naFila('c', 'C')];
    const f = filaDaRevisao(ordem, EU, { b: [{ email: 'ana@exemplo.com' }] });
    expect(ids(f)).toEqual({ proximo: 'c', restam: 3, anterior: 'a', seguinte: 'b' });
  });

  it('o roteiro aberto só por mim (outra aba) não conta como ocupado', () => {
    expect(filaDaRevisao(FILA, EU, { antes: [{ email: 'Bia@Exemplo.com' }] }).proximo?.id).toBe('antes');
  });

  it('no fim da fila, a seguinte volta ao começo; sozinho, não há seta', () => {
    expect(ids(filaDaRevisao([naFila('a'), naFila('atual')], EU, {}))).toEqual({ proximo: 'a', restam: 1, anterior: 'a', seguinte: 'a' });
    expect(ids(filaDaRevisao([naFila('atual')], EU, {}))).toEqual({ proximo: undefined, restam: 0, anterior: undefined, seguinte: undefined });
  });

  it('fora da fila (não pede revisão), a seguinte é o próximo para revisar', () => {
    const ordem = [naFila('a', 'A', 'Ana'), naFila('b'), naFila('c')];
    expect(ids(filaDaRevisao(ordem, EU, {}))).toEqual({ proximo: 'b', restam: 3, anterior: undefined, seguinte: 'b' });
  });

  it('o botão usa o mesmo próximo', () => {
    const ordem = [naFila('a', 'A', 'Ana'), naFila('atual'), naFila('b', 'B')];
    expect(botaoPrincipal(revisao({ ordem, envio: { estado: 'enviado' } })).fila.proximo?.id).toBe('b');
    expect(botaoPrincipal(revisao({ ordem, envio: { estado: 'enviado' } })).dica).toBe('B (Ctrl+Enter)');
  });
});

describe('o aviso depois do envio (avisoDoEnvio)', () => {
  it('foi para o Trello, ou só para a Produção sem o card (#426)', () => {
    expect(avisoDoEnvio({ estado: 'enviado', url: 'https://trello.com/c/x' }, true)).toBe('Foi para o Trello.');
    expect(avisoDoEnvio({ estado: 'enviado' }, false)).toBe('As artes foram para a Produção.');
  });

  it('a claquete que já tinha entrado pelo upload antigo', () => {
    expect(avisoDoEnvio({ estado: 'duplicado' }, true)).toBe('Essa claquete já tinha entrado hoje pelo upload antigo. Não criei outro card.');
  });

  it('foi, mas com avisos: o primeiro e quantos mais', () => {
    expect(avisoDoEnvio({ estado: 'enviado', url: 'u', avisos: ['sem PDF'] }, true)).toBe('Foi para o Trello, mas: sem PDF.');
    expect(avisoDoEnvio({ estado: 'enviado', url: 'u', avisos: ['sem PDF', 'sem data', 'sem editor'] }, true)).toBe('Foi para o Trello, mas: sem PDF (e mais 2).');
  });

  it('não foi: sem o Trello configurado, o aviso não fala dele', () => {
    expect(avisoDoEnvio({ erro: 'o servidor não respondeu' }, true)).toBe('Não foi para o Trello: o servidor não respondeu');
    expect(avisoDoEnvio({ erro: 'o servidor não respondeu' }, false)).toBe('As artes não foram para a Produção: o servidor não respondeu');
  });
});
