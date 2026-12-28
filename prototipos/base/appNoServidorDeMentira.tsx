/* O app inteiro no servidor de mentira: cada cena traz o endereço e as respostas da API, gravadas de uma instância com
   dados inventados. O protótipo monta só o `AppDeMentira` e liga `"appInteiro": true` no manifesto, para as telas sob
   demanda entrarem no pacote. */
import { responderCom, type PessoaNaSala, type Respostas } from './servidorDeMentira';
import { useEffect, useMemo, type ReactNode } from 'react';
import { App } from '../../src/App';
import { Dica } from '../../src/ui/Dica';
import { guardarOLugarDaBarra } from '../../src/ui/larguraDaBarra';

export type { PessoaNaSala, Respostas };

guardarOLugarDaBarra();

const irAoEndereco = (hash: string) => {
  try {
    history.replaceState(null, '', hash);
  } catch {
    // dentro do iframe da moldura, o endereço só muda pelo hash
    location.hash = hash;
  }
};

/** O app na cena: o endereço, as respostas e, em volta, o `embrulho` do protótipo (um contexto). Outra cena monta de novo. */
export function AppDeMentira({ hash, dados, naSala, embrulho = (app) => app }: { hash: string; dados: Respostas; naSala?: PessoaNaSala[]; embrulho?: (app: ReactNode) => ReactNode }) {
  useMemo(() => {
    responderCom(dados, naSala);
    irAoEndereco(hash);
  }, [hash, dados, naSala]);
  // o scrollTo dos navegadores novos devolve uma promessa, que não pode virar a limpeza do efeito
  useEffect(() => void scrollTo(0, 0), [hash, dados]);
  return (
    <>
      {embrulho(<App key={hash} />)}
      <Dica />
    </>
  );
}
