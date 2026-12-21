import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useFecharFora } from './BalaoDeEscolha';
import { umEnterPorDecisao } from './ConfirmarApagar';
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

/**
 * O seletor de uma falta das Pendências (#597, #598, #600), o mesmo em todas as abas: o `ValorDoSeletor` sem contorno (o
 * valor, ou o convite) e, por cima, o balão que `children` desenha com o `aberto` e o `fechar`. Fecha no clique fora; o
 * Enter preso no botão não abre o seletor seguinte.
 * @param valor o que o botão mostra (o palpite, nas Atrações); vazio, o `convite`
 * @param foco o botão é para onde o foco vai depois de gravar (o `data-foco`)
 * @param children recebe também a `ancora`, o retângulo do botão guardado no clique que abriu (o balão que flutua preso
 *   a ele, como o do redator); null fechado
 */
export function SeletorDaFalta({ campo, rotulo, valor = '', convite, ocupado = false, foco = false, children }: { campo: string; rotulo: string; valor?: string; convite: string; ocupado?: boolean; foco?: boolean; children: (aberto: boolean, fechar: () => void, ancora: DOMRect | null) => ReactNode }) {
  const [ancora, setAncora] = useState<DOMRect | null>(null);
  const aberto = !!ancora;
  const fechar = () => setAncora(null);
  const caixa = useRef<HTMLDivElement>(null);
  useFecharFora(caixa, aberto, fechar);
  const alternar = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAncora((a) => (a ? null : r));
  };
  return (
    <div className="cu-pessoa-lugar pd-seletor" data-campo={campo} ref={caixa} onKeyDown={umEnterPorDecisao}>
      <ValorDoSeletor valor={valor} convite={convite} aberto={aberto} alternar={alternar} contorno={false} esperando={ocupado} rotulo={rotulo} foco={foco} />
      {children(aberto, fechar, ancora)}
    </div>
  );
}
