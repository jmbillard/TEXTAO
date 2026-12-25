import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

/** As Produções da Agenda da Fila, só das semanas à vista (são milhares no total). Só no servidor.
    @param pronta já se pode mostrar: só então vem a primeira leitura, a que diz se há Produção. Os pedidos de antes dela
      só dizem qual semana ler */
export function useProducoesNaAgenda(criterio: CriterioDaAgenda, pronta: boolean): ProducoesNaAgenda {
  const [ha, setHa] = useState(false);
  const [lidas, setLidas] = useState<ReadonlyMap<string, Lida>>(() => new Map());
  const ultima = useRef({ criterio, deslocamento: 0 });
  const contador = useRef(0);
  const comecou = useRef(false);
  // as semanas lidas ou a caminho desde a última mudança: não se pedem de novo
  const emDia = useRef(new Set<string>());
  const ler = useCallback((c: CriterioDaAgenda, deslocamento: number, soEsta: boolean) => {
    if (armazenamento.tipo !== 'servidor') return;
    ultima.current = { criterio: c, deslocamento };
    if (!comecou.current) return;
    const agora = diaDeBrasilia();
    const dia = (n: number) => isoLocal(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + n));
    const de = dia(inicioDaSemana(deslocamento - 1, c));
    const ate = dia(inicioDaSemana(deslocamento + 1, c) + 6);
    const chave = `${c}|${de}`;
    if (soEsta) emDia.current.clear();
    else if (emDia.current.has(chave)) return;
    emDia.current.add(chave);
    const n = ++contador.current;
    lerAgendaDasProducoes(de, ate, c).then(
      (r) => {
        // a chegada é quase sempre de semana ainda fora da tela: o desenho dela cede a vez ao clique e à animação
        startTransition(() => {
          setHa(r.ha);
          setLidas((antes) => {
            if ((antes.get(chave)?.n ?? 0) > n) return antes;
            // a mudança esquece o que foi lido antes dela, e não a semana pedida depois
            const novas = new Map(soEsta ? [...antes].filter(([, l]) => l.n > n) : antes);
            novas.set(chave, { criterio: c, n, cards: r.cards });
            // a leitura igual à tela não redesenha a Fila
            const igual = antes.size === novas.size && JSON.stringify(antes.get(chave)?.cards) === JSON.stringify(r.cards);
            return igual ? antes : novas;
          });
        });
      },
      // sem a resposta, a Agenda fica com o que já tinha
      () => emDia.current.delete(chave),
    );
  }, []);
  const pedir = useCallback((c: CriterioDaAgenda, deslocamento: number) => ler(c, deslocamento, false), [ler]);
  const reler = useCallback(() => ler(ultima.current.criterio, ultima.current.deslocamento, true), [ler]);
  useEffect(() => {
    if (!pronta) return;
    comecou.current = true;
    reler();
  }, [pronta, reler]);
  const cards = useMemo(() => {
    const porId = new Map<string, ProducaoNaAgenda>();
    for (const l of [...lidas.values()].filter((l) => l.criterio === criterio).sort((a, b) => a.n - b.n)) for (const c of l.cards) porId.set(c.andamento.card!.id, c);
    return [...porId.values()];
  }, [lidas, criterio]);
  return { ha, cards, pedir, reler };
}
