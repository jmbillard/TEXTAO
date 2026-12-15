/* A sequência de filmes do celular (#81): a prévia aberta vira uma fila única de filmes, sem paginar o PDF. Primeiro
   os de sessão própria (Supercine, Tela Quente, Corujão…) por data, depois os da Sessão da Tarde por data; no mesmo
   dia, a ordem da página (a página no PDF e o filme nela). Os dados lidos não têm hora. */
import type { CaixaDaPagina, FilmeLido, MudancaNoFilme, PaginaDaPrevia } from '../dados/armazenamento';
import { contaDoFilme, contarCards } from './andamento';
import { ehSessaoDaTarde } from './fileiras';

export interface FilmeNaSequencia {
  /** a página no PDF e o índice do filme nela */
  numero: number;
  util: number;
  i: number;
  filme: FilmeLido;
  /** da Sessão da Tarde, pela mesma regra que separa as fileiras */
  tarde: boolean;
  /** pede a pessoa: a marca com pergunta (qual filme, ano, sessão…) ou o não achado; o que está no Trello, não */
  pendente: boolean;
  /** a caixa do pôster em proporção da página (0 a 1), ou null: sem pôster */
  caixa: CaixaDaPagina | null;
  enquadramento: Enquadramento;
  /** saiu da prévia durante a revisão (o não achado que sai): fica riscado no lugar até reabrir */
  saiu?: boolean;
  /** o pôster numerado que ficou sem filme na leitura (o card "completar" do computador): o número do pôster. Não é
      filme: `i` é -1, e `filme` traz só a sessão e a data da coluna, para o "+ filme" já vir com elas */
  completar?: number;
}

/**
 * Onde a imagem de cima olha: o ponto da página (em proporção dela) no centro da janela e o zoom, em que 1 é a página
 * inteira cabendo na janela.
 */
export interface Enquadramento {
  x: number;
  y: number;
  zoom: number;
}

/** A janela de cima (largura / altura): a mesma do CSS (`.sequencia-imagem`). */
export const JANELA = 4 / 3;
/** O pôster ocupa dois terços da janela no lado que aperta. */
const FOLGA = 1.5;
/** A coluna do filme (o cabeçalho, o pôster e a legenda) cabe inteira, com uma margem fina. */
const FOLGA_DA_COLUNA = 1.06;
const ZOOM_MAXIMO = 4;
export const PAGINA_INTEIRA: Enquadramento = { x: 0.5, y: 0.5, zoom: 1 };

/**
 * Quanto da página aparece na janela com zoom 1, em proporção dela: a página cabe inteira, e sobra no lado em que ela
 * é mais estreita que a janela (a página larga numa janela 4:3 sobra em altura).
 */
export function vistaInteira(pagina: { width: number; height: number }, janela: number) {
  const a = pagina.width / pagina.height;
  return a >= janela ? { largura: 1, altura: a / janela } : { largura: janela / a, altura: 1 };
}

/** O enquadramento de uma caixa (o pôster ou a coluna dele): centrada e ampliada até a folga, sem mostrar além da borda
    da página. */
export function enquadrar(caixa: CaixaDaPagina | null, pagina: { width: number; height: number } | null, janela: number, folga = FOLGA): Enquadramento {
  if (!caixa || !pagina) return PAGINA_INTEIRA;
  const v = vistaInteira(pagina, janela);
  const zoom = Math.min(ZOOM_MAXIMO, Math.max(1, Math.min(v.largura / (caixa.width * folga), v.altura / (caixa.height * folga))));
  const preso = (c: number, vista: number) => (vista >= 1 ? 0.5 : Math.min(1 - vista / 2, Math.max(vista / 2, c)));
  return { x: preso(caixa.x + caixa.width / 2, v.largura / zoom), y: preso(caixa.y + caixa.height / 2, v.altura / zoom), zoom };
}

/** "05/12/2026" → 20261205; sem data (ou fora do formato), depois de todas. */
function dia(data: string) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(data.trim());
  return m ? Number(m[3]) * 10000 + Number(m[2]) * 100 + Number(m[1]) : Infinity;
}

/** O que vale para o filme onde quer que ele esteja na sequência (e o que muda quando o filme muda no lugar). */
function doFilme(p: PaginaDaPrevia, f: FilmeLido, janela: number) {
  const po = f.poster !== null ? p.posteres[f.poster] : undefined;
  const t = p.tamanho;
  const emProporcao = (c?: CaixaDaPagina) => (c && t?.width && t.height ? { x: c.x / t.width, y: c.y / t.height, width: c.width / t.width, height: c.height / t.height } : null);
  const caixa = emProporcao(po?.caixa);
  // a ampliação mostra a coluna inteira (a data e a sessão, o pôster e a legenda); sem ela, o pôster com folga
  const coluna = emProporcao(po?.coluna);
  return {
    tarde: ehSessaoDaTarde(f.sessao),
    pendente: !!f.naoAchado || f.conferencia?.marca === 'atencao',
    caixa,
    enquadramento: coluna ? enquadrar(coluna, t, janela, FOLGA_DA_COLUNA) : enquadrar(caixa, t, janela),
  };
}

