/* As Produções da edição (#236): a mesma tela das Produções do design (os blocos por praça, as colunas, os cards), com
   outra fonte, as claquetes da pauta da edição. Entram só as claquetes com Produção (a tarefa, o aviso e a claquete sem
   Produção ficam na Pauta), da praça de quem edita (a da Produção da claquete), de todos os editores dela; o Produtor
   da edição (e quem é de todas as praças) vê todas. As colunas são o estado da edição da claquete naquela posição da
   pauta (servidor/editadas.mjs, #233): na pauta é a Entrada, editando é Produzindo, editada é Entregue. A Entrada é de
   hoje em diante (a de um dia que passou é a "provavelmente editada" da Pauta, #207); o Entregue, os últimos 3 dias,
   como no design; o editando fica até ser entregue. Cada posição da pauta é um card (a mesma claquete em dois dias são
   dois). O mesmo módulo serve ao navegador e aos testes: só sintaxe que o Node apaga. */
import { nomeComparavel } from './ligarPeloNome.ts';
import { segundaDaSemana, type LinhaDaPauta, type ProducaoNaPauta } from './pauta.ts';
import { pracasRegistradas, reconhecerPraca, type Praca } from './pracas.ts';
import { BLOCO_DOS_FILMES, BLOCO_DOS_VTS, COLUNAS_DO_BLOCO, DIAS_DO_ENTREGUE, blocosDasProducoes, type CardDaProducao, type ColunaDoBloco, type TelaDeProducoes } from './producoesPorPraca.ts';

/** O estado da edição (o de servidor/editadas.mjs). */
export type EstadoDaEdicao = 'entrada' | 'editando' | 'editada';
/** O estado da edição na coluna das Produções, e a volta. */
export const COLUNA_DA_EDICAO: Record<EstadoDaEdicao, ColunaDoBloco> = { entrada: 'entrada', editando: 'produzindo', editada: 'entregue' };
export const EDICAO_DA_COLUNA: Record<ColunaDoBloco, EstadoDaEdicao> = { entrada: 'entrada', produzindo: 'editando', entregue: 'editada' };

/** Quantos dias adiante a tela lê da pauta (a publicada para os próximos dias entra na Entrada). */
export const DIAS_ADIANTE = 6;

const somarDias = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** O estado da edição da linha, pela marca que a pauta traz. */
export const estadoDaLinha = (l: Pick<LinhaDaPauta, 'editada' | 'editando'>): EstadoDaEdicao => (l.editada ? 'editada' : l.editando ? 'editando' : 'entrada');

/** Os dias que a tela olha: do primeiro dia do Entregue até `DIAS_ADIANTE` depois de hoje. */
export const dosDiasDaEdicao = (hoje: string) => ({ de: somarDias(hoje, -(DIAS_DO_ENTREGUE - 1)), ate: somarDias(hoje, DIAS_ADIANTE) });

/** As segundas-feiras das semanas da pauta que cobrem os dias da tela (uma leitura da Semana para cada). */
export function semanasDaEdicao(hoje: string): string[] {
  const { de, ate } = dosDiasDaEdicao(hoje);
  const semanas: string[] = [];
  for (let s = segundaDaSemana(de, hoje); s <= ate; s = somarDias(s, 7)) semanas.push(s);
  return semanas;
}

/** A Produção da claquete: a da praça escrita no fim dela ("… 26/11 SP") ou a que a regra das praças reconhece; sem
    nenhuma das duas, a primeira. A mesma escolha do card aberto da Pauta (`ClaqueteAberta`). */
export function producaoDaLinha(l: Pick<LinhaDaPauta, 'texto' | 'producoes'>, pracas: readonly Praca[] = pracasRegistradas()): ProducaoNaPauta | null {
  const producoes = l.producoes ?? [];
  if (!producoes.length) return null;
  const semCodigo = l.texto.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
  const daPraca = producoes.find((p) => p.praca && semCodigo.endsWith(` ${p.praca.toUpperCase()}`))?.praca ?? reconhecerPraca(l.texto, pracas);
  return producoes.find((p) => p.praca === daPraca) ?? producoes[0];
}

