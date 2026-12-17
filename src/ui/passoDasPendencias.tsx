import { useState, type ReactNode } from 'react';
import { desfazerPassoDasPendencias } from '../dados/pendencias';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';

/* O passo das Pendências, o mesmo em todas as abas (#597): gravar (pedir ao servidor, que guarda o passo nos
   Resolvidos), sair (o que resolve sai da lista na hora ou na releitura) e desfazer (a caixinha do Desfazer, que desfaz
   o passo pelos Resolvidos). A recusa do servidor fica no item; a do desfazer da caixinha, na própria caixinha. */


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
  /** o servidor aceitou: antes da releitura (o que a tela guarda da resposta) */
  aceito?: (r: R) => void;
  /** para onde vai o foco: com `saem`, logo ao pedir; sem, depois da releitura, com a resposta */
  depois?: (r?: R) => void;
  /** a caixinha desfez o passo */
  desfeito?: () => void;
}

const sem = (s: ReadonlySet<string>, fora: readonly string[]) => new Set([...s].filter((x) => !fora.includes(x)));
const mensagem = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao);

/** @param reler relê as Pendências (o que o servidor diz depois do passo) */
export function usePassoDasPendencias(reler: () => Promise<unknown>) {
  const [ocupados, setOcupados] = useState<ReadonlySet<string>>(new Set());
  const [saindo, setSaindo] = useState<ReadonlySet<string>>(new Set());
  const [recusas, setRecusas] = useState<Record<string, string>>({});
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);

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
  async function dar<R extends object>({ item, saem = [], pedir, frase, aceito, depois, desfeito }: PassoNoItem<R>): Promise<R | null> {
    semRecusa(item);
    ocupar(item, true);
    setSaindo((s) => new Set([...s, ...saem]));
    if (saem.length) depois?.();
    let r: R | null = null;
    try {
      r = await pedir();
      aceito?.(r);
    } catch (e) {
      recusou(item, e);
    }
    await reler();
    setSaindo((s) => sem(s, saem));
    ocupar(item, false);
    if (r && !saem.length) depois?.(r);
    const passo = r && 'passo' in r && typeof r.passo === 'string' ? r.passo : null;
    if (passo && frase) setCaixinha({ id: passo, chave: passo, texto: frase, desfazer: () => void desfazerNaCaixinha(passo, desfeito), fechar: () => fecharA(passo) });
    return r;
  }

  /** Desfaz um passo pedido no item (o "corrigir"), fora da caixinha; recusado, o porquê fica no item. */
  async function desfazer(item: string, passo: string): Promise<boolean> {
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
    return feito;
  }

  return { dar, desfazer, ocupados, saindo, recusas, semRecusa, recusou, caixinha: <CaixinhaDoDesfazer caixinha={caixinha} /> };
}
