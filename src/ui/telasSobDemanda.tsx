import { lazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react';

/* As telas carregadas sob demanda (#477). O pacote inicial leva a casca, o Hoje, a Fila, as Produções e a Pauta; as
   outras telas vêm no módulo delas, na primeira vez que abrem. Este arquivo só guarda os `import()` (nada de import
   estático das telas), para o pacote inicial não puxá-las de volta.

   Para a troca de tela continuar instantânea, a tela é adiantada antes do clique: quando o navegador fica ocioso (as
   telas que mais se abrem a partir das principais) e ao passar o mouse, focar ou tocar no caminho do topo. Adiantar é
   só baixar o módulo: o `import()` guarda a promessa, e o `lazy` reaproveita o módulo já baixado sem esperar. */

const modulos = {
  configuracao: () => import('./Configuracao'),
  vitrine: () => import('./Vitrine'),
  montar: () => import('./MontarPauta'),
  escrita: () => import('./TelaDeEscrita'),
  etapa: () => import('./TelaDaEtapa'),
  bancoDeAtracoes: () => import('./BancoDeAtracoes'),
  revisao: () => import('./TelaEditor'),
  campanhas: () => import('./Campanhas'),
  pendencias: () => import('./Pendencias'),
  comparar: () => import('./Comparar'),
  filmes: () => import('./Filmes'),
  roteiros: () => import('./MeusRoteiros'),
  tour: () => import('../tour/TourDaRevisao'),
  // não é tela: a Descrição do card aberto, que traz o editor rico (tiptap, ProseMirror e o markdown-it)
  descricao: () => import('./DescricaoDoCard'),
  // nem esta: o texto do roteiro no card aberto, só para ler, com o mesmo editor
  textoDoCard: () => import('./TextoParaLer'),
  // nem estas: as peças por cima da folha de escrita (a Dock, a Decupagem, o buscar), que trazem o editor e o Yjs (#610)
};
export type TelaSobDemanda = keyof typeof modulos;

const pedidos = new Map<TelaSobDemanda, Promise<unknown>>();
/** Baixa o módulo da tela, uma vez só; a falha (rede caiu) deixa tentar de novo no próximo pedido. */
function baixar<T>(tela: TelaSobDemanda): Promise<T> {
  let p = pedidos.get(tela) as Promise<T> | undefined;
  if (!p) {
    p = (modulos[tela] as () => Promise<T>)();
    p.catch(() => pedidos.delete(tela));
    pedidos.set(tela, p);
  }
  return p;
}

/**
 * Uma tela de um módulo carregado sob demanda, pelo nome da exportação. Cada tela tem a espera dela (o `Suspense`
 * dentro da própria peça): ao trocar de tela, a de antes sai e a nova mostra a espera no lugar, sem a de antes ficar
 * escondida por baixo.
 * @param espera 'pagina': a `EsperaDaTela`, com o `topo` que a tela recebe; 'nada': nada no lugar (o Comparar, que abre
 *   por cima da Fila, e o tour); 'fora': o `lazy` puro, e quem usa põe a espera (o texto e a Descrição do card)
 */
function sobDemanda<M, K extends keyof M>(tela: TelaSobDemanda, nome: K, espera: 'pagina' | 'nada' | 'fora' = 'pagina'): M[K] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const Lazy = lazy(() => baixar<M>(tela).then((m) => ({ default: m[nome] as ComponentType<any> })));
  if (espera === 'fora') return Lazy as unknown as M[K];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ComEspera = (props: any) => (
    <Suspense fallback={espera === 'pagina' ? <EsperaDaTela topo={props.topo} /> : null}>
      <Lazy {...props} />
    </Suspense>
  );
  return ComEspera as unknown as M[K];
}