/** O card da posição da pauta: o id é o da linha; a Produção, a escolhida; a ordem e o Entregue, pelo dia da pauta. */
export function cardDaLinha(l: LinhaDaPauta, p: ProducaoNaPauta): CardDaProducao {
  return {
    id: l.id,
    producao: p.id,
    claquete: l.texto,
    atracao: p.atracao ?? '',
    praca: p.praca,
    etapa: COLUNA_DA_EDICAO[estadoDaLinha(l)],
    marcador: '',
    designers: p.designers,
    artes: { aProduzir: p.artes, entregues: p.prontas ?? 0 },
    alta: p.alta,
    prazo: null,
    exibe: l.dia,
    editor: l.editor,
    semCard: false,
    entregaEm: l.dia,
    ...(p.letraEVersao ? { letraEVersao: p.letraEVersao } : {}),
    ...(p.campanhas ? { campanhas: p.campanhas } : {}),
  };
}

export interface OpcoesDaEdicao {
  hoje: string;
  /** as praças da Configuração */
  pracas: readonly Praca[];
  /** as praças da pessoa (null: todas) */
  minhasPracas: readonly string[] | null;
  /** vê todas as praças (o Produtor da edição) */
  todas: boolean;
}

/** A claquete entra na tela, pelo dia e pelo estado? */
const entraNoDia = (l: LinhaDaPauta, hoje: string) => {
  const estado = estadoDaLinha(l);
  if (estado === 'editando') return true;
  if (estado === 'editada') return l.dia >= somarDias(hoje, -(DIAS_DO_ENTREGUE - 1));
  return l.dia >= hoje;
};

/** A tela das Produções da edição: os blocos das praças que a pessoa vê (na ordem da Configuração, também a vazia) e,
    havendo VT, o bloco dos VTs; nada do bloco dos filmes sem designer (o filme da pauta tem praça). */
export function telaDaEdicao(linhas: readonly LinhaDaPauta[], { hoje, pracas, minhasPracas, todas }: OpcoesDaEdicao): TelaDeProducoes {
  const minhas = todas || !minhasPracas ? null : new Set(minhasPracas.map((p) => p.trim().toUpperCase()));
  const vejo = (praca: string) => !minhas || minhas.has(praca.toUpperCase());
  const cards: CardDaProducao[] = [];
  for (const l of linhas) {
    if (l.tipo !== 'claquete' || !entraNoDia(l, hoje)) continue;
    const p = producaoDaLinha(l, pracas);
    if (p && vejo(p.praca)) cards.push(cardDaLinha(l, p));
  }
  const blocos = blocosDasProducoes(cards, pracas.filter((p) => vejo(p.sigla))).filter((b) => b.praca !== BLOCO_DOS_FILMES && (b.praca !== BLOCO_DOS_VTS || COLUNAS_DO_BLOCO.some((k) => b.colunas[k].length)));
  return { entregueDias: DIAS_DO_ENTREGUE, blocos, voce: { designer: null } };
}

const ehMinha = (c: CardDaProducao, editor: string | null) => !!editor && nomeComparavel(c.editor ?? '') === nomeComparavel(editor);

/** "Meus cards" da edição: as claquetes do próprio editor na pauta; sem o editor ligado, não filtra. */
export function soAsMinhas<T extends TelaDeProducoes>(tela: T, editor: string | null): T {
  if (!editor) return tela;
  return { ...tela, blocos: tela.blocos.map((b) => ({ ...b, colunas: Object.fromEntries(COLUNAS_DO_BLOCO.map((k) => [k, b.colunas[k].filter((c) => ehMinha(c, editor))])) as typeof b.colunas })) };
}

/** Quantas claquetes da tela são do editor (o número da pílula). */
export const contaDasMinhas = (tela: TelaDeProducoes, editor: string | null) => tela.blocos.reduce((n, b) => n + COLUNAS_DO_BLOCO.reduce((m, k) => m + b.colunas[k].filter((c) => ehMinha(c, editor)).length, 0), 0);
