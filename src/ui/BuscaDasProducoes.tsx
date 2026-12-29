import { useEffect, useState } from 'react';
import { apelidoDaProducao, useApelidos } from '../dados/apelidos';
import { buscarProducoes } from '../dados/armazenamento';
import { ROTULO_DA_COLUNA, diaDoPrazo, type CardDaProducao } from '../modelo/producoesPorPraca';
import { atrasou } from '../modelo/prazo';
import './prazoDaProducao.css';
import { semMovimento } from './util';
import { BolinhaDeEstado } from './pecas';
import { SeloDaPraca } from './SeloDaPraca';
import { atracaoAVista } from '../modelo/filmeNoCard';

/* A busca da tela de produções (#161): o que a lupa do topo acha no histórico todo (também os entregues de mais de 3
   dias, que os blocos não mostram), pela claquete, pela atração e pelas pessoas. #350: o achado fica na visualização
   escolhida (o Kanban e a Lista, Producoes.tsx), sem trocar a tela por uma lista; as páginas seguintes chegam pelo
   "Mais resultados". A linha do achado (`AchadoDaProducao`) fica para o "ligar Produções" da página da campanha. */

/** Quanto a busca espera a pessoa parar de digitar. */
const ESPERA_MS = 220;
/** Quanto dura a saída da lista (o CSS tem o mesmo tempo). */
export const SAIDA_DA_BUSCA_MS = 200;

interface Achados {
  termo: string;
  cards: CardDaProducao[];
  total: number;
  pagina: number;
  mais: boolean;
}

/**
 * Montado um pouco além do fim, para a saída animar: `montado` enquanto está ativo ou saindo, e `saindo` no tempo da
 * saída. Com prefers-reduced-motion, a saída também acontece, só esmaecendo (o CSS cuida).
 */
export function usePresenca(ativo: boolean, ms = SAIDA_DA_BUSCA_MS) {
  const [montado, setMontado] = useState(ativo);
  useEffect(() => {
    if (ativo) {
      setMontado(true);
      return;
    }
    const t = setTimeout(() => setMontado(false), semMovimento() ? 0 : ms);
    return () => clearTimeout(t);
  }, [ativo, ms]);
  return { montado: ativo || montado, saindo: !ativo && montado };
}

/** O que a busca no histórico achou (#161, #350): o termo que vale (o de quando a pessoa parou de digitar; '' sem
    busca), as achadas (as páginas lidas), o total, se há mais, e o andamento. */
export interface BuscaNoHistorico {
  termo: string;
  achadas: CardDaProducao[];
  total: number;
  mais: boolean;
  buscando: boolean;
  erro: string;
  maisUma: () => void;
}

/**
 * A busca da tela de produções (#161; #350: ela filtra a visualização escolhida, sem trocar a tela por uma lista): o
 * termo vale quando a pessoa para de digitar; no histórico todo do servidor (também os entregues de mais de 3 dias, que
 * a tela não mostra), em páginas. Com `local`, sem o servidor (as Produções da edição, #236, buscam nas claquetes
 * lidas): só o termo. A resposta de um termo velho não vale.
 */
export function useBuscaNoHistorico(termo: string, local = false): BuscaNoHistorico {
  const limpo = termo.trim();
  const [achados, setAchados] = useState<Achados | null>(null);
  const [aplicado, setAplicado] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState('');
  useEffect(() => {
    if (!limpo) {
      setAplicado('');
      setAchados(null);
      setBuscando(false);
      setErro('');
      return;
    }
    const pedido = new AbortController();
    setBuscando(true);
    const t = setTimeout(() => {
      if (local) {
        setAplicado(limpo);
        setAchados({ termo: limpo, cards: [], total: 0, pagina: 0, mais: false });
        setErro('');
        setBuscando(false);
        return;
      }
      buscarProducoes(limpo, 0, pedido.signal).then(
        (r) => {
          setAplicado(limpo);
          setAchados({ termo: limpo, ...r });
          setErro('');
          setBuscando(false);
        },
        (e) => {
          if (pedido.signal.aborted) return;
          setAplicado(limpo);
          setErro(e instanceof Error ? e.message : 'A busca não respondeu.');
          setBuscando(false);
        },
      );
    }, ESPERA_MS);
    return () => {
      clearTimeout(t);
      pedido.abort();
    };
  }, [limpo, local]);
  const maisUma = () => {
    if (!achados || buscando || local) return;
    const { termo: de, pagina } = achados;
    setBuscando(true);
    buscarProducoes(de, pagina + 1).then(
      (r) => {
        setAchados((a) => (a && a.termo === de ? { ...a, ...r, cards: [...a.cards, ...r.cards.filter((c) => !a.cards.some((x) => x.id === c.id))] } : a));
        setBuscando(false);
      },
      (e) => {
        setErro(e instanceof Error ? e.message : 'A busca não respondeu.');
        setBuscando(false);
      },
    );
  };
  const vale = !!limpo && !!aplicado;
  return { termo: vale ? aplicado : '', achadas: vale ? (achados?.cards ?? []) : [], total: vale ? (achados?.total ?? 0) : 0, mais: vale && !!achados?.mais, buscando, erro: vale ? erro : '', maisUma };
}

