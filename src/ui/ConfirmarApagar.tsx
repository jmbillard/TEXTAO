import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icone } from './icones';
import './confirmarApagar.css';

/**
 * Um Enter vale por uma decisão: a tecla presa não repete. Vale na confirmação e no botão que a abre (a lixeira), para o
 * Enter que abriu não fechar nem confirmar, e o que apagou não abrir a confirmação seguinte.
 */
export function umEnterPorDecisao(e: KeyboardEvent) {
  if (e.key === 'Enter' && e.repeat) e.preventDefault();
}

/**
 * A confirmação do apagar que o Enter não dispara (#594): abre no lugar, sem caixa própria, com a frase do que sai e do
 * que fica. O foco abre no Cancelar; o botão de apagar aceita o clique e, pelo teclado, só o Shift + Enter nele (o Enter e
 * o Espaço não fazem nada), e a dica diz isso. O Esc cancela. Com `visto`, pede antes a marca de que a pessoa viu o que
 * vai embora (`saem`, a lista das artes entregues).
 */
export function ConfirmarApagar({ rotulo, children, saem, visto, apagar, cancelar, className = '' }: { rotulo: string; children: ReactNode; saem?: readonly string[]; visto?: string; apagar: () => void; cancelar: () => void; className?: string }) {
  const [viu, setViu] = useState(false);
  const liberado = !visto || viu;
  const voltar = useRef<HTMLButtonElement>(null);
  const dica = useId();
  useEffect(() => voltar.current?.focus({ preventScroll: true }), []);
  const tecla = (e: KeyboardEvent) => {
    umEnterPorDecisao(e);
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
      {!!saem?.length && (
        <ul className="confirmar-apagar-saem">
          {saem.map((nome) => (
            <li key={nome}>{nome}</li>
          ))}
        </ul>
      )}
      {visto && (
        <label className="confirmar-apagar-visto">
          <input type="checkbox" checked={viu} onChange={(e) => setViu(e.target.checked)} />
          <span>{visto}</span>
        </label>
      )}
      <div className="confirmar-apagar-acoes">
        <button ref={voltar} type="button" className="botao quebra" onClick={cancelar}>
          Cancelar
        </button>
        <button type="button" className="botao quebra perigo" disabled={!liberado} aria-describedby={dica} onKeyDown={noBotao} onKeyUp={(e) => e.key === ' ' && e.preventDefault()} onClick={apagar}>
          <Icone nome="lixo" tam={15} /> {rotulo}
        </button>
        <span id={dica} className="confirmar-apagar-dica">
          No teclado, <kbd>Shift</kbd> + <kbd>Enter</kbd> apaga.
        </span>
      </div>
    </div>
  );
}
