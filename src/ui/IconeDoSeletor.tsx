import { useState, type ReactNode } from 'react';
import { umEnterPorDecisao } from './ConfirmarApagar';

/**
 * O ícone de um seletor (#232): o caminho do topo, a página da coluna da Configuração e a aba com o rabisco. Quando a
 * opção passa a ser a escolhida, o ícone dá o mesmo pulinho (sobe, gira de leve e volta) em todas; a que já nasce
 * escolhida (o menu que abre, a tela que chega) fica parada, e com o movimento reduzido também. Uma peça só, para todo
 * seletor com ícone.
 */
export function IconeDoSeletor({ escolhido, children }: { escolhido: boolean; children: ReactNode }) {
  const [antes, setAntes] = useState(escolhido);
  const [pula, setPula] = useState(false);
  if (antes !== escolhido) {
    setAntes(escolhido);
    setPula(escolhido);
  }
  return (
    <span className="icone-do-seletor" data-escolhido={escolhido || undefined} data-pula={pula || undefined} aria-hidden="true">
      {children}
    </span>
  );
}

/** Uma opção do `SeletorComIcones`: o nome (no aria-label sempre; à vista só na escolhida), o ícone e a dica do title. */
export interface OpcaoDoSeletor<T extends string> {
  id: T;
  nome: string;
  icone: ReactNode;
  /** o title (sem ela, o nome) */
  dica?: string;
}

/**
 * O seletor com ícones (a regra do CLAUDE.md): o segmento em que a opção que não está escolhida mostra só o ícone, com o
 * nome no title e no aria-label, e a escolhida mostra o ícone e o nome, que entra esmaecendo. O ícone é o
 * `IconeDoSeletor`. Uma peça só: o Texto · Colunas · Folha da escrita (#231) e a visão e o layout das Produções (#223).
 * As variações (#521, a Dock das Produções): `laranja`, os botões soltos no tom da --ultra, sem o trilho (a ordem pela data no
 * menu ⋮ da coluna do quadro); `soIcone`, a escolhida também só com o ícone
 * (a faixa do celular em pé, a exceção aprovada, e a Dock recolhida); `dePe`, uma opção embaixo da outra; `cheio`, o
 * seletor na largura de quem o contém, com a escolhida esticando até a borda e as outras só no ícone (o Tema no menu do
 * perfil, onde tudo vai de ponta a ponta).
 * @param dado o nome do atributo data- que leva o id de cada opção (padrão: data-opcao)
 */
export function SeletorComIcones<T extends string>({ opcoes, escolhida, escolher, rotulo, className = '', dado = 'opcao', laranja = false, soIcone = false, dePe = false, cheio = false, desligado = false, enterAplica = false }: { opcoes: readonly OpcaoDoSeletor<T>[]; escolhida: T; escolher: (id: T) => void; rotulo: string; className?: string; dado?: string; laranja?: boolean; soIcone?: boolean; dePe?: boolean; cheio?: boolean; desligado?: boolean; /** onde a escolha grava no servidor: a seta só move o foco, e Enter ou Espaço aplicam */ enterAplica?: boolean }) {
  const classes = [laranja ? 'laranja' : 'segmento', 'seletor-com-icones', soIcone && 'so-icone', dePe && 'de-pe', cheio && 'cheio', className].filter(Boolean).join(' ');
  return (
    <div
      className={classes}
      role="radiogroup"
      aria-label={rotulo}
      // P29 (teste de uso, 19/12/2026): as setas andam entre as opções, como num grupo de rádio
      onKeyDown={(e) => {
        // um Enter segurado não repete a gravação
        if (enterAplica) umEnterPorDecisao(e);
        const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!passo || e.altKey || e.ctrlKey || e.metaKey) return;
        const radios = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
        const i = enterAplica ? radios.indexOf(document.activeElement as HTMLButtonElement) : opcoes.findIndex((o) => o.id === escolhida);
        const prox = opcoes[(i + passo + opcoes.length) % opcoes.length];
        if (!prox) return;
        e.preventDefault();
        if (!enterAplica) escolher(prox.id);
        radios[opcoes.indexOf(prox)]?.focus();
      }}
    >
      {opcoes.map((o) => (
        <button key={o.id} type="button" role="radio" {...{ [`data-${dado}`]: o.id }} aria-checked={escolhida === o.id} aria-label={o.nome} title={o.dica ?? o.nome} disabled={desligado} onClick={() => escolher(o.id)}>
          <IconeDoSeletor escolhido={escolhida === o.id}>{o.icone}</IconeDoSeletor>
          {!soIcone && <span className="seletor-com-icones-nome">{o.nome}</span>}
        </button>
      ))}
    </div>
  );
}
