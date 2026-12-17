/*
 * O Sem cadastro (a Configuração › Atrações e a aba Atrações das Pendências, #600): as keys das claquetes dos últimos 90
 * dias (a fila do PROMeiro e a produção no Teable) que nenhuma atração reconhece, cada uma com as claquetes e a atração
 * parecida. A leitura da claquete é a do navegador (a estrutura da claquete, #448).
 */
import { atracaoPelaEstrutura } from '../src/modelo/estruturaDaClaquete.ts';
import { pracasRegistradas } from '../src/modelo/pracas.ts';
import { JANELA_EM_DIAS } from './pendencias.mjs';
import { chaveDaAtracao } from './trello.mjs';

const DIA = 86_400_000;
/** Quantas claquetes reconhecidas a amostra leva (as mais recentes): as tiras da comemoração do Sem cadastro zerado. */
const AMOSTRA_RECONHECIDAS = 20;
/** Quantas claquetes de cada key vão junto (as mais novas). */
const CLAQUETES_POR_KEY = 10;

export const semAcentoMin = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * As atrações parecidas com a key, da mais parecida para a menos: a key (sem espaços) tem um bom pedaço em comum com
 * o nome, ou uma palavra da key começa uma do nome. Só as que chegam perto.
 * @returns [{ nome, nota }]
 */
function parecidasComAKey(key, programas) {
  const k = semAcentoMin(key);
  const kJunto = k.replace(/ /g, '');
  const parecidas = [];
  for (const p of programas) {
    const n = semAcentoMin(p.nome);
    const nJunto = n.replace(/ /g, '');
    let comum = 0;
    for (let i = 0; i < kJunto.length; i++) for (let j = i + comum + 1; j <= kJunto.length; j++) if (nJunto.includes(kJunto.slice(i, j))) comum = j - i;
    const porPalavra = k.split(' ').some((w) => w.length >= 4 && n.split(' ').some((x) => x.startsWith(w)));
    const nota = Math.max(comum / Math.max(4, kJunto.length), porPalavra ? 0.75 : 0);
    if (nota >= 0.7) parecidas.push({ nome: p.nome, nota });
  }
  // a ordenação é estável: no empate, a primeira do cadastro fica na frente
  return parecidas.sort((a, b) => b.nota - a.nota);
}

/** A atração parecida com a key; vazio quando nenhuma chega perto. */
export const sugerirAtracao = (key, programas) => parecidasComAKey(key, programas)[0]?.nome ?? '';

/**
 * O Sem cadastro inteiro: as keys sem atração e as claquetes que têm atração, contadas uma vez cada (a mesma claquete na
 * fila e na produção conta uma vez, com a data mais recente). As claquetes das keys ignoradas não são de nenhuma
 * atração: ficam fora das duas. Cada key leva quantos roteiros, as claquetes (até 10, as mais novas), a atração parecida
 * e `empate` quando outra atração se parece com ela tanto quanto a sugerida.
 * @param claquetes [{ claquete, em }]  @param programas [{ nome, chaves }]  @param ignoradas Set de keys
 * @returns {{ keys: object[], reconhecidas: { total: number, amostra: string[] } }}
 */
export function semCadastro(claquetes, programas, ignoradas = new Set(), pracas = pracasRegistradas()) {
  const lista = programas.map((p) => ({ chaves: (p.chaves ?? []).map(semAcentoMin).filter(Boolean) }));
  // a regra do navegador (a cabeça da claquete, #448) e também a key dela (sem a praça na frente: "Rio Fut(...)" → FUT)
  const reconhece = (claquete) => {
    if (atracaoPelaEstrutura(String(claquete ?? ''), programas, pracas).naCabeca.length) return true;
    const k = semAcentoMin(chaveDaAtracao(claquete, pracas));
    return !!k && lista.some((p) => p.chaves.some((c) => k === c || k.startsWith(c + ' ')));
  };
  const grupos = new Map();
  const reconhecidas = new Map();
  for (const { claquete, em } of claquetes) {
    const c = claquete.trim();
    if (reconhece(claquete)) {
      if (c && (!reconhecidas.has(c) || reconhecidas.get(c) < em)) reconhecidas.set(c, em);
      continue;
    }
    const key = semAcentoMin(chaveDaAtracao(claquete, pracas)).toUpperCase();
    if (!key || key.length < 2 || /^[\d ]+$/.test(key) || ignoradas.has(key)) continue;
    const g = grupos.get(key) ?? { key, claquetes: new Map() };
    if (!g.claquetes.has(c) || g.claquetes.get(c) < em) g.claquetes.set(c, em);
    grupos.set(key, g);
  }
  const maisNovas = (m) => [...m].sort((a, b) => (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0));
  const keys = [...grupos.values()]
    .map((g) => {
      const ordem = maisNovas(g.claquetes);
      const [primeira, segunda] = parecidasComAKey(g.key, programas);
      return { key: g.key, roteiros: ordem.length, claquetes: ordem.slice(0, CLAQUETES_POR_KEY).map(([c]) => c), sugestao: primeira?.nome ?? '', ...(segunda && segunda.nota === primeira.nota ? { empate: true } : {}) };
    })
    .sort((a, b) => b.roteiros - a.roteiros || a.key.localeCompare(b.key));
  return { keys, reconhecidas: { total: reconhecidas.size, amostra: maisNovas(reconhecidas).slice(0, AMOSTRA_RECONHECIDAS).map(([c]) => c) } };
}

/** Só as keys do Sem cadastro. */
export const keysSemCadastro = (claquetes, programas, ignoradas = new Set(), pracas = pracasRegistradas()) => semCadastro(claquetes, programas, ignoradas, pracas).keys;

/**
 * A leitura do Sem cadastro do servidor: as claquetes da janela (a fila do PROMeiro e a produção no Teable), lidas a
 * cada pedido.
 * @param deps.claquetesDaFila (desde) => [{ claquete, em }] os roteiros da fila
 * @param deps.claquetesDaProducao async (dias) => [{ claquete, em }] a produção no Teable
 * @param deps.programas async () => [{ nome, chaves }] o vocabulário de agora
 * @param deps.ignoradas () => Set as keys ignoradas
 * @param deps.pracas as praças
 * @param deps.relogio () => o instante de agora
 */
export function criarSemCadastro({ claquetesDaFila, claquetesDaProducao, programas, ignoradas, pracas, relogio = () => new Date() }) {
  return async function lerSemCadastro() {
    const desde = new Date(relogio().getTime() - JANELA_EM_DIAS * DIA).toISOString();
    const claquetes = [...claquetesDaFila(desde), ...((await claquetesDaProducao(JANELA_EM_DIAS).catch(() => [])) ?? [])].filter((c) => c.claquete.trim());
    return semCadastro(claquetes, await programas(), ignoradas(), pracas);
  };
}
