/* As peças da folha de escrita (Jean, 19/12/2026: "Trazer a Dock pra web"), as mesmas do app de mesa, filhas da
   `TelaDeEscrita` (#612): dentro da folha, a Decupagem em cima (os trechos na meta do roteiro, pela sala), o comentário
   preso num ponto da folha (no servidor) e o expandir; por cima dela, a barra da seleção com os favoritos, o buscar e
   substituir e as teclas da folha. Todas leem a folha aberta do `ContextoDaFolha`. */
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { BarraDaSelecao } from './BarraDaSelecao';
import { BuscarNaFolha } from './BuscarNaFolha';
import { TeclasDaFolha } from './TeclasDaFolha';
import { ExpandirAFolha } from './ExpandirAFolha';
import { ComentarioNaFolha, type PinoNaFolha } from './ComentarioNaFolha';
import { DecupagemDoZero, type ArquivoDaLista } from './DecupagemDoZero';
import { useFolha } from './folhaAberta';
import { salaAberta } from '../roteiroAberto';
import type { DadosDoArquivo, NoJSON } from '../../modelo/tipos';
import { materialDaDecupagem } from '../../modelo/arquivoAdicionado';
import { lerComentarios, ouvirComentarios } from '../../dados/comentarios';
import { fiosDosComentarios, type Quem } from '../../modelo/comentarios';

/** Os comentários presos na folha do roteiro aberto, do servidor (e de novo a cada aviso ao vivo de comentário). Sem
    resposta do servidor, avisa: a folha sem pino não quer dizer que não haja comentário. */
export function usePinos(roteiro: string | null, avisar: (t: string) => void) {
  const [pinos, setPinos] = useState<PinoNaFolha[]>([]);
  const [pessoas, setPessoas] = useState<Quem[]>([]);
  const ler = useCallback(() => {
    if (!roteiro) return;
    void lerComentarios(roteiro).then(
      (r) => {
        const presos = fiosDosComentarios(r.comentarios).filter((f) => f.ancora?.pino && !f.resolvido);
        // o pino que ainda não foi escrito (só aberto aqui) continua
        setPinos((antes) => [...presos.map((f) => ({ id: f.id, onde: f.ancora!.pino!, fio: [f, ...f.respostas] })), ...antes.filter((p) => !p.fio.length)]);
        setPessoas(r.pessoas);
      },
      () => avisar('Não deu para ler os comentários presos na folha. Eles voltam quando o servidor responder.'),
    );
  }, [roteiro, avisar]);
  useEffect(() => {
    setPinos([]);
    ler();
    return ouvirComentarios((a) => {
      if (a.tipo === 'reconectou' || (a.tipo === 'comentarios' && a.id === roteiro)) ler();
    });
  }, [roteiro, ler]);
  return { pinos, setPinos, pessoas };
}

/** O material da Decupagem: a lista de Arquivos (os da meta do roteiro, na sala, e os caminhos do texto da folha). */
function useMaterialDoRoteiro() {
  const { roteiro, editor } = useFolha();
  return useCallback((): ArquivoDaLista[] => {
    const daMeta = salaAberta(roteiro)?.meta.get('arquivos') as Record<string, DadosDoArquivo> | undefined;
    return materialDaDecupagem(editor.isDestroyed ? { type: 'doc' } : (editor.getJSON() as NoJSON), daMeta);
  }, [roteiro, editor]);
}

/** A Decupagem do zero, no começo da folha (antes do título). */
export function DecupagemNaFolha() {
  const { roteiro } = useFolha();
  const arquivos = useMaterialDoRoteiro();
  return <DecupagemDoZero key={roteiro} arquivos={arquivos} />;
}

/** No fim da folha: os comentários presos nela e o expandir, no canto. */
export function PecasNoFimDaFolha() {
  const { roteiro, avisar, artigo } = useFolha();
  const { pinos, setPinos, pessoas } = usePinos(artigo ? roteiro : null, avisar);
  const [aberto, setAberto] = useState<string | null>(null);
  return (
    <>
      {artigo && <ComentarioNaFolha pinos={pinos} mudar={setPinos} aberto={aberto} abrir={setAberto} pessoas={pessoas} />}
      <ExpandirAFolha />
    </>
  );
}

/** Por cima da folha: a barra da seleção, o buscar e as teclas. Moram no corpo da página: o modo Folha esconde o resto
    da tela da escrita, e a barra fica à vista também nele. */
export function PecasPorCimaDaFolha() {
  return createPortal(
    <>
      <BarraDaSelecao />
      <BuscarNaFolha />
      <TeclasDaFolha />
    </>,
    document.body,
  );
}
