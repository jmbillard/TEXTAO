import { describe, expect, it } from 'vitest';
import { colunasDoDia, type LinhaDaPauta, type ProducaoNaPauta, type Turno } from '../src/modelo/pauta';
import type { EscalaNaPauta } from '../src/modelo/escalaNaPauta';
import { TURNOS_DE_FABRICA } from '../src/modelo/escala';
import { claquetesDoDia, designersDoDia, partesDaProducaoNaPauta, turnosDoDia } from '../src/modelo/pautaNaSanfona';

/* O dia aberto da Pauta na sanfona (#378): os turnos (um cartão por turno, um bloco por editor), o painel "Designers
   do dia" (a claquete na Entrada que já tem designer vai para ele; "sem designer" no fim) e a linha da produção da
   claquete ("Entrada" ou "Entrada · designer"; nas outras etapas, as artes, os designers e as praças). Nomes e
   claquetes fictícios; 1/12/2026 é uma terça. */

const DIA = '2026-12-01';
let n = 0;
const producao = (etapa: ProducaoNaPauta['etapa'], designers: string[] = [], o: Partial<ProducaoNaPauta> = {}): ProducaoNaPauta => ({ id: `p${++n}`, claquete: '', praca: '', etapa, artes: 2, designers, alta: false, entradaEm: null, entregaEm: null, ...o });
const t = (inicio: string, fim: string): Turno => ({ inicio, fim });
function linha(texto: string, editor: string, turno: Turno | null, producoes: ProducaoNaPauta[] = [], tipo: LinhaDaPauta['tipo'] = 'claquete'): LinhaDaPauta {
  return { id: `l${++n}`, dia: DIA, editor, tipo, texto, turno, versoes: [], semVersao: texto, ...(tipo === 'claquete' ? { chave: texto, producoes } : {}) };
}
const escala = (editor: string, turno: string): EscalaNaPauta => ({ dia: DIA, editor, ilha: '', turno, horario: '', divide: [] });

describe('os turnos do dia', () => {
  const linhas = [
    linha('Novela Sol 2/12', 'Ana Ribeiro', t('06:00', '15:00')),
    linha('Show da Tarde 1/12', 'Bruno Teixeira', t('14:00', '22:53')),
    linha('Jogo Final 4/12', 'Davi Rocha', t('15:00', '23:00')),
    linha('Festa da Vila 3/12', 'Carla Duarte', t('22:00', '06:00')),
    linha('Sessão Extra 1/12', '', t('08:00', '17:00')),
  ];
  const colunas = colunasDoDia(linhas);

  it('um turno por nome da escala, na ordem do dia (das 6h às 6h), com o horário de quem começa antes a quem sai depois', () => {
    const turnos = turnosDoDia(colunas, { dia: DIA, escala: [escala('Ana Ribeiro', 'Manhã'), escala('Bruno Teixeira', 'Tarde'), escala('Davi Rocha', 'Tarde'), escala('Carla Duarte', 'Madrugada')], voce: null });
    expect(turnos.map((x) => [x.nome, x.horario, x.editores.map((c) => c.editor)])).toEqual([
      ['Manhã', '06:00–15:00', ['Ana Ribeiro']],
      ['Tarde', '14:00–23:00', ['Bruno Teixeira', 'Davi Rocha']],
      ['Madrugada', '22:00–06:00', ['Carla Duarte']],
    ]);
  });

  it('o que sobrou sem editor não entra nos turnos', () => {
    const turnos = turnosDoDia(colunas, { dia: DIA, escala: [], voce: null });
    expect(turnos.flatMap((x) => x.editores.map((c) => c.editor))).not.toContain('');
  });

  it('sem o nome do turno na escala, o período em que o turno começa (a regra da Semana por dia, #98)', () => {
    const turnos = turnosDoDia(colunas, { dia: DIA, escala: [escala('Ana Ribeiro', 'Manhã')], voce: null });
    expect(turnos.map((x) => [x.nome, x.horario, x.editores.map((c) => c.editor)])).toEqual([
      ['Manhã', '06:00–15:00', ['Ana Ribeiro']],
      ['Tarde', '14:00–23:00', ['Bruno Teixeira', 'Davi Rocha']],
      ['Noite', '22:00–06:00', ['Carla Duarte']],
    ]);
  });

  it('você primeiro dentro do seu turno', () => {
    const turnos = turnosDoDia(colunas, { dia: DIA, escala: [escala('Bruno Teixeira', 'Tarde'), escala('Davi Rocha', 'Tarde')], voce: 'davi rocha' });
    expect(turnos.find((x) => x.nome === 'Tarde')!.editores.map((c) => c.editor)).toEqual(['Davi Rocha', 'Bruno Teixeira']);
  });

  it('o turno conta as claquetes dos editores dele', () => {
    const mais = colunasDoDia([...linhas, linha('Outra 1/12', 'Bruno Teixeira', t('14:00', '22:53'))]);
    const turnos = turnosDoDia(mais, { dia: DIA, escala: [escala('Bruno Teixeira', 'Tarde'), escala('Davi Rocha', 'Tarde')], voce: null });
    expect(turnos.find((x) => x.nome === 'Tarde')!.n).toBe(3);
  });

  it('sem horário nem escala, "sem horário", no fim', () => {
    const turnos = turnosDoDia(colunasDoDia([linha('A 1/12', 'Rita Fontes', null), linha('B 1/12', 'Ana Ribeiro', t('06:00', '15:00'))]), { dia: DIA, escala: [], voce: null });
    expect(turnos.map((x) => [x.nome, x.horario])).toEqual([
      ['Manhã', '06:00–15:00'],
      ['', 'sem horário'],
    ]);
  });
});

