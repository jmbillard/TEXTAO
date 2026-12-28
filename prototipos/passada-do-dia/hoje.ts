/* A leitura do Hoje no mundo inventado: os mesmos blocos que o servidor do app monta, com as mesmas funções, para o
   papel de quem está usando. */
import type { LeituraDoHoje } from '../../src/dados/armazenamento';
import { motivoDaAusencia, valeNoDia } from '../../src/modelo/ausencias';
import { ausenciasQueChegaram, blocoPendencias, cardsDoHoje, edicaoDoDia, equipeDoDia, panoramaDoDia, pautaDeAmanha, pautaDoEditor, roteirosDoRedator, semDesignerNoHoje, trabalhoDaEquipe, type OndeMora, type RoteiroNoHoje } from '../../src/modelo/hoje';
import { turnoDaArteNoDia } from '../../src/modelo/escalaDaArte';
import { diaDaArte, diaDaEdicao, diasDaMinhaEscala, minhaEscala, ordemDaEquipe, type DiaNaEscala, type EquipeDaEscala, type EscalaDaEquipe } from '../../src/modelo/minhaEscala';
import type { Permissao } from '../../src/modelo/papeis';
import { AGORA, DA_EDICAO, DESIGNERS, EDITORES, EMAIL, ESCALA_DA_ARTE, HOJE, PESSOAS, TURNOS, as, cards, claqueteDe, diaMais, mundo } from './dados';
import { estadoDe, naoTrabalha, publicadas, rascunhoDe, temProducao } from './pauta';

export interface Quem {
  nome: string;
  permissoes: Permissao[];
  designer: string | null;
  editor: string | null;
}

/* ---------- a escala das duas equipes ---------- */

const ILHA = (id: string) => `AVID ${id.slice(-1)}`;
function diaDe(equipe: EquipeDaEscala, nome: string, dia: string): DiaNaEscala {
  if (equipe === 'arte') return diaDaArte(turnoDaArteNoDia(EMAIL(nome), dia, ESCALA_DA_ARTE, TURNOS), dia);
  const [, turno, ilha] = DA_EDICAO.find(([n]) => n === nome)!;
  const t = TURNOS.find((x) => x.id === turno)!;
  const ausente = mundo.ausencias.find((a) => a.editor === nome && valeNoDia(a, dia));
  return diaDaEdicao({ dia, naEscala: naoTrabalha(dia) ? null : { turno: t.nome, horario: t.horario, ilha: ILHA(ilha) }, fora: ausente ? motivoDaAusencia(ausente) : null, conhecido: true });
}
export function escalaDaEquipe(equipe: EquipeDaEscala, semana: string, eu: Quem): EscalaDaEquipe {
  const segunda = diaMais(-((new Date(`${semana}T12:00:00Z`).getUTCDay() + 6) % 7), semana);
  const dias = Array.from({ length: 7 }, (_, i) => diaMais(i, segunda));
  const linhas = (equipe === 'arte' ? DESIGNERS : EDITORES).map((nome) => ({ nome, voce: nome === (equipe === 'arte' ? eu.designer : eu.editor), dias: dias.map((dia) => diaDe(equipe, nome, dia)) }));
  return { equipe, semana: segunda, dias, linhas: ordemDaEquipe(linhas, (l) => l.voce) };
}
function minhaEscalaDe(eu: Quem): LeituraDoHoje['escala'] {
  const minhas = ([['arte', eu.designer], ['edicao', eu.editor]] as const).flatMap(([equipe, nome]) => {
    const m = nome && minhaEscala(diasDaMinhaEscala(HOJE).map((dia) => diaDe(equipe, nome, dia)), AGORA);
    return m ? [{ ...m, equipe }] : [];
  });
  return minhas.length ? { equipes: minhas.map((m) => m.equipe), minhas } : undefined;
}

/* ---------- os roteiros da redatora ---------- */

const roteiro = (atracao: string, praca: string, dia: number, estado: RoteiroNoHoje['estado'], quando: string, mais: Partial<RoteiroNoHoje> = {}): RoteiroNoHoje => {
  const claquete = claqueteDe(atracao, praca, dia);
  return { id: `r-${claquete}`, escrito: `r-${claquete}`, claquete, titulo: claquete, atracao, praca, estado, quando, producao: cards().find((c) => c.claquete === claquete)?.id ?? null, ...mais };
};
/** O que ela escreve ainda não tem card; o que voltou e o resto do ciclo são cards do dia. */
const roteirosDaRita = () =>
  roteirosDoRedator([
    roteiro('Clube do Riso', 'SP', 8, 'escrevendo', as(0, '09:48')),
    roteiro('O Grande Encontro das Bandas do Interior Paulista', 'SP', 12, 'escrevendo', as(-1, '18:20')),
    roteiro('Roda de Samba', 'RJ', 8, 'escrevendo', as(-2, '15:00')),
    roteiro('Auditório', 'SP', 1, 'produzindo', as(-4, '11:00'), { alteracao: { quem: { nome: 'Nino Prates', email: EMAIL('Nino Prates') }, texto: 'NOME DO CONVIDADO', quando: as(0, '09:15'), n: 1 } }),
    roteiro('Bola Rolando', 'SP', 2, 'produzindo', as(-2, '10:00')),
    roteiro('Jornal do Meio-Dia', 'SP', 0, 'entregue', as(0, '09:10')),
  ]);

