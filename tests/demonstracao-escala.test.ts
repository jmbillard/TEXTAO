// @vitest-environment node
/* A escala dos dados de partida gira com o dia em que a demonstração começa (#581): em qualquer dia da semana há
   gente da arte trabalhando, uma pessoa de folga e uma de plantão, e nenhum prazo cai num dia (nem numa hora) sem
   ninguém da arte. O relógio fica parado em cada um dos sete dias de uma semana, e a demonstração sobe nele. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { MARCA_DA_DEMO, PESSOAS_DA_DEMO } from '../servidor/demonstracao.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarInstanciaDaDemo, pedirAoApp } from '../servidor/demonstracao-instancia.mjs';
import { diaEmSaoPaulo } from '../src/modelo/pauta';

type Instancia = Awaited<ReturnType<typeof criarInstanciaDaDemo>>;
type DiaNaEscala = { dia: string; estado: string; plantao?: boolean };
type NoDia = { trabalhou: boolean; motivo: string; inicio: string | null; fim: string | null };

const ENV = { DEMO: '1', DEMO_SENHA: 'senha-inventada-da-demo' };
const DA_ARTE = (PESSOAS_DA_DEMO as { email: string; cadastro?: string }[]).filter((p) => p.cadastro === 'designers').map((p) => p.email);
const DIA = 86_400_000;
// uma semana qualquer, de segunda a domingo, às 11h de São Paulo
const SEMANA = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07', '2026-03-08'];
const NOMES = ['numa segunda', 'numa terça', 'numa quarta', 'numa quinta', 'numa sexta', 'num sábado', 'num domingo'];

const como = (inst: Instancia, email: string) => {
  const id = inst.sessoes.abrir(email, MARCA_DA_DEMO);
  return async (caminho: string) => (await pedirAoApp(inst.app(), { caminho, cookie: `promeiro_sessao=${id}` })) as { status: number; corpo: any };
};
/** O instante em São Paulo, como a escala escreve: "AAAA-MM-DDTHH:MM". */
const emSaoPaulo = (iso: string) => new Date(Date.parse(iso) - 3 * 3_600_000).toISOString().slice(0, 16);

describe('a escala dos dados de partida gira com o dia da semana (#581)', () => {
  let inst: Instancia | null = null;
  beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true }));
  afterEach(async () => {
    await inst?.fechar();
    inst = null;
    vi.useRealTimers();
  });

  it.each(SEMANA.map((dia, i) => [NOMES[i], dia]))('começando %s (%s)', async (_nome, hoje) => {
    vi.setSystemTime(new Date(`${hoje}T11:00:00-03:00`));
    inst = await criarInstanciaDaDemo({ pasta: '', env: ENV, abrirBanco, criarApp, memoria: true, log: () => {} });
    const i = inst!;
    expect(diaEmSaoPaulo()).toBe(hoje);

    // o Hoje de cada pessoa da arte: o primeiro dia da Minha escala é hoje
    const noHoje: DiaNaEscala[] = [];
    for (const email of DA_ARTE) {
      const escala = (await como(i, email)('/api/inicio')).corpo.escala;
      const dia = escala?.minhas.find((m: { equipe: string }) => m.equipe === 'arte')?.dias[0];
      expect(dia?.dia, email).toBe(hoje);
      noHoje.push(dia);
    }
    // no sábado e no domingo, todo dia trabalhado é plantão (o glossário): quem trabalha conta com quem está de plantão
    expect(noHoje.filter((d) => d.estado === 'trabalha').length, 'trabalhando').toBeGreaterThanOrEqual(2);
    expect(noHoje.filter((d) => d.estado === 'folga').length, 'de folga').toBeGreaterThanOrEqual(1);
    expect(noHoje.filter((d) => d.estado === 'trabalha' && d.plantao).length, 'de plantão').toBeGreaterThanOrEqual(1);

    // a escala de cada dia: das duas semanas de história às duas seguintes, todo dia tem alguém da arte
    const nara = como(i, DA_ARTE[0]);
    const noDia = async (dia: string) => Promise.all(DA_ARTE.map(async (email) => (await nara(`/api/escala-da-arte/dia?email=${encodeURIComponent(email)}&dia=${dia}`)).corpo as NoDia));
    for (let n = -14; n <= 14; n++) {
      const dia = diaEmSaoPaulo(Date.now() + n * DIA);
      expect((await noDia(dia)).some((r) => r.trabalhou), `alguém da arte em ${dia}`).toBe(true);
    }

    // os prazos: no dia e na hora do prazo, alguém da arte está no turno
    const prazos = i.db().prepare('SELECT claquete, prazo_em FROM producoes WHERE prazo_em IS NOT NULL').all() as { claquete: string; prazo_em: string }[];
    expect(prazos.length).toBeGreaterThanOrEqual(2);
    for (const { claquete, prazo_em } of prazos) {
      const hora = emSaoPaulo(prazo_em);
      const turnos = [...(await noDia(hora.slice(0, 10))), ...(await noDia(diaEmSaoPaulo(Date.parse(prazo_em) - DIA)))];
      expect(turnos.some((r) => r.trabalhou && r.inicio && r.fim && r.inicio <= hora && hora <= r.fim), `${claquete} às ${hora}`).toBe(true);
    }
  }, 180_000);
});