describe('sem escala, pelos Turnos da edição (#392)', () => {
  const turnos = TURNOS_DE_FABRICA;
  const linhas = [
    linha('Novela Sol 2/12', 'Ana Ribeiro', t('06:00', '15:00')),
    linha('Show da Tarde 1/12', 'Bruno Teixeira', t('14:00', '22:53')),
    linha('Festa da Vila 3/12', 'Carla Duarte', t('22:00', '06:00')),
  ];

  it('o editor das 22h cai na Madrugada (22h às 6h), como na planilha', () => {
    const r = turnosDoDia(colunasDoDia(linhas), { dia: DIA, escala: [], turnos, voce: null });
    expect(r.map((x) => [x.nome, x.editores.map((c) => c.editor)])).toEqual([
      ['Manhã', ['Ana Ribeiro']],
      ['Tarde', ['Bruno Teixeira']],
      ['Madrugada', ['Carla Duarte']],
    ]);
  });

  it('casa pelo início do horário padrão do turno, com o nome que a Configuração deu', () => {
    const meus = [{ id: 'fechamento', nome: 'Fechamento', horario: '21h às 4h' }];
    const r = turnosDoDia(colunasDoDia([linha('A 1/12', 'Rita Fontes', t('21:00', '04:00'))]), { dia: DIA, escala: [], turnos: meus, voce: null });
    expect(r.map((x) => [x.nome, x.horario])).toEqual([['Fechamento', '21:00–04:00']]);
  });

  it('vale o turno que contém o horário (#399): sem escala, o editor das 4h cai na Madrugada (22h às 6h)', () => {
    const r = turnosDoDia(colunasDoDia([linha('A 1/12', 'Rita Fontes', t('21:00', '04:00')), linha('B 1/12', 'Gil Moura', t('07:00', '16:00')), linha('C 1/12', 'Ivo Lins', t('04:00', '12:00'))]), { dia: DIA, escala: [], turnos, voce: null });
    expect(r.map((x) => [x.nome, x.editores.map((c) => c.editor)])).toEqual([
      ['Manhã', ['Gil Moura']],
      ['Noite', ['Rita Fontes']],
      ['Madrugada', ['Ivo Lins']],
    ]);
  });

  it('com mais de um turno que contém o horário, o que começou por último: 21h na Noite (20h), e não na Tarde (14h)', () => {
    const r = turnosDoDia(colunasDoDia([linha('A 1/12', 'Rita Fontes', t('21:00', '04:00'))]), { dia: DIA, escala: [], turnos, voce: null });
    expect(r.map((x) => x.nome)).toEqual(['Noite']);
  });

  it('com os turnos da Configuração, o que contém o horário', () => {
    const meus = [{ id: 'cedo', nome: 'Cedo', horario: '5h às 14h' }, { id: 'fechamento', nome: 'Fechamento', horario: '18h às 3h' }];
    const r = turnosDoDia(colunasDoDia([linha('A 1/12', 'Rita Fontes', t('21:00', '04:00')), linha('B 1/12', 'Gil Moura', t('09:00', '18:00'))]), { dia: DIA, escala: [], turnos: meus, voce: null });
    expect(r.map((x) => [x.nome, x.editores.map((c) => c.editor)])).toEqual([
      ['Cedo', ['Gil Moura']],
      ['Fechamento', ['Rita Fontes']],
    ]);
  });

  it('o horário fora de todos os turnos: o de início mais próximo (#397)', () => {
    const meus = [{ id: 'cedo', nome: 'Cedo', horario: '5h às 10h' }, { id: 'fechamento', nome: 'Fechamento', horario: '18h às 3h' }];
    const r = turnosDoDia(colunasDoDia([linha('A 1/12', 'Rita Fontes', t('15:00', '23:00')), linha('B 1/12', 'Gil Moura', t('11:00', '20:00'))]), { dia: DIA, escala: [], turnos: meus, voce: null });
    expect(r.map((x) => [x.nome, x.editores.map((c) => c.editor)])).toEqual([
      ['Cedo', ['Gil Moura']],
      ['Fechamento', ['Rita Fontes']],
    ]);
  });

  it('pelos de fábrica: 15h na Tarde (14h às 23h) e 19h também, que a Tarde contém; com o mesmo nome, o mesmo cartão', () => {
    const r = turnosDoDia(colunasDoDia([...linhas, linha('Jogo Final 4/12', 'Davi Rocha', t('15:00', '23:00')), linha('Outra 1/12', 'Eva Nunes', t('19:00', '01:00'))]), { dia: DIA, escala: [], turnos, voce: null });
    expect(r.map((x) => [x.nome, x.editores.map((c) => c.editor)])).toEqual([
      ['Manhã', ['Ana Ribeiro']],
      ['Tarde', ['Bruno Teixeira', 'Davi Rocha', 'Eva Nunes']],
      ['Madrugada', ['Carla Duarte']],
    ]);
  });

  it('o nome do turno na escala vence; o mesmo nome pelos turnos junta no mesmo cartão', () => {
    const r = turnosDoDia(colunasDoDia(linhas), { dia: DIA, escala: [escala('Ana Ribeiro', 'Madrugada')], turnos, voce: null });
    expect(r.map((x) => [x.nome, x.editores.map((c) => c.editor)])).toEqual([
      ['Madrugada', ['Ana Ribeiro', 'Carla Duarte']],
      ['Tarde', ['Bruno Teixeira']],
    ]);
  });
});

