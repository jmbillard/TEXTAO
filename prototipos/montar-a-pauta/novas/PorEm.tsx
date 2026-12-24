/* O "Mover para…", o "Pôr em…" e o "Escalar na…": o ícone e a lista dos destinos da `EscolherDestino`, com o balão preso
   ao ícone e dentro da janela (o `BalaoPreso`). Cada destino é o editor e, na nota, o turno. */
import { useRef, useState } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { BalaoDeEscolha } from '../../../src/ui/BalaoDeEscolha';
import type { Destino } from '../../../src/ui/ColunaDaPauta';
import { Icone } from '../../../src/ui/icones';
import { BalaoPreso } from './PecasDaPauta';

const LARGURA = 300;
const ACABOU_DE_FECHAR_MS = 350;

export const PorEm = pecaNova('pôr em', function PorEm({ titulo, nota, destinos, escolher, className = 'mover-menu' }: { titulo: string; /** embaixo do título do balão: a data da claquete */ nota?: string; destinos: readonly Destino[]; escolher: (valor: string) => void; className?: string }) {
  const [aberto, setAberto] = useState(false);
  const fechouEm = useRef(-ACABOU_DE_FECHAR_MS);
  const botao = useRef<HTMLButtonElement>(null);
  const fechar = () => {
    fechouEm.current = performance.now();
    setAberto(false);
  };
  const parar = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <span className={`escolha-no-balao-caixa coluna-destino ${className}`} onPointerDown={parar} onClick={parar}>
      <button ref={botao} type="button" className="escolha-no-balao vazia so-icone" aria-haspopup="dialog" aria-expanded={aberto} aria-label={titulo} title={titulo} onClick={() => performance.now() - fechouEm.current > ACABOU_DE_FECHAR_MS && setAberto(true)}>
        <Icone nome="mover" tam={17} traco={1.8} />
      </button>
      {aberto && botao.current && (
        <BalaoPreso botao={botao.current} margem=".pr-grupo, .pr-turno" largura={LARGURA}>
          {(ancora) => (
            <BalaoDeEscolha
              className="escolha-no-balao-lista pr-por-em-lista"
              titulo={titulo}
              subtitulo={nota}
              ancora={ancora}
              opcoes={destinos.map((d) => ({ id: d.valor, nome: d.rotulo, nota: d.grupo, desligada: false }))}
              candidatos={[]}
              atuais={[]}
              emOrdem
              teclado
              busca={destinos.length > 8}
              largura={Math.min(LARGURA, window.innerWidth - 24)}
              escolher={(v) => (fechar(), escolher(v))}
              fechar={fechar}
            />
          )}
        </BalaoPreso>
      )}
    </span>
  );
});
