import { useEffect, useRef, useSyncExternalStore } from 'react';
import { assinarPreferencias, colunaDaConfiguracaoRecolhida, lembrarColunaDaConfiguracao } from '../dados/armazenamento';
import type { IdDaPagina, PaginaDaConfiguracao } from '../modelo/paginasDaConfiguracao';
import { Icone, type NomeIcone } from './icones';
import { IconeDoSeletor } from './IconeDoSeletor';

/* A coluna das páginas da Configuração (#218): o título, uma linha por página (o ícone, o nome e, quando algo pede
   atenção, a bolinha com quantos) e o Sistema separado no pé, que só ganha a bolinha quando algo está errado. Recolhe
   até ficar só com os ícones e as bolinhas; a escolha é lembrada por pessoa (as preferências, `configuracao.recolhida`).
   No celular, vira a fila de pílulas no topo, que rola de lado. */

/** A linha de resumo de uma página: a cor da bolinha, o que pede atenção (em negrito) e o resto. */
export interface ResumoDaPagina {
  /** quantas coisas pedem atenção (a bolinha da coluna); 0, nenhuma */
  n: number;
  cor: 'ok' | 'tem' | 'falta';
  destaque: string;
  partes: string[];
}

const useColunaRecolhida = () => useSyncExternalStore(assinarPreferencias, colunaDaConfiguracaoRecolhida, colunaDaConfiguracaoRecolhida);

export function ColunaDaConfiguracao({ paginas, aberta, resumos, irPara, celular }: { paginas: PaginaDaConfiguracao[]; aberta: IdDaPagina; resumos: Record<IdDaPagina, ResumoDaPagina>; irPara: (p: IdDaPagina) => void; celular: boolean }) {
  const lembrada = useColunaRecolhida();
  const nav = useRef<HTMLElement>(null);
  // no celular, a pílula da página aberta fica à vista na fila
  useEffect(() => {
    if (celular) nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [celular, aberta]);
  const recolhida = lembrada && !celular;
  const item = (p: PaginaDaConfiguracao) => {
    const r = resumos[p.id];
    // o Sistema só chama atenção quando algo está errado; as outras, quando algo pede você
    const atencao = p.noPe ? r.cor === 'falta' : r.n > 0;
    return (
      <li key={p.id}>
        <a
          href={`#/configuracao/${p.id}`}
          className="cfg-pag"
          aria-current={p.id === aberta ? 'page' : undefined}
          data-pagina={p.id}
          title={recolhida ? `${p.nome}${atencao ? ` · ${r.destaque}` : ''}` : undefined}
          onClick={(ev) => {
            ev.preventDefault();
            irPara(p.id);
          }}
        >
          <span className="cfg-pag-ico" aria-hidden>
            <IconeDoSeletor escolhido={p.id === aberta}>
              <Icone nome={p.icone as NomeIcone} tam={17} />
            </IconeDoSeletor>
          </span>
          <span className="cfg-pag-nome">{p.nome}</span>
          {atencao && (
            <span className={`cfg-pag-n ${r.cor}`} aria-label={p.noPe ? 'algo está errado' : `${r.n} pedindo atenção`}>
              {!p.noPe && <span className="cfg-pag-n-num">{r.n}</span>}
            </span>
          )}
        </a>
      </li>
    );
  };
  return (
    <nav ref={nav} className="cfg-coluna" aria-label="Páginas da Configuração" data-recolhida={recolhida || undefined}>
      {!celular && (
        <div className="cfg-coluna-topo">
          <h1 className="cfg-coluna-titulo">Configuração</h1>
          <button type="button" className="cfg-coluna-recolher" aria-expanded={!recolhida} title={recolhida ? 'Mostrar os nomes das páginas' : 'Recolher a coluna'} onClick={() => void lembrarColunaDaConfiguracao(!recolhida)}>
            <Icone nome="direita" tam={15} style={{ transform: recolhida ? undefined : 'rotate(180deg)' }} />
          </button>
        </div>
      )}
      <ul className="cfg-pags">{paginas.filter((p) => !p.noPe).map(item)}</ul>
      {paginas.some((p) => p.noPe) && <ul className="cfg-pags cfg-pags-pe">{paginas.filter((p) => p.noPe).map(item)}</ul>}
    </nav>
  );
}
