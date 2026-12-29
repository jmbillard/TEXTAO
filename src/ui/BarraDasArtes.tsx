/* A barra das artes (#520): no card das Produções, o fio fino com o feito e a conta "2 de 3" pequena ao lado (#569, a
   `contaDasArtes` de toda tela; o que é cada arte no title). No card entregue, a barra cheia e sem a conta (#382). Com
   `alternar`, a barra é o botão que mostra e esconde a lista das artes ali mesmo, sem abrir o card (a `ListaDasArtes` na
   `Dobra`); a escolha não fica guardada. */
import { contaDasArtes } from '../modelo/alteracoes';
import './quadroDasProducoes.css';

export function BarraDasArtes({ feitas, total, etapa, nomes, alternar, aberta = false }: { feitas: number; total: number; /** a etapa do card: na entregue, sem a conta (#382) */ etapa?: string; /** os nomes das artes, no title */ nomes?: readonly string[]; alternar?: () => void; aberta?: boolean }) {
  const curta = contaDasArtes(feitas, total, etapa);
  const parte = total ? Math.round((curta.prontas / total) * 100) : 0;
  const conta = `${contaDasArtes(feitas, total, etapa, { palavra: true }).texto}${nomes?.length ? `: ${nomes.join(', ')}` : ''}`;
  const dentro = (
    <>
      <span className="barra-das-artes-trilho" aria-hidden="true">
        <span className="barra-das-artes-feito" data-cheia={curta.prontas >= total || undefined} style={{ width: `${parte}%` }} />
      </span>
      {curta.texto && <span className="barra-das-artes-conta">{curta.texto}</span>}
    </>
  );
  if (!alternar)
    return (
      <span className="barra-das-artes" title={conta}>
        {dentro}
      </span>
    );
  return (
    <button type="button" className="barra-das-artes barra-das-artes-botao" aria-expanded={aberta} title={`${aberta ? 'Esconder' : 'Mostrar'} as artes (${conta})`} onClick={alternar}>
      {dentro}
    </button>
  );
}
