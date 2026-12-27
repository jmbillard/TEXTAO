import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { corDe, iniciais, primeiroNome } from '../dados/cores';
import { bolinhasQueCabem, PESSOAS_NA_FILA, quemAparece } from '../modelo/bolinhasQueCabem';
import { TextoDaBolinha } from './TextoDaBolinha';

/** De onde sai o espaço das bolinhas: a medida, em px, e o aviso de quando medir de novo (devolve como parar). As duas
    recebem o elemento das bolinhas, já com uma dentro. */
export interface LugarDasBolinhas {
  espaco: (bolinhas: HTMLElement) => number;
  observar: (bolinhas: HTMLElement, medir: () => void) => () => void;
  /** a da `bolinhasQueCabem` */
  folga?: number;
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

/** A largura do texto inteiro, mesmo com o nome encurtado na tela: assim a conta não depende de quantas bolinhas aparecem. */
function larguraDaFrase(frase: Element) {
  const trecho = document.createRange();
  return [...frase.children].reduce((soma, parte) => {
    trecho.selectNodeContents(parte);
    return soma + trecho.getBoundingClientRect().width;
  }, 0);
}

/** Ao lado de uma frase que fica (os nomes de quem está vendo, no celular): a linha menos a frase. A caixa das bolinhas
    só tem a largura das que aparecem, e a sobra vai para depois da frase. As bolinhas cedem até sobrar uma; daí em diante
    quem encurta é o nome. */
export const AO_LADO_DA_FRASE: LugarDasBolinhas = {
  espaco: (bolinhas) => {
    const fila = bolinhas.parentElement!;
    const linha = fila.parentElement!;
    return linha.getBoundingClientRect().width - larguraDaFrase(fila.nextElementSibling!) - parseFloat(getComputedStyle(linha).columnGap);
  },
  observar: (bolinhas, medir) => {
    const fila = bolinhas.parentElement!;
    const ro = new ResizeObserver(medir);
    ro.observe(fila.parentElement!);
    ro.observe(fila.nextElementSibling!);
    return () => ro.disconnect();
  },
  folga: -0.5,
};

/** O tanto que uma bolinha entra na outra (o `margin-left` da `.presente`). */
const ENTRA = 1;

/** Deixa à vista as bolinhas que cabem, inteiras, no lugar. A medida não depende de quantas aparecem agora: a mesma
    largura dá sempre o mesmo número, e a troca não oscila. Mexe direto no elemento, sem passar pelo React: a troca sai
    antes de pintar, e um `flushSync` aqui adiantaria o que o resto da tela tem a desenhar, dentro do observador. */
function useBolinhas(pessoas: readonly unknown[], { espaco, observar, folga }: LugarDasBolinhas) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const bolinhas = ref.current;
    if (!bolinhas) return;
    // só mexe no que muda: esconder e mostrar de novo a mesma bolinha recomeçaria a entrada dela
    const mostrar = (cabem: number) => {
      const { visiveis, resto } = quemAparece(pessoas, cabem);
      const deGente = Math.min(pessoas.length, PESSOAS_NA_FILA);
      const haviaMais = !!bolinhas.querySelector('.mais:not([hidden])');
      ([...bolinhas.children] as HTMLElement[]).forEach((b, i) => {
        const some = i < deGente ? i >= visiveis.length : !resto || i - deGente !== visiveis.length;
        if (b.hidden === some) return;
        // o "+4" que vira "+5" troca de número no lugar, sem entrar de novo
        if (!some && i >= deGente) b.style.animation = haviaMais ? 'none' : '';
        b.hidden = some;
      });
      const fila = bolinhas.parentElement!;
      const quantas = String(visiveis.length + (resto ? 1 : 0));
      if (fila.style.getPropertyValue('--bolinhas') !== quantas) fila.style.setProperty('--bolinhas', quantas);
    };
    if (typeof ResizeObserver === 'undefined') return mostrar(PESSOAS_NA_FILA + 1);
    const medir = () => {
      // a primeira está sempre no elemento, e a largura dela vale mesmo escondida
      const largura = parseFloat(getComputedStyle(bolinhas.firstElementChild!).width);
      if (largura) mostrar(bolinhasQueCabem({ espaco: espaco(bolinhas), largura, passo: largura - ENTRA, folga }));
    };
    medir();
    return observar(bolinhas, medir);
  }, [pessoas, espaco, observar, folga]);
  return ref;
}

/** Quem mais está aqui: as bolinhas com as iniciais, na cor de cada um. Aparecem as que cabem inteiras, até 5, e o resto
    vai no "+N"; os nomes de todos ficam na dica. Com `texto`, a frase ao lado, que sai antes de quebrar a linha. */
export function Presentes({ pessoas, texto, dica = 'Também nesta prévia', lugar = NA_LINHA }: { pessoas: readonly { nome: string; email: string }[]; texto?: boolean; /** o que vem antes dos nomes */ dica?: string; lugar?: LugarDasBolinhas }) {
  const bolinhas = useBolinhas(pessoas, lugar);
  if (!pessoas.length) return null;
  const nomes = `${dica}: ${pessoas.map((c) => c.nome).join(', ')}`;
  return (
    <span className="na-fila" role="group" title={nomes} aria-label={nomes} style={{ '--todas': Math.min(pessoas.length, PESSOAS_NA_FILA + 1) } as CSSProperties}>
      <span className="na-fila-bolinhas" ref={bolinhas}>
        {pessoas.slice(0, PESSOAS_NA_FILA).map((c) => (
          <span key={c.email} className="presente" style={{ background: corDe(c.email) }}>
            <TextoDaBolinha texto={iniciais(c.nome)} />
          </span>
        ))}
        {/* um "+N" para cada tanto de bolinhas à vista (de nenhuma a todas); o `useBolinhas` mostra o da vez */}
        {Array.from({ length: Math.min(pessoas.length, PESSOAS_NA_FILA + 1) }, (_, aVista) => (
          <span key={`mais-${aVista}`} className="presente mais" hidden><TextoDaBolinha texto={`+${pessoas.length - aVista}`} /></span>
        ))}
      </span>
      {texto && <span className="na-fila-texto">{pessoas.length === 1 ? `${primeiroNome(pessoas[0].nome)} também está aqui` : `mais ${pessoas.length} aqui`}</span>}
    </span>
  );
}

/** "Mauro e mais 7 tão vendo", ao lado das bolinhas no celular: sem lugar, só o nome encurta, com reticências. */
export function QuemEstaVendo({ pessoas }: { pessoas: readonly { nome: string }[] }) {
  const [um, outro] = pessoas.map((p) => primeiroNome(p.nome));
  return (
    <span className="rubrica agora quem-esta-vendo">
      <span className="nome">{um}</span>
      {pessoas.length === 2 && <span> e </span>}
      {pessoas.length === 2 && <span className="nome">{outro}</span>}
      <span>{pessoas.length > 2 ? ` e mais ${pessoas.length - 1}` : ''} {pessoas.length === 1 ? 'tá' : 'tão'} vendo</span>
    </span>
  );
}
