import { useEffect, useState } from 'react';
import { lerCadastroDosFilmes } from '../dados/armazenamento';

/* O ano do filme ligado ao card (#522), lido do cadastro dos filmes, o mesmo que a agenda de filmes usa. Uma leitura só
   para todos os cards, feita quando o primeiro card de filme pede; se falhar, o card fica sem o ano (só o título) e a
   próxima visita tenta de novo. */

let anos: Map<string, number | null> | null = null;
let lendo: Promise<void> | null = null;

function ler(): Promise<void> {
  lendo ??= lerCadastroDosFilmes().then(
    (filmes) => {
      anos = new Map(filmes.map((f) => [f.id, f.ano ?? null]));
    },
    () => {
      lendo = null;
    },
  );
  return lendo;
}

/** O ano do filme `id` no cadastro; null sem o id, antes da leitura ou sem o ano no cadastro. */
export function useAnoDoFilme(id: string | undefined): number | null {
  const [, refazer] = useState(0);
  useEffect(() => {
    if (!id || anos) return;
    let vivo = true;
    void ler().then(() => vivo && refazer((n) => n + 1));
    return () => {
      vivo = false;
    };
  }, [id]);
  return (id && anos?.get(id)) || null;
}