/* ---------- as pendências de quem administra ---------- */

const pendencias = () =>
  blocoPendencias({
    pessoas: [
      { email: EMAIL('Sônia Tavares'), nome: 'Sônia Tavares', grupo: 'esperando', entrouEm: as(0, '08:50') },
      { email: EMAIL('Joaquim Pereira de Albuquerque'), nome: 'Joaquim Pereira de Albuquerque', grupo: 'esperando', entrouEm: as(-1, '17:05') },
      { email: EMAIL('Marcos Vieira'), nome: 'Marcos Vieira', grupo: 'comOk', entrouEm: as(-1, '11:30') },
    ],
    novidades: 4,
    pendencias: [{ id: 'duplicadas', nome: 'Duplicadas', total: 3, unidade: { um: 'caso', varios: 'casos' }, nomes: [claqueteDe('Show da Tarde', 'SP', 2), claqueteDe('Praia de Domingo', 'RJ', 4), claqueteDe('Manhã Boa', 'SP', 3)], claquetes: true }],
    foraDoAr: [{ servico: 'Trello', desde: as(0, '09:52') }],
  });

/* ---------- o Hoje ---------- */

export function hojeDe(eu: Quem): LeituraDoHoje {
  const pode = (p: Permissao) => eu.permissoes.includes(p);
  const porEntregar = cards().filter((c) => c.etapa !== 'entregue');
  const pega = () => pode('producoes');
  const { meus, chegou } = eu.designer ? cardsDoHoje(porEntregar, { designer: eu.designer, pega }) : { meus: [], chegou: pega() ? semDesignerNoHoje(porEntregar, pega) : [] };
  const posicoes = publicadas();
  const pauta = eu.editor ? pautaDoEditor({ posicoes: posicoes.filter((p) => p.editor === eu.editor), cards: cards(), editor: eu.editor, hoje: HOJE }) : null;
  const coordena = pode('producoes') && pode('escala-arte');
  const panorama = coordena ? panoramaDoDia(cards(), { designer: eu.designer, hoje: HOJE, agora: AGORA, semDesigner: new Set(chegou.map((c) => c.id)) }) : undefined;
  const amanha = diaMais(1);
  const doRascunho = rascunhoDe(amanha);
  const textos = [...doRascunho.posicoes.flatMap((p) => p.demandas), ...doRascunho.paraDistribuir].map((d) => d.texto);
  // o card que já mora inteiro noutro bloco vira a linha curta
  const ondeMora = new Map<string, OndeMora>([
    ...(panorama?.atrasadas ?? []).filter((a) => !a.curta).map((a) => [a.card.id, 'panorama'] as const),
    ...(pauta?.hoje ?? []).map((i) => [i.card.id, 'pauta'] as const),
    ...chegou.map((c) => [c.id, coordena ? 'semdesigner' : 'chegou'] as const),
    ...meus.map((c) => [c.id, 'meus'] as const),
  ]);
  const minhaIlha = DA_EDICAO.find(([nome]) => nome === eu.editor)?.[2];
  return {
    voce: { designer: eu.designer, editor: eu.editor },
    meus,
    chegou,
    extras: Object.fromEntries([...meus, ...chegou].map((c) => [c.id, { entradaEm: c.entradaEm ?? null, artesDoCard: mundo.producoes.find((p) => p.card === c)!.artes }])),
    pessoas: PESSOAS,
    raizes: { saida: '', projeto: '' },
    ...(pauta && { pauta: { ...pauta, editor: eu.editor!, ilha: minhaIlha ? ILHA(minhaIlha) : '', recado: [] } }),
    ...(pode('escrever') && { roteiros: { redator: eu.designer || pode('producoes') ? null : eu.nome, ...(pode('producoes') ? roteirosDoRedator([]) : roteirosDaRita()) } }),
    ...(panorama && { panorama, equipe: equipeDoDia(PESSOAS.filter((p) => p.papel === 'designer'), cards(), { dia: HOJE, escala: ESCALA_DA_ARTE, turnos: TURNOS, agora: AGORA, eu: EMAIL(eu.nome) }), totalDaEquipe: trabalhoDaEquipe(cards(), AGORA), designers: DESIGNERS }),
    ...(pode('pauta') && {
      edicao: edicaoDoDia({ posicoes, cards: cards(), hoje: HOJE, agora: AGORA, ondeMora }),
      amanha: pautaDeAmanha({ dia: amanha, estado: estadoDe(amanha), posicoes: doRascunho.posicoes, paraDistribuir: doRascunho.paraDistribuir, ausencias: mundo.ausencias, ehClaquete: () => true, semProducao: textos.filter((t) => !temProducao(t)) }),
      ausencias: ausenciasQueChegaram(mundo.ausencias, { hoje: HOJE, agora: AGORA, eu: EMAIL(eu.nome) }),
    }),
    ...(pode('configuracao') && { pendencias: pendencias() }),
    escala: minhaEscalaDe(eu),
  };
}
