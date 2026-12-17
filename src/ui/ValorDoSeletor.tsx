import type { MouseEvent, ReactNode } from 'react';
import { Icone } from './icones';

/**
 * O botão que mostra o valor de um campo e abre o seletor dele, o do card aberto (a atração, o filme), o mesmo no Pedido
 * avulso e nas Pendências. Sem valor, o `convite` em itálico. Quem não muda vê o valor sem a seta e não abre.
 * @param contorno com a borda do card aberto (`pa-valor`); sem ela, o valor solto na linha (as Pendências)
 * @param trocou o valor acabou de mudar: o texto entra animado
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
}) {
  const classes = ['cu-valor', contorno && 'pa-valor', classe, !valor && 'vazio', trocou && 'trocou'].filter(Boolean).join(' ');
  return (
    <button type="button" className={classes} aria-label={rotulo} aria-labelledby={rotuloPor} title={titulo} aria-expanded={aberto} disabled={!muda || esperando} onClick={alternar}>
      <span>{valor || convite}</span>
      {muda && <Icone nome="baixo" tam={12} traco={2} />}
    </button>
  );
}
