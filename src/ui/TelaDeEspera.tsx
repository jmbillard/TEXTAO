import { useEffect, useRef, useState } from 'react';
import { entrarPelaRede, jaPodeVer } from '../dados/armazenamento';
import { arrumarPessoasDaDemo, entrarNaDemo, type EstadoDaDemo, type PessoaDaDemo } from '../dados/demonstracao';
import { SAIR_DO_ACESSO } from '../dados/identidade';
import { FraseAMao } from './cena';
import { BolinhaDeEstado, EtiquetaDaDemo, Marca } from './pecas';
import { tocarMusiquinha, type Vitrola } from './musicaDeEspera';
import { semMovimento } from './util';
import './telaDeEspera.css';

/* A tela de espera do Convidado sem o OK (#203): o nome dele, o aviso de que o pedido chegou ao administrador e o que
   ele vai poder ver. É um elevador: o mostrador conta os andares enquanto espera e, quando o papel (ou o OK) chega, a
   tela troca sozinha (o PROMeiro pergunta de tempo em tempo e quando a aba volta ao foco): as portas se abrem e o
   PROMeiro entra. A musiquinha de espera é original, feita no navegador (musicaDeEspera.ts), e só toca depois do
   toque no botão; a escolha fica lembrada neste navegador. O movimento reduzido tira as animações.
   Com `entrar` (#213), é a tela de quem chega direto pela rede local, sem o Cloudflare Access: o mesmo elevador, com o
   e-mail e a senha no lugar do pedido. Só o Administrador entra; as portas se abrem quando a senha confere. */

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
  nome?: string;
  email?: string;
  /** a tela de entrar da rede local (#213): sem nome nem e-mail, com o formulário */
  entrar?: boolean;
  /** a entrada da instância de demonstração (#428): a senha da demonstração e, depois dela, a escolha de uma das
      pessoas fictícias */
  demo?: EstadoDaDemo;
  /** o acesso chegou: o PROMeiro entra (depois das portas abertas) */
  aoLiberar: () => void;
}

export function TelaDeEspera({ nome = '', email = '', entrar: daRede = false, demo, aoLiberar }: Props) {
  // a entrada da demonstração é a mesma tela de entrar, com outro formulário
  const entrar = daRede || !!demo;
  const [pessoas, setPessoas] = useState<PessoaDaDemo[] | null>(demo?.passou ? demo.pessoas : null);
  const [senhaDaDemo, setSenhaDaDemo] = useState('');
  const primeiro = nome.trim().split(/\s+/)[0] || 'por aqui';
  const [login, setLogin] = useState({ email: '', senha: '' });
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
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

  /** O acesso chegou (ou a senha conferiu): as portas abrem e o PROMeiro entra. */
  const abrir = () => {
    setAbrindo(true);
    vitrola.current?.parar();
    setTimeout(() => liberar.current(), semMovimento() ? 0 : ABRIR_MS);
  };
  const enviar = async () => {
    if (enviando || !login.email.trim() || !login.senha) return;
    setEnviando(true);
    setErro('');
    try {
      await entrarPelaRede(login.email.trim(), login.senha);
      abrir();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para entrar.');
      setLogin((l) => ({ ...l, senha: '' }));
      setEnviando(false);
    }
  };

  /** A demonstração: a senha abre a lista das pessoas; a pessoa escolhida entra. */
  const passarPelaSenha = async () => {
    if (enviando || !senhaDaDemo) return;
    setEnviando(true);
    setErro('');
    try {
      setPessoas((await entrarNaDemo({ senha: senhaDaDemo })).pessoas);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para entrar.');
    }
    setSenhaDaDemo('');
    setEnviando(false);
  };
  const escolher = async (pessoa: PessoaDaDemo) => {
    if (enviando) return;
    setEnviando(true);
    setErro('');
    try {
      await entrarNaDemo({ pessoa: pessoa.email });
      abrir();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para entrar.');
      setEnviando(false);
    }
  };

  // pergunta de tempo em tempo e quando a aba volta: chegou, as portas abrem e o PROMeiro entra
  useEffect(() => {
    if (entrar) return;
    let vivo = true;
    let aberto = false;
    const perguntar = async () => {
      if (aberto || !(await jaPodeVer()) || !vivo) return;
      aberto = true;
      abrir();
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entrar]);

  return (
    <div className={`tela-espera${abrindo ? ' abrindo' : ''}${tocando ? ' tocando' : ''}${entrar ? ' entrar' : ''}${demo ? ' da-demo' : ''}${demo && pessoas && !abrindo ? ' com-pessoas' : ''}`} data-espera={demo ? 'demo' : entrar ? 'entrar' : ''}>
      <header className="espera-topo">
        <h1 className="bib-marca">
          <Marca />
        </h1>
        <EtiquetaDaDemo />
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
              <FraseAMao key={abrindo ? 'entrar' : 'oi'} texto={abrindo ? 'Pode entrar!' : demo ? (pessoas ? 'Quem você vai ser?' : 'É uma demonstração') : entrar ? 'Só o admin, aqui' : `Oi, ${primeiro}!`} className="espera-frase" />
              <h2 id="espera-oi" className="visualmente-escondido">
                {abrindo ? 'O seu acesso chegou' : demo ? 'Entrar na demonstração' : entrar ? 'Entrar pela rede local' : `Oi, ${nome}: o seu acesso está a caminho`}
              </h2>
              {abrindo ? (
                <p className="espera-texto" role="status">
                  {demo ? 'Tudo aqui é fictício.' : entrar ? 'A senha conferiu.' : 'O seu acesso chegou.'} Abrindo o PROMeiro…
                </p>
              ) : demo && pessoas ? (
                <>
                  <p className="espera-texto">Escolha uma pessoa fictícia para ver o PROMeiro com os olhos dela. Dá para trocar depois, no menu do perfil.</p>
                  <EscolhaDaPessoa pessoas={pessoas} enviando={enviando} aoEscolher={(p) => void escolher(p)} />
                  {erro && (
                    <p className="espera-erro" role="alert">
                      {erro}
                    </p>
                  )}
                </>
              ) : demo ? (
                <>
                  <p className="espera-texto">O PROMeiro organiza o trabalho da equipe de arte, do roteiro escrito à arte entregue para a edição.</p>
                  <p className="espera-texto">Aqui, os programas, as pessoas e os roteiros são inventados, e nada do que você fizer sai da demonstração.</p>
                  {demo.semSenha ? (
                    <p className="espera-erro" role="alert">
                      A demonstração está sem a senha (DEMO_SENHA no stack): ninguém entra por aqui.
                    </p>
                  ) : (
                    <form
                      className="espera-entrar"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void passarPelaSenha();
                      }}
                    >
                      <label htmlFor="entrar-senha-da-demo">Senha da demonstração</label>
                      <input id="entrar-senha-da-demo" type="password" value={senhaDaDemo} onChange={(e) => setSenhaDaDemo(e.target.value)} autoComplete="current-password" autoFocus required />
                      {erro && (
                        <p className="espera-erro" role="alert">
                          {erro}
                        </p>
                      )}
                      <button className="botao primario" disabled={enviando || !senhaDaDemo}>
                        {enviando ? 'Conferindo…' : 'Entrar'}
                      </button>
                    </form>
                  )}
                </>
              ) : entrar ? (
                <>
                  <p className="espera-texto">Pela rede local, só o administrador entra, com a senha da Configuração. Os outros abrem o PROMeiro pelo endereço de sempre, com a conta da empresa.</p>
                  <form
                    className="espera-entrar"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void enviar();
                    }}
                  >
                    <label htmlFor="entrar-email">E-mail</label>
                    <input id="entrar-email" type="email" value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} autoComplete="username" autoFocus required />
                    <label htmlFor="entrar-senha">Senha</label>
                    <input id="entrar-senha" type="password" value={login.senha} onChange={(e) => setLogin({ ...login, senha: e.target.value })} autoComplete="current-password" required />
                    {erro && (
                      <p className="espera-erro" role="alert">
                        {erro}
                      </p>
                    )}
                    <button className="botao primario" disabled={enviando || !login.email.trim() || !login.senha}>
                      {enviando ? 'Conferindo…' : 'Entrar'}
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <p className="espera-texto">Assim que você tiver acesso, vai poder ver a Fila dos roteiros, a Agenda dos cards, as Produções, os Filmes e a Pauta da edição.</p>
                  <p className="espera-pedido" role="status">
                    <BolinhaDeEstado estado="produzindo" tam="ficha" className="espera-bolinha" />O seu pedido chegou ao administrador.
                  </p>
                  <p className="espera-nota">Esta tela se abre sozinha quando o acesso chegar.</p>
                </>
              )}
            </div>
          </div>
          <div className="espera-painel">
            <button type="button" className="botao espera-musica" aria-pressed={tocando} onClick={() => tocar(!tocando)}>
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
        {!entrar && (
          <p className="espera-quem">
            Entrou como <b>{email}</b> · <a href={SAIR_DO_ACESSO}>sair</a>
          </p>
        )}
      </main>
    </div>
  );
}

