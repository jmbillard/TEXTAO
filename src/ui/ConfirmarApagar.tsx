import { useContext, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { temBalaoPorCima } from './BalaoDeEscolha';
import { Icone, type NomeIcone } from './icones';
import { DentroDaJanela } from './JanelaDoDialogo';
import './confirmarApagar.css';

/**
 * Um Enter vale por uma decisão: a tecla presa não repete. Vale na confirmação e no botão que a abre (a lixeira), para o
 * Enter que abriu não fechar nem confirmar, e o que apagou não abrir a confirmação seguinte.
 */
export function umEnterPorDecisao(e: KeyboardEvent) {
  if (e.key === 'Enter' && e.repeat) e.preventDefault();
}

/** As confirmações abertas, a última por cima: com o foco em lugar nenhum, o teclado é dela. */
const abertas: symbol[] = [];

/** O nome e o ícone de uma tecla, na dica da confirmação (#608). */
const Tecla = ({ icone, children }: { icone: NomeIcone; children: string }) => (
  <kbd className="confirmacao-tecla">
    <Icone nome={icone} tam={15} traco={1.8} />
    {children}
  </kbd>
);

/**
 * O Shift + Enter com o foco em qualquer lugar da janela (ou da confirmação que abre no lugar), e também quando o clique num
 * texto tirou o foco de tudo (#608, decisão do usuário, 23/12/2026). Com o botão desligado, não faz nada. No texto de várias
 * linhas, ele quebra a linha, como sempre; no campo de uma linha, o que foi escrito grava antes de a ação valer. Com outra
 * janela por cima desta, é dela.
 */
function useShiftEnter(raiz: RefObject<HTMLElement | null>, confirmar: () => void) {
  const agora = useRef(confirmar);
  agora.current = confirmar;
  useEffect(() => {
    const esta = Symbol('confirmação');
    abertas.push(esta);
    const tecla = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Enter' || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const area = raiz.current?.closest('.janela-dialogo') ?? raiz.current;
      const foco = document.activeElement;
      const semFoco = !foco || foco === document.body;
      if (!area || !(semFoco ? abertas.at(-1) === esta : area.contains(foco))) return;
      const janelaDeCima = [...document.querySelectorAll('[aria-modal="true"]')].at(-1);
      if (semFoco && janelaDeCima && !janelaDeCima.contains(area)) return;
      if (foco instanceof HTMLTextAreaElement || (foco instanceof HTMLElement && foco.isContentEditable)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (foco instanceof HTMLInputElement) foco.blur();
      setTimeout(() => agora.current(), 0);
    };
    window.addEventListener('keydown', tecla, true);
    return () => {
      abertas.splice(abertas.indexOf(esta), 1);
      window.removeEventListener('keydown', tecla, true);
    };
  }, [raiz]);
}

/**
 * A base das confirmações no lugar (#594, #495): abre onde foi pedida, sem caixa própria; o foco abre no Cancelar e o Esc
 * cancela. O botão da ação (`acao`, o conteúdo dele; `perigo`, no vermelho) aceita o clique; pelo teclado, só o
 * Shift + Enter, com o foco em qualquer lugar da janela (no botão, o Enter e o Espaço não fazem nada), e a dica diz isso com
 * o ícone de cada tecla (`noTeclado`: "apaga", "junta"). Com `liberado` falso, o botão fica apagado. O conteúdo vem antes
 * da fileira dos botões.
 */
export function ConfirmacaoNoLugar({ rotulo, acao, noTeclado, perigo = false, liberado = true, confirmar, cancelar, className = '', children }: { rotulo: string; acao: ReactNode; noTeclado: string; perigo?: boolean; liberado?: boolean; confirmar: () => void; cancelar: () => void; className?: string; children: ReactNode }) {
  const naJanela = useContext(DentroDaJanela);
  const raiz = useRef<HTMLDivElement>(null);
  const voltar = useRef<HTMLButtonElement>(null);
  const dica = useId();
  useEffect(() => voltar.current?.focus({ preventScroll: true }), []);
  useShiftEnter(raiz, () => liberado && confirmar());
  const tecla = (e: KeyboardEvent) => {
    umEnterPorDecisao(e);
    if (e.key !== 'Escape') return;
    e.preventDefault();
    // com um balão aberto por cima, o Esc é do balão
    if (temBalaoPorCima(raiz.current)) return;
    e.stopPropagation();
    cancelar();
  };
  return (
    <div ref={raiz} className={`confirmacao-no-lugar ${className}`.trim()} role="group" aria-label={rotulo} onKeyDown={tecla}>
      {children}
      <div className="confirmacao-acoes">
        <button ref={voltar} type="button" className={naJanela ? 'botao-texto' : 'botao quebra'} onClick={cancelar}>
          Cancelar
        </button>
        <button type="button" className={`botao quebra ${perigo ? 'perigo' : 'primario'}`} disabled={!liberado} aria-describedby={dica} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && e.preventDefault()} onKeyUp={(e) => e.key === ' ' && e.preventDefault()} onClick={confirmar}>
          {acao}
        </button>
        <span id={dica} className="confirmacao-dica">
          <Tecla icone="tecla-shift">Shift</Tecla> + <Tecla icone="tecla-enter">Enter</Tecla> {noTeclado}.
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
