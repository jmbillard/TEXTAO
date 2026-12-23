import { useState, type ReactNode } from 'react';
import { marcarVersaoMontada } from '../dados/armazenamento';
import type { EstadoDaEdicao, LetraDaVersao, VersaoNaPauta } from '../modelo/transformacoes';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';
import { BolinhaDeEstado } from './pecas';
import { VERSAO_MUDOU, mudarNaTela } from './versoesMontadas';
import './versoesDaClaquete.css';

/* As versões da claquete na Pauta (#407, as transformações; ADR 0012): uma letra por versão (N, A, H…), do roteiro e
   da planilha, sem repetir. A letra montada fica no fundo levemente tingido do --ok (a editada), a que falta só com o
   contorno; a BolinhaDeEstado antes da letra diz a arte daquela versão (pronta no --ok, a fazer no --falta; sem a
   bolinha quando não há arte da versão nem comum). O editor da claquete (e quem monta a pauta) marca e desmarca com um toque
   na letra, com a CaixinhaDoDesfazer. Enquanto falta alguma versão, "editando · falta H". */

/** O que a letra diz por extenso: "H (hoje): montada; a arte está pronta". */
function dicaDaLetra(v: VersaoNaPauta, rotulo: string | undefined) {
  const arte = v.arte === 'pronta' ? 'a arte está pronta' : v.arte === 'falta' ? 'a arte ainda não está pronta' : 'sem arte para esta versão';
  return `${v.letra}${rotulo ? ` (${rotulo})` : ''}: ${v.montada ? 'montada' : 'falta montar'}; ${arte}`;
}

/** "falta H", "faltam A e H", "faltam N, A e H". */
const faltamEscrito = (faltam: readonly string[]) => `${faltam.length === 1 ? 'falta' : 'faltam'} ${faltam.length > 1 ? `${faltam.slice(0, -1).join(', ')} e ${faltam.at(-1)}` : faltam[0]}`;

export interface PropsDasVersoes {
  versoes: readonly VersaoNaPauta[];
  /** o que cada letra quer dizer ("hoje", "nesta sex") */
  rotulos: Partial<Record<string, string>>;
  /** o estado da edição pelas versões e as letras que faltam (só no editando) */
  estado: EstadoDaEdicao;
  faltam: readonly LetraDaVersao[];
  /** a Produção, o dia e a claquete da posição; o nome como a tela mostra (a caixinha) */
  producao: string;
  dia: string;
  claquete: string;
  nome: string;
  /** o editor da claquete ou quem monta a pauta: sem isso, só para ler */
  podeMarcar: boolean;
}

/**
 * Marcar e desmarcar a versão montada (#407), com a caixinha do desfazer: a Pauta (o toque na letra) e o card do editor
 * (o botão Entregar da versão, #504) usam o mesmo caminho. `OndeMarcar.letras` são todas as versões da claquete; o `onde`
 * vai em cada toque porque o card só o sabe depois da leitura (o hook fica antes dela).
 */
export interface OndeMarcar {
  producao: string;
  dia: string;
  claquete: string;
  nome: string;
  letras: readonly string[];
}
export function useMarcarVersao() {
  const [caixinha, setCaixinha] = useState<{ id: number; texto: ReactNode; desfazer?: () => void } | null>(null);
  const enviar = async ({ producao, dia, claquete, nome, letras }: OndeMarcar, letra: string, montada: boolean, edicao?: string): Promise<string | null> => {
    mudarNaTela(producao, letra, montada);
    try {
      const r = await marcarVersaoMontada({ producao, versao: letra, montada, dia, claquete, versoes: letras, ...(edicao ? { edicao } : {}) });
      window.dispatchEvent(new Event(VERSAO_MUDOU));
      return r.edicaoAntes;
    } catch (e) {
      mudarNaTela(producao, letra, !montada);
      setCaixinha({ id: Date.now(), texto: <>Não marcou a versão {letra} de <b className="mono">{nome}</b>: {e instanceof Error ? e.message : 'o servidor não respondeu.'}</> });
      return null;
    }
  };
  const tocar = async (v: Pick<VersaoNaPauta, 'letra' | 'montada'>, onde: OndeMarcar) => {
    const { nome } = onde;
    const montada = !v.montada;
    const edicaoAntes = await enviar(onde, v.letra, montada);
    if (edicaoAntes === null) return;
    setCaixinha({
      id: Date.now(),
      texto: (
        <>
          {montada ? 'Montada' : 'Desmarcada'} a versão {v.letra}: <b className="mono">{nome}</b>
        </>
      ),
      desfazer: () => {
        setCaixinha(null);
        void enviar(onde, v.letra, v.montada, edicaoAntes);
      },
    });
  };
  const desfazivel: Desfazivel | null = caixinha && { id: caixinha.id, texto: caixinha.texto, desfazer: caixinha.desfazer ?? (() => setCaixinha(null)), fechar: () => setCaixinha(null) };
  return { tocar, desfazivel };
}

/** As versões da claquete, cada uma com a edição e a arte; quem pode marca com um toque na letra (#407). */
export function VersoesDaClaquete({ versoes, rotulos, estado, faltam, producao, dia, claquete, nome, podeMarcar }: PropsDasVersoes) {
  const { tocar, desfazivel } = useMarcarVersao();
  const onde: OndeMarcar = { producao, dia, claquete, nome, letras: versoes.map((v) => v.letra) };
  return (
    <div className="versoes-da-claquete" role="group" aria-label={`As versões de ${nome}`} data-estado={estado}>
      {versoes.map((v) => {
        const dica = dicaDaLetra(v, rotulos[v.letra]);
        const conteudo = (
          <>
            {v.arte && <BolinhaDeEstado estado={v.arte === 'pronta' ? 'ok' : 'falta'} />}
            <span className="versao-letra">{v.letra}</span>
          </>
        );
        return podeMarcar ? (
          <button key={v.letra} type="button" className="versao-da-claquete" data-montada={v.montada} data-arte={v.arte ?? 'sem-ligacao'} aria-pressed={v.montada} aria-label={`${dica}. ${v.montada ? 'Desmarcar' : 'Marcar como montada'}`} title={dica} onClick={() => void tocar(v, onde)}>
            {conteudo}
          </button>
        ) : (
          <span key={v.letra} className="versao-da-claquete" data-montada={v.montada} data-arte={v.arte ?? 'sem-ligacao'} role="img" aria-label={dica} title={dica}>
            {conteudo}
          </span>
        );
      })}
      {estado === 'editando' && faltam.length > 0 && <span className="versoes-falta">editando · {faltamEscrito(faltam)}</span>}
      {podeMarcar && <CaixinhaDoDesfazer caixinha={desfazivel} />}
    </div>
  );
}
