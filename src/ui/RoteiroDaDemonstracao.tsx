import { useId, useState, useSyncExternalStore } from 'react';
import { meuEmail } from '../dados/armazenamento';
import { demonstracao, ehDemonstracao, fecharRoteiroDaDemonstracao, ouvirORoteiroDaDemonstracao, passosDoRoteiroDaDemonstracao, roteiroDaDemonstracaoFechado, TITULO_DO_ROTEIRO_DA_DEMONSTRACAO, trocarParaPessoaDaDemo } from '../dados/demonstracao';
import { Dobra } from './ArtesQueRecolhem';
import { Icone } from './icones';
import { CartaoDaPessoa } from './PessoasDaDemo';
import './roteiroDaDemonstracao.css';

const useRoteiroFechado = () => useSyncExternalStore(ouvirORoteiroDaDemonstracao, roteiroDaDemonstracaoFechado);

/** O roteiro da demonstração (#578), embaixo da barra do topo, em toda tela: os passos do fluxo, do roteiro escrito ao
    recomeçar, cada um com a pessoa num botão que troca para ela e abre a tela do passo (a troca da etiqueta, #577). O
    passo da pessoa de agora fica no fundo tingido, e o clique nele só leva à tela. Fechado, ele fecha a vaga, e o
    `AbrirORoteiroDaDemonstracao`, ao lado da etiqueta, reabre. Fora da demonstração, não desenha nada.
    @param atual o e-mail da pessoa de agora (o do /api/eu, por padrão)  @param trocar a troca (a do servidor, por
    padrão) */
export function RoteiroDaDemonstracao({ atual = meuEmail(), trocar = trocarParaPessoaDaDemo }: { atual?: string; trocar?: (pessoa: string, tela: string) => Promise<void> }) {
  const fechado = useRoteiroFechado();
  const [trocando, setTrocando] = useState(false);
  const titulo = useId();
  const passos = passosDoRoteiroDaDemonstracao(demonstracao()?.pessoas ?? []);
  if (!ehDemonstracao() || !passos.length) return null;
  return (
    <section className="roteiro-da-demonstracao" aria-labelledby={titulo} data-fechado={fechado || undefined}>
      <Dobra dobrada={fechado}>
        <div className="roteiro-da-demonstracao-dentro">
          <div className="roteiro-da-demonstracao-cabeca">
            <h2 id={titulo} className="espera-grupo-titulo">
              {TITULO_DO_ROTEIRO_DA_DEMONSTRACAO}
            </h2>
            <button type="button" className="botao-texto roteiro-da-demonstracao-fechar" onClick={() => fecharRoteiroDaDemonstracao(true)}>
              Fechar
            </button>
          </div>
          <ol className="roteiro-da-demonstracao-passos">
            {passos.map((passo, i) => {
              const agora = passo.pessoa.email === atual;
              return (
                <li key={passo.pessoa.email}>
                  <CartaoDaPessoa
                    pessoa={passo.pessoa}
                    numero={i + 1}
                    faz={passo.faz}
                    atual={atual}
                    desligada={trocando}
                    rotulo={agora ? `${passo.pessoa.nome} (você agora): ${passo.faz}` : `Trocar para ${passo.pessoa.nome}: ${passo.faz}`}
                    escolher={() => {
                      if (agora) {
                        location.hash = passo.tela;
                        return;
                      }
                      setTrocando(true);
                      trocar(passo.pessoa.email, passo.tela).catch(() => setTrocando(false));
                    }}
                  />
                </li>
              );
            })}
          </ol>
        </div>
      </Dobra>
    </section>
  );
}

/** O botão que reabre o roteiro da demonstração (#578), ao lado da etiqueta "demonstração": só aparece com o roteiro
    fechado. No celular, só o ícone. */
export function AbrirORoteiroDaDemonstracao() {
  const fechado = useRoteiroFechado();
  if (!ehDemonstracao() || !fechado || !passosDoRoteiroDaDemonstracao(demonstracao()?.pessoas ?? []).length) return null;
  return (
    <button type="button" className="botao-texto abrir-o-roteiro" aria-label="Abrir o roteiro da demonstração" title="Abrir o roteiro da demonstração" onClick={() => fecharRoteiroDaDemonstracao(false)}>
      <Icone nome="lista" />
      <span className="abrir-o-roteiro-nome">roteiro</span>
    </button>
  );
}
