import { useLayoutEffect, useRef } from 'react';
import { pode as poder } from '../dados/armazenamento';
import { SUAVE } from './cena';
import { Icone } from './icones';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { AbaComRabisco, Marca } from './pecas';
import { semMovimento } from './util';
import { useTelaDeCelular } from './faixa';
import { ListaDeDuplicadas, PainelDasDuplicadas, useDuplicadas } from './Duplicadas';
import { ListaDePadeiros, PainelDosPadeiros, usePadeiros } from './Padeiros';

/* O que sobrou da tela Cadastros (#220): as atrações viraram a página Atrações da Configuração, as ilhas ficam na Pauta e
   escala, e as keys e os apelidos das pessoas (redatores, editores, o e-mail e os nomes novos da pauta) só no Teable.
   Aqui ficam as Duplicadas (quem tem a manutenção) e os Padeiros (quem cuida dos cadastros), até ganharem lugar. As
   peças das atrações moram em pecasDosCadastros.tsx. */

export type AbaDaManutencao = 'duplicadas' | 'padeiros';

/** Quem vê a tela: quem tem a manutenção (as Duplicadas) ou cuida dos cadastros (os Padeiros). */
export const manutencaoDosCadastros = () => poder('manutencao') || poder('cadastros');
/** A aba que abre pelo menu: as Duplicadas, para quem tem a manutenção; senão, os Padeiros. */
export const abaDaManutencao = (): AbaDaManutencao => (poder('manutencao') ? 'duplicadas' : 'padeiros');

interface Props {
  aba: AbaDaManutencao;
  mudarAba: (aba: AbaDaManutencao) => void;
  avisar: (t: string) => void;
  /** a barra do topo do app (#209): o logo, os caminhos, a lupa e o perfil */
  topo?: React.ReactNode;
}

export function Cadastros({ aba: pedida, mudarAba, topo }: Props) {
  const [busca, setBusca] = useBuscaDaTela();
  const celular = useTelaDeCelular();
  const manutencao = poder('manutencao');
  const cuida = poder('cadastros');
  // a aba pedida, se a pessoa a vê; senão, a outra
  const aba: AbaDaManutencao = pedida === 'duplicadas' ? (manutencao ? 'duplicadas' : 'padeiros') : cuida ? 'padeiros' : 'duplicadas';
  const duplicadas = useDuplicadas(manutencao, aba === 'duplicadas', busca);
  const padeiros = usePadeiros(cuida);
  const listaEl = useRef<HTMLElement>(null);
  // a troca de aba (#171): a lista nova sobe de leve, como as outras listas que chegam
  const antes = useRef(aba);
  useLayoutEffect(() => {
    if (antes.current === aba) return;
    antes.current = aba;
    const el = listaEl.current;
    if (!el || typeof el.animate !== 'function') return;
    const partes = [...el.children].filter((c) => !c.classList.contains('lista-topo')) as HTMLElement[];
    const vao = partes.map((c) => c.animate(semMovimento() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: SUAVE }));
    return () => vao.forEach((x) => x.cancel());
  }, [aba]);
  const trocar = (a: AbaDaManutencao) => (setBusca(''), mudarAba(a));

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
        <h1>Duplicadas e Padeiros</h1>
        <p className="sub">As atrações estão na Configuração › Atrações; as keys e os apelidos das pessoas ficam no Teable.</p>
        {!manutencao && !cuida && <p className="cad-falha">As Duplicadas são de quem tem a manutenção, e os Padeiros de quem cuida dos cadastros.</p>}
        <div className="cad-grade">
          <section ref={listaEl} className="lista-cad" aria-label={aba === 'duplicadas' ? 'Duplicadas' : 'Padeiros'}>
            <div className="lista-topo">
              <div className="abas-cad" role="tablist" aria-label="Duplicadas e Padeiros">
                {manutencao && <AbaComRabisco nome="Duplicadas" icone={<Icone nome="duplicar" tam={18} />} aba={{ ativa: aba === 'duplicadas', total: duplicadas.lista?.pendentes ?? 0, abrir: () => trocar('duplicadas') }} classe="aba-dup" />}
                {cuida && <AbaComRabisco nome="Padeiros" icone={<Icone nome="chave" tam={18} />} aba={{ ativa: aba === 'padeiros', total: padeiros.pendentes, abrir: () => trocar('padeiros') }} classe="aba-pad" />}
              </div>
              <BuscaDaTela valor={busca} mudar={setBusca} ativa rotulo="Buscar nas Duplicadas e nos Padeiros" dica={aba === 'padeiros' ? 'Buscar usuário, sigla ou designer' : 'Buscar claquete'} />
            </div>
            {aba === 'duplicadas' && manutencao && <ListaDeDuplicadas {...duplicadas} busca={busca} celular={celular} />}
            {aba === 'padeiros' && cuida && <ListaDePadeiros {...padeiros} busca={busca} />}
          </section>
          {aba === 'padeiros' && cuida ? (
            <PainelDosPadeiros lista={padeiros.lista} />
          ) : (
            manutencao && <PainelDasDuplicadas registro={duplicadas.registro} recente={duplicadas.recente} reabrir={duplicadas.reabrir} celular={celular} soOlhar={duplicadas.lista?.ligado ? duplicadas.lista.soOlhar : null} mudarModo={duplicadas.mudarModo} depoisDeRecriar={duplicadas.depoisDeApagar} />
          )}
        </div>
      </main>
    </div>
  );
}
