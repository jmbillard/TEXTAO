import { useEffect, useRef, useState } from 'react';
import { BotaoQueSeExpande } from './pecas';
import './cadeadoDoTexto.css';

/**
 * O cadeado da revisão (#188): no canto da folha, antes do Coluna | Página e do Marcações | Original, só o ícone (#240), na
 * altura deles (#279); o estado (travado ou
 * destravado) abre ao lado no hover e no foco. Troca com um clique. Abrir levanta o arco e o gira para fora; fechar o traz de volta e encaixa. `chacoalhar` muda a cada
 * tentativa de digitar com o texto travado: o cadeado balança, para mostrar onde se destrava. Com o movimento
 * reduzido, a troca é seca.
 */
export function CadeadoDoTexto({ aberto, mudar, chacoalhar = 0 }: { aberto: boolean; mudar: () => void; chacoalhar?: number }) {
  const botao = useRef<HTMLButtonElement>(null);
  // a animação de fechar só existe depois da primeira troca: ao abrir o roteiro, o cadeado já está fechado, parado
  const [mexeu, setMexeu] = useState(false);
  useEffect(() => {
    const b = botao.current;
    if (!chacoalhar || !b) return;
    b.classList.remove('chacoalha');
    void b.offsetWidth; // recomeça a animação a cada tentativa
    b.classList.add('chacoalha');
  }, [chacoalhar]);
  // #240: só o ícone; o estado abre ao lado no hover e no foco (a `BotaoQueSeExpande`)
  return (
    <BotaoQueSeExpande
      className={`cadeado-do-texto ${aberto ? 'aberto' : ''} ${mexeu ? 'mexeu' : ''}`}
      texto={aberto ? 'Texto destravado' : 'Texto travado'}
      title={aberto ? 'Travar o texto de novo' : 'Destravar o texto para editar'}
      onClick={() => {
        setMexeu(true);
        mudar();
      }}
      botao={{
        ref: botao,
        'aria-pressed': aberto,
        'data-tentativas': chacoalhar || undefined,
        onPointerDown: (e) => {
          // o clique não tira a seleção nem o cursor do texto
          e.preventDefault();
          e.stopPropagation();
        },
        onAnimationEnd: (e) => e.animationName === 'cadeado-chacoalha' && e.currentTarget.classList.remove('chacoalha'),
      } as React.ButtonHTMLAttributes<HTMLButtonElement> & { ref: React.Ref<HTMLButtonElement> }}
      icone={
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path className="arco" d="M6.5 11V7.5a4 4 0 0 1 8 0V11" />
          <rect className="caixa" x="3.5" y="11" width="14" height="10" rx="2" />
          <path className="buraco" d="M10.5 15.2v1.8" />
        </svg>
      }
    />
  );
}
