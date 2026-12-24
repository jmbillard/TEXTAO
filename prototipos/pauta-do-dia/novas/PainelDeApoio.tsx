/* O painel de apoio do dia, ao lado dos turnos: os designers e, para quem não escala, o que está sem editor. Não é um turno:
   é a caixa de rótulo pequeno do "Para escalar" e da coluna do Montar a pauta (`.coluna-caixa`). */
import { Children, type ReactNode } from 'react';
import { pecaNova } from '../../base/PecaNova';
import './painelDeApoio.css';

/** O que vai dentro da caixa: linhas soltas ou um card por item, como na coluna do Montar a pauta. */
export type FormaDoPainel = 'linhas' | 'cards';

export const PainelDeApoio = pecaNova('painel de apoio', function PainelDeApoio({ rotulo, n, conta, forma, children }: { rotulo: string; n: number; conta: string; forma: FormaDoPainel; children: ReactNode }) {
  return (
    <section className={`coluna-caixa pr-painel pr-painel-${forma}`} aria-label={rotulo}>
      <h3 className="coluna-rotulo pr-painel-rotulo">
        {rotulo}
        <span className="coluna-n" aria-label={conta}>
          <span className="algarismos">{n}</span>
        </span>
      </h3>
      <ul className="pr-painel-itens">{Children.map(children, (c) => <li>{c}</li>)}</ul>
    </section>
  );
});
