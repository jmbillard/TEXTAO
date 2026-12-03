/* A linha do tempo da Produção desde a primeira letra (#427, spec #421): as versões do Roteiro escrito no PROMeiro e
   os passos da aprovação (mandou, reprovou com o motivo e os comentários, corrigiu, reenviou) viram eventos da linha do
   tempo da Produção, num grupo novo antes da Entrada, "Escrita e aprovação". Nomes fictícios. */
import { describe, expect, it } from 'vitest';
import { eventosDaEscrita } from '../src/modelo/escritaNaLinhaDoTempo';
import { gruposDaLinhaDoTempo } from '../src/modelo/gruposDaLinhaDoTempo';
import { linhaDoTempoDaRevisao, linhaDoTempoDoCard, type EventoDaLinha, type ItemDaLinhaDoTempo } from '../src/modelo/linhaDoTempo';
import type { PassoDaAprovacao } from '../src/modelo/aprovacao';

const MARINA = { nome: 'Marina Teles', email: 'marina.teles@exemplo.com' };
const LIA = { nome: 'Lia Moraes', email: 'lia.moraes@exemplo.com' };
const h = (hora: string) => `2099-12-01T${hora}:00.000Z`;
const versao = (motivo: string, hora: string, por = MARINA) => ({ criadoEm: h(hora), por, motivo });
const passo = (p: PassoDaAprovacao['passo'], hora: string, por: typeof MARINA, motivo = ''): PassoDaAprovacao => ({ passo: p, por, em: h(hora), motivo });

/** A história inteira do escrito: começou, editou, mandou, foi reprovado, corrigiu, reenviou e foi aprovado. */
const HISTORIA = {
  versoes: [versao('começou', '09:00'), versao('edição', '09:20'), versao('corrigiu', '11:00'), versao('enviado', '12:00', LIA)],
  passos: [passo('mandou', '10:00', MARINA), passo('reprovou', '10:30', LIA, 'Falta o horário.'), passo('mandou', '11:30', MARINA), passo('aprovou', '12:00', LIA)],
  comentarios: [
    { criadoEm: h('10:10'), autor: LIA, fio: null },
    { criadoEm: h('10:20'), autor: LIA, fio: null },
    // a resposta e o comentário de outra pessoa não contam
    { criadoEm: h('10:25'), autor: LIA, fio: 'c1' },
    { criadoEm: h('10:26'), autor: MARINA, fio: null },
  ],
};
/** Os eventos da Produção que nasceu da aprovação (#426), a etapa e a entrega. */
const DA_PRODUCAO: EventoDaLinha[] = [
  { tipo: 'criada', antes: null, depois: 'entrada', quem: LIA.nome, quando: '2099-12-01T12:00:00.500Z', origem: 'PROMeiro' },
  { tipo: 'aprovacao', campo: 'aprovou', antes: null, depois: null, quem: LIA.nome, quando: '2099-12-01T12:00:00.500Z', origem: 'PROMeiro' },
  { tipo: 'etapa', antes: 'entrada', depois: 'produzindo', quem: 'Rafael Dias', quando: h('13:00'), origem: 'PROMeiro' },
  { tipo: 'etapa', antes: 'produzindo', depois: 'entregue', quem: 'Rafael Dias', quando: h('15:00'), origem: 'PROMeiro' },
  { tipo: 'editada', campo: '2099-12-01', antes: null, depois: 'editada', quem: 'Elis Furtado', quando: h('17:00'), origem: 'PROMeiro' },
];

describe('os eventos da escrita e da aprovação (#427)', () => {
  it('as versões do escrito e os passos viram eventos; a foto do envio, o aprovou e o mudou ficam com a Produção', () => {
    const eventos = eventosDaEscrita(HISTORIA);
    expect(eventos.map((e) => [e.tipo, e.campo, e.quem, e.quando])).toEqual([
      ['escrita', 'começou', 'Marina Teles', h('09:00')],
      ['escrita', 'edição', 'Marina Teles', h('09:20')],
      ['aprovacao', 'mandou', 'Marina Teles', h('10:00')],
      ['aprovacao', 'reprovou', 'Lia Moraes', h('10:30')],
      ['escrita', 'corrigiu', 'Marina Teles', h('11:00')],
      ['aprovacao', 'reenviou', 'Marina Teles', h('11:30')],
    ]);
    expect(eventos.every((e) => e.origem === 'PROMeiro')).toBe(true);
    // o reprovou leva o motivo e a conta dos comentários que quem reprovou deixou naquela ida
    expect(eventos[3]).toMatchObject({ depois: 'Falta o horário.', antes: '2' });
  });
  it('sem o escrito (o roteiro de fora), nenhum evento', () => {
    expect(eventosDaEscrita({ versoes: [], passos: [] })).toEqual([]);
  });
});

