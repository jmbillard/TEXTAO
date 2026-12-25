/* O painel de apoio da coluna da edição: para quem não escala, as claquetes sem editor. Não é um turno: é a caixa de
   rótulo pequeno do "Para escalar" e da coluna do Montar a pauta (`.coluna-caixa`), com um cartão por item. */
import { Children, type ReactNode } from 'react';
import { pecaNova } from '../../base/PecaNova';
import './painelDeApoio.css';

export const PainelDeApoio = pecaNova('painel de apoio', function PainelDeApoio({ rotulo, n, conta, children }: { rotulo: string; n: number; conta: string; children: ReactNode }) {
  return (
    <section className="coluna-caixa pr-painel" aria-label={rotulo}>
      <h4 className="coluna-rotulo pr-painel-rotulo">
        {rotulo}
        <span className="coluna-n" aria-label={conta}>
          <span className="algarismos">{n}</span>
        </span>
      </h4>
      <ul className="pr-painel-itens">{Children.map(children, (c) => <li>{c}</li>)}</ul>
    </section>
  );
});