/** Um cartão do seletor da demonstração: o nome, o papel e o que a pessoa faz; no começo sugerido, a frase dela. */
function CartaoDaPessoa({ pessoa, enviando, aoEscolher }: { pessoa: PessoaDaDemo; enviando: boolean; aoEscolher: (p: PessoaDaDemo) => void }) {
  return (
    <button type="button" className={`espera-pessoa${pessoa.comeco ? ' comeco' : ''}`} disabled={enviando} onClick={() => aoEscolher(pessoa)}>
      <strong>{pessoa.nome}</strong>
      <span>
        {pessoa.papel}
        {pessoa.faz ? ` · ${pessoa.faz}` : ''}
      </span>
      {pessoa.comeco && <span className="espera-pessoa-frase">{pessoa.comeco}</span>}
    </button>
  );
}

/** "Quem você vai ser?" (#576): o começo sugerido sozinho no alto e as outras pessoas embaixo, por equipe, todas à
    vista, sem rolar dentro da caixa. */
function EscolhaDaPessoa({ pessoas, enviando, aoEscolher }: { pessoas: PessoaDaDemo[]; enviando: boolean; aoEscolher: (p: PessoaDaDemo) => void }) {
  const { comeco, equipes } = arrumarPessoasDaDemo(pessoas);
  return (
    <div className="espera-escolha">
      {comeco && (
        <section className="espera-comeco" aria-labelledby="espera-comeco-titulo">
          <h3 id="espera-comeco-titulo" className="espera-grupo-titulo">
            Para começar
          </h3>
          <CartaoDaPessoa pessoa={comeco} enviando={enviando} aoEscolher={aoEscolher} />
        </section>
      )}
      <div className="espera-equipes">
        {equipes.map((e) => (
          <section key={e.nome} className="espera-equipe">
            {e.nome && <h3 className="espera-grupo-titulo">{e.nome}</h3>}
            <ul className="espera-pessoas" aria-label={e.nome || 'As pessoas da demonstração'}>
              {e.pessoas.map((p) => (
                <li key={p.email}>
                  <CartaoDaPessoa pessoa={p} enviando={enviando} aoEscolher={aoEscolher} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
