import { describe, expect, it } from 'vitest';
import { avisoDoEnvio, decidirOBotao, filaDaRevisao, type EstadoDaRevisao, type NaFila } from '../src/modelo/botaoDaRevisao';

const naFila = (id: string, claquete = '', revisadoPor?: string): NaFila => ({ id, meta: { claquete }, revisadoPor });
/** A fila de revisão em ordem, com o roteiro atual no meio: ANTES, o atual e PROX. */
const FILA = [naFila('antes', 'ANTES'), naFila('atual', 'ATUAL'), naFila('prox', 'PROX')];

/** A revisão de um roteiro novo, com o Trello ligado e conectado, liberada, sem envio, sem tour e sem ninguém na fila. */
const revisao = (mais: Partial<EstadoDaRevisao> = {}): EstadoDaRevisao => ({
  envio: undefined,
  envioAoTrello: true,
  trelloConectado: true,
  servidor: true,
  tour: false,
  leitura: false,
  liberado: true,
  v2: false,
  naProducao: false,
  ordem: [],
  eu: { email: 'bia@exemplo.com', roteiro: 'atual' },
  presenca: {},
  abreOProximo: true,
  complexidade: 'Média',
  atalho: 'Ctrl+Enter',
  ...mais,
});

describe('o botão principal da revisão', () => {
  it('o roteiro novo, com o Trello: Enviar, que cria o card', () => {
    expect(decidirOBotao(revisao())).toMatchObject({
      visivel: true,
      rotulo: 'Enviar',
      dica: 'Cria o card com as artes, os campos e o PDF · complexidade Média (Ctrl+Enter)',
      travado: false,
      acao: 'mandar',
      icone: 'trello',
    });
  });

  it('com o próximo na fila, o Enviar diz que abre ele depois', () => {
    expect(decidirOBotao(revisao({ ordem: FILA }))).toMatchObject({
      rotulo: 'Enviar',
      dica: 'Cria o card com as artes, os campos e o PDF · complexidade Média e abre PROX (Ctrl+Enter)',
      travado: false,
      acao: 'mandar',
    });
  });

  it('#645: quem não veio da Fila volta para onde estava, e o Enviar não promete abrir ninguém', () => {
    const b = decidirOBotao(revisao({ ordem: FILA, abreOProximo: false }));
    expect(b.dica).toBe('Cria o card com as artes, os campos e o PDF · complexidade Média (Ctrl+Enter)');
    expect(b.oQueFaz).toBe('Cria o card com as artes, os campos e o PDF');
  });

  it('a V2: Atualizar, que põe as artes novas no card que já existe', () => {
    expect(decidirOBotao(revisao({ v2: true }))).toMatchObject({
      visivel: true,
      rotulo: 'Atualizar',
      dica: 'Põe as artes novas no card que já existe · complexidade Média (Ctrl+Enter)',
      travado: false,
      acao: 'mandar',
      icone: 'trello',
    });
  });

  it('a versão que herdou a Produção: Atualizar, que leva as artes a ela', () => {
    expect(decidirOBotao(revisao({ envio: { estado: 'herdado' } }))).toMatchObject({
      rotulo: 'Atualizar',
      dica: 'Leva as artes desta versão ao card que já existe · complexidade Média (Ctrl+Enter)',
      travado: false,
      acao: 'mandar',
      icone: 'trello',
    });
  });

  it('mandando: "Mandando…", travado, e o clique não faz nada', () => {
    expect(decidirOBotao(revisao({ envio: { estado: 'enviando' } }))).toMatchObject({
      visivel: true,
      rotulo: 'Mandando…',
      dica: 'Cria o card com as artes, os campos e o PDF · complexidade Média (Ctrl+Enter)',
      travado: true,
      acao: 'nada',
      icone: 'trello',
    });
  });

  it('o envio deu erro: "Tentar de novo", com o erro na dica, e manda de novo', () => {
    expect(decidirOBotao(revisao({ envio: { estado: 'erro', erro: 'o servidor não respondeu' } }))).toMatchObject({
      rotulo: 'Tentar de novo',
      dica: 'o servidor não respondeu',
      travado: false,
      acao: 'mandar',
      icone: 'trello',
      erro: true,
    });
    expect(decidirOBotao(revisao({ envio: { estado: 'erro' } })).dica).toBeUndefined();
  });

  it.each(['enviado', 'duplicado'] as const)('já %s, com o próximo: Próximo, que abre ele', (estado) => {
    expect(decidirOBotao(revisao({ envio: { estado }, ordem: FILA }))).toMatchObject({
      visivel: true,
      rotulo: 'Próximo',
      dica: 'PROX (Ctrl+Enter)',
      travado: false,
      acao: 'proximo',
      icone: 'seta',
      vaiMandar: false,
      noTrello: true,
      erro: false,
    });
  });

  it.each(['enviado', 'duplicado'] as const)('já %s, sem o próximo: o botão some e o atalho não faz nada', (estado) => {
    expect(decidirOBotao(revisao({ envio: { estado } }))).toMatchObject({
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
    expect(decidirOBotao(revisao({ ordem })).dica).toBe('Cria o card com as artes, os campos e o PDF · complexidade Média e abre o próximo (Ctrl+Enter)');
    expect(decidirOBotao(revisao({ ordem, envio: { estado: 'enviado' } })).dica).toBe('Próximo roteiro (Ctrl+Enter)');
  });
});

describe('o que o envio faz, no resumo do Enviar (B-S1)', () => {
  it('sem o próximo, só o que o envio faz', () => {
    expect(decidirOBotao(revisao()).oQueFaz).toBe('Cria o card com as artes, os campos e o PDF');
  });
  it('com o próximo, diz que abre ele depois; sem o Trello, fala da Produção', () => {
    expect(decidirOBotao(revisao({ ordem: FILA })).oQueFaz).toBe('Cria o card com as artes, os campos e o PDF e abre PROX');
    expect(decidirOBotao(revisao({ trelloConectado: false, envioAoTrello: false })).oQueFaz).toBe('Cria a Produção com as artes do roteiro');
  });
});

describe('a pergunta da produção', () => {
  it('aberta: travado até comparar, e o atalho abre a comparação', () => {
    expect(decidirOBotao(revisao({ naProducao: true, ordem: FILA }))).toMatchObject({
      visivel: true,
      rotulo: 'Enviar',
      dica: 'Antes, compare com o que já está no Trello e decida',
      travado: true,
      acao: 'comparar',
      icone: 'trello',
      perguntaProducao: true,
    });
  });

  it('a V2 com a pergunta: Atualizar, também travado até comparar', () => {
    expect(decidirOBotao(revisao({ naProducao: true, v2: true }))).toMatchObject({ rotulo: 'Atualizar', travado: true, acao: 'comparar', perguntaProducao: true });
  });

  it('já enviado, a pergunta não aparece: Próximo', () => {
    expect(decidirOBotao(revisao({ naProducao: true, envio: { estado: 'enviado' }, ordem: FILA }))).toMatchObject({
      rotulo: 'Próximo',
      travado: false,
      acao: 'proximo',
      perguntaProducao: false,
    });
  });

  it('sem o envio ligado, não há o que perguntar', () => {
    expect(decidirOBotao(revisao({ naProducao: true, envioAoTrello: false, ordem: FILA }))).toMatchObject({
      rotulo: 'Próximo',
      travado: false,
      acao: 'proximo',
      perguntaProducao: false,
    });
  });
});

describe('sem o Trello (ADR 0013: o PROMeiro primeiro, conectores opcionais)', () => {
  const semTrello = (mais: Partial<EstadoDaRevisao> = {}) => revisao({ envioAoTrello: false, trelloConectado: false, ...mais });

  it('o roteiro novo: Enviar, que cria a Produção no PROMeiro, sem falar do card nem do Trello (#584)', () => {
    expect(decidirOBotao(semTrello({ ordem: FILA }))).toMatchObject({
      visivel: true,
      rotulo: 'Enviar',
      dica: 'Cria a Produção com as artes do roteiro · complexidade Média e abre PROX (Ctrl+Enter)',
      travado: false,
      acao: 'mandar',
      icone: null,
      vaiMandar: true,
      noTrello: false,
    });
    expect(decidirOBotao(semTrello())).toMatchObject({ visivel: true, rotulo: 'Enviar', acao: 'mandar' });
  });

  it('já enviado (a Produção nasceu): Próximo, sem o botão do Trello ao lado (#584)', () => {
    expect(decidirOBotao(semTrello({ envio: { estado: 'enviado' }, ordem: FILA }))).toMatchObject({ rotulo: 'Próximo', acao: 'proximo', icone: 'seta', vaiMandar: false, noTrello: false });
  });

  it('o envio sem o Trello deu erro: "Tentar de novo"', () => {
    expect(decidirOBotao(semTrello({ envio: { estado: 'erro', erro: 'o servidor não respondeu' } }))).toMatchObject({ rotulo: 'Tentar de novo', acao: 'mandar', erro: true, icone: null });
  });

  it('sem o servidor (o roteiro só no navegador), não há para onde mandar: o botão é o Próximo', () => {
    expect(decidirOBotao(semTrello({ servidor: false, ordem: FILA }))).toMatchObject({ rotulo: 'Próximo', acao: 'proximo', vaiMandar: false });
  });

  it('o Trello configurado sem a lista do envio continua no Próximo: a tela diz o que falta', () => {
    expect(decidirOBotao(revisao({ envioAoTrello: false, ordem: FILA }))).toMatchObject({ rotulo: 'Próximo', acao: 'proximo', vaiMandar: false });
  });

  it('a versão que herdou a Produção: Atualizar, mesmo sem o Trello (#426), e a dica fala da Produção', () => {
    expect(decidirOBotao(semTrello({ envio: { estado: 'herdado' } }))).toMatchObject({
      visivel: true,
      rotulo: 'Atualizar',
      dica: 'Leva as artes desta versão à Produção que já existe · complexidade Média (Ctrl+Enter)',
      travado: false,
      acao: 'mandar',
      icone: null,
    });
  });

  it('a barra do polegar só fala do Trello quando ele está configurado', () => {
    expect(decidirOBotao(revisao()).nomeDaBarra).toBe('Enviar ao Trello');
    expect(decidirOBotao(semTrello()).nomeDaBarra).toBe('Enviar');
    // configurado, mas sem a lista do envio: o nome continua o do Trello
    expect(decidirOBotao(revisao({ envioAoTrello: false })).nomeDaBarra).toBe('Enviar ao Trello');
  });
});

describe('o exemplo do tour', () => {
  const doTour = (mais: Partial<EstadoDaRevisao> = {}) => revisao({ tour: true, envioAoTrello: false, trelloConectado: false, ...mais });

  it('tem o Enviar mesmo sem o Trello, e quem decide o que ele faz é o tour', () => {
    expect(decidirOBotao(doTour())).toMatchObject({
      visivel: true,
      rotulo: 'Enviar',
      dica: 'Cria o card com as artes, os campos e o PDF · complexidade Média (Ctrl+Enter)',
      travado: false,
      acao: 'tour',
      icone: null,
    });
  });

  it('mandando o exemplo: "Mandando…", travado', () => {
    expect(decidirOBotao(doTour({ envio: { estado: 'enviando' } }))).toMatchObject({ rotulo: 'Mandando…', travado: true, acao: 'nada' });
  });

  it('o exemplo já enviado: Próximo, e o clique continua do tour', () => {
    expect(decidirOBotao(doTour({ envio: { estado: 'enviado' }, ordem: FILA }))).toMatchObject({ rotulo: 'Próximo', icone: 'seta', acao: 'tour' });
  });
});

describe('a revisão que não pode mandar', () => {
  it('só leitura: Próximo, quando há próximo', () => {
    expect(decidirOBotao(revisao({ leitura: true, ordem: FILA }))).toMatchObject({ visivel: true, rotulo: 'Próximo', dica: 'PROX (Ctrl+Enter)', travado: false, acao: 'proximo', icone: 'seta' });
  });

  it('ainda não liberada: travada, e o clique não faz nada', () => {
    expect(decidirOBotao(revisao({ liberado: false, ordem: FILA }))).toMatchObject({ visivel: true, rotulo: 'Próximo', travado: true, acao: 'nada', icone: 'seta' });
    expect(decidirOBotao(revisao({ liberado: false, tour: true })).acao).toBe('nada');
  });
});

describe('o próximo para revisar e as setas da fila (filaDaRevisao)', () => {
  const EU = { email: 'bia@exemplo.com', roteiro: 'atual' };
  const ids = (f: ReturnType<typeof filaDaRevisao>) => ({ proximo: f.proximo?.id, restam: f.restam, anterior: f.anterior?.id, seguinte: f.seguinte?.id });

  it('o próximo é o seguinte ao atual, com a volta no fim; as setas andam ao lado dele', () => {
    expect(ids(filaDaRevisao(FILA, EU, {}))).toEqual({ proximo: 'prox', restam: 2, anterior: 'antes', seguinte: 'prox' });
  });

  it('pula quem alguém já revisou e quem outra pessoa está com aberto; as setas não pulam ninguém', () => {
    const ordem = [naFila('a', 'A', 'Ana'), naFila('atual'), naFila('b', 'B'), naFila('c', 'C')];
    const f = filaDaRevisao(ordem, EU, { b: [{ email: 'ana@exemplo.com' }] });
    expect(ids(f)).toEqual({ proximo: 'c', restam: 3, anterior: 'a', seguinte: 'b' });
  });

  it('o roteiro aberto só por mim (outra aba) não conta como ocupado', () => {
    expect(filaDaRevisao(FILA, EU, { prox: [{ email: 'Bia@Exemplo.com' }] }).proximo?.id).toBe('prox');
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
    expect(decidirOBotao(revisao({ ordem, envio: { estado: 'enviado' } })).fila.proximo?.id).toBe('b');
    expect(decidirOBotao(revisao({ ordem, envio: { estado: 'enviado' } })).dica).toBe('B (Ctrl+Enter)');
  });
});

describe('o aviso depois do envio (avisoDoEnvio)', () => {
  it('foi para o Trello, ou só para a Produção sem o card (#426)', () => {
    expect(avisoDoEnvio({ estado: 'enviado', url: 'https://trello.com/c/x' }, true)).toBe('Foi para o Trello.');
    expect(avisoDoEnvio({ estado: 'enviado' }, false)).toBe('As artes foram para a Produção.');
    // #584: o roteiro de fora sem o Trello: a Produção nasce no Enviar
    expect(avisoDoEnvio({ estado: 'enviado', nasceu: true }, false)).toBe('A Produção nasceu na Entrada da arte.');
  });

  it('a claquete que já tinha entrado pelo upload antigo', () => {
    expect(avisoDoEnvio({ estado: 'duplicado' }, true)).toBe('Essa claquete já tinha entrado hoje pelo upload antigo. Não criei outro card.');
  });

  it('foi, mas com avisos: o primeiro e quantos mais', () => {
    expect(avisoDoEnvio({ estado: 'enviado', avisos: ['o card foi apagado'], semOCard: true }, true)).toBe('O card foi apagado no Trello: a versão nova ficou só no PROMeiro.');
    expect(avisoDoEnvio({ estado: 'enviado', url: 'u', avisos: ['sem PDF'] }, true)).toBe('Foi para o Trello, mas: sem PDF.');
    expect(avisoDoEnvio({ estado: 'enviado', url: 'u', avisos: ['sem PDF', 'sem data', 'sem editor'] }, true)).toBe('Foi para o Trello, mas: sem PDF (e mais 2).');
  });

  it('não foi: sem o Trello configurado, o aviso não fala dele', () => {
    expect(avisoDoEnvio({ erro: 'o servidor não respondeu' }, true)).toBe('Não foi para o Trello: o servidor não respondeu');
    expect(avisoDoEnvio({ erro: 'o servidor não respondeu' }, false)).toBe('As artes não foram para a Produção: o servidor não respondeu');
  });
});
