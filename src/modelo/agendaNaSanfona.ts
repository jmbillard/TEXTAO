/* A Agenda da fila na sanfona da semana (#379; #455, a forma em colunas da mesma peça da Pauta, `SanfonaDaSemana`).
   As regras puras do dia: a Conta de cada dia e o designer no minicard. Só sintaxe que o Node apaga. */
import { claqueteDaPraca, pracaDaSigla, pracasRegistradas, semPracaNoFim, type Praca } from './pracas.ts';

/** A chave antiga dos dias da Agenda abertos ou fechados (#413: { "2026-12-01": true }). #455: nas colunas, todos os
    dias ficam abertos e a tela não lê nem grava mais a chave; o servidor só continua aceitando o que uma aba aberta
    antes da troca ainda manda. */
export const CHAVE_DOS_DIAS_DA_AGENDA = 'agenda.dias';
const DIAS_NO_MAXIMO = 300;
const ehDia = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(k);
const ehMapaDeDias = (valor: unknown): valor is Record<string, boolean> =>
  !!valor && typeof valor === 'object' && !Array.isArray(valor) && Object.keys(valor).length <= DIAS_NO_MAXIMO && Object.entries(valor).every(([k, v]) => ehDia(k) && typeof v === 'boolean');

/** A recusa dos dias lembrados: '' quando vale (o mapa do dia para aberto, também vazio). */
export const recusaDosDiasDaAgenda = (valor: unknown): string => (ehMapaDeDias(valor) ? '' : 'Dias inválidos: mande o mapa de cada dia (AAAA-MM-DD) para aberto (true) ou fechado (false).');

/** O designer no minicard: o primeiro designer do card (o avatar com as iniciais e o primeiro nome) e todos, para o
    título. Sem designer, nada (o card não mostra nada no lugar do avatar). */
export function designerDoMinicard(designers: readonly string[] | undefined): { nome: string; primeiro: string; todos: string } | null {
  const nomes = (designers ?? []).map((d) => d.trim()).filter(Boolean);
  if (!nomes.length) return null;
  return { nome: nomes[0], primeiro: nomes[0].split(/\s+/)[0], todos: nomes.join(', ') };
}

/** O nome com a praça escrita pela regra dela na Configuração (" SP" no fim, "RIO " na frente; o G5, nada), uma vez só:
    a mesma claquete em duas praças são dois cards, e o nome diz qual é qual. O "RJ" que o nome do Rio trazia no fim dá
    lugar ao "RIO ".
    @param nome o nome como a tela o mostra (`nomeESeloNaTela`), sem o código das versões e sem a letra */
export function nomeComAPraca(nome: string, sigla: string, pracas: readonly Praca[] = pracasRegistradas()): string {
  const praca = pracaDaSigla(pracas, sigla);
  if (!praca) return nome;
  return claqueteDaPraca(praca.regra?.onde === 'comeco' ? semPracaNoFim(nome, [praca]) : nome, praca);
}

/** O nome inteiro como o card da Agenda o escreve, para a busca: com a praça, o código das versões e o selo. */
export const nomeInteiroNaAgenda = (nome: string, praca: string, codigo: string, selo: string): string => [nomeComAPraca(nome, praca), codigo, selo].filter(Boolean).join(' ');

/** O nome no card da Agenda em partes. A data e o fim (a praça, o código) ficam sempre à vista; o texto antes e o texto
    depois da data são os que encurtam. */
export interface NomeEmPartes {
  antes: string;
  data: string;
  depois: string;
  fim: string;
}

const ULTIMA_DATA = /\d{1,2}[/-]\d{1,2}(?!.*\d{1,2}\/\d{1,2})/;
/** Até duas marcas curtas no fim: "SP", "MNT", "(NAH) SP". O parêntese comprido é texto e encurta. */
const MARCAS_DO_FIM = /(?:[\s_]+(?:\([^()]{1,5}\)|[A-Z]{1,3})){1,2}$/;

export function partesDoNome(nome: string): NomeEmPartes {
  const achada = ULTIMA_DATA.exec(nome);
  const data = achada?.[0] ?? '';
  const antes = achada ? nome.slice(0, achada.index) : '';
  const resto = nome.slice(antes.length + data.length);
  const fim = MARCAS_DO_FIM.exec(resto)?.[0] ?? '';
  const texto = resto.slice(0, resto.length - fim.length);
  return achada ? { antes, data, depois: texto, fim } : { antes: texto, data, depois: '', fim };
}

const encurtar = (texto: string, limite: number) => (texto.trimEnd().length > limite ? `${texto.slice(0, limite).replace(/[\s_]+$/, '')}…` : texto);

/** O nome com até `limite` letras antes e até `limite` depois da data; "…" só no texto que encurtou. */
export function nomeEncurtado(p: NomeEmPartes, limite: number): NomeEmPartes {
  const antes = encurtar(p.antes, limite);
  return { ...p, antes: antes !== p.antes && p.data ? `${antes} ` : antes, depois: encurtar(p.depois, limite) };
}

/** Quantas linhas o texto ocupa numa caixa da `largura`: quebra no espaço e depois do "_" e do hífen; a palavra maior
    que a linha quebra dentro dela. `medir` diz a largura de um pedaço; `soltos`, as larguras do que vem depois do texto
    e não quebra (o código das versões, o selo). */
export function linhasDoTexto(texto: string, largura: number, medir: (pedaco: string) => number, soltos: readonly number[] = []): number {
  let linhas = 1;
  let x = 0;
  const por = (cheio: number, inteiro: number, letras: number) => {
    if (x > 0 && x + cheio > largura) {
      linhas++;
      x = 0;
    }
    if (cheio > largura) {
      // cada linha leva só letras inteiras (a letra dos cards é a mono: todas da mesma largura)
      const letra = cheio / letras;
      const porLinha = Math.max(1, Math.floor(largura / letra));
      const cheias = Math.ceil(letras / porLinha) - 1;
      linhas += cheias;
      x = inteiro - cheias * porLinha * letra;
    } else x += inteiro;
  };
  for (const pedaco of texto.split(/(?<=[\s_])(?=[^\s_])|(?<=[^\d\s]-)(?=\S)/)) por(medir(pedaco.trimEnd()), medir(pedaco), pedaco.trimEnd().length);
  for (const s of soltos) por(s, s, 1);
  return linhas;
}

/** O nome encurtado o menos possível para caber em `linhas`, com as medidas de `linhasDoTexto`. */
export function nomeQueCabe(p: NomeEmPartes, linhas: number, largura: number, medir: (pedaco: string) => number, soltos: readonly number[] = []): NomeEmPartes {
  let [min, max] = [1, Math.max(1, p.antes.trimEnd().length - 1, p.depois.trimEnd().length - 1)];
  while (min < max) {
    const meio = Math.ceil((min + max) / 2);
    const n = nomeEncurtado(p, meio);
    if (linhasDoTexto(n.antes + n.data + n.depois + n.fim, largura, medir, soltos) <= linhas) min = meio;
    else max = meio - 1;
  }
  return nomeEncurtado(p, min);
}

/** A Conta do dia: quantos cards ele tem, e o que ela conta para o leitor de tela. */
export const contaDoDiaDaAgenda = (n: number): { n: number; rotulo: string } => ({ n, rotulo: `${n} ${n === 1 ? 'card' : 'cards'}` });
