import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { armazenamento, lerAgendaDasProducoes } from '../dados/armazenamento';
import { diaDeBrasilia } from '../modelo/prazo';
import { inicioDaSemana, isoLocal, type CriterioDaAgenda, type ProducaoNaAgenda } from './fila';

interface Lida {
  criterio: CriterioDaAgenda;
  /** a ordem do pedido: a leitura mais nova vence */
  n: number;
  cards: ProducaoNaAgenda[];
}

export interface ProducoesNaAgenda {
  /** existe alguma Produção: a Agenda aparece mesmo sem roteiro enviado */
  ha: boolean;
  /** as Produções lidas no critério */
  cards: ProducaoNaAgenda[];
  /** lê a semana `deslocamento` do critério, com a de antes e a de depois (a seta não espera) */
  pedir: (criterio: CriterioDaAgenda, deslocamento: number) => void;
  /** algo mudou no servidor: lê de novo a última pedida e esquece as outras */
  reler: () => void;
}

/** As Produções da Agenda da Fila, só das semanas à vista (são milhares no total). Só no servidor. */
export function useProducoesNaAgenda(criterio: CriterioDaAgenda): ProducoesNaAgenda {
  const [ha, setHa] = useState(false);
  const [lidas, setLidas] = useState<ReadonlyMap<string, Lida>>(() => new Map());
  const ultima = useRef<{ criterio: CriterioDaAgenda; deslocamento: number } | null>(null);
  const contador = useRef(0);
  const ler = useCallback((c: CriterioDaAgenda, deslocamento: number, soEsta: boolean) => {
    if (armazenamento.tipo !== 'servidor') return;
    ultima.current = { criterio: c, deslocamento };
    const agora = diaDeBrasilia();
    const dia = (n: number) => isoLocal(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + n));
    const de = dia(inicioDaSemana(deslocamento - 1, c));
    const ate = dia(inicioDaSemana(deslocamento + 1, c) + 6);
    const n = ++contador.current;
    lerAgendaDasProducoes(de, ate, c).then(
      (r) => {
        setHa(r.ha);
        setLidas((antes) => {
          const chave = `${c}|${de}`;
          if ((antes.get(chave)?.n ?? 0) > n) return antes;
          const novas = new Map(soEsta ? [] : antes);
          novas.set(chave, { criterio: c, n, cards: r.cards });
          // a leitura igual à tela não redesenha a Fila
          const igual = antes.size === novas.size && JSON.stringify(antes.get(chave)?.cards) === JSON.stringify(r.cards);
          return igual ? antes : novas;
        });
      },
      // sem a resposta, a Agenda fica com o que já tinha
      () => {},
    );
  }, []);
  const pedir = useCallback((c: CriterioDaAgenda, deslocamento: number) => ler(c, deslocamento, false), [ler]);
  const reler = useCallback(() => {
    if (ultima.current) ler(ultima.current.criterio, ultima.current.deslocamento, true);
  }, [ler]);
  // a primeira leitura, antes de a Agenda existir: é ela que diz se há o que mostrar
  const inicial = useRef(criterio);
  useEffect(() => ler(inicial.current, 0, false), [ler]);
  const cards = useMemo(() => {
    const porId = new Map<string, ProducaoNaAgenda>();
    for (const l of [...lidas.values()].filter((l) => l.criterio === criterio).sort((a, b) => a.n - b.n)) for (const c of l.cards) porId.set(c.andamento.card!.id, c);
    return [...porId.values()];
  }, [lidas, criterio]);
  return { ha, cards, pedir, reler };
}
