// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes } from '../servidor/producoes.mjs';

/* A autoria do Trello (#399) também no histórico: o "quem" das artes renomeadas no card (renomeadasNoCard, que lê os
   nomes das artes) e a lista de mudanças da API (mudancasDepoisDe). A ação do membro dono do token, ou a feita por um
   app (o Butler), aparece como "automação do Trello", nunca com o nome do dono. Ids e nomes inventados. */

const DONO = { id: 'membroDoTokenFalso', nome: 'Dono do Token' };
const OUTRA = { id: 'membroOutro', nome: 'Juliana Ficticia' };

function montar() {
  const db = abrirBanco(':memory:');
  const producoes = criarProducoes(db, { membroDoToken: () => DONO.id });
  producoes.anotar([{ tipo: 'criada', cardId: 'cardFalso', claquete: 'Festa da Vila 3/12 SP', antes: null, depois: 'entrada', quem: OUTRA, quando: '2026-12-01T10:00:00.000Z', acao: 'acaoCriada' }]);
  const id = producoes.buscar({ card: 'cardFalso' })[0].id as string;
  return { producoes, id };
}

describe('a autoria do Trello no histórico (#399)', () => {
  it('as artes renomeadas no Trello: o dono do token e o app são a automação; o outro membro, o nome', () => {
    const { producoes, id } = montar();
    const quem = [DONO, { ...OUTRA, app: 'appFalso' }, OUTRA];
    const mudancas = [
      { tipo: 'arte-incluida', antes: null, depois: 'HOJE' },
      { tipo: 'arte-incluida', antes: null, depois: 'AMANHÃ' },
      { tipo: 'arte-incluida', antes: null, depois: 'DOMINGO' },
      { tipo: 'arte-renomeada', antes: 'HOJE', depois: 'HOJE NA TV' },
      { tipo: 'arte-renomeada', antes: 'AMANHÃ', depois: 'AMANHÃ NA TV' },
      { tipo: 'arte-renomeada', antes: 'DOMINGO', depois: 'DOMINGO NA TV' },
    ];
    let n = 0;
    producoes.doChecklist(id, mudancas, null, () => new Date(Date.UTC(2026, 11, 1, 11, n++)).toISOString(), (m: { tipo: string; depois: string }) => (m.tipo === 'arte-renomeada' ? quem[['HOJE NA TV', 'AMANHÃ NA TV', 'DOMINGO NA TV'].indexOf(m.depois)] : OUTRA));
    // #487: a lista das renomeadas no card (o que reescrevia o roteiro) saiu; a linha do tempo diz o mesmo
    const r = (producoes.linhaDoTempo({ producao: id }).eventos as { tipo: string; depois: string; quem: string | null }[]).filter((e) => e.tipo === 'arte-renomeada');
    expect(r.map((x) => [x.depois, x.quem])).toEqual([
      ['HOJE NA TV', 'automação do Trello'],
      ['AMANHÃ NA TV', 'automação do Trello'],
      ['DOMINGO NA TV', 'Juliana Ficticia'],
    ]);
  });

  it('a lista de mudanças da API: a do dono do token é da automação, com a marca; a do outro membro, o nome', () => {
    const { producoes, id } = montar();
    producoes.anotar([
      { tipo: 'etapa', cardId: 'cardFalso', antes: 'entrada', depois: 'produzindo', quem: DONO, quando: '2026-12-01T11:00:00.000Z', acao: 'acaoDoDono' },
      { tipo: 'etapa', cardId: 'cardFalso', antes: 'produzindo', depois: 'entregue', quem: OUTRA, quando: '2026-12-01T12:00:00.000Z', acao: 'acaoDaOutra' },
    ]);
    const r = producoes.mudancasDepoisDe(id, '2000-01-01T00:00:00.000Z') as { tipo: string; quem: { nome: string } | null; automacao?: boolean }[];
    const etapas = r.filter((m) => m.tipo === 'etapa');
    expect(etapas.map((m) => [m.quem?.nome, !!m.automacao])).toEqual([
      ['automação do Trello', true],
      ['Juliana Ficticia', false],
    ]);
    expect(JSON.stringify(r)).not.toContain('Dono do Token');
  });
});
