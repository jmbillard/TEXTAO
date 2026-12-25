/* A aba Filmes: a prévia mensal de filmes guardada no servidor e lida página por página pela IA do n8n.
   O navegador separa as páginas úteis e recorta os pôsteres; aqui ficam a prévia (no banco local), as imagens
   (em disco) e a fila de leitura, que manda uma página por vez para o mesmo webhook que o FilmeBOT usava,
   sem mudar o que ele recebe e devolve. O endereço do webhook vem do ambiente: este repositório é público. */

import { tabelaNoPg } from './tabelas-do-teable.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { vinculos } from './acervo.mjs';
import { chaveDaSessao, conferirFilme, dataDaLeitura, diaDaPrevia, sessaoConhecida } from './conferencia.mjs';
import { criarEnvioDeFilmes, ehSessaoDaTarde, segundaDaSemana } from './exibicao.mjs';
import { criarAnexos } from './anexos.mjs';
import { comAgenteDoN8n } from './cliente-n8n.mjs';
import { abrirPg, nomesDoPg } from './pauta.mjs';
import { chaveDoTitulo } from './titulo.mjs';
import { ignorarExibicao } from '../src/modelo/ignorarCard.ts';
import { diaEmSaoPaulo } from '../src/modelo/saoPaulo.ts';

/* ---------- o título lido pela IA e o texto do PDF (a regra do FilmeBOT) ---------- */
const compacto = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'e').replace(/[^a-z0-9]/gi, '').toLowerCase();
const MIUDAS = new Set(['a', 'o', 'as', 'os', 'um', 'uma', 'the', 'de', 'da', 'do', 'e']);
const palavras = (t) =>
  String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' e ').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !MIUDAS.has(w)).join('');
function distancia(a, b) {
  let ant = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= b.length; j += 1) cur[j] = Math.min(ant[j] + 1, cur[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    ant = cur;
  }
  return ant[b.length];
}
/** O texto do PDF e o título lido são o mesmo filme? Tolera artigos e pequenas diferenças, mas não o número da continuação. */
export function mesmoTitulo(texto, titulo) {
  const a = compacto(texto);
  const b = compacto(titulo);
  if (!a || !b) return false;
  if (a === b || (a.startsWith(b) && b.length >= 4) || (b.startsWith(a) && a.length >= 6)) return true;
  const x = palavras(texto);
  const y = palavras(titulo);
  if (x.length < 6 || y.length < 6) return false;
  if (x === y) return true;
  if ((x.match(/\d+/g) || []).join() !== (y.match(/\d+/g) || []).join()) return false;
  return distancia(x, y) <= Math.floor(Math.max(x.length, y.length) * 0.12);
}

/** A largura do título na linha: a linha inteira, ou, na legenda grudada na do vizinho ("JURASSIC WORLD: DOMÍNIO
    SHAZAM! FÚRIA DOS DEUSES"), só o começo dela, na proporção das letras do título. */
function trechoDoTitulo(linha, titulo) {
  const [a, b] = [compacto(linha.str), compacto(titulo)];
  return a.length > b.length && a.startsWith(b) ? (linha.width * b.length) / a.length : linha.width;
}

/**
 * Cada filme vai para o pôster logo acima do seu título. O que não achou o título (a legenda grudada na do vizinho ou
 * partida em duas linhas) vai para o pôster sem filme da coluna dele: a data no alto da coluna é a do filme e, entre
 * os que sobraram, só esse filme e só esse pôster têm essa data. Sem isso, e com um pôster por filme, vai pela ordem.
 */
export function ligarPosteres(filmes, posteres, textos) {
  const peloTitulo = filmes.map((f) => {
    if (compacto(f.titulo).length < 2) return null;
    let melhor = null;
    for (const linha of textos.filter((l) => mesmoTitulo(l.str, f.titulo))) {
      const largura = trechoDoTitulo(linha, f.titulo);
      posteres.forEach(({ caixa: { x, y, width, height } }, i) => {
        const sobra = Math.min(x + width, linha.x + largura) - Math.max(x, linha.x);
        const vao = linha.top - (y + height);
        if (sobra <= 0 || vao < -height * 0.15 || vao > height * 0.6) return;
        const nota = vao - sobra * 0.01;
        if (!melhor || nota < melhor.nota) melhor = { i, nota };
      });
    }
    return melhor ? melhor.i : null;
  });
  const usados = new Set();
  const ligados = peloTitulo.map((p) => {
    if (p === null || usados.has(p)) return null;
    usados.add(p);
    return p;
  });
  for (const [i, p] of pelaColuna(filmes, posteres, textos, ligados, usados)) {
    ligados[i] = p;
    usados.add(p);
  }
  return filmes.map((f, i) => {
    let p = ligados[i];
    if (p === null && posteres.length === filmes.length && !usados.has(i)) {
      p = i;
      usados.add(p);
    }
    return { ...f, poster: p };
  });
}

/** Os pares [filme, pôster] dos que sobraram sem par cuja data só bate uma vez de cada lado; a sessão escrita no alto
    da coluna, se é a de outro filme da página, desfaz o par. */
function pelaColuna(filmes, posteres, textos, ligados, usados) {
  const dataDe = (f) => dataDaLeitura(f.data);
  const soltos = filmes.flatMap((f, i) => (ligados[i] === null && /^\d{2}\/\d{2}\/\d{4}$/.test(dataDe(f)) ? [i] : []));
  if (!soltos.length) return [];
  const sessoes = new Set(filmes.map((f) => compacto(f.sessao)).filter(Boolean));
  const livres = posteres.flatMap(({ caixa }, p) => {
    if (usados.has(p)) return [];
    const linhas = textoAcima(caixa, textos);
    return [{ p, linhas, sessoesNoAlto: linhas.map((l) => compacto(l.str)).filter((s) => sessoes.has(s)) }];
  });
  return soltos.flatMap((i) => {
    const f = filmes[i];
    const candidatos = livres.filter((l) => dataDaColuna(l.linhas, dataDe(f)) === dataDe(f));
    if (candidatos.length !== 1 || soltos.filter((j) => dataDe(filmes[j]) === dataDe(f)).length !== 1) return [];
    const { p, sessoesNoAlto } = candidatos[0];
    return sessoesNoAlto.some((s) => s !== compacto(f.sessao)) ? [] : [[i, p]];
  });
}

/* ---------- as fileiras da página: o filme que a leitura pôs por engano na Sessão da Tarde ---------- */
/** Os pôsteres da fileira de cima (identidade própria): os da altura do pôster mais alto, se há outra fileira embaixo. */
function fileiraDeCima(posteres) {
  if (!posteres.length) return [];
  const topo = posteres.reduce((a, p) => (p.caixa.y < a.caixa.y ? p : a)).caixa;
  const cima = posteres.flatMap((p, i) => (p.caixa.y + p.caixa.height / 2 <= topo.y + topo.height ? [i] : []));
  return cima.length < posteres.length ? cima : [];
}

/** O alto da coluna do pôster (a regra do FilmeBOT): as linhas de texto logo acima dele, da mais perto para a mais longe. */
function textoAcima({ x, y, width, height }, textos) {
  return textos
    .filter((l) => Math.min(x + width, l.x + l.width) - Math.max(x, l.x) > 0 && y - l.top > 0 && y - l.top < height * 0.7)
    .sort((a, b) => b.top - a.top);
}

const DATA_DA_COLUNA = /^\s*\d{1,2}\/\d{1,2}\s*$/;

/**
 * A coluna de cada pôster na página: o cabeçalho (da data "DD/MM" logo acima até o pôster, com a sessão escrita), o
 * pôster e a legenda logo abaixo (o título, o ano e a última exibição). Sem a data acima, a coluna começa no pôster. As
 * linhas contam quando o meio delas cai na largura do pôster com 12% de folga de cada lado. A tela usa a coluna
 * para enquadrar o filme no celular e para o véu da fileira que não está na vez.
 * @param posteres [{ caixa }]; textos as linhas de texto da página (x, top, width, height)
 * @returns uma caixa por pôster, na escala da página, ou null no pôster sem texto em volta (a tela usa o pôster)
 */
export function colunasDosPosteres(posteres, textos) {
  return posteres.map(({ caixa: { x, y, width, height } }) => {
    const folga = width * 0.12;
    const naColuna = (l) => l.x + l.width / 2 >= x - folga && l.x + l.width / 2 <= x + width + folga;
    const fim = y + height;
    const legenda = textos.filter((l) => naColuna(l) && l.top >= fim - 2 && l.top < fim + height * 0.37 && !DATA_DA_COLUNA.test(l.str));
    const data = textos
      .filter((l) => naColuna(l) && DATA_DA_COLUNA.test(l.str) && l.top + l.height <= y + 2 && y - (l.top + l.height) < height * 0.65)
      .sort((a, b) => b.top - a.top)[0];
    const cabecalho = data ? textos.filter((l) => naColuna(l) && l.top >= data.top - 2 && l.top + l.height <= y + 2) : [];
    const linhas = [...cabecalho, ...legenda];
    if (!linhas.length) return null;
    const x0 = Math.min(x, ...linhas.map((l) => l.x));
    const y0 = Math.min(y, ...linhas.map((l) => l.top));
    const x1 = Math.max(x + width, ...linhas.map((l) => l.x + l.width));
    const y1 = Math.max(fim, ...linhas.map((l) => l.top + l.height));
    return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  });
}

/**
 * O cabeçalho da coluna de cada pôster: a data e a sessão escritas acima dele (a da fileira de baixo é a Sessão da
 * Tarde). Preenche a ficha do filme que se acrescenta pelo card do pôster que ficou sem filme.
 * A sessão que é logotipo (Supercine, Temperatura Máxima, Domingo Maior, Cinemaço…) não tem texto: vem do filme que a
 * leitura pôs naquele pôster (o de agora ou o que a pessoa tirou), ou, sem ele, das sessões da página que nenhuma
 * coluna usa, na ordem da leitura, casadas com as colunas de cima sem sessão, da esquerda para a direita (como na
 * pergunta da sessão). Sem casar, a coluna fica sem sessão, e a ficha pede a escolha.
 * @param pagina { posteres, textos, sessoes (as da leitura), filmes, tirados (os filmes tirados da página) }
 * @returns [{ data?, sessao? }], um por pôster
 */
