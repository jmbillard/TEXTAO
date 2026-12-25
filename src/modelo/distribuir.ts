/* Montar a pauta, a coluna lateral (#126): as regras puras de arrastar, as mesmas no servidor e no navegador (só
   sintaxe que o Node apaga), e a de distribuir sozinho (#151, no fim). Nenhuma muda a lista recebida: cada uma devolve
   as posições novas, ou null quando o que foi pedido não existe mais (a demanda, a posição). */
import { nomeSemArtigos } from './correcaoDeGrafia.ts';
import { lerDemanda, type DemandaDaEscala, type PosicaoDaEscala } from './escala.ts';
import { nomeComparavel } from './ligarPeloNome.ts';
import { tipoDaLinha } from './pauta.ts';
import type { DemandaParaDistribuir } from './ausencias.ts';

/** A lista escrita ou colada em "Para distribuir": uma claquete por linha, sem as vazias e sem os espaços das pontas. */
export const linhasParaDistribuir = (texto: string): string[] =>
  texto
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/\s+/g, ' '))
    .filter(Boolean);

/** Põe a demanda na posição, antes de `antesDe` (uma demanda dela) ou no fim; com `infos`, as infos dela logo depois (#199). */
export function acrescentarDemanda(posicoes: readonly PosicaoDaEscala[], posicao: string, demanda: DemandaDaEscala, antesDe: string | null = null, infos: readonly DemandaDaEscala[] = []): PosicaoDaEscala[] | null {
  if (!posicoes.some((p) => p.id === posicao)) return null;
  return posicoes.map((p) => {
    if (p.id !== posicao) return p;
    const onde = antesDe ? p.demandas.findIndex((d) => d.id === antesDe) : -1;
    const i = onde >= 0 ? onde : p.demandas.length;
    return { ...p, demandas: [...p.demandas.slice(0, i), demanda, ...infos, ...p.demandas.slice(i)] };
  });
}

/** A demanda é uma info para o editor (#172, #199), e não claquete nem trabalho. */
export const demandaEhInfo = (d: DemandaDaEscala) => tipoDaLinha(d.texto.trim(), false) === 'info';

/**
 * Tira a demanda da posição em que está: as posições sem ela, a demanda e de quem ela era ('' na vaga). A claquete leva
 * as infos que vêm logo depois dela (#199: a info é da claquete de antes), em `infos`.
 */
export function tirarDemanda(posicoes: readonly PosicaoDaEscala[], demanda: string): { posicoes: PosicaoDaEscala[]; demanda: DemandaDaEscala; infos: DemandaDaEscala[]; de: string } | null {
  const dona = posicoes.find((p) => p.demandas.some((d) => d.id === demanda));
  if (!dona) return null;
  const i = dona.demandas.findIndex((d) => d.id === demanda);
  const tirada = dona.demandas[i];
  const infos: DemandaDaEscala[] = [];
  if (tipoDaLinha(tirada.texto.trim(), false) === 'claquete') {
    for (const d of dona.demandas.slice(i + 1)) {
      if (!demandaEhInfo(d)) break;
      infos.push(d);
    }
  }
  const saem = new Set([tirada.id, ...infos.map((d) => d.id)]);
  return {
    posicoes: posicoes.map((p) => (p === dona ? { ...p, demandas: p.demandas.filter((d) => !saem.has(d.id)) } : p)),
    demanda: tirada,
    infos,
    de: dona.editor,
  };
}

/** A posição sem as claquetes que `sai` aponta (pelo texto); as infos de cada uma saem com ela. */
export function semAsClaquetes(posicao: PosicaoDaEscala, sai: (texto: string) => boolean): PosicaoDaEscala {
  const saem = posicao.demandas.filter((d) => tipoDaLinha(d.texto.trim(), false) === 'claquete' && sai(d.texto));
  return saem.reduce((p, d) => tirarDemanda([p], d.id)?.posicoes[0] ?? p, posicao);
}

