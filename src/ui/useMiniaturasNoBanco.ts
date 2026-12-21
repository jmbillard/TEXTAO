import { useEffect, useRef } from 'react';
import { subirMiniatura } from '../dados/armazenamento';
import { ehMiniaturaAntiga } from '../modelo/miniaturaDoArquivo';
import type { DadosDoArquivo, Meta } from '../modelo/tipos';

/* A migração das miniaturas dos Arquivos da escrita (21/12/2026): as antigas, em data URL dentro da meta, sobem ao
   banco do PROMeiro quando quem escreve abre a folha, e a meta fica com a referência. A fonte viva é a sala (o Y.Doc),
   então a troca vai pelo `mudarMeta`, como qualquer mudança da meta. Sem pressa: depois da espera, uma de cada vez, e
   uma só mudança da meta no fim. Quem só lê (sem `mudarMeta`) não migra; a que falha fica como está até a próxima
   abertura. As versões antigas ficam como estão. */

/** Quanto a migração espera depois de a folha abrir (ou de aparecer outra antiga). */
export const ESPERA_DA_MIGRACAO = 3000;

export function useMiniaturasNoBanco(arquivos: Record<string, DadosDoArquivo> | undefined, mudarMeta?: (parte: Partial<Meta>) => void) {
  const atuais = useRef(arquivos);
  atuais.current = arquivos;
  const mudar = useRef(mudarMeta);
  mudar.current = mudarMeta;
  const falharam = useRef(new Set<string>());
  const antigas = Object.entries(arquivos ?? {})
    .filter(([, d]) => ehMiniaturaAntiga(d?.miniatura))
    .map(([chave]) => chave)
    .join('\n');
  const escreve = !!mudarMeta;
  useEffect(() => {
    if (!escreve || !antigas) return;
    let parou = false;
    const espera = setTimeout(async () => {
      const subidas = new Map<string, string>();
      for (const chave of antigas.split('\n')) {
        const antiga = atuais.current?.[chave]?.miniatura;
        if (!ehMiniaturaAntiga(antiga) || falharam.current.has(antiga)) continue;
        const referencia = await subirMiniatura(antiga).catch(() => {
          falharam.current.add(antiga);
          return antiga;
        });
        if (parou) return;
        if (referencia !== antiga) subidas.set(antiga, referencia);
      }
      const agora = atuais.current;
      if (!agora || !subidas.size) return;
      const trocadas = Object.entries(agora).map(([chave, d]) => [chave, d?.miniatura && subidas.has(d.miniatura) ? { ...d, miniatura: subidas.get(d.miniatura) } : d]);
      mudar.current?.({ arquivos: Object.fromEntries(trocadas) });
    }, ESPERA_DA_MIGRACAO);
    return () => {
      parou = true;
      clearTimeout(espera);
    };
  }, [escreve, antigas]);
}
