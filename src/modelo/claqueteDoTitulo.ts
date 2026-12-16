/* O título da folha de escrita é a claquete (#460): o autocompletar na ordem dela, atração → data, com o "(" dos
   complementos, o que vem depois da data e o "-2"; e o "a partir do último" da folha vazia. Regras puras: as atrações
   vêm do cadastro e as claquetes que já existem, da base do PROMeiro (a rota /api/claquetes-do-titulo). Nada é regra
   fixa da casa: o que ninguém usou não aparece.

   O resultado sai no formato das claquetes: KEY(COMPLEMENTO)D/M, ou KEY D/M sem complemento. Nenhuma lista diz em que
   parte da claquete a pessoa está, e a letra da chamada e a versão do roteiro nunca são propostas (vêm do versionamento). */
import { estruturaDaClaquete } from './estruturaDaClaquete.ts';

export interface AtracaoDoTitulo {
  nome: string;
  keys: readonly string[];
  categoria: string;
}

/** Uma claquete que já existe na base: de um roteiro ou de uma Produção. */
export interface ClaqueteExistente {
  claquete: string;
  /** a atração dela ('' quando ninguém sabe) */
  atracao: string;
  /** quando nasceu (ISO) */
  em: string;
  /** o roteiro dela, só quando quem pede pode lê-lo */
  roteiro?: string;
}

export interface ContextoDoTitulo {
  atracoes: readonly AtracaoDoTitulo[];
  existentes: readonly ClaqueteExistente[];
  /** o roteiro aberto na folha: a claquete dele não conta como "já existe" nem serve de "último" */
  roteiroAberto?: string;
  /** AAAA-MM-DD, em Brasília */
  hoje: string;
  /** o dia da próxima exibição de cada atração (AAAA-MM-DD), quando se sabe */
  exibicoes?: Readonly<Record<string, string>>;
}

export type TipoDaSugestao = 'atracao' | 'claquete' | 'complemento' | 'data' | 'outro-dia' | 'depois';

export interface SugestaoDoTitulo {
  tipo: TipoDaSugestao;
  nome: string;
  nota: string;
  /** o título depois de escolher ('' no dia que passou, que não se escolhe) */
  titulo: string;
  /** a atração da claquete recente */
  atracao?: string;
  /** no calendário: o dia que passou */
  passou?: boolean;
}

export type EtapaDoTitulo = { atracao: string; fase: 'complemento' | 'data' | 'calendario' | 'depois' } | null;

const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '');
/** Como se compara o que se digita: sem acento, sem caixa e sem pontuação. */
const plano = (t: string) =>
  semAcento(t)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
/** Como o complemento e o final se escrevem na claquete: sem acento, em caixa alta, com espaço simples. */
const naClaquete = (t: string) => semAcento(t).toUpperCase().replace(/\s+/g, ' ').trim();

const RE_DATA = /\d{1,2}\/\d{1,2}/;
const RE_DATA_E_DEPOIS = /\s*\d{1,2}\/\d{1,2}.*$/;
/** A claquete sem a data e o que vem depois dela, em caixa alta: "Vento(Cenas)14/12 REDE" → "VENTO(CENAS)". */
const baseDaClaquete = (c: string) => c.replace(RE_DATA_E_DEPOIS, '').trim().toUpperCase();
/** A claquete até a data, para comparar: sem acento, sem espaço. */
const chaveAteAData = (c: string) => /^(.*?\d{1,2}\/\d{1,2})/.exec(naClaquete(c).replace(/\s+/g, ''))?.[1] ?? '';
const comData = (base: string, d: string) => `${base}${base.endsWith(')') ? '' : ' '}${d}`;

