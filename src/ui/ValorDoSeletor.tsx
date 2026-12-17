import { useState, type MouseEvent, type ReactNode } from 'react';
import { Icone } from './icones';

/**
 * O botão que mostra o valor de um campo e abre o seletor dele, o do card aberto (a atração, o filme), o mesmo no Pedido
 * avulso e nas Pendências. Sem valor, o `convite` em itálico. Quem não muda vê o valor sem a seta e não abre.
 * @param contorno com a borda do card aberto (`pa-valor`); sem ela, o valor solto na linha (as Pendências)
 * @param trocou o valor acabou de mudar: o texto entra animado
 * @param foco o botão é para onde o foco vai depois de um passo nas Pendências (`data-foco`)
 */
export function ValorDoSeletor({
  valor,
  convite,
  aberto,
  alternar,
  muda = true,
  esperando = false,
  contorno = true,
  trocou = false,
  classe = '',
  rotulo,
  rotuloPor,
  titulo,
  foco = false,
}: {
  valor: ReactNode;
  convite: string;
  aberto: boolean;
  alternar: (e: MouseEvent<HTMLButtonElement>) => void;
  /** quem vê pode mudar (a seta, e o clique abre) */
  muda?: boolean;
  /** ainda lendo o que escolher: o botão espera, com a seta */
  esperando?: boolean;
  contorno?: boolean;
  trocou?: boolean;
  classe?: string;
  rotulo?: string;
  rotuloPor?: string;
  titulo?: string;
  foco?: boolean;
}) {
  const classes = ['cu-valor', contorno && 'pa-valor', classe, !valor && 'vazio', trocou && 'trocou'].filter(Boolean).join(' ');
  return (
    <button type="button" className={classes} aria-label={rotulo} aria-labelledby={rotuloPor} title={titulo} aria-expanded={aberto} disabled={!muda || esperando} data-foco={foco || undefined} onClick={alternar}>
      <span>{valor || convite}</span>
      {muda && <Icone nome="baixo" tam={12} traco={2} />}
    </button>
  );
}

/** O botão que abre o seletor, desenhado por quem guarda o `aberto` (o seletor da atração, a `EscolhaDeNome`). */
export type BotaoDoSeletor = (aberto: boolean, alternar: () => void) => ReactNode;

/**
 * O seletor de uma falta das Pendências (#597, #598, #600), o mesmo em todas as abas: o `ValorDoSeletor` sem contorno (o
 * valor, ou o convite) que `children` põe onde quiser, com o seletor do card aberto por cima.
 * @param valor o que o botão mostra (o palpite, nas Atrações); vazio, o `convite`
 */
export function SeletorDaFalta({ campo, rotulo, valor = '', convite, ocupado = false, foco = false, children }: { campo: string; rotulo: string; valor?: string; convite: string; ocupado?: boolean; foco?: boolean; children: (botao: BotaoDoSeletor) => ReactNode }) {
  const botao: BotaoDoSeletor = (aberto, alternar) => <ValorDoSeletor valor={valor} convite={convite} aberto={aberto} alternar={alternar} contorno={false} esperando={ocupado} rotulo={rotulo} foco={foco} />;
  return (
    <span className="cu-pessoa-lugar pd-seletor" data-campo={campo}>
      {children(botao)}
    </span>
  );
}
