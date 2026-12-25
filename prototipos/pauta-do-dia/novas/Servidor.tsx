/* O servidor de mentira do protótipo: responde aos pedidos da Pauta com os dados do `dados.ts`, no papel e no estado
   pedidos, e só mostra a tela depois de "entrar". Nada sai do navegador. Não desenha nada: a marca de peça nova só
   existe porque a checagem pede. */
import { useEffect, useState, type ReactNode } from 'react';
import { card } from '../../../src/ui/vitrine/dadosFicticios';
import { pecaNova } from '../../base/PecaNova';
import { conectar } from '../../../src/dados/armazenamento';
import { horarioNoPadrao } from '../../../src/modelo/escala';
import { TURNOS_DA_ARTE_DE_FABRICA, TURNOS_DE_PLANTAO_DE_FABRICA } from '../../../src/modelo/turnos';
import { PAPEIS_INICIAIS, permissoesDoPapel } from '../../../src/modelo/papeis';
import { chaveDaClaquete } from '../../../src/modelo/vocabularios';
import { diasDaSemana, lerVersoesConhecidas, resumoDaPauta, type LinhaDaPauta } from '../../../src/modelo/pauta';
import type { Claquete, Dados, ProducaoDividida } from '../dados';
import './servidor.css';

/** Como a leitura responde: normal, sem nunca chegar, com falha ou com a cópia de reserva; `madrugada`: às 2h, com o turno
    que passou da meia-noite. */
export type Estado = 'normal' | 'lendo' | 'falha' | 'copia' | 'sem-para-escalar' | 'quinze' | 'madrugada';

let dados: Dados;
let papel = 'admin';
let estado: Estado = 'normal';
/** As claquetes a mais do estado `quinze`. */
const A_MAIS: Claquete[] = ['Bom Dia Vila 30/12 (AH)', 'Vento 30/12 (AH)', 'Por Aqui 29/12 (AH)', 'Quem Canta 30/12', 'Ilha Bela 03/01'].map((c, i) => ({ c, etapa: (['entrada', 'produzindo', 'entregue'] as const)[i % 3] }));
let levadas: { id: string; claquete: string; dia: string; editor: string }[] = [];
const montadas = new Map<string, Set<string>>();

const relogioDeVerdade = Date;
const MADRUGADA = '2026-12-25T02:00:00-03:00';
let diferenca = 0;
/** O relógio do protótipo começa na hora dos dados (ou às 2h, na `madrugada`) e anda. */
function acertarORelogio(agora: string) {
  diferenca = relogioDeVerdade.parse(agora) - relogioDeVerdade.now();
  if (Date !== relogioDeVerdade) return;
  class Relogio extends relogioDeVerdade {
    constructor(...a: unknown[]) {
      if (a.length) super(...(a as [number]));
      else super(relogioDeVerdade.now() + diferenca);
    }
    static now() {
      return relogioDeVerdade.now() + diferenca;
    }
  }
  window.Date = Relogio as DateConstructor;
}

const letrasDe = (c: string, dia: string) => lerVersoesConhecidas(c, dia).versoes.map((v) => v.codigo.toUpperCase());

function producao(x: Claquete, dia: string): ProducaoDividida {
  const etapa = x.etapa ?? 'entregue';
  const artes = x.artes ?? null;
  const id = `p-${chaveDaClaquete(x.c)}`;
  const letras = letrasDe(x.c, dia);
  if (!montadas.has(id)) montadas.set(id, new Set(x.montadas));
  return {
    id, claquete: x.c, praca: x.praca ?? 'G5', etapa, artes, prontas: etapa === 'entregue' ? (artes ?? 0) : (x.prontas ?? 0), designers: x.d ?? [], ...(x.divide ? { artesDe: Object.fromEntries((x.d ?? []).map((nome, i) => [nome, x.divide![i]])) } : {}), alta: !!x.alta,
    entradaEm: '2026-12-20T12:00:00Z', entregaEm: null, montadas: [...montadas.get(id)!],
    artesPorVersao: Object.fromEntries(letras.map((l, i) => [l, { artes: 1, prontas: etapa === 'entregue' || i < (x.prontas ?? 0) ? 1 : 0 }])),
  };
}

const daClaquete = (x: Claquete, id: string, dia: string, editor: string, turno: LinhaDaPauta['turno']): LinhaDaPauta[] => [
  { id, dia, editor, tipo: 'claquete', texto: x.c, turno, ...lerVersoesConhecidas(x.c, dia), chave: chaveDaClaquete(x.c), producoes: [producao(x, dia)] },
  ...(x.info ? [{ id: `${id}-info`, dia, editor, tipo: 'info' as const, texto: `OBS: ${x.info}`, turno, versoes: [], semVersao: x.info }] : []),
];

