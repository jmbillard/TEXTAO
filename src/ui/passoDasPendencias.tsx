import { useState, type ReactNode } from 'react';
import { desfazerPassoDasPendencias } from '../dados/armazenamento';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';

/* O passo das Pendências, o mesmo em todas as abas (#597): gravar (pedir ao servidor, que guarda o passo nos
   Resolvidos), sair (o que resolve sai da lista na hora ou na releitura) e desfazer (a caixinha do Desfazer, que desfaz
   o passo pelos Resolvidos). A recusa do servidor fica no item; a do desfazer, na própria caixinha. */

/** Um passo dado num item de uma lista. */
export interface PassoNoItem {
  /** o item: a recusa e o "ocupado" ficam nele */
  item: string;
  /** o que sai da lista na hora, antes de o servidor responder (as faltas, `faltaResolvida`); sem nada, o item espera
      a releitura, ocupado */
  saem?: readonly string[];
  /** pede ao servidor; devolve o passo dos Resolvidos (null: nada a desfazer) */
  pedir: () => Promise<{ passo: string | null }>;
  /** a frase da caixinha do Desfazer; sem ela, sem caixinha */
  frase?: ReactNode;
  /** para onde vai o foco: com `saem`, logo ao pedir; sem, depois da releitura, se o servidor aceitou */
  depois?: () => void;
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

  /** Desfaz pela caixinha; recusado, o porquê fica na caixinha, que volta a esperar. */
  const desfazer = async (passo: string) => {
    setCaixinha((c) => c && { ...c, ocupado: true });
    try {
      await desfazerPassoDasPendencias(passo);
      setCaixinha(null);
      await reler();
    } catch (e) {
      setCaixinha((c) => c && { ...c, id: `${passo}:${Date.now()}`, ocupado: false, texto: <>Não desfez: {mensagem(e, 'o servidor não respondeu.')}</> });
    }
  };

  /** Dá o passo. @returns o passo dos Resolvidos, ou null (recusado, ou nada a desfazer) */
  async function dar({ item, saem = [], pedir, frase, depois }: PassoNoItem): Promise<string | null> {
    semRecusa(item);
    setOcupados((s) => new Set([...s, item]));
    setSaindo((s) => new Set([...s, ...saem]));
    if (saem.length) depois?.();
    let passo: string | null = null;
    let aceito = false;
    try {
      passo = (await pedir()).passo;
      aceito = true;
    } catch (e) {
      recusou(item, e);
    }
    await reler();
    setSaindo((s) => sem(s, saem));
    setOcupados((s) => sem(s, [item]));
    if (aceito && !saem.length) depois?.();
    if (passo && frase) {
      const feito = passo;
      setCaixinha({ id: feito, texto: frase, desfazer: () => void desfazer(feito), fechar: () => setCaixinha(null) });
    }
    return passo;
  }

  return { dar, ocupados, saindo, recusas, semRecusa, recusou, caixinha: <CaixinhaDoDesfazer caixinha={caixinha} /> };
}