export const Configuracao = sobDemanda<typeof import('./Configuracao'), 'Configuracao'>('configuracao', 'Configuracao');
export const Vitrine = sobDemanda<typeof import('./Vitrine'), 'Vitrine'>('vitrine', 'Vitrine');
export const MontarPauta = sobDemanda<typeof import('./MontarPauta'), 'MontarPauta'>('montar', 'MontarPauta');
export const TelaDeEscrita = sobDemanda<typeof import('./TelaDeEscrita'), 'TelaDeEscrita'>('escrita', 'TelaDeEscrita');
export const TelaDaEtapa = sobDemanda<typeof import('./TelaDaEtapa'), 'TelaDaEtapa'>('etapa', 'TelaDaEtapa');
/** O banco de atrações na Agenda da Fila (#510): a aba, não uma tela; quem usa põe a espera. */
export const BancoNaAgenda = sobDemanda<typeof import('./BancoDeAtracoes'), 'BancoNaAgenda'>('bancoDeAtracoes', 'BancoNaAgenda', 'nada');
export const TelaEditor = sobDemanda<typeof import('./TelaEditor'), 'TelaEditor'>('revisao', 'TelaEditor');
export const ListaDasCampanhas = sobDemanda<typeof import('./Campanhas'), 'ListaDasCampanhas'>('campanhas', 'ListaDasCampanhas');
export const PaginaDaCampanha = sobDemanda<typeof import('./Campanhas'), 'PaginaDaCampanha'>('campanhas', 'PaginaDaCampanha');
export const Pendencias = sobDemanda<typeof import('./Pendencias'), 'Pendencias'>('pendencias', 'Pendencias');
export const Comparar = sobDemanda<typeof import('./Comparar'), 'Comparar'>('comparar', 'Comparar', 'nada');
export const Filmes = sobDemanda<typeof import('./Filmes'), 'Filmes'>('filmes', 'Filmes');
export const MeusRoteiros = sobDemanda<typeof import('./MeusRoteiros'), 'MeusRoteiros'>('roteiros', 'MeusRoteiros');
export const TourDaRevisao = sobDemanda<typeof import('../tour/TourDaRevisao'), 'TourDaRevisao'>('tour', 'TourDaRevisao', 'nada');
export const TextoParaLer = sobDemanda<typeof import('./TextoParaLer'), 'TextoParaLer'>('textoDoCard', 'TextoParaLer', 'fora');
export const DescricaoDoCard = sobDemanda<typeof import('./DescricaoDoCard'), 'DescricaoDoCard'>('descricao', 'DescricaoDoCard', 'fora');

/** Adianta o módulo de uma tela (o mouse ou o dedo no caminho do topo, o navegador ocioso). Nunca falha alto. */
export function adiantarTela(tela: TelaSobDemanda | undefined) {
  if (tela) baixar(tela).catch(() => undefined);
}

/** O caminho do topo que leva a uma tela sob demanda (os outros, Hoje, Fila, Produções e Pauta, já estão no pacote). */
const DO_CAMINHO: Record<string, TelaSobDemanda> = { roteiros: 'roteiros', campanhas: 'campanhas', filmes: 'filmes' };
export const telaDoCaminho = (caminho: string): TelaSobDemanda | undefined => DO_CAMINHO[caminho];

/** As que mais se abrem a partir das telas principais: o texto e a Descrição do card aberto (das Produções e da Pauta), a revisão
    (da Fila e do card), os Roteiros e a folha de escrita com as peças dela (o Hoje do Redator), as Campanhas e os Filmes (caminhos do
    topo). Baixadas quando o navegador fica ocioso. */
const NO_OCIO: TelaSobDemanda[] = ['textoDoCard', 'descricao', 'revisao', 'roteiros', 'etapa', 'escrita', 'campanhas', 'filmes', 'bancoDeAtracoes'];

/** Quanto esperar depois do `load` antes de adiantar: a tela de chegada ainda está lendo os dados dela, e o adiantar
    não pode disputar a rede com eles. */
const DEPOIS_DO_LOAD_MS = 2500;

/** A rede pede economia (o "economizar dados" ligado ou o 2G): nada se adianta no ócio, só no toque do caminho. */
const redeEconomica = () => {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (!!c.saveData || /2g/.test(c.effectiveType ?? ''));
};

/** Adianta, uma por vez e só com o navegador ocioso, as telas mais abertas: um pouco depois do `load`, para a tela
    de chegada ler os dados dela antes, sem disputa pela rede. */
export function useAdiantarNoOcio(ligado: boolean) {
  useEffect(() => {
    if (!ligado || redeEconomica()) return;
    const temOcio = typeof window.requestIdleCallback === 'function';
    const ocioso = (f: () => void) => (temOcio ? window.requestIdleCallback(f, { timeout: 4000 }) : window.setTimeout(f, 1500));
    let vivo = true;
    const pedidos: number[] = [];
    const fila = [...NO_OCIO];
    const proxima = () => {
      const tela = fila.shift();
      if (!vivo || !tela) return;
      void baixar(tela)
        .catch(() => undefined)
        .then(() => vivo && pedidos.push(ocioso(proxima)));
    };
    const comecar = () => pedidos.push(window.setTimeout(() => vivo && pedidos.push(ocioso(proxima)), DEPOIS_DO_LOAD_MS));
    if (document.readyState === 'complete') comecar();
    else window.addEventListener('load', comecar, { once: true });
    return () => {
      vivo = false;
      window.removeEventListener('load', comecar);
      // o id do setTimeout e o do requestIdleCallback não se confundem: cancela pelos dois
      for (const n of pedidos) {
        window.clearTimeout(n);
        if (temOcio) window.cancelIdleCallback(n);
      }
    };
  }, [ligado]);
}

/** O lugar da tela enquanto o módulo dela chega: a mesma página vazia que as telas já mostram enquanto leem (a altura
    da tela inteira), com a barra do topo no lugar, para nada pular quando a tela aparece. */
export function EsperaDaTela({ topo }: { topo?: ReactNode }) {
  return <div className="pagina" aria-busy="true">{topo}</div>;
}