/** A ordem na página: a do filme; o pôster sem filme vem depois dos filmes. */
const naPagina = (s: FilmeNaSequencia) => (s.completar !== undefined ? 1000 + s.completar : s.i);

/** Os pôsteres da página que ficaram sem filme na leitura, como no computador: nem o de um filme tirado. */
const posteresSemFilme = (p: PaginaDaPrevia) => p.posteres.flatMap((po, k) => (po.doFilmeTirado || p.filmes.some((f) => f.poster === k) ? [] : [k]));

/** O passo do pôster sem filme: no lugar dele, com a sessão e a data da coluna. */
function doPoster(p: PaginaDaPrevia, k: number, janela: number): FilmeNaSequencia {
  const po = p.posteres[k];
  const filme: FilmeLido = { titulo: '', ano: null, sessao: po?.sessao ?? '', data: po?.data ?? '', inedito: false, poster: k };
  return { numero: p.numero, util: p.util, i: -1, filme, ...doFilme(p, filme, janela), pendente: true, completar: k };
}

export function montarSequencia(paginas: PaginaDaPrevia[], janela = JANELA): FilmeNaSequencia[] {
  const todos = paginas.flatMap((p) =>
    p.estado !== 'lida'
      ? []
      : [
          ...p.filmes.map((filme, i) => ({ numero: p.numero, util: p.util, i, filme, ...doFilme(p, filme, janela) })),
          ...posteresSemFilme(p).map((k) => doPoster(p, k, janela)),
        ],
  );
  const chave = (s: FilmeNaSequencia) => [s.tarde ? 1 : 0, dia(s.filme.data), s.numero, naPagina(s)];
  return todos.sort((a, b) => {
    const [ka, kb] = [chave(a), chave(b)];
    const k = ka.findIndex((v, j) => v !== kb[j]);
    return k < 0 ? 0 : ka[k] - kb[k];
  });
}

/** Quem o filme é na página, para achá-lo de novo depois de uma mudança: o pôster dele, o acrescentado à mão (V4) ou,
    sem pôster, o que a leitura trouxe (o título, a sessão e a data de antes da correção). */
const quem = (f: FilmeLido) =>
  f.poster !== null ? `p${f.poster}` : f.acrescentado ? `a${f.acrescentado}` : `t${f.tituloLido ?? f.titulo}|${f.sessaoLida ?? f.sessao}|${f.dataLida ?? f.data}`;

/**
 * A prévia mudou durante a revisão (a resposta de alguém, uma página lida): cada filme é atualizado no lugar, sem mudar
 * de posição; o que sumiu da página fica riscado (saiu), e o que apareceu vai para o fim. A ordem nova só vale quando a
 * prévia é aberta de novo (montarSequencia).
 */
export function atualizarSequencia(seq: FilmeNaSequencia[], paginas: PaginaDaPrevia[], janela = JANELA): FilmeNaSequencia[] {
  const usados = new Set<string>();
  const achar = (s: FilmeNaSequencia) => {
    const p = paginas.find((g) => g.numero === s.numero && g.estado === 'lida');
    const i = p ? p.filmes.findIndex((f, k) => !usados.has(`${p.numero}:${k}`) && quem(f) === quem(s.filme)) : -1;
    if (!p || i < 0) return null;
    usados.add(`${p.numero}:${i}`);
    return { p, i };
  };
  const mantidos = seq.map((s): FilmeNaSequencia => {
    const achado = s.saiu ? null : achar(s);
    // o pôster sem filme: vira o filme que a pessoa pôs nele, ou continua esperando um
    if (!achado && s.completar !== undefined) {
      const p = paginas.find((g) => g.numero === s.numero && g.estado === 'lida');
      if (p && posteresSemFilme(p).includes(s.completar)) {
        usados.add(`${p.numero}:c${s.completar}`);
        return doPoster(p, s.completar, janela);
      }
    }
    if (!achado) return { ...s, saiu: true };
    const { p, i } = achado;
    const filme = p.filmes[i];
    return { numero: p.numero, util: p.util, i, filme, ...doFilme(p, filme, janela) };
  });
  const novos = montarSequencia(paginas, janela).filter((s) => !usados.has(s.completar !== undefined ? `${s.numero}:c${s.completar}` : `${s.numero}:${s.i}`));
  return [...mantidos, ...novos];
}

/**
 * Responder no card (#82): depois da resposta, a sequência anda sozinha só quando o filme parou de perguntar (a pergunta
 * respondida, sem outra no lugar) ou saiu da prévia. O "sai" anda mesmo antes de a prévia reabrir sem ele. O que não
 * perguntava nada (o título corrigido de um pronto, o filme da Tarde que subiu e agora pede a sessão) fica.
 */
export function avancaDepoisDaResposta(antes: FilmeNaSequencia, depois: FilmeNaSequencia | undefined, m: MudancaNoFilme) {
  if ('sai' in m || depois?.saiu) return true;
  return !!depois && antes.pendente && !depois.pendente;
}