const dia = (iso: string) => new Date(`${iso}T12:00:00Z`);
const ddmm = (d: Date) => `${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
/** O dia (AAAA-MM-DD) de um instante, em Brasília. */
const emBrasilia = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const somarDias = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

const atracaoPeloNome = (ctx: ContextoDoTitulo, nome: string) => ctx.atracoes.find((a) => plano(a.nome) === plano(nome));
/** A key da atração (a primeira), ou o nome em caixa alta: o começo da claquete. */
const keyDe = (ctx: ContextoDoTitulo, nome: string) => (atracaoPeloNome(ctx, nome)?.keys.find((k) => k.trim()) ?? nome).trim().toUpperCase();

/** As claquetes que já existem, sem a do roteiro aberto. */
const existentesDe = (ctx: ContextoDoTitulo) => (ctx.roteiroAberto ? ctx.existentes.filter((c) => c.roteiro !== ctx.roteiroAberto) : ctx.existentes);
/** As claquetes que já existem, das mais novas para as mais velhas. */
const maisNovas = (ctx: ContextoDoTitulo) => [...existentesDe(ctx)].sort((a, b) => b.em.localeCompare(a.em));

/* ---------- a atração ---------- */

function sugestoesDeAtracao(q: string, ctx: ContextoDoTitulo): SugestaoDoTitulo[] {
  const k = plano(q);
  if (!k) return [];
  const achadas: { a: AtracaoDoTitulo; nota: number }[] = [];
  for (const a of ctx.atracoes) {
    const n = plano(a.nome);
    const ks = a.keys.map(plano);
    const nota = ks.includes(k) ? 0 : ks.some((c) => c.startsWith(k)) ? 1 : n.startsWith(k) ? 2 : ` ${n}`.includes(` ${k}`) ? 3 : -1;
    if (nota >= 0) achadas.push({ a, nota });
  }
  achadas.sort((x, y) => x.nota - y.nota || x.a.nome.length - y.a.nome.length);
  const atracoes: SugestaoDoTitulo[] = achadas.slice(0, 6).map(({ a }) => ({ tipo: 'atracao', nome: a.nome, nota: a.keys.length ? a.keys.slice(0, 2).join(' · ') : a.categoria.toLowerCase(), titulo: keyDe(ctx, a.nome), atracao: a.nome }));
  // a claquete recente serve de modelo: uma por modelo (a atração e o complemento), a mais nova
  const modelos = new Set<string>();
  const claquetes: SugestaoDoTitulo[] = [];
  for (const c of maisNovas(ctx)) {
    const n = plano(c.claquete);
    const base = baseDaClaquete(c.claquete);
    if (!base || modelos.has(base) || !(n.startsWith(k) || ` ${n}`.includes(` ${k}`))) continue;
    modelos.add(base);
    claquetes.push({ tipo: 'claquete', nome: c.claquete, nota: [c.atracao, ddmm(dia(emBrasilia(c.em)))].filter(Boolean).join(' · '), titulo: base, atracao: c.atracao });
    if (claquetes.length === 4) break;
  }
  return [...atracoes, ...claquetes];
}

/* ---------- o complemento ---------- */

const NA_CATEGORIA: Record<string, string> = { novelas: 'nas novelas', series: 'nas séries', programas: 'nos programas', esportes: 'no esporte', jornalismo: 'no jornalismo', shows: 'nos shows', institucional: 'no institucional', 'on air': 'no on-air', filmes: 'nos filmes', marketing: 'no marketing' };
/** Na atração: 2 usos ou mais contam como dela; na categoria, 3 usos ou mais em 2 atrações ou mais. */
const USOS_NA_ATRACAO = 2;
const USOS_NA_CATEGORIA = 3;
const ATRACOES_NA_CATEGORIA = 2;
const ATE = 8;

/** As grafias que contam como o mesmo complemento (#460): a abreviação e o plural juntam com a forma mais usada. */
export const GRAFIAS_DO_MESMO_COMPLEMENTO: Readonly<Record<string, string>> = {
  PIL: 'PILULA',
  PILULAS: 'PILULA',
  'COPA BR': 'COPABR',
  'COPA DO BRASIL': 'COPABR',
  PROL: 'PROLOGO',
  PROLOG: 'PROLOGO',
  SINOP: 'SINOPSE',
  REPERCUSSAO: 'REPERC',
  TEASE: 'TEASER',
  LINEUP: 'LINE UP',
  CALHAUS: 'CALHAU',
  DPFUT: 'DP FUT',
  'DP FUTEBOL': 'DP FUT',
};
/** O complemento na grafia da claquete, com as grafias do mesmo complemento juntas: "Pílulas" → "PILULA". */
export const complementoNaClaquete = (t: string) => {
  const c = naClaquete(t);
  return GRAFIAS_DO_MESMO_COMPLEMENTO[c] ?? c;
};
const complementosDa = (c: ClaqueteExistente) => [...new Set(estruturaDaClaquete(c.claquete).complementos.map(complementoNaClaquete))];

function contar(lista: readonly ClaqueteExistente[], partes: (c: ClaqueteExistente) => string[]) {
  const conta = new Map<string, { n: number; atracoes: Set<string> }>();
  for (const c of lista)
    for (const p of partes(c)) {
      const x = conta.get(p) ?? { n: 0, atracoes: new Set<string>() };
      x.n++;
      x.atracoes.add(c.atracao);
      conta.set(p, x);
    }
  return [...conta].sort((a, b) => b[1].n - a[1].n);
}

function complementos(e: NonNullable<EtapaDoTitulo>, titulo: string, ctx: ContextoDoTitulo): SugestaoDoTitulo[] {
  const key = keyDe(ctx, e.atracao);
  if (!semAcento(titulo).toUpperCase().startsWith(semAcento(key))) return [];
  const categoria = atracaoPeloNome(ctx, e.atracao)?.categoria ?? '';
  const daAtracao = contar(existentesDe(ctx).filter((c) => plano(c.atracao) === plano(e.atracao)), complementosDa);
  const mesmaCategoria = new Set(ctx.atracoes.filter((a) => categoria && plano(a.categoria) === plano(categoria)).map((a) => plano(a.nome)));
  const daCategoria = contar(existentesDe(ctx).filter((c) => mesmaCategoria.has(plano(c.atracao))), complementosDa).filter(([nome, x]) => x.n >= USOS_NA_CATEGORIA && x.atracoes.size >= ATRACOES_NA_CATEGORIA && !daAtracao.some(([d]) => d === nome));
  const opcao = (c: string, nota: string): SugestaoDoTitulo => ({ tipo: 'complemento', nome: `(${c})`, nota, titulo: `${key}(${c})` });
  const todas = [
    ...daAtracao.filter(([, x]) => x.n >= USOS_NA_ATRACAO).map(([c, x]) => opcao(c, `${x.n} vezes nesta atração`)),
    ...daAtracao.filter(([, x]) => x.n < USOS_NA_ATRACAO).map(([c]) => opcao(c, 'usado há pouco nesta atração')),
    ...daCategoria.map(([c]) => opcao(c, `comum ${NA_CATEGORIA[plano(categoria)] ?? 'nas claquetes'}`)),
  ];
  // o que já foi escrito depois da key filtra a lista inteira, sem acento e pelo começo: "(pro" acha o "(PROLOGO)"
  const livre = naClaquete(titulo.slice(key.length)).replace(/[()\s]/g, '');
  return (livre ? todas.filter((o) => o.nome.replace(/[()\s]/g, '').startsWith(livre)) : todas).slice(0, ATE);
}

/* ---------- a data ---------- */

/** O calendário: as próximas cinco semanas, a partir da segunda desta semana. */
const DIAS_DO_CALENDARIO = 35;
const inicioDoCalendario = (hoje: Date) => somarDias(hoje, -((hoje.getUTCDay() + 6) % 7));
const nomeDoMes = (d: Date) => d.toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' });

/** O mês em cima do calendário: os dois, quando a grade passa para o seguinte ("dezembro e janeiro"). */
export function mesesDoCalendario(hoje: string): string {
  const inicio = inicioDoCalendario(dia(hoje));
  const [primeiro, ultimo] = [nomeDoMes(inicio), nomeDoMes(somarDias(inicio, DIAS_DO_CALENDARIO - 1))];
  return primeiro === ultimo ? primeiro : `${primeiro} e ${ultimo}`;
}

function datas(e: NonNullable<EtapaDoTitulo>, titulo: string, ctx: ContextoDoTitulo): SugestaoDoTitulo[] {
  const base = baseDaClaquete(titulo) || keyDe(ctx, e.atracao);
  const hoje = dia(ctx.hoje);
  if (e.fase === 'calendario') {
    const inicio = inicioDoCalendario(hoje);
    return Array.from({ length: DIAS_DO_CALENDARIO }, (_, k) => {
      const d = somarDias(inicio, k);
      const passou = d < hoje;
      // o primeiro dia do mês seguinte leva o mês, para a grade não parecer um mês só
      const nome = k > 0 && d.getUTCDate() === 1 ? ddmm(d) : String(d.getUTCDate());
      return { tipo: 'data' as const, nome, nota: d.getTime() === hoje.getTime() ? 'hoje' : '', titulo: passou ? '' : comData(base, ddmm(d)), ...(passou ? { passou } : {}) };
    });
  }
  const lista: [string, string][] = [
    [ddmm(hoje), 'hoje'],
    [ddmm(somarDias(hoje, 1)), 'amanhã'],
  ];
  const exibe = ctx.exibicoes?.[atracaoPeloNome(ctx, e.atracao)?.nome ?? e.atracao];
  if (exibe && exibe >= ctx.hoje) {
    const x = ddmm(dia(exibe));
    const ja = lista.find(([d]) => d === x);
    if (ja) ja[1] += ' · dia da exibição';
    else lista.push([x, 'dia da exibição']);
  }
  return [...lista.map(([d, nota]): SugestaoDoTitulo => ({ tipo: 'data', nome: d, nota, titulo: comData(base, d) })), { tipo: 'outro-dia', nome: 'outro dia', nota: 'no calendário', titulo: base }];
}

/* ---------- depois da data ---------- */

/** O final só entra com 5 usos ou mais, em 4% ou mais das claquetes da atração. */
const USOS_DO_FINAL = 5;
const PARTE_DO_FINAL = 0.04;
const ATE_DEPOIS = 6;

/** O -N escrito logo depois da data, ou 1 sem ele. */
const numeroDe = (resto: string) => Number(/^-(\d+)/.exec(resto)?.[1] ?? 1);
/** O que vem depois da data numa claquete, sem o -N, sem o código das versões, sem a letra da chamada e sem a versão. */
function finaisDa(c: ClaqueteExistente): string[] {
  const m = RE_DATA.exec(c.claquete);
  if (!m) return [];
  const resto = c.claquete
    .slice(m.index + m[0].length)
    .replace(/^-\d+/, '')
    .replace(/\([^)]*\)?/g, ' ');
  return [
    ...new Set(
      naClaquete(resto)
        .split(' ')
        .filter((t) => /^[A-Z][A-Z/]+$/.test(t)),
    ),
  ];
}

function depois(e: NonNullable<EtapaDoTitulo>, titulo: string, ctx: ContextoDoTitulo): SugestaoDoTitulo[] {
  const t = titulo.replace(/\s+$/, '');
  const m = RE_DATA.exec(t);
  if (!m) return [];
  const ateAData = t.slice(0, m.index + m[0].length).toUpperCase();
  const numeroEscrito = /^-\d+/.exec(t.slice(ateAData.length).trim())?.[0] ?? '';
  const ate = ateAData + numeroEscrito;
  const escrito = naClaquete(t.slice(ateAData.length)).slice(numeroEscrito.length).trim();
  const numero: SugestaoDoTitulo[] = [];
  if (!numeroEscrito) {
    const chave = chaveAteAData(ateAData);
    const usados = existentesDe(ctx).filter((c) => chaveAteAData(c.claquete) === chave).map((c) => numeroDe(naClaquete(c.claquete).replace(/\s+/g, '').slice(chave.length)));
    if (usados.length) {
      let n = 2;
      while (usados.includes(n)) n++;
      if (`-${n}`.startsWith(escrito) && `-${n}` !== escrito) numero.push({ tipo: 'depois', nome: `-${n}`, nota: n === 2 ? `já existe ${ateAData}` : `já existe até o -${n - 1}`, titulo: `${ateAData}-${n}` });
    }
  }
  const daAtracao = existentesDe(ctx).filter((c) => plano(c.atracao) === plano(e.atracao));
  const usuais = contar(daAtracao, finaisDa)
    .filter(([nome, x]) => x.n >= USOS_DO_FINAL && x.n >= PARTE_DO_FINAL * daAtracao.length && nome !== escrito && nome.startsWith(escrito))
    .map(([nome, x]): SugestaoDoTitulo => ({ tipo: 'depois', nome, nota: `${x.n} vezes nesta atração`, titulo: `${ate} ${nome}` }));
  return [...numero, ...usuais].slice(0, ATE_DEPOIS);
}

/* ---------- o que a lista mostra e o que a escolha faz ---------- */

/** A lista embaixo do título: sem etapa, as atrações (e as claquetes recentes); com ela, a fase da claquete. */
export function sugestoesDoTitulo(titulo: string, etapa: EtapaDoTitulo, ctx: ContextoDoTitulo): SugestaoDoTitulo[] {
  if (!etapa) return sugestoesDeAtracao(titulo, ctx);
  if (etapa.fase === 'complemento') return complementos(etapa, titulo, ctx);
  if (etapa.fase === 'depois') return depois(etapa, titulo, ctx);
  return datas(etapa, titulo, ctx);
}

/** A opção marcada quando a lista abre: a primeira; com a data escrita, nenhuma (o Enter deixa a claquete como está); no
    calendário, depois de amanhã (hoje e amanhã já estavam na lista de antes). */
export function marcadaDaEtapa(etapa: EtapaDoTitulo, lista: readonly SugestaoDoTitulo[]): number {
  if (etapa?.fase === 'depois') return -1;
  if (etapa?.fase === 'calendario') return Math.max(0, lista.findIndex((s) => s.nota === 'hoje') + 2);
  return 0;
}

/** O título e a etapa depois de escolher uma opção (etapa null: a claquete está pronta). */
export function escolherNoTitulo(s: SugestaoDoTitulo, etapa: EtapaDoTitulo, titulo: string, ctx: ContextoDoTitulo): { titulo: string; etapa: EtapaDoTitulo } {
  if (s.tipo === 'atracao' || s.tipo === 'claquete') return { titulo: s.titulo, etapa: { atracao: s.atracao || s.titulo, fase: 'data' } };
  if (s.tipo === 'complemento') return { titulo: s.titulo, etapa: { atracao: etapa?.atracao ?? '', fase: 'data' } };
  if (s.tipo === 'outro-dia') return { titulo, etapa: { atracao: etapa?.atracao ?? '', fase: 'calendario' } };
  // a data (ou o -N) escolhida: a lista propõe o que costuma vir depois dela, quando há o que propor
  if (etapa && (s.tipo === 'data' || s.nome.startsWith('-'))) {
    const seguinte = { atracao: etapa.atracao, fase: 'depois' } as const;
    if (depois(seguinte, s.titulo, ctx).length) return { titulo: s.titulo, etapa: seguinte };
  }
  return { titulo: s.titulo, etapa: null };
}

/** A etapa pelo que a pessoa escreve: com a data escrita, o que vem depois dela; o "(" aberto pede o complemento; o
    resto, a data. Null quando o título não começa mais com a key (a lista volta à atração). */
export function etapaPeloTitulo(etapa: EtapaDoTitulo, titulo: string, ctx: ContextoDoTitulo): EtapaDoTitulo {
  if (!etapa) return null;
  const key = keyDe(ctx, etapa.atracao);
  if (!semAcento(titulo).toUpperCase().startsWith(semAcento(key))) return null;
  const resto = titulo.slice(key.length);
  if (RE_DATA.test(resto)) return { atracao: etapa.atracao, fase: 'depois' };
  const abre = resto.lastIndexOf('(');
  return { atracao: etapa.atracao, fase: abre >= 0 && !resto.slice(abre).includes(')') ? 'complemento' : 'data' };
}

/* ---------- a partir do último ---------- */

const modeloDa = (c: string) => naClaquete(baseDaClaquete(c)).replace(/\s+/g, '');

/** O último roteiro da mesma atração e do mesmo complemento, de antes de hoje e que quem pede pode ler. */
export function ultimoDoTitulo(titulo: string, ctx: ContextoDoTitulo): ClaqueteExistente | null {
  const modelo = modeloDa(titulo);
  if (modelo.length < 3) return null;
  const hoje = ddmm(dia(ctx.hoje));
  return maisNovas(ctx).find((c) => c.roteiro && modeloDa(c.claquete) === modelo && RE_DATA.exec(c.claquete)?.[0].replace(/^0+/, '').replace(/\/0+/, '/') !== hoje) ?? null;
}

/** A claquete do último com a data de hoje (sem o -N e o que vinha depois da data). */
export const claqueteDeHoje = (claquete: string, hoje: string) => comData(baseDaClaquete(claquete), ddmm(dia(hoje)));
