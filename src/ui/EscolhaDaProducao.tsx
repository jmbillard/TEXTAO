import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { CardDaTela } from './Producoes';
import './escolhaDaProducao.css';

/**
 * A escolha de uma Produção numa lista de cards da tela (o "Juntar a [claquete]" do Pedido avulso, #211, e o card de
 * destino de juntar cards, #495): cada card como nas Produções, com o status; a escolhida, no fundo levemente tingido
 * (nada de contorno nem de faixa na borda). O clique diz qual (`escolher`); quem chama decide se o segundo clique desfaz a escolha.
 */
export function EscolhaDaProducao({ cards, escolhida, escolher, hoje, rotulo }: { cards: readonly CardDaProducao[]; escolhida: string | null; escolher: (c: CardDaProducao) => void; hoje: string; rotulo: string }) {
  return (
    <ul className="escolha-producao" role="radiogroup" aria-label={rotulo}>
      {cards.map((c) => (
        <li key={c.id} className={`escolha-producao-item${escolhida === c.id ? ' escolhida' : ''}`} role="radio" aria-checked={escolhida === c.id}>
          <CardDaTela como="div" c={c} hoje={hoje} acoes={null} abrir={() => escolher(c)} forma={{ status: true }} />
        </li>
      ))}
    </ul>
  );
}
