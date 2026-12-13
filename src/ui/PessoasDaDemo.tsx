import type { PessoaDaDemo } from '../dados/demonstracao';
import './pessoasDaDemo.css';

/** As pessoas fictícias da demonstração (#428), uma por botão, com o papel e o que ela faz: a lista da tela "Quem você
    vai ser?" e a da etiqueta "demonstração" do topo, que troca de pessoa (#577). Com `atual`, a pessoa de agora fica no
    fundo tingido. */
export function PessoasDaDemo({ pessoas, escolher, atual, desligada = false }: { pessoas: readonly PessoaDaDemo[]; escolher: (pessoa: PessoaDaDemo) => void; atual?: string; desligada?: boolean }) {
  return (
    <ul className="espera-pessoas" aria-label="As pessoas da demonstração">
      {pessoas.map((p) => (
        <li key={p.email}>
          <button type="button" className="espera-pessoa" disabled={desligada} aria-current={p.email === atual || undefined} onClick={() => escolher(p)}>
            <strong>{p.nome}</strong>
            <span>
              {p.papel}
              {p.faz ? ` · ${p.faz}` : ''}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
