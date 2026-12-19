/* A interface do app do PROMeiro (o app-electron): o PROMeiro da web inteiro (src/main.tsx), com as peças do protótipo
   do editor de 19/12 por cima da folha de escrita real (prototipos/dock-do-editor). As peças mexem na folha pelos
   controles que ela já tem, como no protótipo; os dados são os do servidor, pelas rotas de sempre.
   Entram só as que não guardam nada por conta própria: a Dock, a barra da seleção, o buscar e substituir, as teclas da
   folha, o expandir a folha e os atalhos do rodapé. */
import '../../src/main';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { useElemento } from './pagina';
import { DockDoEditor } from './novas/DockDoEditor';
import { BarraDaSelecao } from './novas/BarraDaSelecao';
import { BuscarNaFolha } from './novas/BuscarNaFolha';
import { TeclasDaFolha } from './novas/TeclasDaFolha';
import { ExpandirAFolha } from './novas/ExpandirAFolha';
import { AtalhosDoRodape } from './novas/AtalhosDoRodape';

/** Os avisos das peças (o evento pr-avisar), na pílula do `.aviso` do app. */
function Avisos() {
  const [aviso, setAviso] = useState<{ n: number; t: string } | null>(null);
  useEffect(() => {
    const ouvir = (e: Event) => {
      const n = Date.now();
      setAviso({ n, t: (e as CustomEvent<string>).detail });
      setTimeout(() => setAviso((a) => (a?.n === n ? null : a)), 2800);
    };
    addEventListener('pr-avisar', ouvir);
    return () => removeEventListener('pr-avisar', ouvir);
  }, []);
  return aviso ? (
    <div className="avisos" role="status">
      <div key={aviso.n} className="aviso">
        {aviso.t}
      </div>
    </div>
  ) : null;
}

const avisar = (texto: string) => dispatchEvent(new CustomEvent('pr-avisar', { detail: texto }));

function PecasDoEditor() {
  const main = useElemento<HTMLElement>('main.escrita');
  const artigo = useElemento<HTMLElement>('main.escrita > article.folha-escrita');
  const atalhos = useElemento<HTMLElement>('.rodape-da-escrita .atalhos-da-escrita');
  // o comentário preso na folha guarda no servidor um tipo de âncora que ele ainda não aceita: fica fora por enquanto
  const semPino = () => avisar('O comentário preso na folha ainda não chegou ao app. Selecione um trecho para comentar.');
  return (
    <>
      {main && createPortal(<DockDoEditor main={main} arranjo="cada" pinando={false} alternarPino={semPino} />, main)}
      {artigo && createPortal(<ExpandirAFolha artigo={artigo} />, artigo)}
      {artigo && createPortal(<BarraDaSelecao artigo={artigo} />, document.body)}
      {artigo && createPortal(<BuscarNaFolha artigo={artigo} />, document.body)}
      {artigo && createPortal(<TeclasDaFolha artigo={artigo} />, document.body)}
      {atalhos && createPortal(<AtalhosDoRodape />, atalhos)}
      <Avisos />
    </>
  );
}

const lugar = document.createElement('div');
lugar.id = 'pecas-do-app';
document.body.appendChild(lugar);
createRoot(lugar).render(<PecasDoEditor />);
