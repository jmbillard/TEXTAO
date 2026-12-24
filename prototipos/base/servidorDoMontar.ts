/* O servidor de mentira do Montar a pauta, na memória da página: a tela real e a proposta falam com ele pelas mesmas
   rotas do app (`/api/montar-pauta…`), com as regras puras de src/modelo. Nada sai do navegador. O relógio para em
   AGORA, para o "hoje" ser sempre o mesmo. */
import { conectar } from '../../src/dados/armazenamento';
import { abrirSala } from '../../src/dados/colaboracao';
import { foraNaPauta, valeNoDia, type Ausencia, type DemandaParaDistribuir } from '../../src/modelo/ausencias';
import { acrescentarDemanda, distribuirAsClaquetes, escalarNa, historicoDaPauta, moverDemanda, tirarDemanda, type ClaqueteDistribuida } from '../../src/modelo/distribuir';
import { estadoDoDia, TURNOS_DE_FABRICA, type DiaDaEscala, type PosicaoDaEscala, type PublicacaoDoDia } from '../../src/modelo/escala';
import { diferencasDaFoto, lerAFoto } from '../../src/modelo/fotoDaPlanilha';
import type { Ilha } from '../../src/modelo/ilhas';
import { nomeComparavel } from '../../src/modelo/ligarPeloNome';
import { diaVizinho, lerVersoesConhecidas, type ClaqueteParaEscolher, type DeForaDaPauta } from '../../src/modelo/pauta';
import { diasDoRepetir, opcoesDoRepetir, repetirODia, type DeOndeRepetir } from '../../src/modelo/repetir';
import type { Pessoa } from '../../src/modelo/tipos';

export const AGORA = Date.parse('2026-12-24T17:20:00Z');
export const HOJE = '2026-12-24';
export const EU: Pessoa = { nome: 'Lia Exemplo', email: 'lia.exemplo@exemplo.com' };

/** Uma posição escrita à mão: o turno, o editor, a ilha, o horário, as linhas (claquetes e infos) e os avisos. */
export type PosicaoEscrita = [turno: string, editor: string, ilha: string, horario: string, linhas: string[], avisos?: string[]];
export interface DiaEscrito {
  posicoes: PosicaoEscrita[];
  recado?: string;
  /** publicado às … por …; `mexido`: uma linha posta depois de publicar */
  publicado?: PublicacaoDoDia;
  mexido?: string;
  paraDistribuir?: string[];
  /** a grade da foto da planilha deste dia */
  foto?: string[][];
}
export interface DadosDoMontar {
  editores: string[];
  ilhas: Ilha[];
  dias: Record<string, DiaEscrito>;
  producoes: (ClaqueteParaEscolher & { versoes?: string })[];
  deFora: Omit<DeForaDaPauta, 'dia'>[];
  ausencias: Ausencia[];
  outraPessoa: Pessoa;
}

interface DiaGuardado {
  posicoes: PosicaoDaEscala[];
  recado: string;
  paraDistribuir: DemandaParaDistribuir[];
  historico: DiaDaEscala['historico'];
  publicado: string | null;
  dispensadas: string[];
  gravadoEm: string | null;
}

/** Como o servidor está para a cena: normal, sem responder (a tela lendo) ou recusando a leitura do dia. */
let modo: 'normal' | 'lendo' | 'falha' = 'normal';
export const mudarOModo = (m: typeof modo) => (modo = m);