export function cabecalhosDasColunas({ posteres = [], textos = [], sessoes = [], filmes = [], tirados = [] }) {
  const daPagina = [...sessoes, ...filmes.map((f) => f.sessao)].map((s) => String(s ?? '').trim()).filter((s) => compacto(s));
  const daTarde = daPagina.find(ehSessaoDaTarde) ?? 'SESSÃO DA TARDE';
  const cima = fileiraDeCima(posteres);
  const dataLida = filmes.map((f) => f.data).find((d) => /\d{4}/.test(String(d ?? ''))) ?? '';
  const doFilme = (i) =>
    [...filmes, ...tirados]
      .filter((f) => f.poster === i && !ehSessaoDaTarde(f.sessao))
      .map((f) => daPagina.find((s) => compacto(s) === compacto(f.sessao)))
      .find(Boolean);
  const colunas = posteres.map(({ caixa }, i) => {
    const linhas = textoAcima(caixa, textos);
    const data = dataDaColuna(linhas, dataLida);
    const sessao = cima.length && !cima.includes(i) ? daTarde : (linhas.map((l) => daPagina.find((s) => compacto(s) === compacto(l.str))).find(Boolean) ?? doFilme(i));
    return { ...(data ? { data } : {}), ...(sessao ? { sessao } : {}) };
  });
  const usadas = new Set(colunas.map((c) => compacto(c.sessao)));
  const livres = daPagina.filter((s, k) => !ehSessaoDaTarde(s) && !usadas.has(compacto(s)) && daPagina.findIndex((t) => compacto(t) === compacto(s)) === k);
  // a página de uma fileira só não tem a de baixo: todas as colunas contam
  const semSessao = (cima.length ? cima : posteres.map((_, i) => i)).filter((i) => !colunas[i].sessao).sort((a, b) => posteres[a].caixa.x - posteres[b].caixa.x);
  if (livres.length === semSessao.length) semSessao.forEach((i, k) => (colunas[i] = { ...colunas[i], sessao: livres[k] }));
  return colunas;
}

/** "06/12" no alto da coluna vira "06/12/2026", no ano da data lida (na virada do ano, o ano ao lado). */
function dataDaColuna(linhas, dataLida) {
  const m = linhas.map((l) => /\b(\d{1,2})\/(\d{1,2})\b/.exec(l.str)).find(Boolean);
  const lida = /^\d{2}\/(\d{2})\/(\d{4})$/.exec(dataDaLeitura(dataLida));
  if (!m || !lida) return '';
  const [dia, mes] = [Number(m[1]), Number(m[2])];
  if (dia < 1 || dia > 31 || mes < 1 || mes > 12) return '';
  const ano = Number(lida[2]) + (mes - Number(lida[1]) > 6 ? -1 : Number(lida[1]) - mes > 6 ? 1 : 0);
  return `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${ano}`;
}

/**
 * As sessões para perguntar ao filme sem sessão (o que subiu ou o que a leitura não reconheceu): primeiro a da coluna
 * da vaga dele (com a data do alto da coluna), depois as outras da página. A da coluna é o nome escrito acima do pôster;
 * sem ele (o nome é logotipo), as sessões da página que nenhum outro filme usa, na ordem da leitura, casadas com as
 * colunas de cima sem sessão, da esquerda para a direita. Só entram as sessões do cadastro; sem nenhuma na página, as
 * do cadastro.
 * @param pagina { posteres, textos, sessoes (as da leitura), filmes }
 * @param cadastro [{ id, nome }]: as sessões de filme do cadastro (vazio: sem o cadastro)
 * @returns [{ sessao, data?, coluna? }]
 */
function sessoesParaPerguntar(pagina, i, cadastro = []) {
  const { posteres = [], textos = [], sessoes = [], filmes = [] } = pagina;
  const conhecida = (s) => sessaoConhecida(s, cadastro) && !ehSessaoDaTarde(s);
  const todas = [];
  for (const s of [...sessoes, ...filmes.map((f) => f.sessao)].map((s) => String(s ?? '').trim()))
    if (conhecida(s) && !todas.some((t) => compacto(t) === compacto(s))) todas.push(s);
  if (!todas.length) todas.push(...cadastro.map((s) => s.nome).filter(conhecida));
  const f = filmes[i];
  const caixa = f && f.poster !== null && f.poster !== undefined ? posteres[f.poster]?.caixa : null;
  if (!caixa) return todas.map((sessao) => ({ sessao }));
  const linhas = textoAcima(caixa, textos);
  let daColuna = linhas.map((l) => todas.find((s) => compacto(s) === compacto(l.str))).find(Boolean);
  if (!daColuna) {
    const temSessao = (j) => j !== i && conhecida(filmes[j].sessao);
    const usadas = new Set(filmes.filter((_, j) => temSessao(j)).map((g) => compacto(g.sessao)));
    const livres = todas.filter((s) => !usadas.has(compacto(s)));
    const colunas = fileiraDeCima(posteres)
      .filter((p) => !filmes.some((g, j) => g.poster === p && temSessao(j)))
      .sort((a, b) => posteres[a].caixa.x - posteres[b].caixa.x);
    if (livres.length === colunas.length) daColuna = livres[colunas.indexOf(f.poster)];
  }
  if (!daColuna) return todas.map((sessao) => ({ sessao }));
  const data = dataDaColuna(linhas, f.data);
  return [{ sessao: daColuna, ...(data ? { data } : {}), coluna: true }, ...todas.filter((s) => s !== daColuna).map((sessao) => ({ sessao }))];
}

/* ---------- o erro da leitura, em pt-BR (V8) ---------- */
/** O erro da leitura de uma página: o motivo, em pt-BR, vai para a tela; o detalhe técnico, para o log. Transitório é o
    que vale tentar de novo (o n8n fora, a demora, o erro do fluxo); o recusado e o endereço que sumiu, não. */
export class ErroDaLeitura extends Error {
  constructor(motivo, detalhe, transitorio) {
    super(motivo);
    this.detalhe = detalhe;
    this.transitorio = transitorio;
  }
}
/** Quantas vezes a leitura tenta uma página sozinha, quando o erro pode passar; o Ler de novo dá outras tantas. */
const TENTATIVAS_DA_LEITURA = 3;
const AVISE = 'Tentar de novo não resolve: avise quem cuida do n8n.';
/** O erro da leitura pelo status da resposta do n8n. */
function erroDoStatus(status, corpo) {
  const detalhe = `a leitura respondeu ${status}: ${String(corpo).slice(0, 300)}`;
  if (status === 401 || status === 403) return new ErroDaLeitura(`A leitura recusou o pedido. ${AVISE}`, detalhe, false);
  if (status === 404) return new ErroDaLeitura(`O endereço da leitura não existe no n8n. ${AVISE}`, detalhe, false);
  return new ErroDaLeitura('Não deu para ler esta página. Vale tentar de novo.', detalhe, true);
}
/** Qualquer erro da leitura como ErroDaLeitura: a demora (o tempo de espera acabou) e o n8n que não respondeu. */
function comoErroDaLeitura(e) {
  if (e instanceof ErroDaLeitura) return e;
  const detalhe = e instanceof Error ? `${e.name}: ${e.message}${e.cause ? ` (${e.cause})` : ''}` : String(e);
  if (e?.name === 'TimeoutError' || e?.name === 'AbortError') return new ErroDaLeitura('A leitura demorou demais e desistiu. Vale tentar de novo.', detalhe, true);
  return new ErroDaLeitura('A leitura não respondeu. Vale tentar de novo daqui a pouco.', detalhe, true);
}

/** A resposta do fluxo de leitura: um objeto (ou uma lista com um) com "movies". */
function respostaDaLeitura(texto) {
  const semFilmes = (detalhe) => new ErroDaLeitura('A leitura voltou sem a lista de filmes. Vale tentar de novo.', `${detalhe}: ${texto.slice(0, 300)}`, true);
  if (!texto.trim()) throw semFilmes('a leitura voltou vazia');
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    throw semFilmes('a leitura voltou um JSON inválido');
  }
  const r = Array.isArray(dados) ? dados[0] : dados;
  if (!r || typeof r !== 'object' || !Array.isArray(r.movies)) throw semFilmes('a leitura não trouxe a lista "movies"');
  const ano = (v) => (/^\d{4}$/.test(String(v ?? '').trim()) ? Number(String(v).trim()) : null);
  return {
    filmes: r.movies.map((m) => ({
      titulo: typeof m?.titulo === 'string' ? m.titulo.trim() : '',
      ano: ano(m?.ano_de_producao),
      // a sessão que a leitura não reconheceu vem como "---": o filme fica sem sessão
      sessao: typeof m?.sessao === 'string' && sessaoConhecida(m.sessao) ? m.sessao.trim() : '',
      data: typeof m?.data === 'string' ? dataDaLeitura(m.data) : '',
      inedito: m?.inedito === true,
    })),
    sessoes: Array.isArray(r.sessoes) ? r.sessoes.filter((x) => typeof x === 'string') : [],
  };
}

const b64 = (v) => (typeof v === 'string' && v ? Buffer.from(v, 'base64') : null);
const numero = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const umaCaixa = (c) => ({ x: numero(c?.x), y: numero(c?.y), width: numero(c?.width), height: numero(c?.height) });