/**
 * Onde a demanda está: a posição e a demanda seguinte (sem contar as linhas vazias), ou `null` no fim. É o lugar que o
 * Desfazer do "Mover para…" (#163) usa para pô-la de volta; `null` se ela não está no dia.
 */
export function lugarDaDemanda(posicoes: readonly PosicaoDaEscala[], demanda: string): { posicao: string; antesDe: string | null } | null {
  for (const p of posicoes) {
    const cheias = p.demandas.filter((d) => d.texto.trim() || d.id === demanda);
    const i = cheias.findIndex((d) => d.id === demanda);
    if (i >= 0) return { posicao: p.id, antesDe: cheias[i + 1]?.id ?? null };
  }
  return null;
}

/** Move a demanda para a posição (pode ser a mesma), antes de `antesDe` ou no fim. */
export function moverDemanda(posicoes: readonly PosicaoDaEscala[], demanda: string, posicao: string, antesDe: string | null = null): PosicaoDaEscala[] | null {
  if (antesDe === demanda) return posicoes.slice();
  const tirada = tirarDemanda(posicoes, demanda);
  // a claquete vai com as infos dela (#199); soltar entre elas é soltar depois delas
  if (tirada && antesDe && tirada.infos.some((d) => d.id === antesDe)) return acrescentarDemanda(tirada.posicoes, posicao, tirada.demanda, null, tirada.infos);
  return tirada && acrescentarDemanda(tirada.posicoes, posicao, tirada.demanda, antesDe, tirada.infos);
}

/**
 * As claquetes que mudaram de um dia para o outro (#212: o Produtor só mexe nas claquetes da praça dele): a que entrou,
 * a que saiu, a que mudou de posição e a que teve as infos dela mudadas (as que vêm logo depois dela, #199), pelo id.
 * A ordem dentro da posição não conta (mexer na própria claquete não mexe nas outras), nem o editor, o horário e os
 * avisos da posição (são da escala). Cada uma vem uma vez, com o texto de antes e, se mudou, o de depois.
 */
export function claquetesMexidas(antes: readonly PosicaoDaEscala[], depois: readonly PosicaoDaEscala[]): { id: string; texto: string }[] {
  const lugares = (posicoes: readonly PosicaoDaEscala[]) => {
    const m = new Map<string, { texto: string; lugar: string }>();
    for (const p of posicoes) {
      let dona: { id: string; texto: string; infos: string[] } | null = null;
      const fechar = () => dona && m.set(dona.id, { texto: dona.texto, lugar: `${p.id}\u0000${dona.infos.join('\u0000')}` });
      for (const d of p.demandas) {
        if (tipoDaLinha(d.texto.trim(), false) === 'claquete') {
          fechar();
          dona = { id: d.id, texto: d.texto.trim(), infos: [] };
        } else if (dona && demandaEhInfo(d)) dona.infos.push(d.texto.trim().replace(/\s+/g, ' '));
        else if (dona && d.texto.trim()) {
          // a tarefa de um rascunho de antes do #199 fecha a claquete de cima, como no tirarDemanda
          fechar();
          dona = null;
        }
      }
      fechar();
    }
    return m;
  };
  const a = lugares(antes);
  const b = lugares(depois);
  const mexidas: { id: string; texto: string }[] = [];
  for (const [id, x] of a) {
    const y = b.get(id);
    if (!y || y.lugar !== x.lugar || y.texto !== x.texto) mexidas.push({ id, texto: x.texto });
    if (y && y.texto !== x.texto) mexidas.push({ id, texto: y.texto });
  }
  for (const [id, y] of b) if (!a.has(id)) mexidas.push({ id, texto: y.texto });
  return mexidas;
}

/** Onde escalar: numa posição que já existe (a vaga, ou no lugar de quem está nela) ou numa posição nova do turno. */
export type AlvoDeEscalar = { posicao: string } | { turno: string; nova: PosicaoDaEscala };

