/* Os comentários do roteiro aberto (#617): uma leitura só, e de novo a cada aviso ao vivo deste roteiro (e quando a
   conexão volta). A folha de escrita lê daqui os balões da margem (`ComentariosDaFolha`) e os pinos (`ComentarioNaFolha`). */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { lerComentarios, ouvirComentarios, type ComentariosLidos } from '../dados/comentarios';
import type { Comentario } from '../modelo/comentarios';

export interface ComentariosDoRoteiro {
  /** o que o servidor deu; null até a primeira resposta */
  lidos: ComentariosLidos | null;
  /** lê de novo (depois de apagar, de desfazer) */
  ler: () => void;
  /** o comentário que voltou do servidor (o novo, a resposta, o resolvido) entra no lugar do de mesmo id */
  juntar: (c: Comentario) => void;
}

/** Sem resposta do servidor, avisa: a folha sem comentário não quer dizer que não haja nenhum.
    @param existe false enquanto o servidor ainda está criando o roteiro: não há o que ler */
export function useComentariosDoRoteiro(id: string, avisar: (texto: string) => void, existe = true): ComentariosDoRoteiro {
  const [lidos, setLidos] = useState<ComentariosLidos | null>(null);
  const avisarRef = useRef(avisar);
  avisarRef.current = avisar;
  const ler = useCallback(() => {
    void lerComentarios(id).then(setLidos, () => avisarRef.current('Não deu para ler os comentários. Eles voltam quando o servidor responder.'));
  }, [id]);
  useEffect(() => {
    setLidos(null);
    if (!existe) return;
    ler();
    return ouvirComentarios((a) => {
      if (a.tipo === 'reconectou' || (a.tipo === 'comentarios' && a.id === id)) ler();
    });
  }, [id, ler, existe]);
  // sem a primeira leitura (o servidor não respondeu), o comentário que voltou vem com a leitura de novo
  const lidosAgora = useRef(lidos);
  lidosAgora.current = lidos;
  const juntar = useCallback(
    (c: Comentario) => {
      if (!lidosAgora.current) return ler();
      setLidos((l) => l && { ...l, comentarios: [...l.comentarios.filter((x) => x.id !== c.id), c] });
    },
    [ler],
  );
  return useMemo(() => ({ lidos, ler, juntar }), [lidos, ler, juntar]);
}
