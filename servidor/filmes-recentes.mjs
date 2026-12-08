/* Os filmes recentes do Padeiro (#142): o que o fluxo "filmes-recentes" do n8n (PROMO: FILMES PARA O PADEIRO) fazia,
   agora no PROMeiro. Um item por filme com exibição não cancelada de 2 dias atrás a 45 dias à frente (a próxima
   exibição; sem ela, a mais recente), os próximos primeiro (do mais perto ao mais longe) e depois os dos últimos dias.
   Cada um leva o título, o ano, a pasta padronizada "TÍTULO (ANO)", os caminhos de projeto e output (com essa pasta no
   lugar do último nível), a sessão, o inédito, o card e o pôster. O formato é o mesmo do n8n, para o Padeiro mudar o
   mínimo. Aqui só a regra, sem banco: as linhas vêm do Postgres do Teable (trello.mjs, filmesRecentes). */
import { vinculos } from './acervo.mjs';
import { ignorarExibicao } from '../src/modelo/ignorarCard.ts';
import { caminhoDaFicha } from '../src/modelo/caminhosDoFilme.ts';

/** Quantos dias para trás e para a frente de hoje (o mesmo do n8n). */
export const DIAS_ANTES = 2;
export const DIAS_DEPOIS = 45;
/** A agenda de filmes da aba Filmes (#182) volta mais: as semanas que já passaram também aparecem, e a busca acha nelas. */
export const DIAS_ANTES_DA_AGENDA = 14;

const BRASILIA = 'America/Sao_Paulo';

/** O dia de Brasília de um instante (AAAA-MM-DD), ou '' quando não é uma data. */
export function diaEmBrasilia(v) {
  const t = v instanceof Date ? v.getTime() : Date.parse(String(v ?? ''));
  if (Number.isNaN(t)) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: BRASILIA }).format(new Date(t));
}

