import { useEffect, useRef, useState } from 'react';
import { jaPodeVer } from '../dados/armazenamento';
import { SAIR_DO_ACESSO } from '../dados/identidade';
import { FraseAMao } from './cena';
import { BolinhaDeEstado, Marca } from './pecas';
import { tocarMusiquinha, type Vitrola } from './musicaDeEspera';
import { semMovimento } from './util';
import './telaDeEspera.css';

/* A tela de espera do Convidado sem o OK (#203): o nome dele, o aviso de que o pedido chegou ao administrador e o que
   ele vai poder ver. É um elevador: o mostrador conta os andares enquanto espera e, quando o papel (ou o OK) chega, a
   tela troca sozinha (o PROMeiro pergunta de tempo em tempo e quando a aba volta ao foco): as portas se abrem e o
   PROMeiro entra. A musiquinha de espera é original, feita no navegador (musicaDeEspera.ts), e só toca depois do
   toque no botão; a escolha fica lembrada neste navegador. O movimento reduzido tira as animações. */

const CHAVE_DA_MUSICA = 'promeiro.espera.musica';
/** De quanto em quanto tempo a tela pergunta se o acesso chegou. */
const PERGUNTA_MS = 15_000;
/** Quanto as portas levam para abrir antes de o PROMeiro entrar. */
const ABRIR_MS = 1400;

const lembrada = () => {
  try {
    return localStorage.getItem(CHAVE_DA_MUSICA) === '1';
  } catch {
    return false;
  }
};
const lembrar = (sim: boolean) => {
  try {
    localStorage.setItem(CHAVE_DA_MUSICA, sim ? '1' : '0');
  } catch {
    /* sem armazenamento local, vale só nesta visita */
  }
};

interface Props {
  nome: string;
  email: string;
  /** o acesso chegou: o PROMeiro entra (depois das portas abertas) */
  aoLiberar: () => void;
}

export function TelaDeEspera({ nome, email, aoLiberar }: Props) {
  const primeiro = nome.trim().split(/\s+/)[0] || 'por aqui';
  const [tocando, setTocando] = useState(false);
  const [abrindo, setAbrindo] = useState(false);
  const [andar, setAndar] = useState(1);
  const vitrola = useRef<Vitrola | null>(null);
  const liberar = useRef(aoLiberar);
  liberar.current = aoLiberar;

  const tocar = (sim: boolean) => {
    vitrola.current?.parar();
    vitrola.current = sim ? tocarMusiquinha() : null;
    setTocando(sim && !!vitrola.current);
    lembrar(sim);
  };

  // a escolha lembrada: o navegador só toca depois de um gesto, então ela começa no primeiro toque na tela
  useEffect(() => {
    if (!lembrada()) return;
    const comecar = () => {
      if (!vitrola.current) tocar(true);
    };
    window.addEventListener('pointerdown', comecar, { once: true });
    window.addEventListener('keydown', comecar, { once: true });
    return () => {
      window.removeEventListener('pointerdown', comecar);
      window.removeEventListener('keydown', comecar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => vitrola.current?.parar(), []);

  // o mostrador do elevador: um andar a cada poucos segundos, e volta ao térreo
  useEffect(() => {
    if (semMovimento()) return;
    const t = setInterval(() => setAndar((a) => (a % 9) + 1), 2600);
    return () => clearInterval(t);
  }, []);

  // pergunta de tempo em tempo e quando a aba volta: chegou, as portas abrem e o PROMeiro entra
  useEffect(() => {
    let vivo = true;
    let aberto = false;
    const perguntar = async () => {
      if (aberto || !(await jaPodeVer()) || !vivo) return;
      aberto = true;
      setAbrindo(true);
      vitrola.current?.parar();
      setTimeout(() => liberar.current(), semMovimento() ? 0 : ABRIR_MS);
    };
    const t = setInterval(() => void perguntar(), PERGUNTA_MS);
    const aoVoltar = () => document.visibilityState === 'visible' && void perguntar();
    document.addEventListener('visibilitychange', aoVoltar);
    window.addEventListener('focus', aoVoltar);
    return () => {
      vivo = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', aoVoltar);
      window.removeEventListener('focus', aoVoltar);
    };
  }, []);

  return (
    <div className={`tela-espera${abrindo ? ' abrindo' : ''}${tocando ? ' tocando' : ''}`} data-espera>
      <header className="espera-topo">
        <h1 className="bib-marca">
          <Marca />
        </h1>
      </header>
      <main className="espera-palco">
        <section className="espera-elevador" aria-labelledby="espera-oi">
          <div className="espera-mostrador" aria-hidden="true">
            <span className="espera-seta">▲</span>
            <span className="espera-andar" key={andar}>
              {andar}
            </span>
          </div>
          <div className="espera-cabine">
            <div className="espera-portas" aria-hidden="true">
              <span className="espera-porta esq" />
              <span className="espera-porta dir" />
            </div>
            <div className="espera-conteudo">
              <FraseAMao key={abrindo ? 'entrar' : 'oi'} texto={abrindo ? 'Pode entrar!' : `Oi, ${primeiro}!`} className="espera-frase" />
              <h2 id="espera-oi" className="visualmente-escondido">
                {abrindo ? 'O seu acesso chegou' : `Oi, ${nome}: o seu acesso está a caminho`}
              </h2>
              {abrindo ? (
                <p className="espera-texto" role="status">
                  O seu acesso chegou. Abrindo o PROMeiro…
                </p>
              ) : (
                <>
                  <p className="espera-texto">Assim que você tiver acesso, vai poder ver a fila dos roteiros, a agenda No Trello, as Produções, os Filmes e a Pauta da edição.</p>
                  <p className="espera-pedido" role="status">
                    <BolinhaDeEstado estado="produzindo" tam="ficha" className="espera-bolinha" />O seu pedido chegou ao administrador.
                  </p>
                  <p className="espera-nota">Esta tela se abre sozinha quando o acesso chegar.</p>
                </>
              )}
            </div>
          </div>
          <div className="espera-painel">
            <button type="button" className="espera-musica" aria-pressed={tocando} onClick={() => tocar(!tocando)}>
              <span className="espera-notas" aria-hidden="true">
                <i>♪</i>
                <i>♫</i>
                <i>♪</i>
              </span>
              <span className="espera-musica-rotulo">♪ musiquinha de espera</span>
              <span className="espera-musica-estado">{tocando ? 'pausar' : 'tocar'}</span>
            </button>
          </div>
        </section>
        <p className="espera-quem">
          Entrou como <b>{email}</b> · <a href={SAIR_DO_ACESSO}>sair</a>
        </p>
      </main>
    </div>
  );
}
