/* O PROMeiro no ar com uma pauta de mentira: os cards, a pauta de fora e o que a Pauta, o Montar e a publicação mostram.
   Nomes fictícios. */
import { createServer } from 'node:http';
import { afterEach } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { TEABLE_FALSO, teableFalso } from './teable-falso.mjs';
import { linhaDaPauta } from '../../src/modelo/pauta';
import { porProducoes } from './producoes-falsas';

const CHEFE = 'chefe@empresa.com';
export const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
export const mais = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const D1 = mais(hoje, 1);
export const D2 = mais(hoje, 2);
const daClaquete = mais(hoje, 3);
export const F = `Feira Azul ${Number(daClaquete.slice(8))}/${Number(daClaquete.slice(5, 7))}`;
/** '' é o card sem a praça gravada: vale a do nome. */
export type Praca = 'G5' | 'SP' | 'RJ' | 'IN' | '';
/** Quem manda no dia: o PROMeiro (a pauta veio da carga inicial), o Teable, ou o PROMeiro que grava nele (a virada). */
export type Manda = 'PROMeiro' | 'Teable' | 'virada';
export type NaPauta = [dia: string, editor: string, texto: string];
export type Linha = { id: string; dia: string; tipo: string; editor: string; texto: string; nome?: string; producoes?: { id: string }[]; editada?: true; etiquetas?: string[] };
export type Dia = { posicoes: { id: string; editor: string; demandas: { id: string; texto: string }[] }[]; paraDistribuir: { id: string; texto: string }[]; recado: string };

let parar: (() => Promise<void>) | null = null;
afterEach(async () => {
  await parar?.();
  parar = null;
});

/** Um cadastro sem ninguém: a virada só precisa que ele responda. */
const CADASTROS = { ler: async () => ({ ligado: true, atracoes: [], redatores: [], editores: [], categorias: [], camposCaminho: [], formulas: {}, conflitos: [] }) };

/** Sobe o PROMeiro com os cards ({ praça: nome }, ou os pares, com mais de um por praça) e a pauta de fora. */
export async function subir({ manda, cards, pauta }: { manda: Manda; cards: Partial<Record<Praca, string>> | [Praca, string][]; pauta: NaPauta[] }) {
  const db = abrirBanco(':memory:');
  const linhas = pauta.map(([dia, editor, claquete], i) => ({ id: `rec${i}`, dia, editor, claquete }));
  const semRede = async (url: string) => {
    throw new Error(`sem rede nos testes: ${url}`);
  };
  const instante = (dia: string, h: string) => new Date(`${dia}T${h}:00-03:00`).toISOString();
  const registros = linhas.map(({ id, dia, editor, claquete }) => ({ id, fields: { claquete, key: claquete.toUpperCase(), editor: { id: `e${id}`, title: editor }, data: instante(dia, '00:00'), expediente_inicio: instante(dia, '06:00'), expediente_fim: instante(dia, '15:00'), anotacao: null, alterado_em: instante(hoje, '08:00') } }));
  const teable = manda !== 'PROMeiro' ? teableFalso({ EDICAO_producao: 'pauta_pg' }, { registros: { EDICAO_producao: registros } }) : null;
  const env = { CADASTRO_ADMINS: CHEFE, ...(teable ? { ...TEABLE_FALSO, TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' } : {}) };
  const app = criarApp({ db, env, buscarNoTeable: teable ?? semRede, ...(teable ? { abrirPg: teable.abrirPg, cadastros: CADASTROS } : {}), buscarNoTeams: semRede });
  await app.tabelasProntas;
  if (!teable) {
    const guardar = db.prepare('INSERT INTO pauta_carga (dia, ordem, linha) VALUES (?, ?, ?)');
    linhas.forEach(({ id, dia, editor, claquete }, i) => guardar.run(dia, i, JSON.stringify(linhaDaPauta({ id, claquete, editor, data: dia, expediente_inicio: instante(dia, '06:00'), expediente_fim: instante(dia, '15:00') }))));
  }
  const servidor = createServer(app);
  await new Promise<void>((ok) => servidor.listen(0, ok));
  parar = async () => {
    await app.fechar();
    await new Promise<void>((ok) => servidor.close(() => ok()));
  };
  const base = `http://localhost:${(servidor.address() as { port: number }).port}`;
  const pedir = async <T,>(caminho: string, corpo?: unknown, method = corpo ? 'POST' : 'GET'): Promise<T> => {
    const r = await fetch(base + caminho, { method, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
    const lido = await r.json();
    if (!r.ok) throw new Error(`${r.status} ${caminho}: ${JSON.stringify(lido)}`);
    return lido as T;
  };
  if (manda === 'virada') await pedir('/api/configuracao/virada', { ligada: true });
  const id = new Map((Array.isArray(cards) ? cards : Object.entries(cards)).map(([praca, nome]) => [porProducoes(db, [nome], { perto: hoje, praca })[0], praca]));
  /** As claquetes da Pauta: [dia, editor, nome na tela, a praça do card]. */
  const ler = (ls: Linha[]) => ls.filter((l) => l.tipo === 'claquete').map((l) => [l.dia, l.editor, l.nome ?? l.texto, (l.producoes ?? []).map((p) => id.get(p.id)).join()]).sort((a, b) => a.join().localeCompare(b.join()));
  const doDia = async (dia: string) => (await pedir<{ linhas: Linha[] }>(`/api/pauta/dia?dia=${dia}`)).linhas;
  const semanaDe = async (dia: string) => (await pedir<{ linhas: Linha[] }>(`/api/pauta/semana?inicio=${dia}`)).linhas;
  const montar = (dia: string) => pedir<Dia>(`/api/montar-pauta?dia=${dia}`);
  const gravar = (dia: string, d: Pick<Dia, 'posicoes'> & { recado?: string }) => pedir<Dia>(`/api/montar-pauta?dia=${dia}`, { posicoes: d.posicoes, recado: d.recado ?? '' }, 'PUT');
  const publicar = (dia: string) => pedir<Dia>(`/api/montar-pauta/publicar?dia=${dia}`, {});
  const publicadas = () => (db.prepare('SELECT dia, posicoes FROM escala_publicacoes WHERE desfeita_em IS NULL').all() as { dia: string; posicoes: string }[]).flatMap((p) => (JSON.parse(p.posicoes) as Dia['posicoes']).flatMap((x) => x.demandas.map((d) => d.texto)));
  return { db, ids: [...id.keys()], pedir, ler, doDia, semanaDe, montar, gravar, publicar, publicadas, registros };
}
export const posicao = (id: string, editor: string, textos: string[]) => ({ id, turno: 'manha', editor, horario: '6h às 15h', demandas: textos.map((texto, i) => ({ id: `${id}-d${i}`, texto })) });