/** O dia AAAA-MM-DD somado de `n` dias (sem fuso: conta só o calendário). */
export function somarDias(dia, n) {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** A hora de Brasília em ISO, sem os milissegundos, com o -03:00 (o `atualizado_em` do n8n). */
export function horaDeBrasilia(agora = new Date()) {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: BRASILIA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(agora)
      .map((p) => [p.type, p.value]),
  );
  const local = Date.UTC(+partes.year, +partes.month - 1, +partes.day, +partes.hour, +partes.minute, +partes.second);
  const minutos = Math.round((local - Math.floor(agora.getTime() / 1000) * 1000) / 60_000);
  const sinal = minutos < 0 ? '-' : '+';
  const fuso = `${sinal}${String(Math.floor(Math.abs(minutos) / 60)).padStart(2, '0')}:${String(Math.abs(minutos) % 60).padStart(2, '0')}`;
  return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}:${partes.second}${fuso}`;
}

/** Uma lista do Postgres do Teable (jsonb, ou o texto JSON dele): os rótulos, o anexo do pôster. */
function lista(v) {
  if (v == null || v === '') return [];
  if (typeof v === 'string') {
    try {
      return lista(JSON.parse(v));
    } catch {
      return [v];
    }
  }
  return Array.isArray(v) ? v : [v];
}

const cancelada = (labels) => lista(labels).some((l) => String(typeof l === 'object' && l ? (l.title ?? l.name ?? '') : l).trim().toUpperCase() === 'CANCELADO');
const anoDe = (v) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
const sim = (v) => v === true || v === 1 || /^(t|true|1|sim)$/i.test(String(v ?? '').trim());

/** O filme tem pôster no Teable (o campo de anexo `poster` com um arquivo)? */
export const temPosterNoTeable = (poster) => lista(poster).length > 0;

/** O que o cadastro diz do filme: o título, o ano, a pasta "TÍTULO (ANO)" e os caminhos com ela no último nível. Os
    caminhos com tokens (#244) saem resolvidos como o tipo FILME do Padeiro: o título no {atracao}, a letra dele e o ano
    de produção. Com `caminhos` (a linha já com os caminhos da tabela dos filmes do PROMeiro, #518), eles vão junto, para
    a ficha. */
export function fichaDoFilme(f, agora = new Date()) {
  const nomeDaPasta = String(f.nome_da_pasta ?? '');
  const base = nomeDaPasta.replace(/\s*\(\d{4}\)\s*$/, '');
  const ano = anoDe(f.ano_de_producao);
  const pasta = ano !== null ? `${base} (${ano})` : base;
  // a mesma troca dos caminhos da tabela dos filmes do PROMeiro (#312, src/modelo/caminhosDoFilme.ts)
  const caminho = (c) => caminhoDaFicha(c, f, agora);
  return {
    titulo: String(f.titulo ?? ''),
    ano,
    pasta,
    projeto: { win: caminho(f.projeto_win), mac: caminho(f.projeto_mac) },
    output: { win: caminho(f.output_win), mac: caminho(f.output_mac) },
    ...(f.caminhos ? { caminhos: f.caminhos } : {}),
  };
}

/** A exibição que entra (na janela, não cancelada e de um filme do cadastro): o dia de Brasília e o filme; senão, null. */
function exibicaoNaJanela(e, de, ate, porId) {
  const dia = diaEmBrasilia(e.data_de_exibicao);
  const filmeId = vinculos(e.filme)[0]?.id ?? '';
  if (!e.__id || !dia || dia < de || dia > ate || ignorarExibicao(e) || cancelada(e.labels) || !porId.has(filmeId)) return null;
  return { dia, filmeId };
}

/**
 * Os filmes recentes, no formato do n8n.
 * @param exibicoes as linhas da tabela exibicoes ({ __id, filme, data_de_exibicao, sessao, inedito, link, labels })
 * @param filmes as linhas da tabela filmes ({ __id, titulo, ano_de_producao, nome_da_pasta, projeto_win, projeto_mac,
 *   output_win, output_mac, poster })
 * @param hoje o dia de Brasília (AAAA-MM-DD)
 * @param poster (filmeId, temNoTeable) => o endereço do pôster, ou null
 * @returns [{ exibicao_id, filme_id, titulo, ano, pasta, projeto: { win, mac }, output: { win, mac }, exibicao, sessao,
 *   inedito, trello, poster }]
 */
export function filmesRecentes({ exibicoes = [], filmes = [], hoje, poster = () => null }) {
  const de = somarDias(hoje, -DIAS_ANTES);
  const ate = somarDias(hoje, DIAS_DEPOIS);
  const porId = new Map(filmes.map((f) => [String(f.__id), f]));
  // a exibição que vale de cada filme: a próxima (de hoje em diante); sem ela, a mais recente
  const escolhida = new Map();
  for (const e of exibicoes) {
    const daJanela = exibicaoNaJanela(e, de, ate, porId);
    if (!daJanela) continue;
    const { dia, filmeId } = daJanela;
    const x = { e, dia, filmeId, passou: dia < hoje };
    const atual = escolhida.get(filmeId);
    const melhor = !atual || (atual.passou && !x.passou) || (atual.passou === x.passou && (x.passou ? x.dia > atual.dia : x.dia < atual.dia));
    if (melhor) escolhida.set(filmeId, x);
  }
  const itens = [...escolhida.values()].map(({ e, dia, filmeId, passou }) => {
    const f = porId.get(filmeId);
    const { titulo, ano, pasta, projeto, output } = fichaDoFilme(f);
    return {
      passou,
      item: {
        exibicao_id: String(e.__id),
        filme_id: filmeId,
        titulo,
        ano,
        pasta,
        projeto,
        output,
        exibicao: dia,
        sessao: vinculos(e.sessao)[0]?.title || '',
        inedito: sim(e.inedito),
        trello: String(e.link ?? '').trim() || null,
        poster: poster(filmeId, temPosterNoTeable(f.poster)) ?? null,
      },
    };
  });
  // os próximos primeiro (do mais perto ao mais longe), depois os dos últimos dias (do mais recente ao mais velho)
  const comparar = (a, b) => String(a).localeCompare(String(b), 'pt-BR');
  itens.sort(
    (a, b) =>
      Number(a.passou) - Number(b.passou) ||
      (a.passou ? comparar(b.item.exibicao, a.item.exibicao) : comparar(a.item.exibicao, b.item.exibicao)) ||
      comparar(a.item.sessao, b.item.sessao) ||
      comparar(a.item.titulo, b.item.titulo),
  );
  return itens.map((x) => x.item);
}

/** A hora de Brasília de um instante ("22:30"), ou null na meia-noite (a exibição gravada só com o dia) ou sem data. */
export function horaEmBrasilia(v) {
  const t = v instanceof Date ? v.getTime() : Date.parse(String(v ?? ''));
  if (Number.isNaN(t)) return null;
  const hora = new Intl.DateTimeFormat('en-GB', { timeZone: BRASILIA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t));
  return hora === '00:00' ? null : hora;
}

/** O card do Trello da exibição: o card_ID, ou o id do link (trello.com/c/<id>); '' sem nenhum. */
export function cardDaExibicao(e) {
  const id = String(e.card_ID ?? '').trim();
  if (id) return id;
  return /trello\.com\/c\/([A-Za-z0-9]{6,32})/.exec(String(e.link ?? ''))?.[1] ?? '';
}

/** Uma exibição como a ficha do filme mostra: o dia e a hora de Brasília, a sessão, o inédito, o card e a Produção. */
function exibicaoNaFicha(e, dia, producao) {
  const card = cardDaExibicao(e);
  const link = String(e.link ?? '').trim();
  return {
    id: String(e.__id),
    dia,
    hora: horaEmBrasilia(e.data_de_exibicao),
    sessao: vinculos(e.sessao)[0]?.title || '',
    inedito: sim(e.inedito),
    trello: link || (card ? `https://trello.com/c/${card}` : null),
    producao: card ? (producao(card) ?? null) : null,
  };
}