describe('os Designers do dia', () => {
  it('cada designer com as claquetes dele; a claquete na Entrada que já tem designer vai para ele; "sem designer" no fim', () => {
    const a = linha('A 1/12', 'Ana Ribeiro', null, [producao('produzindo', ['Lia Moraes'])]);
    const b = linha('B 1/12', 'Ana Ribeiro', null, [producao('entrada', ['Dora Lima'])]);
    const c = linha('C 1/12', 'Bruno Teixeira', null, [producao('entrada')]);
    const d = linha('D 1/12', '', null, []);
    const e = linha('E 1/12', 'Bruno Teixeira', null, [producao('entregue', ['Lia Moraes'])]);
    expect(designersDoDia([a, b, c, d, e]).map((x) => [x.designer, x.itens.map((l) => l.texto)])).toEqual([
      ['Dora Lima', ['B 1/12']],
      ['Lia Moraes', ['A 1/12', 'E 1/12']],
      ['', ['C 1/12', 'D 1/12']],
    ]);
  });
  it('a claquete com dois designers aparece com cada um', () => {
    const a = linha('A 1/12', 'Ana Ribeiro', null, [producao('produzindo', ['Lia Moraes']), producao('produzindo', ['Dora Lima'], { praca: 'SP' })]);
    expect(designersDoDia([a]).map((x) => x.designer)).toEqual(['Dora Lima', 'Lia Moraes']);
  });
  it('a Produção arquivada não dá designer; sem claquete, ninguém', () => {
    expect(designersDoDia([linha('A 1/12', 'X', null, [producao('arquivada', ['Lia Moraes'])])]).map((x) => x.designer)).toEqual(['']);
    expect(designersDoDia([])).toEqual([]);
  });
});

describe('as claquetes do dia (a Conta da sanfona)', () => {
  it('as claquetes do dia, de todos os editores e do que sobrou; com `comSobra` falso, sem o que sobrou', () => {
    const ls = [linha('A 1/12', 'Ana Ribeiro', null), linha('B 1/12', '', null), linha('aviso', '', null, [], 'aviso'), { ...linha('C 2/12', 'Ana Ribeiro', null), dia: '2026-12-02' }];
    expect(claquetesDoDia(ls, DIA, true).map((l) => l.texto)).toEqual(['A 1/12', 'B 1/12']);
    expect(claquetesDoDia(ls, DIA, false).map((l) => l.texto)).toEqual(['A 1/12']);
  });
});

describe('a linha da produção da claquete', () => {
  it('na Entrada, só "Entrada" ou "Entrada · designer"', () => {
    expect(partesDaProducaoNaPauta([producao('entrada')])).toEqual({ etapa: 'entrada', partes: [] });
    expect(partesDaProducaoNaPauta([producao('entrada', ['Dora Lima'], { praca: 'SP' })])).toEqual({ etapa: 'entrada', partes: ['Dora Lima'] });
  });
  it('nas outras etapas, as artes (com as prontas), os designers e as praças', () => {
    expect(partesDaProducaoNaPauta([producao('produzindo', ['Lia Moraes'], { praca: 'SP', prontas: 1 })])).toEqual({ etapa: 'produzindo', partes: ['1 de 2 artes', 'Lia Moraes', 'SP'] });
  });
  it('sem Produção, nada', () => {
    expect(partesDaProducaoNaPauta([])).toBeNull();
  });
});
