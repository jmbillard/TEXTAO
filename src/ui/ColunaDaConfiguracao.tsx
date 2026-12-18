import { useEffect, useRef, useSyncExternalStore } from 'react';
import { assinarPreferencias, colunaDaConfiguracaoRecolhida, lembrarColunaDaConfiguracao } from '../dados/armazenamento';
import type { IdDaPagina, PaginaDaConfiguracao } from '../modelo/paginasDaConfiguracao';
import { Icone, type NomeIcone } from './icones';
import { IconeDoSeletor } from './IconeDoSeletor';
import { plural } from './util';

/* A coluna das páginas da Configuração (#218): o título, uma linha por página (o ícone, o nome e, quando algo pede
   atenção, a bolinha com quantos) e o Sistema separado no pé, que só ganha a bolinha quando algo está errado. Recolhe
   até ficar só com os ícones e as bolinhas; a escolha é lembrada por pessoa (as preferências, `configuracao.recolhida`).
   No celular, vira a fila de pílulas no topo, que rola de lado. No alto, a porta das Pendências (#595), só de quem as
   vê: o mesmo item, com a bolinha de quantos itens há, que leva à tela em vez de abrir uma página. */

/** A porta das Pendências na coluna: quantos itens há (0, sem bolinha) e o caminho até a tela. */
export interface PortaDasPendencias {
  n: number;
  ir: () => void;
}

/** A linha de resumo de uma página: a cor da bolinha, o que pede atenção (em negrito) e o resto. */
export interface ResumoDaPagina {
  /** quantas coisas pedem atenção (a bolinha da coluna); 0, nenhuma */
  n: number;
  cor: 'ok' | 'tem' | 'falta';
  destaque: string;
  partes: string[];
}

/** A bolinha de uma linha da coluna: quantos pedem atenção, na cor do resumo, ou só o aviso de que algo está errado
    (o Sistema). */
type BolinhaDaLinha = { cor: ResumoDaPagina['cor']; n: number } | { cor: 'falta'; algoErrado: true };

const useColunaRecolhida = () => useSyncExternalStore(assinarPreferencias, colunaDaConfiguracaoRecolhida, colunaDaConfiguracaoRecolhida);

export function ColunaDaConfiguracao({ paginas, aberta, resumos, irPara, celular, pendencias }: { paginas: PaginaDaConfiguracao[]; aberta: IdDaPagina; resumos: Record<IdDaPagina, ResumoDaPagina>; irPara: (p: IdDaPagina) => void; celular: boolean; pendencias?: PortaDasPendencias }) {
  const lembrada = useColunaRecolhida();
  const nav = useRef<HTMLElement>(null);
  // no celular, a pílula da página aberta fica à vista na fila; também quando as bolinhas chegam e alargam as pílulas
  // de antes (#330: no Histórico e no Portainer, o Sistema ficava cortado na ponta), a da porta das Pendências também
  const larguras = `${pendencias?.n ?? ''}:${paginas.map((p) => `${resumos[p.id]?.n ?? 0}${resumos[p.id]?.cor ?? ''}`).join()}`;
  // (só a fila rola de lado: a página não sai do lugar)
  useEffect(() => {
    const fila = nav.current;
    const pilula = fila?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!celular || !fila || !pilula) return;
    const a = fila.getBoundingClientRect();
    const b = pilula.getBoundingClientRect();
    fila.scrollLeft += b.left + b.width / 2 - (a.left + a.width / 2);
  }, [celular, aberta, larguras]);
  const recolhida = lembrada && !celular;
  const linha = ({ id, nome, icone, href, escolhida, ir, destaque, bolinha }: { id: IdDaPagina | 'pendencias'; nome: string; icone: NomeIcone; href: string; escolhida: boolean; ir: () => void; destaque: string; bolinha: BolinhaDaLinha | null }) => (
    <li key={id}>
      <a
        href={href}
        className="cfg-pag"
        aria-current={escolhida ? 'page' : undefined}
        data-pagina={id}
        title={recolhida ? `${nome}${bolinha ? ` · ${destaque}` : ''}` : undefined}
        onClick={(ev) => {
          ev.preventDefault();
          ir();
        }}
      >
        <span className="cfg-pag-ico" aria-hidden>
          <IconeDoSeletor escolhido={escolhida}>
            <Icone nome={icone} tam={17} />
          </IconeDoSeletor>
        </span>
        <span className="cfg-pag-nome">{nome}</span>
        {bolinha && (
          <span className={`cfg-pag-n ${bolinha.cor}`} aria-label={'n' in bolinha ? `${bolinha.n} pedindo atenção` : 'algo está errado'}>
            {'n' in bolinha && <span className="cfg-pag-n-num">{bolinha.n}</span>}
          </span>
        )}
      </a>
    </li>
  );
  const item = (p: PaginaDaConfiguracao) => {
    const r = resumos[p.id];
    // o Sistema só chama atenção quando algo está errado; as outras, quando algo pede você ou está errado (o Trello fora
    // do ar, a leitura que falhou): sem a linha de resumo no topo da página, é a bolinha que avisa
    const atencao = p.noPe ? r.cor === 'falta' : r.n > 0 || r.cor === 'falta';
    const bolinha: BolinhaDaLinha = p.noPe || !r.n ? { cor: 'falta', algoErrado: true } : { cor: r.cor, n: r.n };
    return linha({ id: p.id, nome: p.nome, icone: p.icone, href: `#/configuracao/${p.id}`, escolhida: p.id === aberta, ir: () => irPara(p.id), destaque: r.destaque, bolinha: atencao ? bolinha : null });
  };
  const porta = pendencias && linha({ id: 'pendencias', nome: 'Pendências', icone: 'atencao', href: '#/pendencias', escolhida: false, ir: pendencias.ir, destaque: plural(pendencias.n, 'item', 'itens'), bolinha: pendencias.n > 0 ? { cor: 'tem', n: pendencias.n } : null });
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
      <ul className="cfg-pags">
        {porta}
        {paginas.filter((p) => !p.noPe).map(item)}
      </ul>
      {paginas.some((p) => p.noPe) && <ul className="cfg-pags cfg-pags-pe">{paginas.filter((p) => p.noPe).map(item)}</ul>}
    </nav>
  );
}