/* ---------- ler a página de novo: as correções feitas à mão ficam ---------- */
const jaFoi = (f) => f.envio?.estado === 'enviando' || f.envio?.estado === 'enviado';
const semNaoAchado = ({ naoAchado: _, ...f }) => f;
/** O filme em que alguém mexeu à mão: o título corrigido, uma escolha no !, subiu da Sessão da Tarde, um campo
    corrigido na ficha (V3) ou foi enviado. */
const temCorrecao = (f) =>
  (f.tituloLido !== undefined && f.tituloLido !== f.titulo) || !!f.escolha || !!f.subiu || f.sessaoLida !== undefined || f.dataLida !== undefined || f.anoLido !== undefined || f.ineditoLido !== undefined || !!f.envio;
const titulosParecidos = (a, b) => mesmoTitulo(a, b) || (!!chaveDoTitulo(a) && chaveDoTitulo(a) === chaveDoTitulo(b));

/**
 * Junta a leitura nova de uma página com os filmes da leitura anterior. O filme da leitura nova é reconhecido pelo
 * pôster (a mesma posição na página) e, sem pôster, pelo título. No filme reconhecido ficam as correções.
 * @param antigos os filmes da página antes de ler de novo; novos os da leitura nova (já ligados aos pôsteres)
 * @returns os filmes da página
 */
function preservarCorrecoes(todosOsAntigos, novos) {
  // o filme acrescentado à mão (V4) não vem da leitura: fica como está, no fim
  const acrescentados = todosOsAntigos.filter((o) => o.acrescentado);
  const antigos = todosOsAntigos.filter((o) => !o.acrescentado);
  const usados = new Set();
  const temPoster = (f) => f.poster !== null && f.poster !== undefined;
  const achar = (n, igual) => {
    const k = antigos.findIndex((o, j) => !usados.has(j) && igual(o, n));
    if (k >= 0) usados.add(k);
    return k;
  };
  // primeiro pelo pôster; depois, quando um dos dois não tem pôster, pelo título (o lido e o corrigido)
  const pares = novos.map((n) => (temPoster(n) ? achar(n, (o) => o.poster === n.poster) : -1));
  novos.forEach((n, i) => {
    if (pares[i] < 0)
      pares[i] = achar(n, (o) => (!temPoster(n) || !temPoster(o)) && [o.titulo, o.tituloLido].some((t) => t !== undefined && titulosParecidos(t, n.titulo)));
  });
  const juntos = novos.map((n, i) => {
    if (pares[i] < 0) return n;
    const o = antigos[pares[i]];
    // o que já foi para o Trello fica como foi (o card nasceu com estes dados) e não vai de novo
    if (jaFoi(o)) return { ...semNaoAchado(o), poster: n.poster ?? o.poster };
    const f = { ...n };
    if (o.envio) f.envio = o.envio;
    if (o.tituloLido !== undefined && o.tituloLido !== o.titulo) {
      f.titulo = o.titulo;
      f.tituloLido = n.titulo;
    }
    if (o.escolha) f.escolha = o.escolha;
    // a sessão escolhida para o filme cuja sessão a leitura não reconheceu
    if (o.sessaoLida !== undefined && !o.subiu) {
      f.sessaoLida = n.sessao;
      f.sessao = o.sessao;
      f.data = o.data;
    }
    // o que subiu da Sessão da Tarde fica em cima, com a sessão escolhida (e a data da coluna); sem a sessão escolhida
    // ainda, vale a da leitura nova se ela já não pôs o filme na Sessão da Tarde
    if (o.subiu) {
      f.subiu = true;
      if (o.sessao) {
        f.sessao = o.sessao;
        f.data = o.data;
      } else if (ehSessaoDaTarde(n.sessao)) f.sessao = '';
    }
    // o que a ficha corrigiu (V3): a data, o ano e o inédito
    for (const [campo, lido] of [['data', 'dataLida'], ['ano', 'anoLido'], ['inedito', 'ineditoLido']])
      if (o[lido] !== undefined) {
        f[campo] = o[campo];
        f[lido] = n[campo];
      }
    return f;
  });
  // o filme com correção (ou já enviado) que a leitura nova não trouxe não some em silêncio: fica com um !, e a pessoa
  // decide se ele fica ou sai; o pôster dele nenhum filme da leitura nova pegou (o do mesmo pôster seria ele)
  const naoAchados = antigos.filter((o, j) => !usados.has(j) && temCorrecao(o)).map((o) => ({ ...o, naoAchado: true }));
  // o pôster do acrescentado que a leitura nova deu a um filme fica com esse filme
  const tomados = new Set(juntos.filter(temPoster).map((f) => f.poster));
  return [...juntos, ...naoAchados, ...acrescentados.map((a) => (temPoster(a) && tomados.has(a.poster) ? { ...a, poster: null } : a))];
}

/** O filme que a pessoa tirou da página (V3) e que a leitura nova trouxe de novo: o mesmo pôster ou, sem pôster, o
    título parecido. */
const foiTirado = (tirados, n) =>
  tirados.some(({ filme: t }) =>
    n.poster !== null && n.poster !== undefined && t.poster !== null && t.poster !== undefined
      ? n.poster === t.poster
      : [t.titulo, t.tituloLido].some((x) => x !== undefined && titulosParecidos(x, n.titulo)),
  );

/** "6/12" ou "06/12/2026" → "06/12/2026"; sem o ano, o de `ano`. @returns '' quando não é uma data */
function dataDaFicha(texto, ano) {
  const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(String(texto ?? '').trim());
  if (!m) return '';
  const [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3] ?? ano)];
  const dia = new Date(Date.UTC(a, mes - 1, d));
  if (dia.getUTCMonth() !== mes - 1 || dia.getUTCDate() !== d) return '';
  return `${String(d).padStart(2, '0')}/${String(mes).padStart(2, '0')}/${a}`;
}

/* ---------- o mesmo filme duas vezes na prévia ---------- */
/** O mesmo filme é o mesmo título (o do cadastro, quando a conferência achou), no mesmo dia e na mesma sessão. */
function chaveDoRepetido(f) {
  const titulo = f.conferencia?.filme?.id ?? chaveDoTitulo(f.titulo);
  const dia = diaDaPrevia(f.data);
  const sessao = chaveDaSessao(f.sessao);
  return titulo && dia && sessao ? `${titulo}|${dia}|${sessao}` : '';
}
/**
 * Marca o filme repetido na prévia (a IA leu o mesmo filme duas vezes, na mesma página ou em duas): fica o primeiro, na
 * ordem das páginas; o enviado fica sempre. O repetido mostra "repetido", com a página do outro, e não vai no Enviar.
 * @param paginas as páginas abertas, com os filmes já conferidos (muda os filmes no lugar)
 */
function marcarRepetidos(paginas) {
  const vistos = new Map();
  const filmes = paginas.flatMap((g) => (g.estado === 'lida' ? g.filmes.map((f, i) => ({ g, i, f })) : []));
  // o enviado (ou indo) é o que fica: ele vem primeiro
  for (const x of [...filmes.filter(({ f }) => jaFoi(f)), ...filmes.filter(({ f }) => !jaFoi(f))]) {
    const chave = x.f.conferencia && !x.f.naoAchado ? chaveDoRepetido(x.f) : '';
    if (!chave) continue;
    const outro = vistos.get(chave);
    if (!outro) vistos.set(chave, x);
    else if (!jaFoi(x.f)) x.g.filmes[x.i] = { ...x.f, conferencia: { ...x.f.conferencia, marca: 'repetido', repetido: { pagina: outro.g.util } } };
  }
}

/* ---------- o banco de filmes e as exibições, no Postgres do Teable (só leitura) ---------- */
const NOME_SQL = /^[A-Za-z0-9_]+$/;
const vinculo = (v) => vinculos(v)[0] ?? null;
const cancelada = (labels) => JSON.stringify(labels ?? '').toUpperCase().includes('CANCELADO');
const diaEmBrasilia = (v) => {
  const d = new Date(v);
  return isNaN(d) ? '' : diaEmSaoPaulo(d);
};

/**
 * A conferência dos filmes lidos com o banco: a tabela filmes liga; a exibicoes (o card que já existe) e a
 * ARTES_acervo (as artes que o filme já tem) completam. Os nomes no Postgres vêm do Teable (env.tabelas).
 * @param consultar (sql, params) => linhas, no Postgres do Teable
 */
