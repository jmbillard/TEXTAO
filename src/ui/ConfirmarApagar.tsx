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
 * A base das confirmações no lugar (#594, #495): abre onde foi pedida, sem caixa própria; o foco abre no Cancelar e o Esc
 * cancela. O botão da ação (`acao`, o conteúdo dele; `perigo`, no vermelho) aceita o clique e, pelo teclado, só o
 * Shift + Enter nele (o Enter e o Espaço não fazem nada), e a dica diz isso (`noTeclado`: "apaga", "junta"; com
 * `dicaCurta`, sem o "No teclado,"). Com
 * `liberado` falso, o botão fica apagado. O conteúdo vem antes da fileira dos botões.
 */
export function ConfirmacaoNoLugar({ rotulo, acao, noTeclado, dicaCurta = false, perigo = false, liberado = true, confirmar, cancelar, className = '', children }: { rotulo: string; acao: ReactNode; noTeclado: string; dicaCurta?: boolean; perigo?: boolean; liberado?: boolean; confirmar: () => void; cancelar: () => void; className?: string; children: ReactNode }) {
  const voltar = useRef<HTMLButtonElement>(null);
  const dica = useId();
  useEffect(() => voltar.current?.focus({ preventScroll: true }), []);
  const tecla = (e: KeyboardEvent) => {
    umEnterPorDecisao(e);
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    cancelar();
  };
  const noBotao = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (e.key === 'Enter' && e.shiftKey && liberado && !e.repeat) confirmar();
  };
  return (
    <div className={`confirmacao-no-lugar ${className}`.trim()} role="group" aria-label={rotulo} onKeyDown={tecla}>
      {children}
      <div className="confirmacao-acoes">
        <button ref={voltar} type="button" className="botao quebra" onClick={cancelar}>
          Cancelar
        </button>
        <button type="button" className={`botao quebra ${perigo ? 'perigo' : 'primario'}`} disabled={!liberado} aria-describedby={dica} onKeyDown={noBotao} onKeyUp={(e) => e.key === ' ' && e.preventDefault()} onClick={confirmar}>
          {acao}
        </button>
        <span id={dica} className="confirmacao-dica">
          {!dicaCurta && 'No teclado, '}
          <kbd>Shift</kbd> + <kbd>Enter</kbd> {noTeclado}.
        </span>
      </div>
    </div>
  );
}

/**
 * A confirmação do apagar que o Enter não dispara (#594), na `ConfirmacaoNoLugar`: a frase do que sai e do que fica. Com
 * `visto`, pede antes a marca de que a pessoa viu o que vai embora (`saem`, a lista das artes entregues).
 */
export function ConfirmarApagar({ rotulo, children, saem, visto, apagar, cancelar, className = '' }: { rotulo: string; children: ReactNode; saem?: readonly string[]; visto?: string; apagar: () => void; cancelar: () => void; className?: string }) {
  const [viu, setViu] = useState(false);
  return (
    <ConfirmacaoNoLugar
      rotulo={rotulo}
      acao={
        <>
          <Icone nome="lixo" tam={15} /> {rotulo}
        </>
      }
      noTeclado="apaga"
      perigo
      liberado={!visto || viu}
      confirmar={apagar}
      cancelar={cancelar}
      className={`confirmar-apagar ${className}`.trim()}
    >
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
    </ConfirmacaoNoLugar>
  );
}
