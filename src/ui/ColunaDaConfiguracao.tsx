import { useSyncExternalStore } from 'react';
import { assinarPreferencias, colunaDaConfiguracaoRecolhida, lembrarColunaDaConfiguracao } from '../dados/armazenamento';
import type { IdDaPagina, PaginaDaConfiguracao } from '../modelo/paginasDaConfiguracao';
import { Icone, type NomeIcone } from './icones';
import { IconeDoSeletor } from './IconeDoSeletor';
import { plural } from './util';
import { TituloDaPagina } from './TituloDaPagina';

/* A coluna das páginas da Configuração (#218): o título, uma linha por página (o ícone, o nome e, quando algo pede
   atenção, a bolinha com quantos) e o Sistema separado no pé, que só ganha a bolinha quando algo está errado. Recolhe
   até ficar só com os ícones e as bolinhas; a escolha é lembrada por pessoa (as preferências, `configuracao.recolhida`).
   No celular, é a lista das páginas (a página `#/configuracao`), uma linha por página com a seta; a página aberta
   volta a ela pelo "‹ Configuração". No alto, as Preferências, que toda pessoa vê, e logo abaixo a porta das Pendências
   (#595), só de quem as vê: o mesmo item, com a bolinha de quantos itens há, marcado com as Pendências abertas ao lado. */

/** A porta das Pendências na coluna: quantos itens há (0, sem bolinha) e o caminho até elas. */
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

export function ColunaDaConfiguracao({ paginas, aberta, resumos, irPara, celular, pendencias }: { paginas: PaginaDaConfiguracao[]; aberta: IdDaPagina | 'pendencias'; resumos: Record<IdDaPagina, ResumoDaPagina>; irPara: (p: IdDaPagina) => void; celular: boolean; pendencias?: PortaDasPendencias }) {
  const lembrada = useColunaRecolhida();
  const recolhida = lembrada && !celular;
  const linha = ({ id, nome, icone, href, escolhida, ir, destaque, bolinha }: { id: IdDaPagina | 'pendencias'; nome: string; icone: NomeIcone; href: string; escolhida: boolean; ir: () => void; destaque: string; bolinha: BolinhaDaLinha | null }) => (
    <li key={id}>
      <a
        href={href}
        className="cfg-pag"
        aria-current={escolhida && !celular ? 'page' : undefined}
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
        {celular && (
          <span className="cfg-pag-seta" aria-hidden>
            <Icone nome="direita" tam={16} />
          </span>
        )}
      </a>
    </li>
  );
  const item = (p: PaginaDaConfiguracao) => {
    const r = resumos[p.id];
    // o Sistema só chama atenção quando algo está errado; as outras, quando algo pede você ou está errado (o Trello fora
    // do ar, a leitura que falhou): sem a linha de resumo no topo da página, é a bolinha que avisa
    const atencao = p.lugar === 'pe' ? r.cor === 'falta' : r.n > 0 || r.cor === 'falta';
    const bolinha: BolinhaDaLinha = p.lugar === 'pe' || !r.n ? { cor: 'falta', algoErrado: true } : { cor: r.cor, n: r.n };
    return linha({ id: p.id, nome: p.nome, icone: p.icone, href: `#/configuracao/${p.id}`, escolhida: p.id === aberta, ir: () => irPara(p.id), destaque: r.destaque, bolinha: atencao ? bolinha : null });
  };
  const noLugar = (lugar: 'topo' | 'meio' | 'pe') => paginas.filter((p) => (p.lugar ?? 'meio') === lugar);
  const porta = pendencias && linha({ id: 'pendencias', nome: 'Pendências', icone: 'atencao', href: '#/pendencias', escolhida: aberta === 'pendencias', ir: pendencias.ir, destaque: plural(pendencias.n, 'item', 'itens'), bolinha: pendencias.n > 0 ? { cor: 'tem', n: pendencias.n } : null });
  return (
    <nav className="cfg-coluna" aria-label="Páginas da Configuração" data-recolhida={recolhida || undefined}>
      <div className="cfg-coluna-topo">
        {/* um `h1` por tela (#634): no celular, a coluna é a página; no computador, o título é o da página aberta */}
        {celular ? <TituloDaPagina className="cfg-coluna-titulo">Configuração</TituloDaPagina> : <p className="cfg-coluna-titulo">Configuração</p>}
        {!celular && (
          <button type="button" className="cfg-coluna-recolher" aria-expanded={!recolhida} title={recolhida ? 'Mostrar os nomes das páginas' : 'Recolher a coluna'} onClick={() => void lembrarColunaDaConfiguracao(!recolhida)}>
            <Icone nome="direita" tam={15} style={{ transform: recolhida ? undefined : 'rotate(180deg)' }} />
          </button>
        )}
      </div>
      <ul className="cfg-pags">
        {noLugar('topo').map(item)}
        {porta}
        {noLugar('meio').map(item)}
      </ul>
      {noLugar('pe').length > 0 && <ul className="cfg-pags cfg-pags-pe">{noLugar('pe').map(item)}</ul>}
    </nav>
  );
}
