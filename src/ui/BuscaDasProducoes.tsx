import { useEffect, useRef, useState } from 'react';
import { apelidoDaProducao, useApelidos } from '../dados/apelidos';
import { buscarProducoes } from '../dados/armazenamento';
import { ROTULO_DA_COLUNA, diaDoPrazo, type CardDaProducao } from '../modelo/producoesPorPraca';
import { atrasou } from '../modelo/prazo';
import './prazoDaProducao.css';
import { ListaDeAchados } from './ListaDeAchados';
import { plural, semMovimento } from './util';
import { BolinhaDeEstado } from './pecas';

/* A busca da tela de produções (#161): o que a lupa do topo acha no histórico todo (também os entregues de mais de 3
   dias, que os blocos não mostram), pela claquete, pela atração e pelas pessoas, numa lista no lugar dos blocos. Cada
   linha diz a etapa (na bolinha), a praça, os designers e o dia: o da entrega, para as entregues; o prazo (#222: o
   definido, ou "sem prazo", com a exibição à parte), para as
   outras. Um clique abre a Produção. A lista e os movimentos dela são os da ListaDeAchados (a mesma da agenda de filmes,
   #182). As páginas seguintes chegam pelo "Mais resultados". */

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

interface Props {
  /** o termo como a pessoa digitou ('' quando a lupa está vazia, na saída) */
  termo: string;
  saindo: boolean;
  /** o dia como a tela escreve ("hoje", "ontem", "qua 25/11") e o prazo como o card mostra */
  diaEscrito: (dia: string) => string;
  prazoEscrito: (prazo: string) => string;
  abrir: (c: CardDaProducao, origem: HTMLElement) => void;
  /** a busca sem o servidor (#236: as Produções da edição buscam nas claquetes lidas da pauta); sem ela, o histórico */
  fonte?: (termo: string) => { cards: CardDaProducao[]; total: number };
}

export function BuscaDasProducoes({ termo, saindo, diaEscrito, prazoEscrito, abrir, fonte }: Props) {
  const fonteAgora = useRef(fonte);
  fonteAgora.current = fonte;
  useApelidos();
  const [achados, setAchados] = useState<Achados | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState('');
  const limpo = termo.trim();
  // a primeira página, quando a pessoa para de digitar; a resposta de um termo velho não vale
  useEffect(() => {
    if (!limpo) return;
    const pedido = new AbortController();
    setBuscando(true);
    const t = setTimeout(() => {
      const local = fonteAgora.current;
      if (local) {
        setAchados({ termo: limpo, ...local(limpo), pagina: 0, mais: false });
        setErro('');
        setBuscando(false);
        return;
      }
      buscarProducoes(limpo, 0, pedido.signal).then(
        (r) => {
          setAchados({ termo: limpo, ...r });
          setErro('');
          setBuscando(false);
        },
        (e) => {
          if (pedido.signal.aborted) return;
          setErro(e instanceof Error ? e.message : 'A busca não respondeu.');
          setBuscando(false);
        },
      );
    }, ESPERA_MS);
    return () => {
      clearTimeout(t);
      pedido.abort();
    };
  }, [limpo]);
  const maisUma = () => {
    if (!achados || buscando) return;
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
  const cards = achados?.cards ?? [];
  return (
    <ListaDeAchados
      itens={cards}
      chave={(c) => c.id}
      dados={(c) => ({ 'data-etapa': c.etapa })}
      saindo={saindo}
      buscando={buscando}
      titulo={
        erro ? (
          <span className="prod-busca-falha">{erro}</span>
        ) : !achados ? (
          'Buscando…'
        ) : achados.total ? (
          <>
            {plural(achados.total, 'produção', 'produções')} com <q>{achados.termo}</q>
          </>
        ) : (
          <>
            Nada com <q>{achados.termo}</q>
          </>
        )
      }
      dica={fonte ? 'nas claquetes da pauta destes dias · Esc limpa' : 'também as entregues há mais tempo · Esc limpa'}
      nada={achados && !achados.total && !erro ? (fonte ? 'nenhuma claquete da pauta com isso' : 'nenhuma Produção com isso, nem nas antigas') : null}
      linha={(c) => <AchadoDaProducao c={c} diaEscrito={diaEscrito} prazoEscrito={prazoEscrito} aoClicar={(el) => abrir(c, el)} naPauta={!!fonte} />}
      mais={
        achados?.mais && (
          <button type="button" className="botao prod-busca-mais" disabled={buscando} onClick={maisUma}>
            {buscando ? 'Buscando…' : `Mais resultados (${achados.total - cards.length})`}
          </button>
        )
      }
    />
  );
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
        <span className="prod-achado-atracao">{c.atracao || 'sem atração'}</span>
      </span>
      <span className="prod-achado-praca">{c.praca || '—'}</span>
      <span className="prod-achado-designers">{naPauta ? c.editor || 'sem editor' : c.designers.length ? c.designers.join(', ') : 'ninguém pegou'}</span>
      <span className={`prod-achado-quando${c.etapa === 'entregue' ? ' entregue' : ''}${atrasou(c) ? ' passou' : ''}${!naPauta && !jaEsta && !c.prazo && c.etapa !== 'entregue' ? ' sem' : ''}`}>
        {jaEsta ? 'já está na campanha' : quando}
        {exibe && <small className="prazo-exibe">{exibe}</small>}
      </span>
    </button>
  );
}
