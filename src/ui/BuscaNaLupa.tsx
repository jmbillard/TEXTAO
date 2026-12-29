import { useEffect, useRef, useState } from 'react';
import { Icone } from './icones';

/** A tecla foi num campo de texto ou num diálogo: os atalhos da tela não valem ali. */
export const emCampo = (e: KeyboardEvent) => !!(e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"]');

/**
 * A busca recolhida numa lupa (a da fila e a da Pauta, #162): "/" ou um clique abrem o campo; Esc limpa e
 * recolhe; sem texto, perder o foco recolhe. No Esc o foco fica na lupa recolhida (#628), e o Enter, o Espaço, o "/" ou
 * digitar a reabrem; o Esc seguinte passa para a tela (na fixa, o Esc sem texto).
 * @param ativa o "/" vale (a tela está à vista, sem nada por cima)
 * @param className o lugar dela na tela (o resto do desenho e do comportamento é o mesmo em todas)
 * @param focar já abre com o foco (a lista que acabou de abrir para buscar, como o acervo da ficha)
 * @param fixa fica sempre aberta, sem recolher (o diálogo que é para buscar, como a escolha do outro card, #495)
 */
export function BuscaNaLupa({ valor, mudar, ativa, dica = 'Buscar claquete, atração ou redator', rotulo = 'Buscar roteiros', className = '', focar = false, fixa = false }: { valor: string; mudar: (v: string) => void; ativa: boolean; dica?: string; rotulo?: string; className?: string; focar?: boolean; fixa?: boolean }) {
  const campo = useRef<HTMLInputElement>(null);
  const [aberta, setAberta] = useState(false);
  useEffect(() => {
    if (!ativa) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || emCampo(e)) return;
      e.preventDefault();
      campo.current?.focus();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [ativa]);
  // a dica é da lupa fechada: aberta, ela ficaria por cima da tela
  return (
    <label className={`busca lupa ${aberta || valor || fixa ? 'aberta' : ''}${className ? ` ${className}` : ''}`} title={aberta || valor || fixa ? undefined : 'Buscar (/)'}>
      <Icone nome="lupa" tam={15} traco={2} />
      <input
        ref={campo}
        type="search"
        placeholder={dica}
        aria-label={rotulo}
        aria-keyshortcuts="/"
        autoFocus={focar}
        value={valor}
        onChange={(e) => {
          setAberta(true);
          mudar(e.target.value);
        }}
        onClick={() => setAberta(true)}
        onFocus={() => setAberta(true)}
        onBlur={() => setAberta(false)}
        onKeyDown={(e) => {
          const recolhida = !aberta && !valor && !fixa;
          if (e.key === 'Escape') {
            if (recolhida || (fixa && !valor)) return;
            // o Esc da busca não fecha mais nada
            e.preventDefault();
            e.stopPropagation();
            mudar('');
            setAberta(false);
          } else if (recolhida && (e.key === 'Enter' || e.key === ' ' || e.key === '/')) {
            e.preventDefault();
            setAberta(true);
          }
        }}
      />
      {/* o × que limpa (#171): o nosso, em --tinta3, no lugar do azul do navegador */}
      {valor && (
        <button
          type="button"
          className="busca-limpar"
          aria-label="Limpar a busca"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.preventDefault();
            mudar('');
            campo.current?.focus();
          }}
        >
          <Icone nome="fechar" tam={13} traco={2} />
        </button>
      )}
    </label>
  );
}
