import { describe, expect, it } from 'vitest';
import { ETAPAS, criteriosDaIssue, criteriosQueApoia, etapaDoTicket, montarPainel, tituloCurto, type IssueDoGitHub } from '../src/modelo/andamento';

/* O painel da meta (#242), as regras sem rede: dos rótulos e dos corpos das issues do GitHub saem a etapa de cada
   ticket (etapa:*), os critérios de saída (a lista de tarefas da issue da etapa), os tickets que apoiam cada critério
   ("apoia o critério N"), o que espera o usuário, o que está em andamento e o que fechou na semana. Issues fictícias. */

const AGORA = new Date('2026-11-29T15:00:00Z');
const issue = (number: number, title: string, rotulos: string[] = [], extra: Partial<IssueDoGitHub> = {}): IssueDoGitHub => ({
  number,
  title,
  state: 'open',
  html_url: `https://github.com/exemplo/pomar/issues/${number}`,
  labels: rotulos.map((name) => ({ name })),
  body: '',
  ...extra,
});
const fechada = (dias: number): Partial<IssueDoGitHub> => ({ state: 'closed', closed_at: new Date(AGORA.getTime() - dias * 86_400_000).toISOString() });

const CORPO_DA_ETAPA = [
  '## Etapa 1 · Colheita',
  '',
  'A meta da etapa.',
  '',
  '- [ ] um item solto antes dos critérios não conta',
  '',
  '## Critérios de saída',
  '',
  '- [x] 1. **Cesta:** toda fruta colhida vai para a cesta.',
  '- [ ] 2. **Celeiro:** a cesta chega ao celeiro sem perder nada.',
  '* [X] 3. Balança: tudo é pesado.',
  '',
  '## Depois',
  '',
  '- [ ] fora da seção também não conta',
].join('\r\n');

describe('criteriosDaIssue', () => {
  it('lê a lista de tarefas da seção "Critérios de saída": o número, o texto sem o markdown e o marcado', () => {
    expect(criteriosDaIssue(CORPO_DA_ETAPA)).toEqual([
      { n: 1, texto: 'Cesta: toda fruta colhida vai para a cesta.', feito: true },
      { n: 2, texto: 'Celeiro: a cesta chega ao celeiro sem perder nada.', feito: false },
      { n: 3, texto: 'Balança: tudo é pesado.', feito: true },
    ]);
  });
  it('sem a seção, vale a lista inteira; sem número no item, conta pela ordem', () => {
    expect(criteriosDaIssue('- [ ] colher\n- [x] **guardar**\n\ntexto')).toEqual([
      { n: 1, texto: 'colher', feito: false },
      { n: 2, texto: 'guardar', feito: true },
    ]);
  });
  it('sem corpo ou sem lista: nenhum critério', () => {
    expect(criteriosDaIssue(null)).toEqual([]);
    expect(criteriosDaIssue('só texto, - [ ] no meio da linha não é item')).toEqual([]);
  });
});

describe('criteriosQueApoia', () => {
  it('"apoia o critério N", "apoia os critérios N e M", com ou sem acento, sem repetir', () => {
    expect(criteriosQueApoia('Este ticket apoia o critério 3.')).toEqual([3]);
    expect(criteriosQueApoia('Apoia os critérios 2 e 4; e também apoia o criterio 2.')).toEqual([2, 4]);
    expect(criteriosQueApoia('apoia os critérios 1, 5 e 7 da etapa')).toEqual([1, 5, 7]);
    expect(criteriosQueApoia('(apoia o critério **6**)')).toEqual([6]);
  });
  it('sem a frase, nada (o "critério 3" solto não conta)', () => {
    expect(criteriosQueApoia('fala do critério 3 de passagem')).toEqual([]);
    expect(criteriosQueApoia(undefined)).toEqual([]);
  });
});

describe('etapaDoTicket', () => {
  it('pelo rótulo etapa:*, em texto ou em objeto; sem rótulo de etapa, null', () => {
    expect(etapaDoTicket(issue(1, 'a', ['bug', 'etapa:manda']))).toBe(2);
    expect(etapaDoTicket({ ...issue(1, 'a'), labels: ['etapa:n8n-sai'] })).toBe(6);
    expect(etapaDoTicket(issue(1, 'a', ['etapa:outra']))).toBeNull();
    expect(etapaDoTicket(issue(1, 'a'))).toBeNull();
  });
  it('as seis etapas têm os rótulos combinados', () => {
    expect(ETAPAS.map((e) => e.rotulo)).toEqual(['etapa:espelho', 'etapa:manda', 'etapa:designer', 'etapa:desligar-trello', 'etapa:banco', 'etapa:n8n-sai']);
    expect(ETAPAS[0].issue).toBe(243);
  });
});