/** Um pôster da página inteira: a posição do filme dele na sequência (o toque leva até lá), a caixa e a marca. */
export interface PosterNaPaginaInteira {
  k: number;
  caixa: CaixaDaPagina;
  /** o atual leva o contorno; os outros pendentes da página, o círculo menor; os demais, nada */
  papel: 'atual' | 'pendente' | 'outro';
}

/**
 * A página inteira (#83), aberta com um toque na imagem de cima: a página do filme na posição k, com os pôsteres dos
 * filmes dela na ordem da página. O que saiu da prévia fica de fora. O filme sem pôster leva a nota "sem pôster",
 * como aviso só: não é pendente por isso.
 */
export function paginaInteira(seq: FilmeNaSequencia[], k: number) {
  const atual = seq[k];
  const posteres = seq
    .flatMap((s, j): PosterNaPaginaInteira[] =>
      s.numero !== atual?.numero || s.saiu || !s.caixa ? [] : [{ k: j, caixa: s.caixa, papel: j === k ? 'atual' : s.pendente ? 'pendente' : 'outro' }],
    )
    .sort((a, b) => naPagina(seq[a.k]) - naPagina(seq[b.k]));
  return { semPoster: !!atual && !atual.caixa, posteres };
}

/** O resultado do envio num filme da sequência (a posição dele): indo agora, enviado (com o link do card) ou o erro. */
export interface EnvioNaTelaFinal {
  k: number;
  estado: 'enviando' | 'enviado' | 'erro';
  link?: string;
  erro?: string;
}

/**
 * A tela final (#84), o último item da sequência: a conta (os prontos que vão no Enviar, os com pergunta e os cards já
 * criados, a mesma da ficha da prévia), os cards que nascem, as pendências (a posição de cada uma, para o toque voltar
 * ao filme; o pôster sem filme entre elas) e o resultado do envio em cada filme. O que saiu da prévia durante a revisão
 * fica de fora.
 */
export function telaFinal(seq: FilmeNaSequencia[]) {
  const conta = { prontos: 0, pergunta: 0 };
  const pendencias: number[] = [];
  const envio: EnvioNaTelaFinal[] = [];
  seq.forEach((s, k) => {
    if (s.saiu) return;
    // o pôster sem filme não é filme e não entra na conta, mas fica de fora: aparece entre as pendências
    if (s.completar !== undefined) return void pendencias.push(k);
    const onde = contaDoFilme(s.filme);
    if (onde === 'prontos' || onde === 'pergunta') conta[onde]++;
    if (s.pendente) pendencias.push(k);
    const e = s.filme.envio;
    if (e) envio.push({ k, estado: e.estado, ...(e.link ? { link: e.link } : {}), ...(e.erro ? { erro: e.erro } : {}) });
  });
  return { ...conta, ...contarCards(seq.filter((s) => !s.saiu && s.completar === undefined).map((s) => s.filme)), pendencias, envio };
}

/** O que a imagem de cima mostra numa posição da rolagem (em filmes: 2,5 é o meio do caminho entre o 3º e o 4º). */
export interface QuadroDaRolagem {
  de: number;
  para: number;
  /** quanto do caminho de `de` a `para` já foi (0 a 1) */
  t: number;
  /** na mesma página, a imagem desliza de um pôster ao outro; entre páginas (ou sem movimento), esmaece */
  modo: 'deslizar' | 'esmaecer';
  /** o enquadramento do caminho, quando desliza; esmaecendo, cada imagem fica no enquadramento do filme dela */
  enquadramento: Enquadramento;
}

const entre = (a: number, b: number, t: number) => a + (b - a) * t;

export function quadroNaRolagem(seq: FilmeNaSequencia[], pos: number, semMovimento: boolean): QuadroDaRolagem {
  const ultimo = Math.max(0, seq.length - 1);
  const p = Math.min(ultimo, Math.max(0, pos));
  const de = Math.floor(p);
  // parado num filme, o caminho não vai a lugar nenhum
  const para = p > de ? de + 1 : de;
  const t = p - de;
  const [a, b] = [seq[de]?.enquadramento ?? PAGINA_INTEIRA, seq[para]?.enquadramento ?? PAGINA_INTEIRA];
  const mesma = seq[de]?.numero === seq[para]?.numero;
  if (!mesma || semMovimento) return { de, para, t, modo: 'esmaecer', enquadramento: a };
  return { de, para, t, modo: 'deslizar', enquadramento: { x: entre(a.x, b.x, t), y: entre(a.y, b.y, t), zoom: entre(a.zoom, b.zoom, t) } };
}

/**
 * Como pôr a página na janela para um enquadramento: a folha (a página com zoom 1, em proporção da janela) e o
 * deslocamento (em proporção da janela) e a escala que levam o ponto do enquadramento ao centro.
 */
export function transformar(e: Enquadramento, pagina: { width: number; height: number } | null, janela: number) {
  const v = pagina?.width && pagina.height ? vistaInteira(pagina, janela) : { largura: 1, altura: 1 };
  return {
    largura: 1 / v.largura,
    altura: 1 / v.altura,
    x: 0.5 - (e.zoom * e.x) / v.largura,
    y: 0.5 - (e.zoom * e.y) / v.altura,
    zoom: e.zoom,
  };
}
