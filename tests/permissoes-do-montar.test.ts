// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { oQuePodeNoMontar, permissaoDaAcaoNoMontar, recusaDaAcaoNoMontar, recusaDoDiaNoMontar, veOMotivoDaAusencia } from '../src/modelo/permissoesDoMontar';
import { permissaoDaSecao, podeMudarASecao, podeSalvarSecoes, veASecao, veSecoesDaPauta } from '../src/modelo/paginasDaConfiguracao';

/* A Escala da edição separada da pauta (#373): a pauta é o que cada editor edita (as claquetes, as infos, os avisos, o
   recado, distribuir e publicar); a Escala da edição, onde cada um está (as posições: o editor, o turno, a ilha e o
   horário), as ausências, o Repetir e os turnos da edição. As mesmas regras no servidor (que recusa) e na tela. */

const SO_PAUTA = ['ver', 'pauta'];
const SO_ESCALA = ['ver', 'escala-edicao'];
const AS_DUAS = ['ver', 'pauta', 'escala-edicao'];

const posicao = (id: string, m: Record<string, unknown> = {}) => ({ id, turno: 'manha', editor: 'Rui Teixeira', ilha: 'avid-46', horario: '6h às 15h', demandas: [{ id: `${id}-d`, texto: 'Noite de Gala 27/11' }], avisos: [], ...m });
const dia = (posicoes: ReturnType<typeof posicao>[], recado = '') => ({ posicoes, recado });

describe('o que cada permissão pode no Montar a pauta', () => {
  it('quem tem uma das duas entra; cada uma libera a sua parte; o Colar da planilha (as duas juntas) pede as duas', () => {
    expect(oQuePodeNoMontar(SO_PAUTA)).toEqual({ entra: true, pauta: true, escala: false, colar: false });
    expect(oQuePodeNoMontar(SO_ESCALA)).toEqual({ entra: true, pauta: false, escala: true, colar: false });
    expect(oQuePodeNoMontar(AS_DUAS)).toEqual({ entra: true, pauta: true, escala: true, colar: true });
    expect(oQuePodeNoMontar(['ver', 'editar'])).toEqual({ entra: false, pauta: false, escala: false, colar: false });
  });

  it('as ações: a pauta (claquetes, publicar, distribuir) e a escala (Repetir, escalar, as ausências)', () => {
    for (const acao of ['conferida', 'publicar', 'desfazer', 'distribuir', 'desfazer-distribuicao', 'escolher', 'para-distribuir', 'levar', 'mover', 'devolver', 'para-distribuir/tirar']) expect(permissaoDaAcaoNoMontar(acao), acao).toBe('pauta');
    for (const acao of ['repetir', 'escalar', 'ausencias', 'ausencias/apagar', 'tirar']) expect(permissaoDaAcaoNoMontar(acao), acao).toBe('escala-edicao');
    expect(recusaDaAcaoNoMontar(SO_ESCALA, 'publicar')).toMatch(/monta a pauta/);
    expect(recusaDaAcaoNoMontar(SO_PAUTA, 'repetir')).toMatch(/Escala da edição/);
    expect(recusaDaAcaoNoMontar(SO_PAUTA, 'ausencias')).toMatch(/Escala da edição/);
    expect(recusaDaAcaoNoMontar(AS_DUAS, 'repetir')).toBeNull();
    expect(recusaDaAcaoNoMontar(SO_PAUTA, 'publicar')).toBeNull();
  });
});

describe('gravar o dia (o PUT): cada um só muda a sua parte', () => {
  const antes = dia([posicao('p1'), posicao('p2', { turno: 'tarde', editor: 'Elis Furtado', demandas: [] })], 'recado');

  it('só com a pauta: as claquetes, as infos, os avisos e o recado mudam; as posições, não', () => {
    const comClaquete = dia([posicao('p1', { demandas: [{ id: 'p1-d', texto: 'Noite de Gala 27/11' }, { id: 'x', texto: 'OBS: com áudio' }], avisos: [{ id: 'a', texto: 'chega cedo' }] }), antes.posicoes[1]], 'outro recado');
    expect(recusaDoDiaNoMontar(SO_PAUTA, antes, comClaquete)).toBeNull();
    for (const mudanca of [{ editor: 'Gil Souza' }, { ilha: '' }, { horario: '7h às 16h' }, { turno: 'noite' }]) expect(recusaDoDiaNoMontar(SO_PAUTA, antes, dia([posicao('p1', mudanca), antes.posicoes[1]], 'recado')), JSON.stringify(mudanca)).toMatch(/Escala da edição/);
    // posição nova ou tirada também é escala
    expect(recusaDoDiaNoMontar(SO_PAUTA, antes, dia([...antes.posicoes, posicao('p3', { demandas: [] })], 'recado'))).toMatch(/Escala da edição/);
    expect(recusaDoDiaNoMontar(SO_PAUTA, antes, dia([antes.posicoes[0]], 'recado'))).toMatch(/Escala da edição/);
  });

  it('só com a escala: as posições mudam, entram e saem vazias; as claquetes, os avisos e o recado, não', () => {
    expect(recusaDoDiaNoMontar(SO_ESCALA, antes, dia([posicao('p1', { editor: 'Gil Souza', ilha: '', horario: '7h às 16h' }), posicao('p3', { demandas: [] })], 'recado'))).toBeNull();
    expect(recusaDoDiaNoMontar(SO_ESCALA, antes, dia([posicao('p1', { demandas: [] }), antes.posicoes[1]], 'recado'))).toMatch(/monta a pauta/);
    // tirar a posição com claquete leva a claquete junto
    expect(recusaDoDiaNoMontar(SO_ESCALA, antes, dia([antes.posicoes[1]], 'recado'))).toMatch(/monta a pauta/);
    expect(recusaDoDiaNoMontar(SO_ESCALA, antes, dia([antes.posicoes[0], posicao('p2', { turno: 'tarde', editor: 'Elis Furtado', demandas: [], avisos: [{ id: 'a', texto: 'oi' }] })], 'recado'))).toMatch(/monta a pauta/);
    expect(recusaDoDiaNoMontar(SO_ESCALA, antes, dia(antes.posicoes, 'outro'))).toMatch(/monta a pauta/);
    expect(recusaDoDiaNoMontar(SO_ESCALA, antes, dia([...antes.posicoes, posicao('p3')], 'recado'))).toMatch(/monta a pauta/);
  });

  it('com as duas, tudo; sem nenhuma mudança, ninguém é recusado', () => {
    expect(recusaDoDiaNoMontar(AS_DUAS, antes, dia([posicao('p9', { demandas: [] })], 'x'))).toBeNull();
    expect(recusaDoDiaNoMontar(SO_PAUTA, antes, antes)).toBeNull();
    expect(recusaDoDiaNoMontar(SO_ESCALA, antes, antes)).toBeNull();
    // a vaga sem motivo vale o mesmo que a vaga vazia
    expect(recusaDoDiaNoMontar(SO_PAUTA, dia([posicao('p1', { vaga: '' })]), dia([posicao('p1')]))).toBeNull();
  });
});