/** Escala o editor: na posição do alvo, ou na posição nova, depois da última do turno. */
export function escalarNa(posicoes: readonly PosicaoDaEscala[], editor: string, alvo: AlvoDeEscalar): PosicaoDaEscala[] | null {
  if ('posicao' in alvo) {
    if (!posicoes.some((p) => p.id === alvo.posicao)) return null;
    return posicoes.map((p) => (p.id === alvo.posicao ? { ...p, editor } : p));
  }
  const nova = { ...alvo.nova, turno: alvo.turno, editor };
  const ultima = posicoes.map((p) => p.turno).lastIndexOf(alvo.turno);
  const onde = ultima >= 0 ? ultima + 1 : posicoes.length;
  return [...posicoes.slice(0, onde), nova, ...posicoes.slice(onde)];
}

/**
 * Quem está "Sem escala" no dia: os editores cadastrados que não estão em nenhuma posição e não estão fora (pelo nome
 * sem caixa, acento e pontuação), na ordem da lista.
 */
export function semEscala(editores: readonly string[], posicoes: readonly Pick<PosicaoDaEscala, 'editor'>[], fora: readonly string[]): string[] {
  const ocupados = new Set([...posicoes.map((p) => p.editor), ...fora].map(nomeComparavel).filter(Boolean));
  return editores.filter((e) => !ocupados.has(nomeComparavel(e)));
}

/* ---------- distribuir sozinho (#151) ---------- */

/** Quantos dias antes do dia montado contam para a continuidade. */
export const DIAS_DA_CONTINUIDADE = 14;

/** Uma claquete do histórico: o editor pegou a atração naquele dia (AAAA-MM-DD). */
export interface PegouAAtracao {
  dia: string;
  editor: string;
  atracao: string;
}

/** Uma claquete que a distribuição pôs numa posição, com de quem era antes (para o desfazer) e o motivo da escolha. */
export interface ClaqueteDistribuida extends DemandaParaDistribuir {
  posicao: string;
  editor: string;
  /** "pegou a atração em 25/11", "menos demandas", "sorteio" */
  motivo: string;
}

interface PedidoDeDistribuir {
  /** o dia que está sendo montado (AAAA-MM-DD) */
  dia: string;
  posicoes: readonly PosicaoDaEscala[];
  /** o que está em "Para distribuir", na ordem */
  itens: readonly DemandaParaDistribuir[];
  /** as claquetes da pauta antes do dia; só contam as dos DIAS_DA_CONTINUIDADE dias antes dele */
  historico: readonly PegouAAtracao[];
  /** quem está fora no dia (ausência): nunca recebe, mesmo escalado */
  fora: readonly string[];
  /** o sorteio, um número em [0, 1) como o Math.random; o teste o fixa */
  sortear: () => number;
}