/**
 * A linha de uma Produção achada (#161): a etapa na bolinha, a claquete (ou o apelido) e a atração, a praça, os
 * designers e o dia. A mesma na busca de Produções e no "ligar Produções" da página da campanha (#180), que escolhe
 * várias: com `escolhida`, o botão fica apertado (o fundo tingido); com `jaEsta`, a linha diz que já está e não escolhe.
 */
export function AchadoDaProducao({ c, diaEscrito, prazoEscrito, aoClicar, escolhida, jaEsta, naPauta = false }: { c: CardDaProducao; diaEscrito: (dia: string) => string; prazoEscrito: (prazo: string) => string; aoClicar: (el: HTMLElement) => void; escolhida?: boolean; jaEsta?: boolean; naPauta?: boolean }) {
  useApelidos();
  const apelido = apelidoDaProducao(c.producao ?? c.id);
  // o prazo de verdade (#222), ou "sem prazo"; a exibição à parte e menor, nunca o prazo. Na pauta (#236), o dia dela
  const quando = naPauta && c.exibe ? `na pauta ${diaEscrito(c.exibe)}` : c.etapa === 'entregue' ? (c.entregaEm ? `entregue ${diaEscrito(diaDoPrazo(c.entregaEm))}` : 'entregue') : c.prazo ? `prazo ${prazoEscrito(c.prazo)}` : 'sem prazo';
  const exibe = !naPauta && c.etapa !== 'entregue' && c.exibe && !jaEsta ? `exibe ${diaEscrito(c.exibe)}` : '';
  const escolhe = escolhida !== undefined;
  return (
    <button
      type="button"
      className={`prod-achado-abrir${escolhida ? ' escolhida' : ''}${jaEsta ? ' ja-esta' : ''}`}
      aria-haspopup={escolhe ? undefined : 'dialog'}
      aria-pressed={escolhe && !jaEsta ? escolhida : undefined}
      disabled={jaEsta}
      onClick={(e) => aoClicar(e.currentTarget)}
    >
      <span className="prod-achado-etapa">
        <BolinhaDeEstado estado={c.etapa} />
        {ROTULO_DA_COLUNA[c.etapa]}
      </span>
      <span className="prod-achado-nome">
        <span className="prod-achado-claquete" title={apelido ? `Claquete: ${c.claquete}` : undefined}>
          {apelido || c.claquete || 'Sem claquete'}
        </span>
        {(!c.atracao || atracaoAVista(c)) && <span className="prod-achado-atracao">{c.atracao || 'sem atração'}</span>}
      </span>
      <span className="prod-achado-praca">{c.praca && <SeloDaPraca praca={c.praca} />}</span>
      <span className="prod-achado-designers">{naPauta ? c.editor || 'sem editor' : c.designers.length ? c.designers.join(', ') : 'sem designer'}</span>
      <span className={`prod-achado-quando${c.etapa === 'entregue' ? ' entregue' : ''}${atrasou(c) ? ' passou' : ''}${!naPauta && !jaEsta && !c.prazo && c.etapa !== 'entregue' ? ' sem' : ''}`}>
        {jaEsta ? 'já está na campanha' : quando}
        {exibe && <small className="prazo-exibe">{exibe}</small>}
      </span>
    </button>
  );
}
