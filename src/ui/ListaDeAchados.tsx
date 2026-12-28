import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { usePresenca } from './BuscaDasProducoes';
import { emCampo } from './BuscaNaLupa';
import { useDeslize } from './movimentoDasProducoes';
import { msDoToken } from './msDoToken';
import { Vazio } from './pecas';
import { Vagas } from './vagas';
import './listaDeAchados.css';
import { CASCATA_MS, NA_CASCATA } from './cena';

/* A lista dos achados da lupa, no lugar do que a tela mostrava (a busca de Produções, #161, e a da agenda de filmes,
   #182): o topo com o que foi achado, a dica e o fio (que corre enquanto busca), o "nada" e as linhas. A lista chega e
   sai esmaecendo e subindo de leve, as linhas em cascata; ao refinar o termo, as que ficam deslizam para o lugar novo
   (o deslize da tela, #159) e as que chegam sobem. Cada tela dá as linhas dela (o botão que abre o card). */

/**
 * A busca que troca a tela pelos achados, no lugar (a agenda e o banco de filmes, #182; o banco de atrações, #510): com
 * o termo, a lista dos achados fica no lugar da tela (`presenca.montado`) e sai animando (`presenca.saindo`); o Esc fora
 * do campo limpa a busca, a não ser com um card `aberto` (o Esc dele só fecha o card). Fechada a busca, a tela volta
 * subindo (`voltando`, a classe da tela).
 */
export function useBuscaNoLugar(busca: string, setBusca: (b: string) => void, aberto: boolean) {
  const ativa = !!busca.trim();
  const presenca = usePresenca(ativa);
  const limpar = useRef(setBusca);
  limpar.current = setBusca;
  useEffect(() => {
    if (!ativa || aberto) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && !emCampo(e) && limpar.current('');
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [ativa, aberto]);
  const [voltando, setVoltando] = useState(false);
  const buscouAntes = useRef(false);
  // antes de pintar: num efeito comum, a tela aparecia inteira num quadro e só então entrava subindo
  useLayoutEffect(() => {
    if (presenca.montado) {
      buscouAntes.current = true;
      return;
    }
    if (!buscouAntes.current) return;
    buscouAntes.current = false;
    setVoltando(true);
    const t = setTimeout(() => setVoltando(false), msDoToken('--dobra'));
    return () => clearTimeout(t);
  }, [presenca.montado]);
  return { ativa, presenca, voltando };
}

interface Props<T> {
  itens: readonly T[];
  chave: (x: T) => string;
  /** o conteúdo de cada linha (o botão que abre o card) */
  linha: (x: T) => ReactNode;
  /** os atributos de cada linha (o estado na bolinha: data-etapa, data-quando…) */
  dados?: (x: T) => Record<string, string>;
  /** o que foi achado, no título ("3 produções com «festa»"), ou a falha */
  titulo: ReactNode;
  dica?: ReactNode;
  /** o que escrever quando nada foi achado, à mão (o Vazio); null enquanto não há resposta ou quando há achados */
  nada: ReactNode | null;
  saindo: boolean;
  buscando?: boolean;
  /** o "Mais resultados", quando há */
  mais?: ReactNode;
  /** a classe da tela (o lugar e as colunas das linhas) */
  classe?: string;
}

export function ListaDeAchados<T>({ itens, chave, linha, dados, titulo, dica, nada, saindo, buscando = false, mais, classe = '' }: Props<T>) {
  const lista = useRef<HTMLOListElement>(null);
  const ids = itens.map(chave);
  // ao refinar o termo, as linhas que ficam deslizam para o lugar novo (#159); as que chegam sobem pelo CSS, em cascata
  useDeslize(lista, '.prod-achado', 'data-achado', ids.join(','), { chegada: false });
  // o atraso de cada linha na cascata, dado quando ela chega e guardado (mudar no meio pularia a animação)
  const atrasos = useRef(new Map<string, number>());
  const agora = new Set(ids);
  for (const id of [...atrasos.current.keys()]) if (!agora.has(id)) atrasos.current.delete(id);
  let chegando = 0;
  for (const id of ids) if (!atrasos.current.has(id)) atrasos.current.set(id, Math.min(chegando++, NA_CASCATA) * CASCATA_MS);

  return (
    <section className={`prod-busca ${classe}${saindo ? ' saindo' : ''}${buscando ? ' buscando' : ''}`} aria-label="Resultados da busca" aria-busy={buscando}>
      <TopoDosAchados titulo={titulo} dica={dica} />
      {nada != null && <Vazio className="prod-busca-nada">{nada}</Vazio>}
      <ol ref={lista} className="prod-achados">
        {/* ao refinar, o achado que sai fecha a vaga e o que entra abre (#261) */}
        <Vagas como="li" itens={itens} chave={chave}>
          {(x) => (
            <div className="prod-achado" data-achado={chave(x)} {...dados?.(x)} style={{ '--atraso': `${atrasos.current.get(chave(x)) ?? 0}ms` } as CSSProperties}>
              {linha(x)}
            </div>
          )}
        </Vagas>
      </ol>
      {mais}
    </section>
  );
}

/** O topo do que a lupa achou (#161): o título ("3 produções com «festa»", ou a falha), a dica e o fio que corre
    enquanto busca (o `.buscando` de quem está em volta). O mesmo na lista dos achados e em cima da visualização das
    Produções na busca (#350). */
export function TopoDosAchados({ titulo, dica, depois }: { titulo: ReactNode; dica?: ReactNode; depois?: ReactNode }) {
  return (
    <header className="prod-busca-topo">
      <h2 aria-live="polite">{titulo}</h2>
      {dica && <span className="prod-busca-dica">{dica}</span>}
      {depois}
      <i className="prod-busca-fio" aria-hidden="true" />
    </header>
  );
}
