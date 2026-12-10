/* A barra das artes (#520): no card das Produções, o fio fino com o feito e a conta "2/3" pequena ao lado (o que é cada
   arte no title). Com `alternar`, a barra é o botão que mostra e esconde a lista das artes ali mesmo, sem abrir o card
   (o `ArtesDoCard` na `Dobra`); a escolha não fica guardada. */
import './quadroDasProducoes.css';

export function BarraDasArtes({ feitas, total, nomes, alternar, aberta = false }: { feitas: number; total: number; /** os nomes das artes, no title */ nomes?: readonly string[]; alternar?: () => void; aberta?: boolean }) {
  const parte = total ? Math.round((Math.min(feitas, total) / total) * 100) : 0;
  const conta = `${feitas} de ${total} ${total === 1 ? 'arte feita' : 'artes feitas'}${nomes?.length ? `: ${nomes.join(', ')}` : ''}`;
  const dentro = (
    <>
      <span className="barra-das-artes-trilho" aria-hidden="true">
        <span className="barra-das-artes-feito" data-cheia={feitas >= total || undefined} style={{ width: `${parte}%` }} />
      </span>
      <span className="barra-das-artes-conta">
        {feitas}/{total}
      </span>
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