function linhasDoDia(dia: string): LinhaDaPauta[] {
  const d = dados.dias[dia];
  const texto = (id: string, editor: string, t: string, turno: LinhaDaPauta['turno']): LinhaDaPauta => ({ id, dia, editor, tipo: 'aviso', texto: t, turno, versoes: [], semVersao: t });
  const monta = papel === 'admin' || papel === 'produtor-edicao';
  return [
    ...(d?.recado ?? []).map((t, i) => texto(`${dia}-r${i}`, '', t, null)),
    ...(d?.posicoes ?? []).flatMap((p, i) => {
      const turno = { inicio: p.inicio, fim: p.fim };
      return [...p.itens.flatMap((x, j) => daClaquete(x, `${dia}-${i}-${j}`, dia, p.editor, turno)), ...(p.avisos ?? []).map((t, j) => texto(`${dia}-${i}-a${j}`, p.editor, t, turno))];
    }),
    ...(estado === 'sem-para-escalar' ? [] : d?.sobra ?? []).flatMap((x, j) => levadas.some((l) => l.claquete === x.c) ? [] : daClaquete(x, `${dia}-s${j}`, dia, '', null)),
    ...(monta ? levadas.filter((l) => l.dia === dia).flatMap((l) => {
      const p = d?.posicoes?.find((x) => x.editor === l.editor);
      const x = [...dados.paraEscalar, ...A_MAIS, ...Object.values(dados.dias).flatMap((o) => o.sobra ?? [])].find((c) => chaveDaClaquete(c.c) === chaveDaClaquete(l.claquete));
      const tinhaDia = Object.values(dados.dias).some((o) => o.sobra?.some((s) => s.c === l.claquete));
      const marca = tinhaDia ? { mudouNoRascunho: true as const } : { noRascunho: true as const };
      return x ? daClaquete(x, l.id, dia, l.editor, p ? { inicio: p.inicio, fim: p.fim } : null).map((n) => ({ ...n, ...marca })) : [];
    }) : []),
  ];
}

function semanaLida(inicio: string) {
  const dias = diasDaSemana(inicio);
  const linhas = dias.flatMap(linhasDoDia);
  const alterado = linhas.length ? `${dias[0]}T11:40:00Z` : null;
  return {
    inicio, dias, editores: [...new Set(linhas.map((l) => l.editor))], linhas, alteradoEm: alterado, filtro: null,
    voce: { editor: papel === 'editor' ? dados.editor : null, designer: papel === 'designer' ? dados.designer : null },
    ...(papel === 'admin' ? { resumo: resumoDaPauta(linhas, alterado) } : {}),
    origem: estado === 'copia' ? 'copia' : 'promeiro',
    copiaEm: estado === 'copia' ? '2026-12-24T10:12:00Z' : null,
    fora: dias.flatMap((dia) => (dados.dias[dia]?.fora ?? []).map((f) => ({ dia, editor: f.editor, ...(papel === 'admin' ? { motivo: f.motivo } : {}) }))),
    escala: dias.flatMap((dia) => {
      const ps = dados.dias[dia]?.posicoes ?? [];
      return ps.map((p) => ({ dia, editor: p.editor, ilha: p.ilha ?? '', turno: p.turno, horario: horarioNoPadrao(`${p.inicio} às ${p.fim}`), divide: ps.filter((o) => o !== p && p.ilha && o.ilha === p.ilha).map((o) => ({ editor: o.editor, horario: horarioNoPadrao(`${o.inicio} às ${o.fim}`) })) }));
    }),
    turnos: [],
  };
}

const paraEscalar = () =>
  estado === 'sem-para-escalar'
    ? []
    : [...dados.paraEscalar, ...(estado === 'quinze' ? A_MAIS : [])]
        .filter((x) => !levadas.some((l) => chaveDaClaquete(l.claquete) === chaveDaClaquete(x.c)))
        .map((x) => ({ claquete: lerVersoesConhecidas(x.c, '2026-12-24').semVersao, codigo: x.c, chave: chaveDaClaquete(x.c), pracas: [x.praca ?? 'G5'], etapa: x.etapa ?? 'entregue', noTrello: true, entradaEm: '2026-12-22T12:00:00Z', producoes: [`p-${chaveDaClaquete(x.c)}`] }));

