import { useEffect, useRef, useState } from 'react';
import { descartarRoteiro } from '../dados/armazenamento';
import { useDesfazerAdiado, type Desfazivel } from './desfazer';

/* O descartar do Roteiro escrito no PROMeiro (#231), com o desfazer adiado de sempre (`useDesfazerAdiado`): o roteiro
   some na hora da lista, a `CaixinhaDoDesfazer` oferece voltar atrás e só no fim do prazo (ou no ×, ou em outra ação)
   o pedido vai ao servidor, que confere quem pode. Mora no App: o descartar da folha volta para a lista e a caixinha
   continua lá. O apagado fica fora da lista até o fim da sessão (uma leitura a caminho não o traz de volta); o que o
   servidor recusa volta, com o aviso. Fechar a página conclui na hora (o pedido vai com keepalive). */

/** O roteiro a descartar: o nome que a caixinha diz; `apagar`, o do administrador (o de outra pessoa ou o enviado);
    `emBranco`, o que some sozinho ao sair (o servidor só apaga se não houver texto nenhum). */
export interface ParaDescartar {
  id: string;
  nome: string;
  /** o `nome` é a claquete (vai na mono) */
  ehClaquete?: boolean;
  apagar?: boolean;
  emBranco?: boolean;
}

export interface DescarteDosRoteiros {
  /** Os que estão fora da lista: esperando o desfazer ou já apagados. */
  fora: ReadonlySet<string>;
  descartar: (r: ParaDescartar) => void;
  caixinha: Desfazivel | null;
}

export function useDescarteDosRoteiros({ avisar, descartar = descartarRoteiro }: { avisar: (texto: string) => void; descartar?: typeof descartarRoteiro }): DescarteDosRoteiros {
  const adiado = useDesfazerAdiado();
  const [apagados, setApagados] = useState<ReadonlySet<string>>(() => new Set());
  const pedir = (r: ParaDescartar) => {
    const texto = r.emBranco ? (
      'O roteiro em branco foi descartado.'
    ) : (
      <>
        <b className={r.ehClaquete ? 'mono' : undefined}>{r.nome || 'O roteiro'}</b> {r.apagar ? 'apagado' : 'descartado'}.
      </>
    );
    adiado.comDesfazer(r.id, texto, () =>
      descartar(r.id, { emBranco: !!r.emBranco }).then(
        () => setApagados((a) => new Set(a).add(r.id)),
        // o em branco que o servidor achou com texto (alguém escreveu nele) só fica, sem aviso
        (e: unknown) => {
          if (!r.emBranco) avisar(`Não consegui descartar ${r.nome || 'o roteiro'}: ${e instanceof Error ? e.message : 'o servidor não respondeu'}`);
        },
      ),
    );
  };
  // fechar ou recarregar a página com um descarte esperando: conclui na hora
  const concluir = useRef(adiado.concluir);
  concluir.current = adiado.concluir;
  useEffect(() => {
    const aoSair = () => concluir.current();
    window.addEventListener('pagehide', aoSair);
    return () => window.removeEventListener('pagehide', aoSair);
  }, []);
  const fora = new Set([...apagados, ...adiado.escondidos]);
  return { fora, descartar: pedir, caixinha: adiado.desfazer };
}
