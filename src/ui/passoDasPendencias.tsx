import { useEffect, useRef, useState, type ReactNode } from 'react';
import { desfazerPassoDasPendencias } from '../dados/pendencias';
import type { Desfazivel } from './desfazer';

/* O passo das Pendências, o mesmo em todas as abas (#597): gravar (pedir ao servidor, que guarda o passo nos
   Resolvidos), sair (o que resolve sai da lista na hora ou na releitura) e desfazer (a caixinha do Desfazer, que desfaz
   o passo pelos Resolvidos). A recusa do servidor fica no item; a do desfazer da caixinha, na própria caixinha. Um item
   dá um passo por vez: o segundo pedido no mesmo item, enquanto o primeiro vai, não sai. O `depois` (o foco) roda depois
   que a tela se redesenha, para achar o que ficou no lugar e não o que estava saindo. */

/** Um passo dado num item de uma lista; a resposta `R` traz o passo dos Resolvidos (sem ele: nada a desfazer). */
export interface PassoNoItem<R extends object> {
  /** o item: a recusa e o "ocupado" ficam nele */
  item: string;
  /** o que sai da lista na hora, antes de o servidor responder (as faltas, `faltaResolvida`); sem nada, o item espera
      a releitura, ocupado */
  saem?: readonly string[];
  pedir: () => Promise<R>;
  /** a frase da caixinha do Desfazer; sem ela, sem caixinha */
  frase?: ReactNode;
  /** para onde vai o foco, depois do redesenho: com `saem`, logo ao pedir; sem, depois da releitura, com a resposta */
  depois?: (r?: R) => void;
  /** a caixinha desfez o passo */
  desfeito?: () => void;
}

const sem = (s: ReadonlySet<string>, fora: readonly string[]) => new Set([...s].filter((x) => !fora.includes(x)));
const mensagem = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao);
/** o id do passo que a resposta do servidor traz */
const passoDe = (r: unknown) => {
  const p = (r as { passo?: unknown } | null)?.passo;
  return typeof p === 'string' ? p : null;
};

/** @param reler relê as Pendências (o que o servidor diz depois do passo) */
export function usePassoDasPendencias(reler: () => Promise<unknown>) {
  const [ocupados, setOcupados] = useState<ReadonlySet<string>>(new Set());
  const [saindo, setSaindo] = useState<ReadonlySet<string>>(new Set());
  const [recusas, setRecusas] = useState<Record<string, string>>({});
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  /** os itens com um passo indo (a trava, antes de o estado `ocupados` chegar à tela) */
  const indo = useRef(new Set<string>());
  /** o `depois` que espera o redesenho */
  const [depoisDoRedesenho, setDepoisDoRedesenho] = useState<{ f: () => void } | null>(null);
  useEffect(() => {
    if (!depoisDoRedesenho) return;
    setDepoisDoRedesenho(null);
    depoisDoRedesenho.f();
  }, [depoisDoRedesenho]);
  const quandoRedesenhar = (f: () => void) => setDepoisDoRedesenho({ f });

  const semRecusa = (item: string) => setRecusas(({ [item]: _, ...outras }) => outras);
  const recusou = (item: string, e: unknown) => setRecusas((r) => ({ ...r, [item]: mensagem(e, 'O servidor não respondeu.') }));
  const ocupar = (item: string, sim: boolean) => setOcupados((s) => (sim ? new Set([...s, item]) : sem(s, [item])));

  /** Fecha a caixinha do passo; a de um passo mais novo, que tomou o lugar dela, fica. */
  const fecharA = (passo: string) => setCaixinha((c) => (c?.chave === passo ? null : c));

  /** Desfaz pela caixinha; recusado, o porquê fica na caixinha, que volta a esperar. */
  const desfazerNaCaixinha = async (passo: string, desfeito?: () => void) => {
    setCaixinha((c) => (c?.chave === passo ? { ...c, ocupado: true } : c));
    try {
      await desfazerPassoDasPendencias(passo);
      fecharA(passo);
      desfeito?.();
      await reler();
    } catch (e) {
      setCaixinha((c) => (c?.chave === passo ? { ...c, id: `${passo}:${Date.now()}`, ocupado: false, texto: <>Não desfez: {mensagem(e, 'o servidor não respondeu.')}</> } : c));
    }
  };

  /** Dá o passo. @returns a resposta do servidor, ou null (recusado: o porquê fica no item) */
  async function dar<R extends object>({ item, saem = [], pedir, frase, depois, desfeito }: PassoNoItem<R>): Promise<R | null> {
    if (indo.current.has(item)) return null;
    indo.current.add(item);
    semRecusa(item);
    ocupar(item, true);
    setSaindo((s) => new Set([...s, ...saem]));
    if (saem.length && depois) quandoRedesenhar(depois);
    let r: R | null = null;
    let passo: string | null = null;
    let texto = frase;
    try {
      r = await pedir();
      passo = passoDe(r);
    } catch (e) {
      recusou(item, e);
      // parou no meio: o passo traz o que já gravou, e a caixinha diz o que o servidor disse
      passo = passoDe((e as { corpo?: unknown }).corpo);
      texto = mensagem(e, '');
    }
    await reler();
    setSaindo((s) => sem(s, saem));
    ocupar(item, false);
    indo.current.delete(item);
    const resposta = r;
    if (resposta && !saem.length && depois) quandoRedesenhar(() => depois(resposta));
    if (passo && frase) setCaixinha({ id: passo, chave: passo, texto, desfazer: () => void desfazerNaCaixinha(passo, desfeito), fechar: () => fecharA(passo) });
    return r;
  }

  /** Desfaz um passo pedido no item (o "corrigir"), fora da caixinha; recusado, o porquê fica no item. */
  async function desfazer(item: string, passo: string): Promise<boolean> {
    if (indo.current.has(item)) return false;
    indo.current.add(item);
    semRecusa(item);
    ocupar(item, true);
    setCaixinha(null);
    let feito = false;
    try {
      await desfazerPassoDasPendencias(passo);
      feito = true;
    } catch (e) {
      recusou(item, e);
    }
    await reler();
    ocupar(item, false);
    indo.current.delete(item);
    return feito;
  }

  /** @returns a caixinha do Desfazer do último passo (a tela a põe na pilha dela), ou null */
  return { dar, desfazer, ocupados, saindo, recusas, semRecusa, recusou, caixinha };
}