/** O card aberto da claquete, com o que a Pauta sabe dela: as artes, os designers, a etapa e em que dia e com quem está. */
function cardAberto(id: string) {
  const daPauta = Object.keys(dados.dias).flatMap(linhasDoDia).filter((l) => l.producoes?.some((p) => p.id === id));
  const p = daPauta[0]?.producoes?.find((x) => x.id === id);
  if (!p) return { producao: null, eventos: [], artes: [], trello: null };
  const prontas = p.prontas ?? 0;
  const lista = Array.from({ length: p.artes ?? 0 }, (_, i) => ({ nome: `ARTE ${i + 1}`, feita: i < prontas }));
  const etapa = p.etapa === 'arquivada' ? 'entregue' : p.etapa;
  return {
    producao: { id, claquete: p.claquete, atracao: '', praca: p.praca, etapa },
    eventos: [],
    artes: lista.map((a) => ({ nome: a.nome, marcada: a.feita })),
    trello: null,
    artesDoCard: lista.map((a) => ({ nome: a.nome, itens: [a.nome], feita: a.feita, fogo: 1 })),
    designersAtivos: dados.arte.pessoas.map((x) => x.nome),
    atracoes: [],
    card: card({ id, claquete: p.claquete, atracao: '', praca: p.praca, etapa, designers: p.designers, alta: p.alta, prazo: null, exibe: null, artes: { aProduzir: lista.length, entregues: prontas, lista } }),
    pessoas: [],
    naPauta: daPauta.map((l) => ({ dia: l.dia, editor: l.editor, claquete: l.texto, turno: l.turno })),
  };
}

function responder(caminho: string, corpo: Record<string, string>): unknown {
  const url = new URL(caminho, 'http://prototipo');
  switch (url.pathname) {
    case '/api/eu':
      return { email: 'pessoa.exemplo@exemplo.com', nome: 'Pessoa Exemplo', origem: 'acesso', trello: true, papel: { id: papel, nome: PAPEIS_INICIAIS.find((p) => p.id === papel)?.nome }, permissoes: permissoesDoPapel(papel, PAPEIS_INICIAIS), papeisParaVer: [], minhasPracas: null, areas: ['designer', 'editor'], area: papel === 'editor' ? 'editor' : 'designer', preferencias: {} };
    case '/api/pauta/semana':
      return semanaLida(url.searchParams.get('inicio') ?? url.searchParams.get('semana') ?? '');
    case '/api/escala-da-arte':
      return { semana: url.searchParams.get('semana'), ...dados.arte, turnos: TURNOS_DA_ARTE_DE_FABRICA, turnosDePlantao: TURNOS_DE_PLANTAO_DE_FABRICA, supervisao: undefined, podeMudar: false };
    case '/api/pauta/para-escalar':
      return { claquetes: paraEscalar() };
    case '/api/pauta/escalar': {
      const l = { id: `levada-${levadas.length}`, claquete: corpo.claquete, dia: corpo.dia, editor: corpo.editor };
      levadas = [...levadas, l];
      return { ok: true, editor: l.editor, demanda: { id: l.id, texto: l.claquete } };
    }
    case '/api/pauta/escalar/desfazer':
      levadas = levadas.filter((l) => l.id !== corpo.demanda);
      return { ok: true };
    case '/api/pauta/versao': {
      const m = montadas.get(corpo.producao) ?? new Set();
      if (corpo.montada) m.add(corpo.versao);
      else m.delete(corpo.versao);
      montadas.set(corpo.producao, m);
      return { ok: true, antes: !corpo.montada, edicaoAntes: 'entrada', edicao: 'editando', montadas: [...m] };
    }
    case '/api/producoes/aberta':
      return cardAberto(url.searchParams.get('producao') ?? '');
    case '/api/producoes/texto':
      return { roteiro: null };
    case '/api/etiquetas-da-arte':
      return { escolhas: [] };
    case '/api/inicio/aberto':
      return { ok: true };
    case '/api/vocabulario':
      return null;
    default:
      return url.pathname.endsWith('/conversa') ? { comentarios: [], ultimaVisita: null, pessoas: [], escreve: false, admin: false, eu: '' } : [];
  }
}

const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } });
function pedirDeMentira(alvo: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const caminho = String(alvo instanceof Request ? alvo.url : alvo);
  if (caminho.includes('/api/pauta/semana')) {
    if (estado === 'lendo') return new Promise(() => {});
    if (estado === 'falha') return Promise.resolve(json({ erro: 'O banco do Teable não respondeu.' }, 502));
  }
  return Promise.resolve(json(responder(caminho, init?.body ? JSON.parse(String(init.body)) : {})));
}

export const Servidor = pecaNova('servidor de mentira', function Servidor({ com, como, estado: pedido, children }: { com: Dados; como: string; estado: Estado; children: ReactNode }) {
  const chave = `${como}|${pedido}`;
  const [pronto, setPronto] = useState('');
  useEffect(() => {
    dados = com;
    papel = como;
    estado = pedido;
    levadas = [];
    montadas.clear();
    acertarORelogio(pedido === 'madrugada' ? MADRUGADA : com.agora);
    window.fetch = pedirDeMentira;
    // sem o aviso ao vivo: não há servidor para ouvir
    Reflect.deleteProperty(window, 'WebSocket');
    void conectar({ nome: 'Pessoa Exemplo', email: 'pessoa.exemplo@exemplo.com' }).then(() => setPronto(chave));
  }, [com, como, pedido, chave]);
  return pronto === chave ? <>{children}</> : null;
});
