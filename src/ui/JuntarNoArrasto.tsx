import { useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from 'react';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { Icone } from './icones';
import { SEGURAR, type Sinal } from './miraDoArrasto';
import { BolinhaDeEstado } from './pecas';
import './juntarNoArrasto.css';

/** Quem arrasta muda o sinal por aqui: só esta peça redesenha, e não o quadro. */
export type MudarOSinal = (s: Sinal | null) => void;

/**
 * O sinal do Juntar no arrasto das Produções (#608): o contorno no card de baixo, a etiqueta com o nome do card no ar (que
 * encolhe para ela) e, embaixo do nome, a conta dos 2 s ou o aviso da outra praça. A etiqueta fica fora do card de baixo: sob
 * ele no mouse, em cima dele no dedo. Quando mostrar é da mira (`miraDoArrasto.ts`), pelo `ref`.
 * @param card o card no ar
 */
export function JuntarNoArrasto({ card, ref, inicial = null }: { card: CardDaProducao; ref?: Ref<MudarOSinal>; inicial?: Sinal | null }) {
  const [sinal, setSinal] = useState(inicial);
  useImperativeHandle(ref, () => setSinal, []);
  /** o último sinal: a etiqueta some do lugar onde estava */
  const ultimo = useRef(sinal);
  if (sinal) ultimo.current = sinal;
  const s = ultimo.current;
  const r = s?.alvo.getBoundingClientRect();
  const anel = useRef<SVGCircleElement>(null);
  // cada conta recomeça o anel de onde ela está
  useLayoutEffect(() => anel.current?.getAnimations?.().forEach((a) => (a.currentTime = sinal?.contou ?? 0)), [sinal?.conta, sinal?.contou]);
  // tudo fica montado enquanto o card está no ar, e o atributo mostra: entrar ou sair da página no meio do arrasto faz o
  // navegador recalcular o quadro inteiro (uns 50 ms com 137 cards)
  return (
    <>
      <span className="juntar-alvo" aria-hidden="true" hidden={!sinal || sinal.outraPraca} style={r && { left: r.left, top: r.top, width: r.width, height: r.height }} />
      <span className="juntar-no-ar" data-visivel={sinal ? '' : undefined} data-toque={s?.toque || undefined} style={s && r ? { left: s.ponteiro.x, top: s.toque ? r.top - 8 : r.bottom + 8 } : undefined}>
        <span className="juntar-etiqueta">
          <BolinhaDeEstado estado={card.etapa} />
          {card.claquete}
        </span>
        <span className="juntar-pilula" role="status" hidden={!sinal || sinal.outraPraca}>
          <svg className="juntar-anel" viewBox="0 0 20 20" aria-hidden="true">
            <circle className="juntar-anel-fundo" cx="10" cy="10" r="8" />
            <circle ref={anel} className="juntar-anel-conta" cx="10" cy="10" r="8" pathLength="100" style={{ '--conta': `${SEGURAR}ms` } as CSSProperties} />
          </svg>
          Segure para juntar
        </span>
        <span className="juntar-pilula" data-aviso="" role="status" hidden={!sinal?.aviso}>
          <Icone nome="atencao" tam={14} traco={2} />
          Só junta cards da mesma praça.
        </span>
      </span>
    </>
  );
}