function criarConferencia(env, consultar) {
  const esquema = nomesDoPg(env, '').esquema;
  const tabela = (v) => {
    const nome = nomesDoPg(env, v).tabela;
    return esquema && NOME_SQL.test(esquema) && nome && NOME_SQL.test(nome) ? `"${esquema}"."${nome}"` : null;
  };
  const t = {
    filmes: tabela(tabelaNoPg(env, 'filmes')),
    exibicoes: tabela(tabelaNoPg(env, 'exibicoes')),
    acervo: tabela(tabelaNoPg(env, 'ARTES_acervo')),
    atracoes: tabela(tabelaNoPg(env, 'atracoes')),
  };
  if (!consultar || !t.filmes) return null;

  // o banco de filmes inteiro (alguns milhares), guardado por 1 min
  let memo = { em: 0, filmes: null };
  async function filmesDoBanco() {
    if (memo.filmes && Date.now() - memo.em < 60_000) return memo.filmes;
    const linhas = await consultar(`SELECT "__id", "titulo", "ano_de_producao" FROM ${t.filmes}`);
    const filmes = linhas.map((l) => {
      const ano = Number.parseInt(String(l.ano_de_producao ?? ''), 10);
      return { id: String(l.__id), titulo: String(l.titulo ?? ''), ano: Number.isInteger(ano) ? ano : null };
    });
    memo = { em: Date.now(), filmes };
    return filmes;
  }
  // as sessões de filme do cadastro de atrações (as mesmas do envio), guardadas por 1 min
  let memoDasSessoes = { em: 0, sessoes: null };
  async function sessoes() {
    if (!t.atracoes) return [];
    if (memoDasSessoes.sessoes && Date.now() - memoDasSessoes.em < 60_000) return memoDasSessoes.sessoes;
    const linhas = await consultar(`SELECT "__id", "atracao" FROM ${t.atracoes} WHERE "acervo" = 'do filme' OR "atracao" ILIKE 'sess_o da tarde'`);
    memoDasSessoes = { em: Date.now(), sessoes: linhas.map((l) => ({ id: String(l.__id), nome: String(l.atracao ?? '') })) };
    return memoDasSessoes.sessoes;
  }

  /** A conferência de cada filme lido (na mesma ordem). */
  async function conferir(lidos) {
    if (!lidos.length) return [];
    const filmes = await filmesDoBanco();
    const doCadastro = await sessoes();
    const dias = [...new Set(lidos.map((l) => diaDaPrevia(l.data)).filter(Boolean))];
    const exibicoes =
      t.exibicoes && dias.length
        ? (
            await consultar(
              `SELECT "filme", "sessao", "exibicao", "data_de_exibicao", "card_ID", "link", "labels" FROM ${t.exibicoes}
               WHERE ("data_de_exibicao" AT TIME ZONE 'America/Sao_Paulo')::date = ANY($1::date[])`,
              [dias],
            )
          )
            .filter((e) => !ignorarExibicao(e) && !cancelada(e.labels) && vinculo(e.filme)?.id)
            .map((e) => ({
              filme: vinculo(e.filme).id,
              sessao: vinculo(e.sessao)?.title ?? '',
              dia: diaEmBrasilia(e.data_de_exibicao),
              link: String(e.link || (e.card_ID ? `https://trello.com/c/${e.card_ID}` : '')),
              // a semana da Sessão da Tarde sem título a produzir grava a exibição sem card (V18)
              semCard: !e.card_ID && !e.link,
            }))
        : [];
    // as artes no acervo dos filmes que podem ser estes (os da mesma chave e os escolhidos)
    const chaves = new Set(lidos.map((l) => chaveDoTitulo(l.titulo)));
    const ids = [...new Set([...filmes.filter((f) => chaves.has(chaveDoTitulo(f.titulo))).map((f) => f.id), ...lidos.map((l) => l.escolha?.filme).filter((x) => x && x !== 'novo')])];
    const acervo = new Map();
    if (t.acervo && ids.length)
      for (const l of await consultar(`SELECT "arte", "filme" FROM ${t.acervo} WHERE "filme"::jsonb->>'id' = ANY($1::text[])`, [ids])) {
        const id = vinculo(l.filme)?.id;
        if (id) acervo.set(id, [...(acervo.get(id) ?? []), String(l.arte ?? '')]);
      }
    return lidos.map((l) => conferirFilme(l, { filmes, exibicoes, acervo, sessoes: doCadastro }));
  }
  // um filme novo entrou no cadastro: a próxima conferência relê o banco
  const esquecer = () => void (memo = { em: 0, filmes: null });
  return { conferir, esquecer, sessoes };
}

/** O nome da prévia sem o que muda entre o PDF e o corrigido: a extensão, a caixa, os acentos, a pontuação e o "(1)" que
    o e-mail acrescenta no anexo repetido. "PRÉVIA DEZEMBRO 2026.pdf" e "Previa_Dezembro_2026 (1).pdf" são o mesmo. */
export const chaveDoNome = (nome) => compacto(String(nome ?? '').replace(/\.pdf$/i, '').replace(/\s*\(\d+\)\s*$/, ''));

/* ---------- o prazo da prévia toda enviada ---------- */
const DIA = 86_400_000;
/** A prévia toda enviada é apagada (o registro e as imagens) depois destes dias; as exibições e os cards ficam. */
const PRAZO_DA_PREVIA_DIAS = 60;

/**
 * Quando a prévia (aberta, com a conferência) ficou toda enviada: todas as páginas lidas, e cada filme enviado ou com o
 * card que já existia (a marca do Trello). Página pendente, filme com ! (também o que a leitura nova não achou) ou
 * ainda não enviado: não está toda enviada.
 * A prévia sem nenhum filme lido não conta. O prazo conta do último envio; sem nenhum envio (todos os cards já
 * existiam), da última leitura.
 * @param ultimaLeitura a data da última página lida (ISO)
 * @returns a data em ms, ou null
 */
function todaEnviadaEm(p, ultimaLeitura) {
  if (!p.paginas.some((g) => g.filmes.length)) return null;
  let em = null;
  for (const g of p.paginas) {
    if (g.estado !== 'lida') return null;
    for (const f of g.filmes) {
      // o filme que a leitura nova não achou espera a pessoa decidir
      if (f.naoAchado) return null;
      const foi = f.envio?.estado === 'enviado';
      // o repetido vai no card do outro
      if (!foi && f.conferencia?.marca !== 'trello' && f.conferencia?.marca !== 'repetido') return null;
      if (foi) em = Math.max(em ?? 0, Date.parse(f.envio.em) || 0);
    }
  }
  return em ?? (Date.parse(ultimaLeitura ?? '') || null);
}

/**
 * @param deps.consultar (sql, params) => linhas; sem ele, abre o Postgres de TEABLE_PG_URL (com deps.abrirPg, se vier)
 * @param deps.trello o módulo do Trello (o card e a escrita no Teable), para o envio
 * @param deps.agora o relógio (ms); o teste anda os dias com ele
 */