describe('montarPainel', () => {
  // a etapa 1 do pomar: a issue fixa dela é a 243 (como no código); a etapa 2 tem a issue achada pelo título
  const daEtapa1 = issue(243, 'Etapa 1 · Colheita: critérios de saída', ['etapa:espelho', 'pronto-para-humano'], { body: CORPO_DA_ETAPA });
  const tickets = [
    daEtapa1,
    issue(301, 'Cesta: a alça', ['etapa:espelho', 'em-andamento'], { body: 'apoia o critério 1' }),
    issue(302, 'Celeiro: a porta', ['etapa:espelho'], { body: 'Apoia o critério 2.' }),
    issue(303, 'Celeiro: o trinco', ['etapa:espelho', 'em-andamento', 'pronto-para-agente'], { body: 'apoia os critérios 2 e 3' }),
    issue(304, 'Balança: o prato', ['etapa:espelho'], { ...fechada(2), body: 'apoia o critério 3' }),
    issue(305, 'Celeiro: a tranca velha', ['etapa:espelho'], { ...fechada(20), body: 'apoia o critério 2' }),
    issue(306, 'Horta: o canteiro', ['etapa:manda', 'precisa-info'], { body: 'apoia o critério 1' }),
    issue(307, 'Pomar: a dúvida', ['precisa-triagem']),
    issue(308, 'Pomar: sem etapa nenhuma', []),
    issue(309, 'Pomar: o que fechou ontem', [], fechada(1)),
    issue(310, 'Pomar: um PR', ['etapa:espelho'], { pull_request: {} }),
    issue(311, 'Pomar: para você testar', ['etapa:espelho', 'pronto-para-humano'], { body: 'apoia o critério 9' }),
  ];

  it('a etapa atual é a primeira que não está pronta; pronta é ter todos os critérios marcados', () => {
    const p = montarPainel({ issues: tickets, agora: AGORA });
    expect(p.atual).toBe(1);
    expect(p.etapas.map((e) => [e.ordem, e.pronta, e.atual, e.criterios])).toEqual([
      [1, false, true, { feitos: 2, total: 3 }],
      [2, false, false, { feitos: 0, total: 0 }],
      [3, false, false, { feitos: 0, total: 0 }],
      [4, false, false, { feitos: 0, total: 0 }],
      [5, false, false, { feitos: 0, total: 0 }],
      [6, false, false, { feitos: 0, total: 0 }],
    ]);
    expect(p.etapas[0].issue).toEqual({ numero: 243, url: 'https://github.com/exemplo/pomar/issues/243' });

    // todos marcados: a etapa 1 fica pronta (mesmo com tickets abertos) e a atual passa a ser a 2
    const tudo = CORPO_DA_ETAPA.replace(/- \[ \]/g, '- [x]');
    const q = montarPainel({ issues: [{ ...daEtapa1, body: tudo }, ...tickets.slice(1)], agora: AGORA });
    expect(q.etapas[0]).toMatchObject({ pronta: true, atual: false });
    expect(q.atual).toBe(2);
    expect(q.etapas[1].atual).toBe(true);
  });

  it('a issue da etapa sem número fixo é achada pelo rótulo e pelo título "critérios de saída"', () => {
    const daEtapa2 = issue(400, 'Etapa 2: critérios de saída', ['etapa:manda'], { body: '- [x] 1. mandar\n- [x] 2. espelhar' });
    const p = montarPainel({ issues: [{ ...daEtapa1, body: CORPO_DA_ETAPA.replace(/- \[ \]/g, '- [x]') }, daEtapa2], agora: AGORA });
    expect(p.etapas[1]).toMatchObject({ issue: { numero: 400 }, pronta: true, criterios: { feitos: 2, total: 2 } });
    expect(p.atual).toBe(3);
  });

  it('os critérios da etapa atual, cada um com os tickets da etapa que o apoiam (em andamento, abertos, fechados)', () => {
    const p = montarPainel({ issues: tickets, agora: AGORA });
    expect(p.criterios.map((c) => [c.n, c.feito, c.tickets.map((t) => t.numero)])).toEqual([
      [1, true, [301]],
      [2, false, [303, 302, 305]],
      [3, true, [303, 304]],
    ]);
    expect(p.criterios[1].tickets.map((t) => t.situacao)).toEqual(['em andamento', 'aberto', 'fechado']);
  });

  it('esperando você: precisa-info, precisa-triagem e pronto-para-humano, de qualquer etapa, com o rótulo', () => {
    const p = montarPainel({ issues: tickets, agora: AGORA });
    expect(p.esperando.map((t) => [t.numero, t.espera])).toEqual([
      [243, 'pronto-para-humano'],
      [306, 'precisa-info'],
      [307, 'precisa-triagem'],
      [311, 'pronto-para-humano'],
    ]);
  });

  it('em andamento e próximos: os abertos da etapa atual, os em-andamento primeiro; a issue da etapa fica de fora', () => {
    const p = montarPainel({ issues: tickets, agora: AGORA });
    expect(p.emAndamento.map((t) => [t.numero, t.situacao])).toEqual([
      [301, 'em andamento'],
      [303, 'em andamento'],
      [302, 'aberto'],
      [311, 'aberto'],
    ]);
    expect(p.semEtapa.map((t) => t.numero)).toEqual([307, 308]);
  });

  it('fechados na semana: o que fechou nos últimos 7 dias, o mais novo primeiro; os PRs nunca entram', () => {
    const p = montarPainel({ issues: tickets, agora: AGORA });
    expect(p.fechadosNaSemana.map((t) => t.numero)).toEqual([309, 304]);
    expect(JSON.stringify(p)).not.toContain('"numero":310');
  });

  it('o painel não guarda os corpos das issues', () => {
    expect(JSON.stringify(montarPainel({ issues: tickets, agora: AGORA }))).not.toContain('toda fruta colhida vai para a cesta.\\r');
    expect(JSON.stringify(montarPainel({ issues: tickets, agora: AGORA }))).not.toContain('"body"');
  });

  it('sem nenhuma issue: as seis etapas, a primeira como atual, e as listas vazias', () => {
    const p = montarPainel({ issues: [], agora: AGORA });
    expect(p.atual).toBe(1);
    expect(p.etapas[0].issue).toBeNull();
    expect([p.criterios, p.esperando, p.emAndamento, p.semEtapa, p.fechadosNaSemana]).toEqual([[], [], [], [], []]);
  });
});

describe('tituloCurto', () => {
  it('o ticket aparece sem o prefixo do assunto', () => {
    expect(tituloCurto('Celeiro: a porta')).toBe('a porta');
    expect(tituloCurto('Pomar sem dois-pontos')).toBe('Pomar sem dois-pontos');
  });
});