const diasEntre = (antes: string, depois: string) => Math.round((Date.parse(`${depois}T12:00:00Z`) - Date.parse(`${antes}T12:00:00Z`)) / 86_400_000);
const diaEMes = (iso: string) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`;
const cheias = (p: PosicaoDaEscala) => p.demandas.filter((d) => d.texto.trim()).length;

/**
 * Distribui as claquetes de "Para distribuir" nos editores escalados do dia, uma a uma, na ordem da lista. Para cada
 * uma, o editor sai, nesta ordem:
 * 1. da continuidade: quem pegou a atração (pelo nome sem caixa, acento e artigos) nos 14 dias antes do dia; cada dia
 *    em que pegou soma um peso que cresce com a proximidade (o dia anterior vale 14; o de 14 dias antes, 1);
 * 2. da carga: no empate, ou sem ninguém com a atração, quem tem menos demandas no dia, contando as que a própria
 *    distribuição já pôs;
 * 3. do sorteio, entre os que ainda empatam.
 * Só recebe quem está escalado numa posição e não está fora. O editor com duas posições recebe na que tem menos
 * demandas (no empate, a primeira). Sem ninguém para receber, nada muda e tudo sobra.
 */
export function distribuirAsClaquetes({ dia, posicoes, itens, historico, fora, sortear }: PedidoDeDistribuir): { posicoes: PosicaoDaEscala[]; distribuidas: ClaqueteDistribuida[]; sobraram: DemandaParaDistribuir[] } {
  const foraDoDia = new Set(fora.map(nomeComparavel));
  const editores = [...new Set(posicoes.map((p) => nomeComparavel(p.editor)).filter((e) => e && !foraDoDia.has(e)))];
  if (!editores.length) return { posicoes: posicoes.slice(), distribuidas: [], sobraram: [...itens] };
  // a continuidade: o peso de cada editor em cada atração e o dia mais recente em que a pegou
  const continuidade = new Map<string, Map<string, { peso: number; ultimo: string }>>();
  const contados = new Set<string>();
  for (const h of historico) {
    const longe = diasEntre(h.dia, dia);
    const atracao = nomeSemArtigos(h.atracao);
    const editor = nomeComparavel(h.editor);
    const chave = `${h.dia}|${editor}|${atracao}`;
    if (longe < 1 || longe > DIAS_DA_CONTINUIDADE || !atracao || !editor || contados.has(chave)) continue;
    contados.add(chave);
    const daAtracao = continuidade.get(atracao) ?? new Map();
    continuidade.set(atracao, daAtracao);
    const antes = daAtracao.get(editor);
    daAtracao.set(editor, { peso: (antes?.peso ?? 0) + DIAS_DA_CONTINUIDADE + 1 - longe, ultimo: antes && antes.ultimo > h.dia ? antes.ultimo : h.dia });
  }

  let agora = posicoes.slice();
  const distribuidas: ClaqueteDistribuida[] = [];
  const carga = (editor: string) => agora.filter((p) => nomeComparavel(p.editor) === editor).reduce((n, p) => n + cheias(p), 0);
  for (const it of itens) {
    const lida = lerDemanda(it.texto, dia);
    const daAtracao = lida.tipo === 'claquete' ? continuidade.get(nomeSemArtigos(lida.atracao)) : undefined;
    const peso = (e: string) => daAtracao?.get(e)?.peso ?? 0;
    const maior = Math.max(...editores.map(peso));
    let empatados = editores.filter((e) => peso(e) === maior);
    const motivos: string[] = [];
    if (empatados.length > 1) {
      const menor = Math.min(...empatados.map(carga));
      empatados = empatados.filter((e) => carga(e) === menor);
      if (empatados.length === 1) motivos.push('menos claquetes');
    }
    if (empatados.length > 1) motivos.push('sorteio');
    const editor = empatados[Math.min(empatados.length - 1, Math.max(0, Math.floor(sortear() * empatados.length)))];
    // o dia mais recente em que o escolhido pegou a atração vem antes do que desempatou
    if (maior > 0) motivos.unshift(`pegou a atração em ${diaEMes(daAtracao!.get(editor)!.ultimo)}`);
    if (!motivos.length) motivos.push('a única pessoa escalada');
    const dele = agora.filter((p) => nomeComparavel(p.editor) === editor);
    const alvo = dele.reduce((a, p) => (cheias(p) < cheias(a) ? p : a));
    agora = acrescentarDemanda(agora, alvo.id, { id: it.id, texto: it.texto })!;
    distribuidas.push({ ...it, posicao: alvo.id, editor: alvo.editor, motivo: motivos.join(' · ') });
  }
  return { posicoes: agora, distribuidas, sobraram: [] };
}

/** O histórico da continuidade tirado das linhas da pauta (a do Teable junto da publicada): as claquetes, com o editor. */
export const historicoDaPauta = (linhas: readonly { dia: string; editor: string; tipo: string; texto: string }[]): PegouAAtracao[] =>
  linhas.flatMap((l) => {
    const lida = l.tipo === 'claquete' && l.editor.trim() ? lerDemanda(l.texto, l.dia) : null;
    return lida?.tipo === 'claquete' && lida.atracao ? [{ dia: l.dia, editor: l.editor, atracao: lida.atracao }] : [];
  });
