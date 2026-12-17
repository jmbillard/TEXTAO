import { pode as poder, temConector } from '../dados/armazenamento';
import { Icone } from './icones';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { AbaDaLista, Marca } from './pecas';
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
  const manutencao = poder('manutencao');
  const duplicadas = useDuplicadas(manutencao, true, busca);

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
        <h1>Duplicadas</h1>
        <p className="sub">As atrações estão na Configuração › Atrações{temConector('teable') ? '; as keys e os apelidos das pessoas ficam no Teable' : ''}.</p>
        {!manutencao && <p className="cad-falha">As Duplicadas são de quem tem a manutenção.</p>}
        <div className="cad-grade">
          <section className="lista-cad" aria-label="Duplicadas">
            <div className="lista-topo">
              <div className="abas-cad" role="tablist" aria-label="Duplicadas">
                {manutencao && <AbaDaLista nome="Duplicadas" icone={<Icone nome="duplicar" tam={18} />} aba={{ ativa: true, total: duplicadas.lista?.pendentes ?? 0, abrir: () => {} }} classe="aba-dup" />}
              </div>
              <BuscaDaTela valor={busca} mudar={setBusca} ativa rotulo="Buscar nas Duplicadas" dica="Buscar claquete" />
            </div>
            {manutencao && <ListaDeDuplicadas {...duplicadas} busca={busca} celular={celular} />}
          </section>
          {manutencao && <PainelDasDuplicadas registro={duplicadas.registro} recente={duplicadas.recente} reabrir={duplicadas.reabrir} celular={celular} soOlhar={duplicadas.lista?.ligado ? duplicadas.lista.soOlhar : null} mudarModo={duplicadas.mudarModo} depoisDeRecriar={duplicadas.depoisDeApagar} />}
        </div>
      </main>
    </div>
  );
}
