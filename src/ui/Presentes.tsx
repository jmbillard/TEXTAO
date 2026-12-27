import { useLayoutEffect, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { corDe, iniciais, primeiroNome } from '../dados/cores';
import { bolinhasQueCabem, PESSOAS_NA_FILA, quemAparece } from '../modelo/bolinhasQueCabem';
import { TextoDaBolinha } from './TextoDaBolinha';

/** De onde sai o espaço das bolinhas: a medida, em px, e o aviso de quando medir de novo (devolve como parar). As duas
    recebem o elemento das bolinhas, já com uma dentro. */
export interface LugarDasBolinhas {
  espaco: (bolinhas: HTMLElement) => number;
  observar: (bolinhas: HTMLElement, medir: () => void) => () => void;
}

/** O lugar de sempre: a caixa das bolinhas tem a largura de todas e encolhe com a linha (estilos.css, `.na-fila`). */
const NA_LINHA: LugarDasBolinhas = {
  espaco: (bolinhas) => bolinhas.getBoundingClientRect().width,
  observar: (bolinhas, medir) => {
    const ro = new ResizeObserver(medir);
    ro.observe(bolinhas);
    return () => ro.disconnect();
  },
};

/** Ao lado de uma frase que fica (os nomes de quem está vendo, no celular): a linha menos a frase. A caixa das bolinhas
    só tem a largura das que aparecem, e a sobra vai para depois da frase. Sem lugar nem para uma bolinha e a frase, a
    frase desce, e a linha é toda das bolinhas. */
export const AO_LADO_DA_FRASE: LugarDasBolinhas = {
  espaco: (bolinhas) => {
    const fila = bolinhas.parentElement!;
    const linha = fila.parentElement!;
    const frase = fila.nextElementSibling!;
    const toda = linha.getBoundingClientRect().width;
    const resto = toda - frase.getBoundingClientRect().width - parseFloat(getComputedStyle(linha).columnGap);
    return resto < bolinhas.firstElementChild!.getBoundingClientRect().width ? toda : resto;
  },
  observar: (bolinhas, medir) => {
    const fila = bolinhas.parentElement!;
    const ro = new ResizeObserver(medir);
    ro.observe(fila.parentElement!);
    ro.observe(fila.nextElementSibling!);
    return () => ro.disconnect();
  },
};

/** O tanto que uma bolinha entra na outra (o `margin-left` da `.presente`). */
const ENTRA = 1;

/** Quantas bolinhas cabem, inteiras, no lugar. A medida não depende de quantas aparecem agora: a mesma largura dá sempre
    o mesmo número, e a troca não oscila. */
function useBolinhas({ espaco, observar }: LugarDasBolinhas) {
  const [cabem, setCabem] = useState(PESSOAS_NA_FILA + 1);
  const [bolinhas, setBolinhas] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!bolinhas || typeof ResizeObserver === 'undefined') return;
    const contar = () => {
      const largura = bolinhas.firstElementChild ? parseFloat(getComputedStyle(bolinhas.firstElementChild).width) : 0;
      // fora da tela (`display: none`), não há o que medir
      return largura ? bolinhasQueCabem({ espaco: espaco(bolinhas), largura, passo: largura - ENTRA }) : PESSOAS_NA_FILA + 1;
    };
    setCabem(contar());
    // antes de pintar, para nada sair do lugar nem por um quadro
    return observar(bolinhas, () => flushSync(() => setCabem(contar())));
  }, [bolinhas, espaco, observar]);
  return [cabem, setBolinhas] as const;
}

/** Quem mais está aqui: as bolinhas com as iniciais, na cor de cada um. Aparecem as que cabem inteiras, até 5, e o resto
    vai no "+N"; os nomes de todos ficam na dica. Com `texto`, a frase ao lado, que sai antes de quebrar a linha. */
export function Presentes({ pessoas, texto, dica = 'Também nesta prévia', lugar = NA_LINHA }: { pessoas: readonly { nome: string; email: string }[]; texto?: boolean; /** o que vem antes dos nomes */ dica?: string; lugar?: LugarDasBolinhas }) {
  const [cabem, medirBolinhas] = useBolinhas(lugar);
  if (!pessoas.length) return null;
  const { visiveis, resto } = quemAparece(pessoas, cabem);
  const nomes = `${dica}: ${pessoas.map((c) => c.nome).join(', ')}`;
  return (
    <span className="na-fila" role="group" title={nomes} aria-label={nomes} style={{ '--bolinhas': visiveis.length + (resto ? 1 : 0), '--todas': Math.min(pessoas.length, PESSOAS_NA_FILA + 1) } as CSSProperties}>
      <span className="na-fila-bolinhas" ref={medirBolinhas}>
        {visiveis.map((c) => (
          <span key={c.email} className="presente" style={{ background: corDe(c.email) }}>
            <TextoDaBolinha texto={iniciais(c.nome)} />
          </span>
        ))}
        {resto > 0 && <span className="presente mais"><TextoDaBolinha texto={`+${resto}`} /></span>}
      </span>
      {texto && <span className="na-fila-texto">{pessoas.length === 1 ? `${primeiroNome(pessoas[0].nome)} também está aqui` : `mais ${pessoas.length} aqui`}</span>}
    </span>
  );
}
