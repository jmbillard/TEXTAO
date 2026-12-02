import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import './balaoAoPassar.css';

/**
 * O balão que abre ao passar o mouse ou ao tocar (o dos avisos ⚑ da Pauta, #401: a mesma peça para a origem da arte do
 * acervo). O mouse em cima abre e, saindo, fecha; o toque (ou o Enter no botão) fixa o balão, e o segundo toque fecha;
 * o clique fora, o Esc e a rolagem também fecham. O balão fica por cima de tudo (preso à tela, embaixo do botão), para a
 * área que rola não o cortar.
 * @param botao o que vai dentro do botão
 * @param rotulo o `aria-label` do botão
 * @param balao o que o balão diz
 * @param classeDoBotao a classe a mais do botão; `classeDoBalao`, a do balão (a variação de quem usa)
 */
export function BalaoAoPassar({ botao, rotulo, balao, className = '', classeDoBotao = '', classeDoBalao = '' }: { botao: ReactNode; rotulo: string; balao: ReactNode; className?: string; classeDoBotao?: string; classeDoBalao?: string }) {
  const [aberto, setAberto] = useState(false);
  const [fixo, setFixo] = useState(false);
  const caixa = useRef<HTMLSpanElement>(null);
  const alvo = useRef<HTMLButtonElement>(null);
  const [onde, setOnde] = useState<{ top: number; left: number } | null>(null);
  useLayoutEffect(() => {
    const r = alvo.current?.getBoundingClientRect();
    setOnde(aberto && r ? { top: r.bottom + 6, left: Math.max(8, Math.min(r.left - 10, innerWidth - 268)) } : null);
  }, [aberto]);
  useEffect(() => {
    if (!aberto) return;
    const fechar = () => (setAberto(false), setFixo(false));
    const fora = (e: PointerEvent) => {
      if (!caixa.current?.contains(e.target as Node)) fechar();
    };
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && fechar();
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', tecla);
    // rolou a página ou a lista: o balão sairia do lugar
    document.addEventListener('scroll', fechar, true);
    return () => {
      document.removeEventListener('pointerdown', fora);
      document.removeEventListener('keydown', tecla);
      document.removeEventListener('scroll', fechar, true);
    };
  }, [aberto]);
  return (
    <span className={`balao-ao-passar-caixa${className ? ` ${className}` : ''}`} ref={caixa} onMouseEnter={() => setAberto(true)} onMouseLeave={() => fixo || setAberto(false)}>
      <button
        ref={alvo}
        type="button"
        className={`balao-ao-passar-botao${classeDoBotao ? ` ${classeDoBotao}` : ''}`}
        aria-expanded={aberto}
        aria-label={rotulo}
        onClick={() => {
          // o toque fixa o balão (no celular não há o passar do mouse); o segundo toque fecha
          const abrir = !(aberto && fixo);
          setAberto(abrir);
          setFixo(abrir);
        }}
      >
        {botao}
      </button>
      {aberto && onde && (
        <span className={`balao-ao-passar${classeDoBalao ? ` ${classeDoBalao}` : ''}`} role="tooltip" style={onde}>
          {balao}
        </span>
      )}
    </span>
  );
}
