import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { focaveis } from './CardAberto';
import { Icone } from './icones';
import './imagemEmTelaCheia.css';

/** Uma imagem que a tela cheia mostra: o arquivo servido e o nome (o do baixar e o do leitor de tela). */
export interface ImagemParaVer {
  id: string;
  nome: string;
  caminho: string;
}

/**
 * A imagem em tela cheia, por cima de tudo (#528): as setas (da tela e do teclado) passam para as outras imagens da lista,
 * em ordem, e param na primeira e na última; o baixar e o fechar (também o Esc e o toque fora da imagem). Ao abrir, o
 * foco vem para ela e o Tab fica preso nela; ao fechar, o foco volta para a `origem` sem rolar a página de trás.
 * A imagem cabe na janela sem vazar, em pé e deitado. Some sozinha se a imagem aberta sair da lista (o comentário
 * apagado).
 * @param imagens as imagens, na ordem das setas
 * @param aberta o id da imagem que abre
 * @param origem acha, na hora de fechar, o que recebe o foco (a miniatura, que pode ter sido redesenhada); sem ela, o que
 *   tinha o foco ao abrir
 * @param dentroDe onde ela abre (a Vitrine, numa caixa); sem ela, a página inteira, que para de rolar
 */
export function ImagemEmTelaCheia({ imagens, aberta, fechar, origem, dentroDe }: { imagens: readonly ImagemParaVer[]; aberta: string; fechar: () => void; origem?: () => HTMLElement | null | undefined; dentroDe?: HTMLElement | null }) {
  const [id, setId] = useState(aberta);
  const caixa = useRef<HTMLDivElement>(null);
  const i = imagens.findIndex((x) => x.id === id);
  const imagem = imagens[i];

  useLayoutEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    caixa.current?.focus({ preventScroll: true });
    return () => {
      const alvo = origem?.() ?? antes;
      if (alvo?.isConnected) alvo.focus({ preventScroll: true });
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (dentroDe) return;
    const antes = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = antes;
    };
  }, [dentroDe]);

  useEffect(() => {
    if (!imagem) fechar();
  }, [imagem, fechar]);
  if (!imagem) return null;

  const anterior = imagens[i - 1];
  const seguinte = imagens[i + 1];
  const ir = (x: ImagemParaVer | undefined) => x && setId(x.id);

  const tecla = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented) return;
    if (e.key === 'Escape') fechar();
    else if (e.key === 'ArrowLeft') ir(anterior);
    else if (e.key === 'ArrowRight') ir(seguinte);
    else if (e.key !== 'Tab' || !prenderOTab(e.shiftKey)) return;
    // as teclas são dela: nem o card aberto nem a conversa atrás as recebem
    e.preventDefault();
    e.stopPropagation();
  };
  /** O Tab nas pontas: do último volta ao primeiro, do primeiro (ou da caixa) vai ao último; no meio, o navegador anda. */
  const prenderOTab = (voltando: boolean) => {
    const c = caixa.current;
    if (!c) return false;
    const lista = focaveis(c);
    const agora = document.activeElement;
    let alvo: HTMLElement | undefined;
    if (voltando && (agora === lista[0] || agora === c)) alvo = lista[lista.length - 1];
    else if (!voltando && agora === lista[lista.length - 1]) alvo = lista[0];
    alvo?.focus();
    return !!alvo;
  };

  return createPortal(
    <div
      ref={caixa}
      className={`imagem-tela-cheia${dentroDe ? ' na-caixa' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={imagens.length > 1 ? `${imagem.nome}, ${i + 1} de ${imagens.length}` : imagem.nome}
      tabIndex={-1}
      onKeyDown={tecla}
      onClick={(e) => {
        if (!(e.target as Element).closest('img, button, a, p')) fechar();
      }}
    >
      <div className="imagem-tela-cheia-topo">
        <p className="imagem-tela-cheia-nome">
          <span>{imagem.nome}</span>
          {imagens.length > 1 && <span className="imagem-tela-cheia-conta">{`${i + 1} de ${imagens.length}`}</span>}
        </p>
        <a className="imagem-tela-cheia-botao" href={imagem.caminho} download={imagem.nome} aria-label={`Baixar ${imagem.nome}`} title="Baixar">
          <Icone nome="baixar" tam={18} traco={1.8} />
        </a>
        <button type="button" className="imagem-tela-cheia-botao" aria-label="Fechar" title="Fechar (Esc)" onClick={fechar}>
          <Icone nome="fechar" tam={18} traco={1.8} />
        </button>
      </div>
      <div className="imagem-tela-cheia-palco">
        <img key={imagem.id} src={imagem.caminho} alt={imagem.nome} draggable={false} />
        {imagens.length > 1 && (
          <>
            <Seta lado="anterior" ir={anterior && (() => ir(anterior))} />
            <Seta lado="seguinte" ir={seguinte && (() => ir(seguinte))} />
          </>
        )}
      </div>
    </div>,
    dentroDe ?? document.body,
  );
}

/** A seta de um lado do palco; na ponta da lista, apagada (com `aria-disabled`, para o foco não cair fora da tela cheia). */
function Seta({ lado, ir }: { lado: 'anterior' | 'seguinte'; ir?: () => void }) {
  const rotulo = lado === 'anterior' ? 'Imagem anterior' : 'Imagem seguinte';
  return (
    <button type="button" className={`imagem-tela-cheia-botao imagem-tela-cheia-seta ${lado}`} aria-label={rotulo} title={rotulo} aria-disabled={!ir || undefined} onClick={ir}>
      <Icone nome={lado === 'anterior' ? 'voltar' : 'direita'} tam={22} traco={1.9} />
    </button>
  );
}