describe('a Configuração › Edição e Arte (#373): cada seção, pela sua permissão', () => {
  it('os turnos da edição são da Escala da edição; os da arte, da escala da arte; o cartão do Teams, da pauta', () => {
    expect(permissaoDaSecao).toEqual({ turnos: 'escala-edicao', turnosDaArte: 'escala-arte', turnosDePlantao: 'escala-arte', teams: 'pauta' });
    // #384: os turnos de plantão são da escala da arte, como os turnos da arte
    expect(podeSalvarSecoes({ turnosDePlantao: [] }, ['ver', 'escala-arte'])).toBe(true);
    expect(podeSalvarSecoes({ turnosDePlantao: [] }, SO_PAUTA)).toBe(false);
    expect(podeSalvarSecoes({ turnos: [] }, SO_ESCALA)).toBe(true);
    expect(podeSalvarSecoes({ turnos: [] }, SO_PAUTA)).toBe(false);
    expect(podeSalvarSecoes({ turnosDaArte: [] }, SO_PAUTA)).toBe(false);
    expect(podeSalvarSecoes({ turnosDaArte: [] }, ['ver', 'escala-arte'])).toBe(true);
    expect(podeSalvarSecoes({ teams: [] }, SO_PAUTA)).toBe(true);
    expect(podeSalvarSecoes({ teams: [], turnos: [] }, SO_PAUTA)).toBe(false);
    expect(podeSalvarSecoes({ teams: [], turnos: [] }, AS_DUAS)).toBe(true);
    // o que não é dessas seções continua só do administrador
    expect(podeSalvarSecoes({ turnos: [], pracas: {} }, AS_DUAS)).toBe(false);
    expect(podeSalvarSecoes({}, AS_DUAS)).toBe(false);
    expect(podeSalvarSecoes(null, AS_DUAS)).toBe(false);
  });

  it('lê as seções quem tem uma das três', () => {
    expect(veSecoesDaPauta(SO_PAUTA)).toBe(true);
    expect(veSecoesDaPauta(SO_ESCALA)).toBe(true);
    expect(veSecoesDaPauta(['ver', 'escala-arte'])).toBe(true);
    expect(veSecoesDaPauta(['ver', 'ilhas'])).toBe(false);
  });
});

describe('os turnos só para ler e as ausências para a Escala da edição (#380)', () => {
  const ESCALA_DA_ARTE = ['ver', 'escala-arte'];
  it('as duas seções de turnos aparecem para quem tem a pauta, a Escala da edição ou a escala da arte; o cartão do Teams, só para a pauta', () => {
    for (const quem of [SO_PAUTA, SO_ESCALA, ESCALA_DA_ARTE]) {
      expect(veASecao('turnos', quem), quem.join()).toBe(true);
      expect(veASecao('turnosDaArte', quem), quem.join()).toBe(true);
    }
    expect(veASecao('teams', SO_PAUTA)).toBe(true);
    expect(veASecao('teams', SO_ESCALA)).toBe(false);
    expect(veASecao('teams', ESCALA_DA_ARTE)).toBe(false);
    expect(veASecao('turnos', ['ver', 'ilhas'])).toBe(false);
  });

  it('cada um muda só os turnos da sua permissão; os outros ficam só para ler', () => {
    expect([podeMudarASecao('turnos', SO_ESCALA), podeMudarASecao('turnosDaArte', SO_ESCALA)]).toEqual([true, false]);
    expect([podeMudarASecao('turnos', ESCALA_DA_ARTE), podeMudarASecao('turnosDaArte', ESCALA_DA_ARTE)]).toEqual([false, true]);
    expect([podeMudarASecao('turnos', SO_PAUTA), podeMudarASecao('turnosDaArte', SO_PAUTA)]).toEqual([false, false]);
  });

  it('o motivo da ausência é de quem monta a pauta ou tem a Escala da edição', () => {
    expect(veOMotivoDaAusencia(SO_PAUTA)).toBe(true);
    expect(veOMotivoDaAusencia(SO_ESCALA)).toBe(true);
    expect(veOMotivoDaAusencia(AS_DUAS)).toBe(true);
    expect(veOMotivoDaAusencia(['ver', 'editar'])).toBe(false);
    expect(veOMotivoDaAusencia(ESCALA_DA_ARTE)).toBe(false);
    expect(veOMotivoDaAusencia(undefined)).toBe(false);
  });
});
