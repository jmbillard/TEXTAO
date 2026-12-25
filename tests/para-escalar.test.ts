import { describe, expect, it } from 'vitest';
import { PARA_ESCALAR_DIAS, paraEscalar, type ProducaoNaPauta } from '../src/modelo/pauta';

/* "Para escalar" (#424), a regra pura: as Produções sem dia na pauta, que quem monta a pauta leva para o dia e o
   editor. Entram as que chegaram nos últimos PARA_ESCALAR_DIAS dias, sem as arquivadas, uma por claquete (as praças
   juntas), e saem as que alguma linha da pauta já casa (`comDia`). Claquetes inventadas; 2/12/2026 é uma quarta. */

const HOJE = '2026-12-02';
const producao = (id: string, claquete: string, entradaEm: string | null, extra: Partial<ProducaoNaPauta> = {}): ProducaoNaPauta => ({ id, claquete, praca: '', etapa: 'entrada', artes: null, designers: [], alta: false, entradaEm, entregaEm: null, ...extra });
const semPraca = (chave: string) => chave.replace(/ (SP|RJ)$/, '');

describe('para escalar (#424)', () => {
  it('as recentes sem dia, uma por claquete e praça, sem as arquivadas', () => {
    const lista = paraEscalar(
      [
        producao('p1', 'Novela Sol 4/12 SP', '2026-12-01T12:00:00Z', { praca: 'SP' }),
        producao('p2', 'Novela Sol 4/12 RJ', '2026-12-01T13:00:00Z', { praca: 'RJ' }),
        producao('p3', 'Show da Tarde 3/12', '2026-11-30T12:00:00Z'),
        producao('p4', 'Bola Cheia 5/12', '2026-12-01T12:00:00Z', { etapa: 'arquivada' }),
      ],
      HOJE,
      semPraca,
    );
    expect(lista.map((c) => [c.chave, c.pracas, c.producoes])).toEqual([
      ['SHOW DA TARDE 3 12', [], ['p3']],
      ['NOVELA SOL 4 12 RJ', ['RJ'], ['p2']],
      ['NOVELA SOL 4 12 SP', ['SP'], ['p1']],
    ]);
  });

  it('sai a que já tem dia (alguma das Produções da claquete) e a que entrou antes da janela', () => {
    const velha = new Date(Date.parse(`${HOJE}T12:00:00Z`) - (PARA_ESCALAR_DIAS + 1) * 86_400_000).toISOString();
    const lista = paraEscalar(
      [producao('p1', 'Novela Sol 4/12', '2026-12-01T12:00:00Z'), producao('p2', 'Show da Tarde 3/12', '2026-11-30T12:00:00Z'), producao('p3', 'Terra Viva 6/12', velha), producao('p4', 'Mundo Animal', null)],
      HOJE,
      semPraca,
      { comDia: new Set(['p1']) },
    );
    expect(lista.map((c) => c.claquete)).toEqual(['Show da Tarde 3/12']);
  });

  it('leva as versões lidas do roteiro (a primeira Produção que diz alguma) e a Produção que dá o apelido (a da praça do nome)', () => {
    const lidas = [{ codigo: 'H', rotulo: 'hoje', conhecida: true }];
    const [c] = paraEscalar(
      [
        producao('p1', 'Novela Sol 4/12', '2026-12-01T12:00:00Z', { praca: 'RJ' }),
        producao('p2', 'Novela Sol 4/12 SP', '2026-12-01T13:00:00Z', { praca: 'SP', versoesLidas: lidas }),
      ],
      HOJE,
      semPraca,
    );
    expect([c.versoesLidas, c.comApelido]).toEqual([lidas, 'p2']);
  });

  it('a que tem card no Trello diz', () => {
    expect(paraEscalar([producao('p1', 'Novela Sol 4/12', '2026-12-01T12:00:00Z')], HOJE, semPraca, { comCard: new Set(['p1']) })[0].noTrello).toBe(true);
  });
});

describe('os escalados sem nada recebem (#424)', () => {
  it('entram vazios no fim, com o horário da posição; quem já tem coluna não repete', async () => {
    const { comOsEscalados } = await import('../src/modelo/pautaNaSanfona');
    const escala = [
      { dia: HOJE, editor: 'Rui Teixeira', ilha: '', turno: 'Manhã', horario: '6h às 15h', divide: [] },
      { dia: HOJE, editor: 'Elis Furtado', ilha: '', turno: 'Tarde', horario: '14h às 22h53', divide: [] },
      { dia: '2026-12-03', editor: 'Gil Moura', ilha: '', turno: 'Tarde', horario: '14h às 22h53', divide: [] },
    ];
    const colunas = comOsEscalados([{ editor: 'Rui Teixeira', turno: { inicio: '06:00', fim: '15:00' }, itens: [], infos: [], avisos: [] }], escala, HOJE);
    expect(colunas.map((c) => [c.editor, c.turno])).toEqual([
      ['Rui Teixeira', { inicio: '06:00', fim: '15:00' }],
      ['Elis Furtado', { inicio: '14:00', fim: '22:53' }],
    ]);
  });
});
