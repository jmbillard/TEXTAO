import { useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Icone } from './icones';
import { Vazio } from './pecas';
import './configuracao.css';

/* O balão de escolher da Configuração: a busca, o título e as opções, preso ao botão que abriu (no corpo da página).
   Com `varios`, marca várias (a caixa de marcar); sem ele, uma. É o mesmo nas ligações do quadro e nas Pessoas (o papel
   e as praças de cada pessoa, #203). */

/** Fecha o que está aberto ao tocar fora dele ou com o Esc. */
export function useFecharFora(caixa: RefObject<HTMLElement | null>, aberto: boolean, fechar: () => void) {
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => !caixa.current?.contains(e.target as Node) && fechar();
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && fechar();
    window.addEventListener('pointerdown', fora, true);
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('pointerdown', fora, true);
      window.removeEventListener('keydown', tecla);
    };
  }, [caixa, aberto, fechar]);
}

export interface OpcaoDoBalao {
  id: string;
  nome: string;
  nota: string;
  desligada: boolean;
}

export function BalaoDeEscolha({ titulo, ancora, opcoes, candidatos, atuais, escolher, fechar, varios = false, emOrdem = false }: { titulo: string; ancora: DOMRect; opcoes: OpcaoDoBalao[]; candidatos: string[]; atuais: string[]; escolher: (id: string) => void; fechar: () => void; varios?: boolean; emOrdem?: boolean }) {
  const [busca, setBusca] = useState('');
  const caixa = useRef<HTMLDivElement>(null);
  useFecharFora(caixa, true, fechar);
  const doNome = new Set(candidatos);
  const atual = new Set(atuais);
  const termo = busca.trim().toLowerCase();
  const vistas = opcoes.filter((o) => !termo || o.nome.toLowerCase().includes(termo));
  // as opções de um campo ficam na ordem do campo (a 1ª, a 2ª…); listas e campos, pelo nome
  if (!emOrdem) vistas.sort((a, b) => Number(doNome.has(b.id)) - Number(doNome.has(a.id)) || a.nome.localeCompare(b.nome, 'pt-BR'));
  else vistas.sort((a, b) => Number(doNome.has(b.id)) - Number(doNome.has(a.id)));
  const largura = 360;
  const left = Math.max(12, Math.min(ancora.right - largura, window.innerWidth - largura - 12));
  const top = ancora.bottom + 6;
  // no corpo da página (fora da seção), na altura do botão que abriu
  return createPortal(
    <div className="cfg-escolher" ref={caixa} role="dialog" aria-label={titulo} style={{ left, top: top + window.scrollY, width: largura }}>
      <label className="cfg-escolher-busca">
        <Icone nome="lupa" tam={15} />
        <input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar" aria-label="Buscar" />
      </label>
      <div className="cfg-escolher-titulo">{titulo}</div>
      <ul>
        {vistas.map((o) => (
          <li key={o.id}>
            <button type="button" disabled={o.desligada} aria-current={(!varios && atual.has(o.id)) || undefined} aria-pressed={varios ? atual.has(o.id) : undefined} onClick={() => escolher(o.id)}>
              {varios && (
                <span className="cfg-marcar" aria-hidden>
                  {atual.has(o.id) && <Icone nome="certo" tam={12} traco={2.6} />}
                </span>
              )}
              <span className="n">{o.nome}</span>
              {o.nota && <span className="nota">{o.nota}</span>}
            </button>
          </li>
        ))}
        {!vistas.length && <Vazio como="li" pequeno className="cfg-escolher-vazio">ninguém com esse nome</Vazio>}
      </ul>
    </div>,
    document.body,
  );
}