export function criarFilmes(env, { db, pasta, buscar = fetch, consultar, trello, agora = () => Date.now(), abrirPg: abrirOPg = abrirPg, anexos: anexosDados } = {}) {
  const buscarNoN8n = comAgenteDoN8n(buscar);
  const enderecoDaLeitura = String(env.N8N_FILMES_LER || '').trim();
  const faltando = [!enderecoDaLeitura && 'N8N_FILMES_LER', !pasta && 'FILMES_PASTA'].filter(Boolean);
  const ligado = !faltando.length && !!db;
  if (!ligado) return { ligado, faltando };

  // os pôsteres da prévia ficam guardados pelo PROMeiro (#90), no mesmo SQLite
  const anexos = anexosDados ?? criarAnexos(db);
  db.exec(`
    CREATE TABLE IF NOT EXISTS previas (
      id TEXT PRIMARY KEY, hash TEXT UNIQUE NOT NULL, nome TEXT NOT NULL,
      por_email TEXT, por_nome TEXT, criada_em TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS previa_paginas (
      previa_id TEXT NOT NULL REFERENCES previas(id) ON DELETE CASCADE,
      numero INTEGER NOT NULL, util INTEGER NOT NULL,
      estado TEXT NOT NULL DEFAULT 'esperando', erro TEXT, tentativas INTEGER NOT NULL DEFAULT 0,
      dados TEXT, filmes TEXT, sessoes TEXT, lida_em TEXT,
      PRIMARY KEY (previa_id, numero)
    );
  `);
  // a origem da prévia (#157): 'navegador' (a subida à mão) ou 'email' (a que o n8n mandou, guardada inteira)
  // e a prévia que ela corrige: a que chegou por e-mail com o mesmo nome de outra, num PDF diferente (a prévia corrigida)
  const colunas = db.prepare('PRAGMA table_info(previas)').all().map((c) => c.name);
  if (!colunas.includes('origem')) db.exec("ALTER TABLE previas ADD COLUMN origem TEXT NOT NULL DEFAULT 'navegador'");
  if (!colunas.includes('corrige')) db.exec('ALTER TABLE previas ADD COLUMN corrige TEXT');
  const q = {
    porHash: db.prepare('SELECT p.id, p.nome, (SELECT COUNT(*) FROM previa_paginas g WHERE g.previa_id = p.id) AS paginas FROM previas p WHERE p.hash = ?'),
    criar: db.prepare('INSERT INTO previas (id, hash, nome, por_email, por_nome, criada_em, origem, corrige) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    nomes: db.prepare('SELECT id, nome FROM previas ORDER BY criada_em DESC'),
    criarPagina: db.prepare('INSERT OR IGNORE INTO previa_paginas (previa_id, numero, util) VALUES (?, ?, ?)'),
    lista: db.prepare(
      `SELECT p.id, p.nome, p.por_nome, p.criada_em, p.origem, p.corrige, COUNT(g.numero) AS paginas, SUM(g.estado = 'esperando') AS esperando,
              SUM(g.estado = 'lida') AS lidas, SUM(g.estado IN ('fila', 'lendo')) AS lendo, SUM(g.estado = 'erro') AS erros
       FROM previas p LEFT JOIN previa_paginas g ON g.previa_id = p.id GROUP BY p.id ORDER BY p.criada_em DESC`,
    ),
    previa: db.prepare('SELECT id, nome, por_nome, criada_em, origem, corrige FROM previas WHERE id = ?'),
    porPreparar: db.prepare("SELECT COUNT(*) AS paginas, SUM(estado = 'esperando') AS esperando FROM previa_paginas WHERE previa_id = ?"),
    paginas: db.prepare('SELECT numero, util, estado, erro, dados, filmes, sessoes FROM previa_paginas WHERE previa_id = ? ORDER BY util'),
    pagina: db.prepare('SELECT p.nome, g.numero, g.util, g.estado, g.dados, (SELECT COUNT(*) FROM previa_paginas x WHERE x.previa_id = g.previa_id) AS total FROM previa_paginas g JOIN previas p ON p.id = g.previa_id WHERE g.previa_id = ? AND g.numero = ?'),
    receber: db.prepare("UPDATE previa_paginas SET dados = ?, estado = 'fila', erro = NULL, filmes = NULL, tentativas = 0 WHERE previa_id = ? AND numero = ?"),
    proxima: db.prepare("SELECT g.previa_id, g.numero FROM previa_paginas g JOIN previas p ON p.id = g.previa_id WHERE g.estado = 'fila' ORDER BY p.criada_em, g.util LIMIT 1"),
    estado: db.prepare('UPDATE previa_paginas SET estado = ?, erro = ?, tentativas = tentativas + ? WHERE previa_id = ? AND numero = ?'),
    tentativas: db.prepare('SELECT tentativas FROM previa_paginas WHERE previa_id = ? AND numero = ?'),
    releitura: db.prepare("UPDATE previa_paginas SET estado = 'fila', erro = NULL, tentativas = 0 WHERE previa_id = ? AND numero = ?"),
    lida: db.prepare("UPDATE previa_paginas SET estado = 'lida', erro = NULL, filmes = ?, sessoes = ?, lida_em = ? WHERE previa_id = ? AND numero = ?"),
    filmesDaPagina: db.prepare("SELECT filmes FROM previa_paginas WHERE previa_id = ? AND numero = ? AND estado = 'lida'"),
    filmesGravados: db.prepare('SELECT filmes FROM previa_paginas WHERE previa_id = ? AND numero = ?'),
    paginaLida: db.prepare("SELECT dados, filmes, sessoes FROM previa_paginas WHERE previa_id = ? AND numero = ? AND estado = 'lida'"),
    gravarFilmes: db.prepare('UPDATE previa_paginas SET filmes = ? WHERE previa_id = ? AND numero = ?'),
    gravarDados: db.prepare('UPDATE previa_paginas SET dados = ? WHERE previa_id = ? AND numero = ?'),
    assinatura: db.prepare('SELECT numero, estado, erro, filmes, sessoes, dados IS NOT NULL AS chegou FROM previa_paginas WHERE previa_id = ? ORDER BY util'),
    retomar: db.prepare("UPDATE previa_paginas SET estado = 'fila' WHERE estado = 'lendo'"),
    ultimaLeitura: db.prepare('SELECT MAX(lida_em) AS em FROM previa_paginas WHERE previa_id = ?'),
    apagarPaginas: db.prepare('DELETE FROM previa_paginas WHERE previa_id = ?'),
    apagar: db.prepare('DELETE FROM previas WHERE id = ?'),
  };
  const agoraISO = () => new Date(agora()).toISOString();
  // a pausa entre as páginas e a espera de uma página: mudam com a configuração, valendo para a próxima página
  // vazio (a Configuração salva "" para o padrão) vale o padrão
  const numeroDe = (v) => (String(v ?? '').trim() === '' ? NaN : Number(v));
  const pausaDe = (e) => {
    const n = numeroDe(e.FILMES_INTERVALO_MS);
    return Number.isFinite(n) ? Math.max(0, n) : 2500;
  };
  const esperaDe = (e) => Math.max(1000, numeroDe(e.FILMES_TEMPO_MS) || 240_000);
  let intervalo = pausaDe(env);
  let espera = esperaDe(env);
  const dir = (id) => join(pasta, id);
  const arquivo = (id, n, k = 0) => join(dir(id), k ? `p${n}_${k}.jpg` : `p${n}.jpg`);
  /** O PDF inteiro da prévia que chegou por e-mail (#157); a subida à mão não guarda o inteiro. */
  const pdfInteiro = (id) => join(dir(id), 'previa.pdf');

  /** A prévia que chegou por e-mail e ainda não foi preparada no navegador: sem páginas, ou com página que não chegou. */
  const porPrepararDe = (id, origem, { paginas, esperando }) => origem === 'email' && (!paginas || esperando > 0) && existsSync(pdfInteiro(id));

  /**
   * A subida à mão (e a preparação da que chegou por e-mail): a mesma impressão acha a prévia que já existe. A que chegou
   * por e-mail nasce sem páginas: as páginas úteis entram aqui, na primeira preparação; a página que falta é criada.
   */
  function criar({ nome, hash, paginas }, eu) {
    const ja = q.porHash.get(hash);
    if (ja) {
      // a que chegou por e-mail nasce sem páginas; a que subiu cortada em 12 páginas (antes do V7) ganha as que faltam
      paginas.forEach((numero, i) => q.criarPagina.run(ja.id, numero, i + 1));
      return { id: ja.id, existente: true, correcao: false };
    }
    const corrige = previaCorrigida(nome);
    const id = randomUUID();
    q.criar.run(id, hash, nome, eu?.email ?? '', eu?.nome ?? '', agoraISO(), 'navegador', corrige);
    paginas.forEach((numero, i) => q.criarPagina.run(id, numero, i + 1));
    return { id, existente: false, correcao: !!corrige };
  }

  /** A prévia que um PDF novo corrige: a mais nova com o mesmo nome (#157; a subida à mão também, V11). */
  function previaCorrigida(nome) {
    const chave = chaveDoNome(nome);
    return (chave && q.nomes.all().find((p) => chaveDoNome(p.nome) === chave)?.id) || null;
  }

  /**
   * A prévia que o n8n mandou do e-mail (#157): guarda o PDF inteiro e cria a prévia sem páginas ("por preparar"). O
   * mesmo PDF (a mesma impressão SHA-256 do navegador), venha por e-mail ou subido à mão, não cria outra. O PDF
   * diferente com o mesmo nome de uma prévia que já existe (a prévia corrigida do mesmo mês) vira outra, ao lado,
   * marcada como correção da mais nova delas; a antiga continua.
   * @returns { id, existente, correcao, nome } (o nome da prévia que ficou)
   */
  function receberPorEmail({ nome, pdf, chegouEm }) {
    const hash = createHash('sha256').update(pdf).digest('hex');
    const ja = q.porHash.get(hash);
    if (ja) return { id: ja.id, existente: true, correcao: false, nome: ja.nome };
    const corrige = previaCorrigida(nome);
    const id = randomUUID();
    mkdirSync(dir(id), { recursive: true });
    writeFileSync(pdfInteiro(id), pdf);
    q.criar.run(id, hash, nome, '', '', chegouEm ?? agoraISO(), 'email', corrige);
    return { id, existente: false, correcao: !!corrige, nome };
  }

  /** O PDF inteiro da prévia que chegou por e-mail, para o navegador preparar; null na subida à mão. */
  function pdf(id) {
    if (!q.previa.get(id)) return null;
    try {
      return readFileSync(pdfInteiro(id));
    } catch {
      return null;
    }
  }

  /** A versão da prévia: muda quando muda qualquer coisa dela no banco local (a leitura, o título, as escolhas, o envio).
      É barata (não consulta o Postgres): a tela aberta pergunta por ela a cada poucos segundos e só reabre a prévia
      quando ela muda. @returns null quando a prévia não existe */
  function versao(id) {
    if (!q.previa.get(id)) return null;
    return createHash('sha1').update(JSON.stringify(q.assinatura.all(id))).digest('base64url').slice(0, 16);
  }

  /**
   * A lista das prévias, com os dias que faltam para a toda enviada ser apagada (null na que não está toda enviada).
   * A conta guardada vale enquanto a versão da prévia não muda: a lista, perguntada de tempos em tempos, não consulta
   * o banco de novo.
   */
  async function listar() {
    const lista = [];
    for (const l of q.lista.all()) {
      const em = await todaEnviada(l.id).catch(() => null);
      const diasParaApagar = em === null ? null : Math.max(0, Math.ceil((em + PRAZO_DA_PREVIA_DIAS * DIA - agora()) / DIA));
      lista.push({ id: l.id, nome: l.nome, por: l.por_nome, criada: l.criada_em, paginas: l.paginas, diasParaApagar, origem: l.origem, porPreparar: porPrepararDe(l.id, l.origem, l), corrige: l.corrige ?? null, leitura: { lidas: l.lidas ?? 0, lendo: l.lendo ?? 0, erros: l.erros ?? 0 } });
    }
    return lista;
  }

  /**
   * O lado dos filmes que vem da configuração: o envio, a conferência com o banco e a conexão com o Postgres delas.
   * É refeito quando a configuração muda; o antigo só fecha depois que os envios que começaram nele terminam.
   */
  function ligarAoBanco(e, oTrello) {
    const lado = { emCurso: new Set(), banco: null };
    const consultarAqui =
      consultar ??
      (e.TEABLE_PG_URL
        ? async (sql, params = []) => {
            lado.banco ??= await abrirOPg(e.TEABLE_PG_URL);
            return (await lado.banco.query(sql, params)).rows;
          }
        : undefined);
    lado.conferencia = criarConferencia(e, consultarAqui);
    lado.envio = criarEnvioDeFilmes(e, { trello: oTrello, consultar: consultarAqui, anexos });
    lado.fechar = async () => {
      await Promise.allSettled([...lado.emCurso]);
      await lado.banco?.end?.().catch(() => {});
    };
    return lado;
  }
  let lado = ligarAoBanco(env, trello);
  /**
   * A configuração mudou: o próximo envio e a próxima conferência já usam a nova; a fila de leitura continua a mesma.
   * @returns { fechar }: fecha o lado antigo quando o que estava indo por ele terminar
   */
  function reconfigurar(envNovo, { trello: trelloNovo } = {}) {
    const velho = lado;
    lado = ligarAoBanco(envNovo, trelloNovo);
    intervalo = pausaDe(envNovo);
    espera = esperaDe(envNovo);
    return { fechar: velho.fechar };
  }

  /** Põe a conferência com o banco em cada filme (sem o banco configurado, os filmes ficam sem ela). */
  async function conferidos(filmes) {
    const { conferencia } = lado;
    if (!conferencia || !filmes.length) return { filmes, sessoes: [] };
    try {
      const r = await conferencia.conferir(filmes);
      return { filmes: filmes.map((f, i) => ({ ...f, conferencia: r[i] })), sessoes: await conferencia.sessoes() };
    } catch (e) {
      const erro = e instanceof Error ? e.message : String(e);
      console.warn(`[filmes] a conferência com o banco falhou: ${erro}`);
      return { filmes, sessoes: [], erro };
    }
  }

  /** As sessões de filme do cadastro ([] sem o cadastro ou quando a consulta falha). */
  const sessoesDoCadastro = () => lado.conferencia?.sessoes().catch(() => []) ?? Promise.resolve([]);

  /** O filme sem sessão leva, na pergunta, as sessões para escolher (a da coluna dele primeiro). */
  const comPergunta = (f, pagina, i, cadastro) =>
    f.conferencia?.pergunta === 'sessao' ? { ...f, conferencia: { ...f.conferencia, sessoes: sessoesParaPerguntar(pagina, i, cadastro) } } : f;

  /** O filme enviado mostra o Trello, com o link do card que ele criou. */
  // o enviado sem link é a semana da Sessão da Tarde que não precisou de card (V18)
  const comEnvio = (f) =>
    f.envio?.estado === 'enviado' && f.conferencia
      ? { ...f, conferencia: { ...f.conferencia, marca: 'trello', link: f.envio.link, ...(f.envio.link ? {} : { semCard: true }) } }
      : f;

  /** O filme que a leitura nova não achou mostra o !, até a pessoa decidir se ele fica ou sai (mesmo o enviado). */
  const comNaoAchado = (f) =>
    f.naoAchado
      ? { ...f, conferencia: { ...(f.conferencia ?? { filme: null, novo: false, ano: f.ano, artes: { novas: [], existentes: [] } }), marca: 'atencao', pergunta: 'nao-achado' } }
      : f;
  /** O filme como a tela mostra: com a conferência, o envio, o ! do não achado e a pergunta da sessão. */
  const naTela = (f, pagina, i, cadastro) => comPergunta(comNaoAchado(comEnvio(f)), pagina, i, cadastro);

  async function abrir(id) {
    const p = q.previa.get(id);
    if (!p) return null;
    // antes de ler as páginas: o que mudar no meio do caminho muda a versão, e a tela reabre de novo
    const v = versao(id);
    const textos = [];
    const tiradosDe = [];
    const paginas = q.paginas.all(id).map((g) => {
      const d = g.dados ? JSON.parse(g.dados) : null;
      textos.push(d?.textos ?? []);
      tiradosDe.push((d?.tirados ?? []).map((t) => t.filme));
      const lidos = g.filmes ? JSON.parse(g.filmes) : [];
      // o pôster do filme que a pessoa tirou não ficou sem filme na leitura: não ganha o card da vaga
      const tirados = new Set((d?.tirados ?? []).map((t) => t.filme.poster).filter((k) => !lidos.some((f) => f.poster === k)));
      return {
        numero: g.numero,
        util: g.util,
        estado: g.estado,
        erro: g.erro ?? '',
        // a página lida antes de a data ser acertada na leitura pode guardar "AAAA-MM-DD"
        filmes: lidos.map((f) => ({ ...f, data: dataDaLeitura(f.data) })),
        sessoes: g.sessoes ? JSON.parse(g.sessoes) : [],
        posteres: colunasDosPosteres(d?.posteres ?? [], d?.textos ?? []).map((coluna, i) => ({ ...d.posteres[i], ...(coluna ? { coluna } : {}), ...(tirados.has(i) ? { doFilmeTirado: true } : {}) })),
        vagas: d?.vagas ?? [],
        tamanho: d?.tamanho ?? null,
        fileiraDeCima: fileiraDeCima(d?.posteres ?? []),
      };
    });
    // a conferência de todas as páginas de uma vez (uma consulta ao banco por prévia aberta)
    const r = await conferidos(paginas.flatMap((g) => g.filmes));
    let k = 0;
    paginas.forEach((g, n) => {
      const pagina = { ...g, textos: textos[n], tirados: tiradosDe[n] };
      const cabecalhos = cabecalhosDasColunas(pagina);
      g.posteres = g.posteres.map((po, i) => ({ ...po, ...cabecalhos[i] }));
      g.filmes = g.filmes.map((_, i) => naTela(r.filmes[k++], pagina, i, r.sessoes));
    });
    marcarRepetidos(paginas);
    return {
      id: p.id,
      nome: p.nome,
      por: p.por_nome,
      criada: p.criada_em,
      origem: p.origem,
      corrige: p.corrige ?? null,
      porPreparar: porPrepararDe(p.id, p.origem, q.porPreparar.get(id)),
      versao: v,
      paginas,
      envio: { ligado: lado.envio.ligado, faltando: lado.envio.faltando },
      ...(r.erro ? { erroDaConferencia: r.erro } : {}),
    };
  }

  /**
   * Muda um filme lido e grava na hora: o título corrigido (e a conferência recomeça com ele), o candidato escolhido
   * ("rec…" ou "novo"), o ano escolhido, subir da Sessão da Tarde para a vaga do pôster dele em cima (fica sem sessão)
   * ou a sessão escolhida para o que subiu (a da coluna traz a data do alto da coluna). @returns o filme conferido de novo
   */
  async function mudar(id, n, i, corpo) {
    const g = q.paginaLida.get(id, n);
    if (!g) return { erro: 'Página não encontrada.', status: 404 };
    const filmes = g.filmes ? JSON.parse(g.filmes) : [];
    const f = filmes[i];
    if (!f) return { erro: 'Filme não encontrado.', status: 404 };
    // o filme que a leitura nova não achou: a pessoa decide se ele fica (perde o !) ou sai da página (mesmo o enviado)
    if (corpo?.fica !== undefined || corpo?.sai !== undefined) {
      if (!f.naoAchado) return { erro: 'Só o filme que a leitura nova não achou fica ou sai.', status: 409 };
      if (corpo.sai === true) {
        filmes.splice(i, 1);
        q.gravarFilmes.run(JSON.stringify(filmes), id, n);
        return { saiu: true };
      }
      if (corpo.fica !== true) return { erro: 'Nada para mudar.' };
      delete f.naoAchado;
    } else if (jaFoi(f)) return { erro: 'Este filme já foi para o Trello.', status: 409 };
    const dados = g.dados ? JSON.parse(g.dados) : {};
    // tirar da página (V3): o filme sai e fica guardado para o desfazer e para a leitura nova não o trazer de volta
    if (corpo?.tirar !== undefined) {
      if (corpo.tirar !== true) return { erro: 'Nada para mudar.' };
      const desfazer = randomUUID();
      filmes.splice(i, 1);
      dados.tirados = [...(dados.tirados ?? []), { id: desfazer, em: i, filme: f }].slice(-50);
      q.gravarFilmes.run(JSON.stringify(filmes), id, n);
      q.gravarDados.run(JSON.stringify(dados), id, n);
      return { saiu: true, desfazer };
    }
    const pagina = { posteres: dados.posteres ?? [], textos: dados.textos ?? [], sessoes: g.sessoes ? JSON.parse(g.sessoes) : [], filmes };
    if (corpo?.fica !== undefined) {
      // nada mais muda: já tirou o !
    } else if (corpo?.subir !== undefined) {
      if (corpo.subir !== true) return { erro: 'Nada para mudar.' };
      if (!ehSessaoDaTarde(f.sessao) || !fileiraDeCima(pagina.posteres).includes(f.poster))
        return { erro: 'Este filme não tem vaga na fileira de cima.', status: 409 };
      f.sessao = '';
      f.subiu = true;
    } else if (corpo?.sessao !== undefined) {
      const cadastro = await sessoesDoCadastro();
      // a pergunta da sessão (o que subiu e o que a leitura não reconheceu) traz a data da coluna; a ficha (V3) muda a
      // sessão de qualquer filme para uma da página ou do cadastro, e a data fica
      const pergunta = f.subiu || !sessaoConhecida(f.sessao, cadastro);
      const daPagina = [...pagina.sessoes, ...filmes.map((x) => x.sessao)].filter((x) => sessaoConhecida(x, cadastro)).map((sessao) => ({ sessao }));
      const opcoes = [...sessoesParaPerguntar(pagina, i, cadastro), ...daPagina, ...cadastro.map((x) => ({ sessao: x.nome }))];
      const opcao = opcoes.find((o) => typeof corpo.sessao === 'string' && compacto(o.sessao) === compacto(corpo.sessao));
      if (!opcao) return { erro: 'Sessão inválida.' };
      if (!f.subiu) f.sessaoLida ??= f.sessao;
      f.sessao = opcao.sessao;
      if (opcao.data && pergunta) f.data = opcao.data;
    } else if (corpo?.titulo !== undefined) {
      const titulo = typeof corpo.titulo === 'string' ? corpo.titulo.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
      if (!titulo) return { erro: 'O título não pode ficar vazio.' };
      if (titulo !== f.titulo) {
        // o título que a leitura trouxe fica guardado: a correção sobrevive a ler a página de novo
        f.tituloLido ??= f.titulo;
        f.titulo = titulo;
        delete f.escolha;
      }
    } else if (corpo?.filme !== undefined) {
      if (typeof corpo.filme !== 'string' || !/^(novo|rec[A-Za-z0-9]{6,32})$/.test(corpo.filme)) return { erro: 'Escolha inválida.' };
      f.escolha = { filme: corpo.filme };
    } else if (corpo?.ano !== undefined) {
      if (!Number.isInteger(corpo.ano) || corpo.ano < 1900 || corpo.ano > 2100) return { erro: 'Ano inválido.' };
      // no "ano diferente", o ano é a escolha entre os dois; fora dele, a ficha corrige o ano do filme (V3)
      if ((await conferidos([f])).filmes[0].conferencia?.pergunta === 'ano-diferente') f.escolha = { ...f.escolha, ano: corpo.ano };
      else if (corpo.ano !== f.ano) {
        if (f.anoLido === undefined) f.anoLido = f.ano;
        f.ano = corpo.ano;
      }
    } else if (corpo?.data !== undefined) {
      const data = dataDaFicha(corpo.data, anoDaPagina(filmes));
      if (!data) return { erro: 'Data inválida: escreva DD/MM.' };
      if (data !== f.data) {
        if (f.dataLida === undefined) f.dataLida = f.data;
        f.data = data;
      }
    } else if (corpo?.inedito !== undefined) {
      if (typeof corpo.inedito !== 'boolean') return { erro: 'Nada para mudar.' };
      if (corpo.inedito !== f.inedito) {
        if (f.ineditoLido === undefined) f.ineditoLido = f.inedito;
        f.inedito = corpo.inedito;
      }
    } else return { erro: 'Nada para mudar.' };
    q.gravarFilmes.run(JSON.stringify(filmes), id, n);
    const r = await conferidos([f]);
    return { filme: naTela(r.filmes[0], pagina, i, r.sessoes), ...(r.erro ? { erroDaConferencia: r.erro } : {}) };
  }

  /** O ano da prévia: o da data de um filme da página; sem nenhum, o deste ano. */
  const anoDaPagina = (filmes) => Number(filmes.map((x) => /\/(\d{4})$/.exec(dataDaLeitura(x.data))?.[1]).find(Boolean) ?? new Date(agora()).getUTCFullYear());

  /**
   * Põe um filme na página (V3/V4): o acrescentado à mão ({ filme: { titulo, sessao?, data?, ano?, inedito? }, poster? }),
   * no fim, sem pôster ou no pôster que ficou sem filme; ou o que foi tirado, de volta no lugar dele ({ voltar: o id do desfazer }).
   * @returns { filme } conferido, ou { voltou: true }
   */
  async function porNaPagina(id, n, corpo) {
    const g = q.paginaLida.get(id, n);
    if (!g) return { erro: 'Página não encontrada.', status: 404 };
    const filmes = g.filmes ? JSON.parse(g.filmes) : [];
    const dados = g.dados ? JSON.parse(g.dados) : {};
    if (corpo?.voltar !== undefined) {
      const k = (dados.tirados ?? []).findIndex((t) => t.id === corpo.voltar);
      if (k < 0) return { erro: 'Este filme já voltou ou não foi tirado desta página.', status: 404 };
      const [t] = dados.tirados.splice(k, 1);
      // o pôster que outro filme tomou enquanto ele estava fora fica com esse outro
      const tomado = t.filme.poster !== null && t.filme.poster !== undefined && filmes.some((x) => x.poster === t.filme.poster);
      filmes.splice(Math.min(t.em, filmes.length), 0, tomado ? { ...t.filme, poster: null } : t.filme);
      q.gravarFilmes.run(JSON.stringify(filmes), id, n);
      q.gravarDados.run(JSON.stringify(dados), id, n);
      return { voltou: true };
    }
    const novo = corpo?.filme;
    const titulo = typeof novo?.titulo === 'string' ? novo.titulo.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
    if (!titulo) return { erro: 'O filme precisa de um título.' };
    if (filmes.length >= 40) return { erro: 'Esta página já tem filmes demais.' };
    const data = novo.data ? dataDaFicha(novo.data, anoDaPagina(filmes)) : '';
    if (novo.data && !data) return { erro: 'Data inválida: escreva DD/MM.' };
    const ano = Number.isInteger(novo.ano) && novo.ano >= 1900 && novo.ano <= 2100 ? novo.ano : null;
    const cadastro = await sessoesDoCadastro();
    const sessoes = [...JSON.parse(g.sessoes ?? '[]'), ...filmes.map((x) => x.sessao), ...cadastro.map((x) => x.nome)].filter((x) => sessaoConhecida(x, cadastro));
    const sessao = typeof novo.sessao === 'string' ? (sessoes.find((x) => compacto(x) === compacto(novo.sessao)) ?? '') : '';
    if (novo.sessao && !sessao) return { erro: 'Sessão inválida.' };
    // o pôster que ficou sem filme na leitura: o card da vaga dele acrescenta o filme já no lugar
    const poster = corpo.poster ?? null;
    if (poster !== null && (!Number.isInteger(poster) || poster < 0 || poster >= (dados.posteres ?? []).length || filmes.some((x) => x.poster === poster)))
      return { erro: 'Este pôster não está livre.' };
    const f = { titulo, ano, sessao, data, inedito: novo.inedito === true, poster, acrescentado: randomUUID() };
    filmes.push(f);
    q.gravarFilmes.run(JSON.stringify(filmes), id, n);
    const pagina = { posteres: dados.posteres ?? [], textos: dados.textos ?? [], sessoes: JSON.parse(g.sessoes ?? '[]'), filmes };
    const r = await conferidos([f]);
    return { filme: naTela(r.filmes[0], pagina, filmes.length - 1, r.sessoes), ...(r.erro ? { erroDaConferencia: r.erro } : {}) };
  }

  /** A página que o navegador preparou: o PDF dela, a imagem, os pôsteres recortados (com as caixas) e as linhas de texto. */
  function receberPagina(id, n, corpo) {
    const g = q.pagina.get(id, n);
    if (!g) return { erro: 'Página não encontrada.', status: 404 };
    const pdf = b64(corpo?.pdf);
    const imagem = b64(corpo?.imagem);
    if (!pdf || !imagem) return { erro: 'Faltam o PDF ou a imagem da página.' };
    const posteres = (Array.isArray(corpo.posteres) ? corpo.posteres : []).slice(0, 40).map((p) => ({ dados: b64(p?.dados), caixa: umaCaixa(p?.caixa) }));
    if (posteres.some((p) => !p.dados)) return { erro: 'Pôster sem imagem.' };
    mkdirSync(dir(id), { recursive: true });
    writeFileSync(join(dir(id), `p${n}.pdf`), pdf);
    writeFileSync(arquivo(id, n), imagem);
    posteres.forEach((p, i) => writeFileSync(arquivo(id, n, i + 1), p.dados));
    const textos = (Array.isArray(corpo.textos) ? corpo.textos : []).slice(0, 400).map((l) => ({ str: String(l?.str ?? '').slice(0, 200), x: numero(l?.x), top: numero(l?.top), width: numero(l?.width), height: numero(l?.height) }));
    const vagas = (Array.isArray(corpo.vagas) ? corpo.vagas : []).slice(0, 20).map((v) => ({ caixa: umaCaixa(v?.caixa ?? v?.box), texto: String(v?.texto ?? v?.text ?? 'CANCELADO').slice(0, 40) }));
    const dados = { tamanho: { width: numero(corpo.tamanho?.width), height: numero(corpo.tamanho?.height) }, posteres: posteres.map((p) => ({ caixa: p.caixa })), textos, vagas };
    q.receber.run(JSON.stringify(dados), id, n);
    acordar();
    return { ok: true };
  }

  /* ---------- a fila de leitura: uma página por vez ---------- */
  let lendo = false;
  let parado = false;
  async function ler(id, n) {
    const g = q.pagina.get(id, n);
    const dados = JSON.parse(g.dados);
    const base = g.nome.replace(/\.pdf$/i, '');
    const form = new FormData();
    const jpg = (k) => new Blob([readFileSync(arquivo(id, n, k))], { type: 'image/jpeg' });
    form.append('page', new Blob([readFileSync(join(dir(id), `p${n}.pdf`))], { type: 'application/pdf' }), `${base}_pagina_${n}.pdf`);
    form.append('request_id', randomUUID());
    form.append('document_id', id);
    form.append('original_file_name', g.nome);
    form.append('original_page_number', String(n));
    form.append('useful_page_number', String(g.util));
    form.append('total_useful_pages', String(g.total));
    form.append('page_image', jpg(0), `${base}_pagina_${n}.jpg`);
    form.append('poster_count', String(dados.posteres.length));
    form.append('poster_boxes', JSON.stringify(dados.posteres.map((p) => p.caixa)));
    dados.posteres.forEach((_, i) => form.append(`poster_${i + 1}`, jpg(i + 1), `${base}_pagina_${n}_poster_${String(i + 1).padStart(2, '0')}.jpg`));
    const r = await buscarNoN8n(enderecoDaLeitura, { method: 'POST', body: form, signal: AbortSignal.timeout(espera) });
    const texto = await r.text();
    if (!r.ok) throw erroDoStatus(r.status, texto);
    const { filmes, sessoes } = respostaDaLeitura(texto);
    const antes = q.filmesGravados.get(id, n)?.filmes;
    const tirados = dados.tirados ?? [];
    // o tirado sai antes de juntar: o pôster dele fica com o filme que a pessoa pôs no lugar
    const novos = ligarPosteres(filmes, dados.posteres, dados.textos).filter((f) => !foiTirado(tirados, f));
    const ligados = preservarCorrecoes(antes ? JSON.parse(antes) : [], novos);
    // na ordem dos pôsteres da página; os que ficaram sem pôster, no fim
    ligados.sort((a, b) => (a.poster ?? 1e9) - (b.poster ?? 1e9));
    q.lida.run(JSON.stringify(ligados), JSON.stringify(sessoes), agoraISO(), id, n);
  }
  async function rodar() {
    if (lendo || parado) return;
    lendo = true;
    try {
      for (let prox = q.proxima.get(); prox && !parado; prox = q.proxima.get()) {
        q.estado.run('lendo', null, 1, prox.previa_id, prox.numero);
        try {
          await ler(prox.previa_id, prox.numero);
        } catch (e) {
          const erro = comoErroDaLeitura(e);
          console.warn(`[filmes] a leitura da página ${prox.numero} da prévia ${prox.previa_id} falhou: ${erro.detalhe}`);
          // o erro que pode passar (o n8n caiu, demorou, voltou sem a lista) volta para a fila, até a 3ª tentativa
          const tentativas = q.tentativas.get(prox.previa_id, prox.numero).tentativas;
          const deNovo = erro.transitorio && tentativas < TENTATIVAS_DA_LEITURA;
          q.estado.run(deNovo ? 'fila' : 'erro', erro.message, 0, prox.previa_id, prox.numero);
        }
        if (intervalo) await new Promise((ok) => setTimeout(ok, intervalo));
      }
    } finally {
      lendo = false;
    }
  }
  const acordar = () => void rodar();
  // a leitura que ficou pela metade (o servidor reiniciou) volta para a fila
  q.retomar.run();
  // o envio que ficou pela metade não se sabe se criou o card: vira erro, para a pessoa conferir e mandar de novo
  for (const g of db.prepare(`SELECT previa_id, numero, filmes FROM previa_paginas WHERE filmes LIKE '%"enviando"%'`).all()) {
    const filmes = JSON.parse(g.filmes);
    for (const f of filmes)
      if (f.envio?.estado === 'enviando') f.envio = { ...f.envio, estado: 'erro', erro: 'o servidor reiniciou no meio do envio: confira no Trello antes de mandar de novo' };
    q.gravarFilmes.run(JSON.stringify(filmes), g.previa_id, g.numero);
  }
  setTimeout(acordar, 0);

  function reler(id, n) {
    const g = q.pagina.get(id, n);
    if (!g) return { erro: 'Página não encontrada.', status: 404 };
    if (!g.dados) return { erro: 'A página ainda não chegou.' };
    if (g.estado === 'lendo' || g.estado === 'fila') return { ok: true };
    // o envio grava o resultado no filme pela posição dele na página: ler de novo no meio do envio trocaria os filmes
    const gravados = q.filmesGravados.get(id, n)?.filmes;
    if (gravados && JSON.parse(gravados).some((f) => f.envio?.estado === 'enviando'))
      return { erro: 'Espere o envio desta página terminar para ler de novo.', status: 409 };
    q.releitura.run(id, n);
    acordar();
    return { ok: true };
  }

  /* ---------- o envio: o card de cada filme pronto, e o registro no Teable ---------- */
  /** O resultado do envio de um filme, gravado na hora no filme da página. */
  function gravarEnvio(id, n, i, estado) {
    const g = q.filmesDaPagina.get(id, n);
    const filmes = g?.filmes ? JSON.parse(g.filmes) : [];
    if (!filmes[i]) return;
    filmes[i].envio = estado;
    q.gravarFilmes.run(JSON.stringify(filmes), id, n);
  }
  const mesmoFilme = (a, b) => a.titulo === b.titulo && JSON.stringify(a.escolha ?? null) === JSON.stringify(b.escolha ?? null);

  /**
   * O Enviar: os filmes prontos (✓) e ainda não enviados, de todas as páginas, passam a "enviando" de uma vez (um
   * segundo Enviar no meio do caminho não pega os mesmos) e vão sem esperar a resposta: os de identidade própria um por
   * um, os da Sessão da Tarde semana por semana (um card por semana). O erro de um filme fica nele, com o motivo, e não
   * para os outros; ele pode ir de novo. Os filmes de um mesmo Enviar levam a mesma `rodada`, do "enviando" ao
   * resultado: é por ela que a tela conta o andamento ("12 de 36"), mesmo depois de recarregar.
   * @returns { enviando: quantos foram, rodada }
   */
  async function enviar(id, eu) {
    if (!lado.envio.ligado) return { erro: `O envio está desligado: falta ${lado.envio.faltando.join(', ')}.`, status: 503, desligada: true };
    const p = await abrir(id);
    if (!p) return { erro: 'Prévia não encontrada.', status: 404 };
    const prontos = p.paginas.flatMap((g) =>
      g.estado !== 'lida' ? [] : g.filmes.map((f, i) => ({ n: g.numero, i, f })).filter(({ f }) => f.conferencia?.marca === 'ok' && !jaFoi(f)),
    );
    // daqui até marcar, nada espera: quem chegar depois já vê "enviando"
    const por = eu?.nome || eu?.email || '';
    const rodada = randomUUID();
    const vao = [];
    for (const n of new Set(prontos.map((x) => x.n))) {
      const g = q.filmesDaPagina.get(id, n);
      // a página foi para a fila (alguém pediu para ler de novo) enquanto a prévia abria: os filmes dela esperam a leitura
      if (!g?.filmes) continue;
      const filmes = JSON.parse(g.filmes);
      for (const x of prontos.filter((y) => y.n === n)) {
        const f = filmes[x.i];
        if (!f || jaFoi(f) || !mesmoFilme(f, x.f)) continue;
        f.envio = { estado: 'enviando', rodada, por, em: agoraISO() };
        vao.push(x);
      }
      q.gravarFilmes.run(JSON.stringify(filmes), id, n);
    }
    // o envio começa e termina no lado de agora, mesmo que a configuração mude no meio
    const noLado = lado;
    const indo = enviarUmPorUm(id, vao, { por, rodada }, noLado);
    noLado.emCurso.add(indo);
    const saiu = () => noLado.emCurso.delete(indo);
    indo.then(saiu, saiu);
    return { enviando: vao.length, rodada };
  }

  async function enviarUmPorUm(id, vao, { por, rodada }, { envio, conferencia }) {
    const lote = envio.novoLote(() => conferencia?.esquecer());
    const posterDe = ({ n, f }) => (f.poster !== null && f.poster !== undefined ? imagem(id, n, f.poster + 1) : null);
    const enviado = ({ n, i, f }, r) => {
      gravarEnvio(id, n, i, { estado: 'enviado', rodada, ...(r.card ? { card: r.card.id, link: r.card.url } : {}), filme: r.filme, por, em: agoraISO(), ...(r.avisos.length ? { avisos: r.avisos } : {}) });
      if (r.avisos.length) console.warn(`[filmes] ${f.titulo}: ${r.avisos.join('; ')}`);
    };
    const falhou = ({ n, i, f }, e) => {
      const erro = e instanceof Error ? e.message : String(e);
      console.warn(`[filmes] não enviei ${f.titulo}: ${erro}`);
      gravarEnvio(id, n, i, { estado: 'erro', rodada, erro: erro.slice(0, 500), por, em: agoraISO() });
    };
    for (const x of vao.filter(({ f }) => !ehSessaoDaTarde(f.sessao))) {
      try {
        enviado(x, await envio.enviarUm({ lido: x.f, conferencia: x.f.conferencia, poster: posterDe(x) }, lote));
      } catch (e) {
        falhou(x, e);
      }
    }
    // a Sessão da Tarde: um card por semana (o filme sem data vai sozinho, e volta com o motivo)
    const semanas = new Map();
    for (const x of vao.filter(({ f }) => ehSessaoDaTarde(f.sessao))) {
      const chave = segundaDaSemana(diaDaPrevia(x.f.data)) || `sem-data-${x.n}-${x.i}`;
      semanas.set(chave, [...(semanas.get(chave) ?? []), x]);
    }
    for (const doGrupo of semanas.values()) {
      try {
        const rs = await envio.enviarSemanaDaTarde(doGrupo.map((x) => ({ lido: x.f, conferencia: x.f.conferencia, poster: posterDe(x) })), lote);
        doGrupo.forEach((x, k) => (rs[k].erro ? falhou(x, rs[k].erro) : enviado(x, rs[k])));
      } catch (e) {
        for (const x of doGrupo) falhou(x, e);
      }
    }
  }

  /* ---------- a prévia toda enviada: o prazo e o apagar ---------- */
  const contas = new Map(); // id → { versao, em }: a conta de todaEnviadaEm na versão em que foi feita
  /** Quando a prévia ficou toda enviada (ms), ou null. @param fresca refaz a conta com o banco, sem a guardada */
  async function todaEnviada(id, { fresca = false } = {}) {
    const v = versao(id);
    if (!v) return null;
    const guardada = contas.get(id);
    if (!fresca && guardada?.versao === v) return guardada.em;
    // a página pendente já responde, sem consultar o banco
    if (q.assinatura.all(id).some((g) => g.estado !== 'lida')) {
      contas.set(id, { versao: v, em: null });
      return null;
    }
    const p = await abrir(id);
    if (!p) return null;
    const em = todaEnviadaEm(p, q.ultimaLeitura.get(id)?.em);
    // a conferência que falhou não vale como conta guardada: na próxima, tenta de novo
    if (!p.erroDaConferencia) contas.set(id, { versao: p.versao, em });
    return em;
  }

  /**
   * Apaga as prévias enviadas há mais de PRAZO_DA_PREVIA_DIAS: o registro no banco local e as imagens em disco. As
   * exibições e os cards ficam. Antes de apagar, refaz a conta com o banco.
   * @returns os ids apagados
   */
  async function apagarVencidas() {
    const apagadas = [];
    for (const { id } of q.lista.all()) {
      const vencida = (em) => em !== null && em < agora() - PRAZO_DA_PREVIA_DIAS * DIA;
      try {
        if (!vencida(await todaEnviada(id)) || !vencida(await todaEnviada(id, { fresca: true }))) continue;
      } catch (e) {
        console.warn(`[filmes] não deu para conferir a prévia ${id}: ${e instanceof Error ? e.message : e}`);
        continue;
      }
      q.apagarPaginas.run(id);
      q.apagar.run(id);
      contas.delete(id);
      rmSync(dir(id), { recursive: true, force: true });
      apagadas.push(id);
    }
    if (apagadas.length) console.log(`[filmes] ${apagadas.length === 1 ? 'apagada 1 prévia enviada' : `apagadas ${apagadas.length} prévias enviadas`} há mais de ${PRAZO_DA_PREVIA_DIAS} dias`);
    return apagadas;
  }

  function imagem(id, n, k = 0) {
    try {
      return readFileSync(arquivo(id, n, k));
    } catch {
      return null;
    }
  }

  return {
    ligado,
    faltando,
    get conferindo() {
      return !!lado.conferencia;
    },
    get envio() {
      return { ligado: lado.envio.ligado, faltando: lado.envio.faltando };
    },
    reconfigurar,
    criar,
    receberPorEmail,
    pdf,
    listar,
    versao,
    abrir,
    mudar,
    porNaPagina,
    receberPagina,
    reler,
    enviar,
    imagem,
    apagarVencidas,
    parar: () => void (parado = true),
  };
}
