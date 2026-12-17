import { pode as poder, temConector } from '../dados/armazenamento';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { Marca } from './pecas';
import { useTelaDeCelular } from './faixa';
import { ListaDeDuplicadas, PainelDasDuplicadas, useDuplicadas } from './Duplicadas';

/* O que sobrou da tela Cadastros (#220): as atrações viraram a página Atrações da Configuração, as ilhas ficam na Pauta e
   escala, e as keys e os apelidos das pessoas (redatores, editores, o e-mail e os nomes novos da pauta) só no Teable.
   Aqui ficam as Duplicadas (quem tem a manutenção), até o #604. Os Padeiros saíram para a página da Configuração (#603).
   As peças das atrações moram em pecasDosCadastros.tsx. */

interface Props {
  avisar: (t: string) => void;
  /** a barra do topo do app (#209): o logo, os caminhos, a lupa e o perfil */
  topo?: React.ReactNode;
}

export function Cadastros({ topo }: Props) {
  const [busca, setBusca] = useBuscaDaTela();
  const celular = useTelaDeCelular();
  const duplicadas = useDuplicadas(poder('manutencao'), true, busca);

  return (
    <div className="pagina cadastros">
      {topo ?? (
        <header className="cad-topo">
          <span />
          <Marca />
          <span />
        </header>
      )}
      <main className="cad">
        <h1>
          Duplicadas{!!duplicadas.lista?.pendentes && <> <small className="cad-n">{duplicadas.lista.pendentes}</small></>}
        </h1>
        <p className="sub">As atrações estão na Configuração › Atrações{temConector('teable') ? '; as keys e os apelidos das pessoas ficam no Teable' : ''}.</p>
        <div className="cad-grade">
          <section className="lista-cad" aria-label="Duplicadas">
            <div className="lista-topo">
              <BuscaDaTela valor={busca} mudar={setBusca} ativa rotulo="Buscar nas Duplicadas" dica="Buscar claquete" />
            </div>
            <ListaDeDuplicadas {...duplicadas} busca={busca} celular={celular} />
          </section>
          <PainelDasDuplicadas registro={duplicadas.registro} recente={duplicadas.recente} reabrir={duplicadas.reabrir} celular={celular} soOlhar={duplicadas.lista?.ligado ? duplicadas.lista.soOlhar : null} mudarModo={duplicadas.mudarModo} depoisDeRecriar={duplicadas.depoisDeApagar} />
        </div>
      </main>
    </div>
  );
}