describe('a linha inteira no card, da primeira letra à editada (#427)', () => {
  const itens = linhaDoTempoDoCard([...eventosDaEscrita(HISTORIA), ...DA_PRODUCAO]);
  it('as frases, da mais nova à mais velha', () => {
    expect(itens.map((i) => i.texto)).toEqual([
      'Elis Furtado marcou como editada (a da Pauta de ter 1/12)',
      'Rafael Dias entregou',
      'Rafael Dias em produção',
      'Lia Moraes aprovou o roteiro',
      'Lia Moraes entrou na Entrada',
      'Marina Teles reenviou para aprovação',
      'Marina Teles corrigiu o texto',
      'Lia Moraes reprovou o roteiro, com 2 comentários: Falta o horário.',
      'Marina Teles mandou para aprovação',
      'Marina Teles editou o texto',
      'Marina Teles começou o texto',
    ]);
  });
  it('o que veio antes do card, e a aprovação que o fez nascer, ficam na etapa "escrita"', () => {
    expect(itens.filter((i) => i.etapa === 'escrita').map((i) => i.acao)).toEqual(['aprovou o roteiro', 'reenviou para aprovação', 'corrigiu o texto', 'reprovou o roteiro, com 2 comentários: Falta o horário.', 'mandou para aprovação', 'editou o texto', 'começou o texto']);
    expect(itens.find((i) => i.acao === 'entrou na Entrada')?.etapa).toBe('entrada');
  });
  it('o grupo novo, "Escrita e aprovação", vem antes da Entrada (o último da lista, que vai de trás para a frente)', () => {
    const grupos = gruposDaLinhaDoTempo(itens, { por: 'etapa' });
    expect(grupos.map((g) => [g.id, g.nome, g.itens.length])).toEqual([
      ['entregue', 'Entregue', 2],
      ['produzindo', 'Produzindo', 1],
      ['entrada', 'Entrada', 1],
      ['escrita', 'Escrita e aprovação', 7],
    ]);
  });
  it('reprovou sem motivo nem comentário, e com um comentário só', () => {
    const frase = (motivo: string, n: number) =>
      linhaDoTempoDoCard(eventosDaEscrita({ versoes: [], passos: [passo('mandou', '10:00', MARINA), passo('reprovou', '10:30', LIA, motivo)], comentarios: HISTORIA.comentarios.slice(0, n) }))[0].texto;
    expect(frase('', 0)).toBe('Lia Moraes reprovou o roteiro');
    expect(frase('', 1)).toBe('Lia Moraes reprovou o roteiro, com 1 comentário');
    expect(frase('Falta o horário.', 0)).toBe('Lia Moraes reprovou o roteiro: Falta o horário.');
  });
  it('depois do card, o texto mudado e a volta pela aprovação ficam na etapa do card naquela hora', () => {
    const depois = linhaDoTempoDoCard([
      ...eventosDaEscrita({ versoes: [...HISTORIA.versoes, versao('edição', '13:30')], passos: [...HISTORIA.passos, passo('mudou', '13:30', MARINA), passo('reprovou', '13:40', LIA), passo('mandou', '13:50', MARINA)], comentarios: [] }),
      ...DA_PRODUCAO,
    ]);
    expect(depois.filter((i) => i.quando >= h('13:30') && i.quando < h('15:00')).map((i) => [i.acao, i.etapa])).toEqual([
      ['reenviou para aprovação', 'produzindo'],
      ['reprovou o roteiro', 'produzindo'],
      ['editou o texto', 'produzindo'],
    ]);
  });
  it('sem a escrita (a Produção de antes, ou a de fora), nada muda: o aprovou fica na Entrada', () => {
    expect(linhaDoTempoDoCard(DA_PRODUCAO).find((i) => i.acao === 'aprovou o roteiro')?.etapa).toBe('entrada');
  });
});

describe('a linha inteira na revisão (#427)', () => {
  it('a escrita no grupo dela; o "chegou" e as versões da cópia, antes do card, continuam em "Na revisão"', () => {
    const doTexto: ItemDaLinhaDoTempo[] = [{ quando: '2099-12-01T12:00:00.100Z', texto: 'Lia Moraes criou o texto', quem: 'Lia Moraes', acao: 'criou o texto', doPROMeiro: true }];
    const itens = linhaDoTempoDaRevisao({ eventos: [...eventosDaEscrita(HISTORIA), ...DA_PRODUCAO], chegou: '2099-12-01T12:00:00.100Z', doTexto });
    const etapaDe = (acao: string) => itens.find((i) => i.acao === acao)?.etapa;
    expect(etapaDe('chegou')).toBe('revisao');
    expect(etapaDe('criou o texto')).toBe('revisao');
    expect(etapaDe('começou o texto')).toBe('escrita');
    expect(gruposDaLinhaDoTempo(itens, { por: 'etapa' }).map((g) => g.nome)).toEqual(['Entregue', 'Produzindo', 'Entrada', 'Na revisão', 'Escrita e aprovação']);
  });
});
