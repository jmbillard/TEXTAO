import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icone } from './icones';
import './confirmarApagar.css';

/**
 * A confirmação do apagar que o Enter não dispara (#594): abre no lugar, sem caixa própria, com a frase do que sai e do
 * que fica. O foco abre no Cancelar; o botão de apagar aceita o clique e, pelo teclado, só o Shift + Enter nele (o Enter e
 * o Espaço não fazem nada). O Esc cancela. Com `visto`, pede antes a marca de que a pessoa viu o que vai
 * embora (`risco`, a lista das artes entregues).
 */
export function ConfirmarApagar({ rotulo, children, risco, visto, apagar, cancelar, className = '' }: { rotulo: string; children: ReactNode; risco?: ReactNode; visto?: string; apagar: () => void; cancelar: () => void; className?: string }) {
  const [viu, setViu] = useState(false);
  const liberado = !visto || viu;
  const voltar = useRef<HTMLButtonElement>(null);
  useEffect(() => voltar.current?.focus({ preventScroll: true }), []);
  const tecla = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    cancelar();
  };
  const noBotao = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (e.key === 'Enter' && e.shiftKey && liberado && !e.repeat) apagar();
  };
  return (
    <div className={`confirmar-apagar ${className}`.trim()} role="group" aria-label={rotulo} onKeyDown={tecla}>
      <p className="confirmar-apagar-texto">{children}</p>
      {risco}
      {visto && (
        <label className="confirmar-apagar-visto">
          <input type="checkbox" checked={viu} onChange={(e) => setViu(e.target.checked)} />
          <span>{visto}</span>
        </label>
      )}
      <div className="confirmar-apagar-acoes">
        <button ref={voltar} type="button" className="botao" onClick={cancelar}>
          Cancelar
        </button>
        <button type="button" className="botao confirmar-apagar-perigo" disabled={!liberado} onKeyDown={noBotao} onKeyUp={(e) => e.key === ' ' && e.preventDefault()} onClick={apagar}>
          <Icone nome="lixo" tam={15} /> {rotulo}
        </button>
      </div>
    </div>
  );
}