/**
 * Todas as exibições de um filme (#420, o "ver todas" da ficha): o histórico inteiro, sem a janela da agenda e sem as
 * canceladas, por dia e hora, no formato da agenda.
 * @param producao (card) => a Produção do card ({ id, etapa, designers }), ou null
 */
export function exibicoesDoFilme({ exibicoes = [], filme, producao = () => null }) {
  const comparar = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), 'pt-BR');
  return exibicoes
    .filter((e) => e.__id && vinculos(e.filme)[0]?.id === filme && !ignorarExibicao(e) && !cancelada(e.labels))
    .map((e) => ({ e, dia: diaEmBrasilia(e.data_de_exibicao) }))
    .filter((x) => x.dia)
    .map((x) => exibicaoNaFicha(x.e, x.dia, producao))
    .sort((a, b) => comparar(a.dia, b.dia) || comparar(a.hora, b.hora) || comparar(a.sessao, b.sessao));
}

/**
 * A agenda de filmes da aba Filmes (#169): as mesmas linhas dos filmes recentes, numa janela que volta mais (as duas
 * últimas semanas, #182: DIAS_ANTES_DA_AGENDA), com todas as
 * exibições de cada filme (sem as canceladas), para ver por dia ou por sessão. O filme da próxima exibição primeiro (do
 * mais perto ao mais longe) e depois os que só passaram nos últimos dias; as exibições de cada um, por dia e hora.
 * @param poster (filmeId, temNoTeable) => o endereço do pôster, ou null
 * @param producao (card) => a Produção do card ({ id, etapa, designers }), ou null
 * @returns [{ id, titulo, ano, pasta, projeto, output, poster, exibicoes: [{ id, dia, hora, sessao, inedito, trello,
 *   producao }] }]
 */
export function agendaDeFilmes({ exibicoes = [], filmes = [], hoje, poster = () => null, producao = () => null, diasAntes = DIAS_ANTES_DA_AGENDA }) {
  const de = somarDias(hoje, -diasAntes);
  const ate = somarDias(hoje, DIAS_DEPOIS);
  const porId = new Map(filmes.map((f) => [String(f.__id), f]));
  const porFilme = new Map();
  for (const e of exibicoes) {
    const daJanela = exibicaoNaJanela(e, de, ate, porId);
    if (!daJanela) continue;
    const lista = porFilme.get(daJanela.filmeId) ?? [];
    lista.push(exibicaoNaFicha(e, daJanela.dia, producao));
    porFilme.set(daJanela.filmeId, lista);
  }
  const comparar = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), 'pt-BR');
  const itens = [...porFilme].map(([id, lista]) => {
    const f = porId.get(id);
    lista.sort((a, b) => comparar(a.dia, b.dia) || comparar(a.hora, b.hora) || comparar(a.sessao, b.sessao));
    // a exibição que ordena o filme: a próxima; sem ela, a mais recente
    const proxima = lista.find((x) => x.dia >= hoje);
    return { chave: proxima ? proxima.dia : lista[lista.length - 1].dia, passou: !proxima, filme: { id, ...fichaDoFilme(f), poster: poster(id, temPosterNoTeable(f.poster)) ?? null, exibicoes: lista } };
  });
  itens.sort((a, b) => Number(a.passou) - Number(b.passou) || (a.passou ? comparar(b.chave, a.chave) : comparar(a.chave, b.chave)) || comparar(a.filme.titulo, b.filme.titulo));
  return itens.map((x) => x.filme);
}

/**
 * O banco de filmes da aba Filmes (#420): o cadastro inteiro, cada filme com a ficha da agenda (o título, o ano, as
 * pastas, o pôster) e as exibições da janela da agenda (as mesmas de agendaDeFilmes; o filme sem exibição perto de hoje
 * vem com []). Em ordem de título; a pasta do banco sai do caminho gravado, no navegador (src/modelo/bancoDeFilmes.ts).
 */
export function bancoDeFilmes({ exibicoes = [], filmes = [], hoje, poster = () => null, producao = () => null, diasAntes = DIAS_ANTES_DA_AGENDA }) {
  const daAgenda = new Map(agendaDeFilmes({ exibicoes, filmes, hoje, poster, producao, diasAntes }).map((f) => [f.id, f]));
  const comparar = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), 'pt-BR');
  return filmes
    .filter((f) => f?.__id)
    .map((f) => {
      const id = String(f.__id);
      return daAgenda.get(id) ?? { id, ...fichaDoFilme(f), poster: poster(id, temPosterNoTeable(f.poster)) ?? null, exibicoes: [] };
    })
    .sort((a, b) => comparar(a.titulo, b.titulo) || comparar(a.id, b.id));
}