export async function ligarOServidor(dados: DadosDoMontar) {
  pararORelogio();
  const dias = new Map(Object.entries(dados.dias).map(([dia, d]) => [dia, guardar(dia, d)]));
  let ausencias = [...dados.ausencias];
  let versao = 1;
  let n = 0;
  const novoId = (p: string) => `${p}-srv${++n}`;
  const doDia = (dia: string) => {
    let d = dias.get(dia);
    if (!d) dias.set(dia, (d = { posicoes: [], recado: '', paraDistribuir: [], historico: [], publicado: null, dispensadas: [], gravadoEm: null }));
    return d;
  };
  const valeAgora = (d: DiaGuardado) => d.historico.find((h) => !h.desfeitaEm) ?? null;
  const estado = (dia: string) => {
    const d = doDia(dia);
    if (!valeAgora(d)) return estadoDoDia(d.posicoes);
    return retrato(d) === d.publicado ? 'publicado' : 'alterado';
  };
  const semanaDe = (dia: string) => {
    const segunda = diaVizinho(dia, -((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => diaVizinho(segunda, i)).map((x) => ({ dia: x, estado: estado(x) }));
  };
  const foraEm = (dia: string) => foraNaPauta(ausencias, [dia], false).map((f) => f.editor);
  const linhasDaPauta = () => [...dias].flatMap(([dia, d]) => d.posicoes.flatMap((p) => p.demandas.map((x) => ({ dia, editor: p.editor, tipo: 'claquete', texto: x.texto }))));
  const resposta = (dia: string, mais: Partial<DiaDaEscala> = {}): DiaDaEscala => {
    const d = doDia(dia);
    return structuredClone({
      dia,
      estado: estado(dia),
      posicoes: d.posicoes,
      recado: d.recado,
      semana: semanaDe(dia),
      turnos: [...TURNOS_DE_FABRICA],
      editores: dados.editores,
      apelidos: {},
      ilhas: dados.ilhas,
      costume: {},
      ocupadas: [],
      gravadoEm: d.gravadoEm,
      gravadoPor: d.gravadoEm && EU.nome,
      publicacao: valeAgora(d),
      historico: d.historico,
      dispensadas: d.dispensadas,
      paraDistribuir: d.paraDistribuir,
      repetir: d.posicoes.length ? null : opcoesDoRepetir(dia, semanaDe(dia), (x) => doDia(x).posicoes.length),
      versao,
      ...mais,
    });
  };
  const mexeu = (dia: string) => {
    versao++;
    doDia(dia).gravadoEm = new Date().toISOString();
  };
  const escalada = (editor: string, de: string, ate: string) =>
    [...dias].filter(([dia]) => dia >= de && dia <= ate).flatMap(([dia, d]) => {
      const turnos = d.posicoes.filter((p) => nomeComparavel(p.editor) === nomeComparavel(editor)).map((p) => p.turno);
      return turnos.length ? [{ dia, turnos, publicado: !!valeAgora(d) }] : [];
    });
  const painel = (dia: string) => ({
    dia,
    ausencias,
    fora: ausencias.filter((a) => valeNoDia(a, dia)),
    noPublicado: ausencias.flatMap((a) => escalada(a.editor, a.de, a.ate).filter((e) => e.publicado && e.dia >= HOJE).map((e) => ({ ausencia: a.id, editor: a.editor, dia: e.dia, turnos: e.turnos }))),
    paraDistribuir: doDia(dia).paraDistribuir,
  });
  const tirarDaLista = (dia: string, id: string) => {
    const d = doDia(dia);
    const item = d.paraDistribuir.find((x) => x.id === id);
    d.paraDistribuir = d.paraDistribuir.filter((x) => x.id !== id);
    return item;
  };

  type Corpo = Record<string, unknown> & { id: string; posicao: string; antesDe: string | null; demanda: string; editor: string };
  const acoes: Record<string, (dia: string, c: Corpo) => unknown> = {
    'PUT ': (dia, c) => {
      const d = doDia(dia);
      d.posicoes = (c.posicoes as PosicaoDaEscala[]).map((p) => ({ ...p, demandas: p.demandas.filter((x) => x.texto.trim()), avisos: p.avisos.filter((x) => x.texto.trim()) }));
      d.recado = String(c.recado ?? '');
    },
    conferida: (dia, c) => {
      const d = doDia(dia);
      d.dispensadas = d.dispensadas.filter((x) => x !== c.chave).concat(c.certo ? [String(c.chave)] : []);
    },
    publicar: (dia) => {
      const d = doDia(dia);
      d.historico = [{ em: new Date().toISOString(), por: EU.nome, pendencias: 0, desfeitaEm: null }, ...d.historico];
      d.publicado = retrato(d);
    },
    desfazer: (dia) => {
      const d = doDia(dia);
      const vale = valeAgora(d);
      d.historico = d.historico.map((h) => (h.em === vale?.em ? { ...h, desfeitaEm: new Date().toISOString() } : h));
    },
    repetir: (dia, c) => {
      const feitos = diasDoRepetir(dia, c.de as DeOndeRepetir, semanaDe(dia)).filter((r) => doDia(r.origem).posicoes.length);
      const repetido = feitos.map((r) => {
        const { posicoes, vagas } = repetirODia(doDia(r.origem).posicoes, r.destino, ausencias, novoId);
        doDia(r.destino).posicoes = posicoes;
        return { ...r, posicoes: posicoes.length, vagas };
      });
      return { repetido };
    },
    escolher: (dia, c) => {
      const d = doDia(dia);
      const item = { id: c.id, texto: String(c.claquete) };
      if (c.posicao) d.posicoes = acrescentarDemanda(d.posicoes, c.posicao, item, c.antesDe ?? null) ?? d.posicoes;
      else d.paraDistribuir = [...d.paraDistribuir, { ...item, deQuem: '' }];
    },
    levar: (dia, c) => {
      const item = tirarDaLista(dia, c.id);
      const d = doDia(dia);
      if (item) d.posicoes = acrescentarDemanda(d.posicoes, c.posicao, { id: item.id, texto: item.texto }, c.antesDe) ?? d.posicoes;
    },
    mover: (dia, c) => {
      const d = doDia(dia);
      d.posicoes = moverDemanda(d.posicoes, c.demanda, c.posicao, c.antesDe) ?? d.posicoes;
    },
    devolver: (dia, c) => {
      const d = doDia(dia);
      const t = tirarDemanda(d.posicoes, c.demanda);
      if (!t) return;
      d.posicoes = t.posicoes;
      d.paraDistribuir = [...d.paraDistribuir, { id: t.demanda.id, texto: t.demanda.texto, deQuem: t.de }];
    },
    escalar: (dia, c) => {
      const d = doDia(dia);
      const turno = TURNOS_DE_FABRICA.find((t) => t.id === c.turno);
      const alvo = turno ? { turno: turno.id, nova: { id: c.id, turno: turno.id, editor: '', ilha: '', horario: turno.horario, demandas: [], avisos: [] } } : { posicao: c.posicao };
      d.posicoes = escalarNa(d.posicoes, c.editor, alvo) ?? d.posicoes;
    },
    distribuir: (dia) => {
      const d = doDia(dia);
      const r = distribuirAsClaquetes({ dia, posicoes: d.posicoes, itens: d.paraDistribuir, historico: historicoDaPauta(linhasDaPauta()), fora: foraEm(dia), sortear: () => 0.4 });
      d.posicoes = r.posicoes;
      d.paraDistribuir = r.sobraram;
      return { distribuidas: r.distribuidas satisfies ClaqueteDistribuida[] };
    },
    'desfazer-distribuicao': (dia, c) => {
      const d = doDia(dia);
      for (const { id, deQuem } of c.itens as { id: string; deQuem: string }[]) {
        const t = tirarDemanda(d.posicoes, id);
        if (!t) continue;
        d.posicoes = t.posicoes;
        d.paraDistribuir = [...d.paraDistribuir, { id, texto: t.demanda.texto, deQuem }];
      }
    },
  };
  const outras: Record<string, (dia: string, c: Corpo, url: URL) => unknown> = {
    foto: (dia) => {
      const linhas = dados.dias[dia]?.foto;
      if (!linhas) return { dia, foto: null, daFoto: null, diferencas: null };
      const daFoto = lerAFoto(linhas, { dia, turnos: TURNOS_DE_FABRICA, editores: dados.editores, ilhas: dados.ilhas }, doDia(dia).posicoes);
      const em = '2026-12-24T16:05:00Z';
      return {
        dia,
        daFoto,
        foto: { aba: dia.split('-').slice(1).reverse().join('.'), dia, lidaEm: em, recebidaEm: em, confirmadaEm: em, origem: { fluxo: '', execucao: '' }, todasAsAbas: [], linhas, mesclas: [] },
        diferencas: diferencasDaFoto(doDia(dia).posicoes, daFoto.posicoes, { dia, foraNoPromeiro: foraEm(dia), foraNaPlanilha: daFoto.fora, ilhas: dados.ilhas }),
      };
    },
    claquetes: (dia) => {
      const d = doDia(dia);
      // como no app, a claquete casa com a Produção sem o código das versões
      const chave = (texto: string) => nomeComparavel(lerVersoesConhecidas(texto, dia).semVersao);
      const noDia = new Set([...d.posicoes.flatMap((p) => p.demandas), ...d.paraDistribuir].map((x) => chave(x.texto)));
      const estaNoDia = (c: ClaqueteParaEscolher) => noDia.has(chave(c.claquete));
      return { dia, claquetes: dados.producoes.filter((c) => !estaNoDia(c)), doDia: dados.producoes.filter(estaNoDia), deFora: dados.deFora.map((x) => ({ ...x, dia })) };
    },
    casam: (_dia, c) => ({ casam: (c.textos as string[]).map(() => true) }),
    'ausencias/onde': (_dia, _c, url) => ({ escalada: escalada(url.searchParams.get('editor') ?? '', url.searchParams.get('de') ?? '', url.searchParams.get('ate') ?? '') }),
    'GET ausencias': (dia) => painel(dia),
    'POST ausencias': (dia, c) => {
      const marcada = { ...(c as unknown as Omit<Ausencia, 'id'>), id: novoId('aus') };
      const onde = escalada(marcada.editor, marcada.de, marcada.ate);
      ausencias = [...ausencias, marcada];
      for (const e of onde) if (!e.publicado) doDia(e.dia).posicoes = doDia(e.dia).posicoes.map((p) => (nomeComparavel(p.editor) === nomeComparavel(marcada.editor) ? { ...p, editor: '', vaga: `${marcada.editor} está ausente` } : p));
      versao++;
      return { ...painel(dia), marcada, escalada: onde };
    },
    'ausencias/apagar': (dia, c) => {
      ausencias = ausencias.filter((a) => a.id !== c.id);
      return painel(dia);
    },
    tirar: (dia, c) => {
      const d = doDia(dia);
      const dele = (p: PosicaoDaEscala) => nomeComparavel(p.editor) === nomeComparavel(c.editor);
      d.paraDistribuir = [...d.paraDistribuir, ...d.posicoes.filter(dele).flatMap((p) => p.demandas.map((x) => ({ ...x, deQuem: p.editor })))];
      d.posicoes = d.posicoes.filter((p) => !dele(p));
      mexeu(dia);
      return painel(dia);
    },
    'para-distribuir/tirar': (dia, c) => {
      tirarDaLista(dia, c.id);
      mexeu(dia);
      return painel(dia);
    },
  };

  const responder = async (caminho: string, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(caminho, 'http://prototipo');
    const metodo = init.method ?? 'GET';
    const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json' } });
    if (url.pathname === '/api/eu')
      return json({ email: EU.email, nome: EU.nome, origem: 'acesso', papel: { id: 'produtor', nome: 'Produtor' }, permissoes: ['pauta', 'escala-edicao'], conectores: { teable: true, trello: true, n8n: true }, areas: ['designer'], area: 'designer', trello: true, minhasPracas: null, preferencias: {} });
    if (url.pathname === '/api/cores') return json([]);
    if (url.pathname === '/api/vocabulario') return json({ programas: [], redatores: [], editores: [] });
    if (!url.pathname.startsWith('/api/montar-pauta')) return json({ erro: 'fora do protótipo' }, 404);
    await new Promise((r) => setTimeout(r, 60));
    const acao = url.pathname.slice('/api/montar-pauta'.length).replace(/^\//, '');
    const dia = url.searchParams.get('dia') || diaVizinho(HOJE, 1);
    const corpo = (init.body ? JSON.parse(String(init.body)) : {}) as Corpo;
    if (!acao && metodo === 'GET') {
      if (modo === 'lendo') return new Promise(() => {});
      if (modo === 'falha') return json({ erro: 'O servidor não respondeu (502).' }, 502);
      return json(resposta(dia));
    }
    const outra = outras[acao] ?? outras[`${metodo} ${acao}`];
    if (outra) return json(outra(dia, corpo, url));
    const mais = acoes[acao || 'PUT ']?.(dia, corpo) as Partial<DiaDaEscala> | undefined;
    if (acao !== 'conferida' && acao !== 'publicar' && acao !== 'desfazer') mexeu(dia);
    return json(resposta(dia, mais ?? {}));
  };
  window.fetch = ((c: RequestInfo | URL, init?: RequestInit) => responder(String(c instanceof Request ? c.url : c), init)) as typeof fetch;
  semWebSocket();
  await conectar(EU);
}

/** A outra pessoa no mesmo dia: entra na sala do dia (pelo canal do navegador) e fica no campo dado. */
export function outraNoDia(dia: string, quem: Pessoa, campo: Record<string, string>) {
  const sala = abrirSala(`montar-${dia}`);
  sala.provedor.awareness.setLocalState({ user: { name: quem.nome, email: quem.email, color: 'var(--ok)' }, campo });
  sala.provedor.connect();
  return () => {
    sala.provedor.destroy();
    sala.doc.destroy();
  };
}

const retrato = (d: Pick<DiaGuardado, 'posicoes' | 'recado'>) => JSON.stringify([d.recado.trim(), d.posicoes.map((p) => [p.turno, p.editor, p.ilha, p.horario, p.demandas.map((x) => x.texto), p.avisos.map((x) => x.texto)])]);

function guardar(dia: string, d: DiaEscrito): DiaGuardado {
  const id = (...x: (string | number)[]) => [dia, ...x].join('-');
  const posicoes = d.posicoes.map(([turno, editor, ilha, horario, linhas, avisos = []], i): PosicaoDaEscala => ({
    id: id('p', i),
    turno,
    editor,
    ilha,
    horario,
    demandas: linhas.map((texto, j) => ({ id: id('d', i, j), texto })),
    avisos: avisos.map((texto, j) => ({ id: id('a', i, j), texto })),
  }));
  const guardado: DiaGuardado = {
    posicoes,
    recado: d.recado ?? '',
    paraDistribuir: (d.paraDistribuir ?? []).map((texto, i) => ({ id: id('l', i), texto, deQuem: '' })),
    historico: d.publicado ? [{ ...d.publicado, desfeitaEm: null }] : [],
    publicado: null,
    dispensadas: [],
    gravadoEm: '2026-12-24T16:50:00Z',
  };
  guardado.publicado = d.publicado ? retrato(guardado) : null;
  if (d.mexido) posicoes[0].demandas.push({ id: id('mexido'), texto: d.mexido });
  return guardado;
}

function pararORelogio() {
  const Real = Date;
  const comecou = Real.now();
  const agora = () => AGORA + Real.now() - comecou;
  window.Date = new Proxy(Real, {
    construct: (alvo, args: unknown[]) => Reflect.construct(alvo, args.length ? args : [agora()]) as object,
    get: (alvo, nome) => (nome === 'now' ? agora : (Reflect.get(alvo, nome) as unknown)),
  });
}

/** Sem servidor, a sala do dia vale só pelo canal do navegador. */
function semWebSocket() {
  class Mudo extends EventTarget {
    static OPEN = 1;
    readyState = 0;
    binaryType = 'blob';
    send() {}
    close() {}
  }
  window.WebSocket = Mudo as unknown as typeof WebSocket;
}
