/* PROTÓTIPO, pode apagar. Dados fictícios.
   Pergunta: como ficam os seis seletores só de texto, trocando cada um pela peça que o app já tem? Um bloco por caso,
   "Hoje" ao lado de "Como ficaria". */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import './novas/pagina';
import { CampoDaOutraHora } from './novas/OutraHora';
import { CampoTipoDeAusencia, type Tipo } from './novas/TipoDeAusencia';
import { BalaoDeEscolha, EscolhaNoBalao } from '../../src/ui/BalaoDeEscolha';
import { decisaoDaComparacao } from '../../src/ui/Comparar';
import { Icone } from '../../src/ui/icones';
import { SeletorComIcones } from '../../src/ui/IconeDoSeletor';
import { BolinhaDeEstado, Interruptor } from '../../src/ui/pecas';
import { avisoDaSubstituicao, PerguntaDaLiberacao } from '../../src/ui/PerguntaDaLiberacao';
import { PrazoDoCard } from '../../src/ui/PrazoDaProducao';
import { HOJE, card } from '../../src/ui/vitrine/dadosFicticios';

function Caso({ titulo, frase, hoje, novo, emColuna = false }: { titulo: string; frase: string; hoje: ReactNode; novo: ReactNode; emColuna?: boolean }) {
  return (
    <section data-caso>
      <h2>{titulo}</h2>
      <p>{frase}</p>
      <div data-lados={emColuna ? 'coluna' : ''}>
        <div data-lado="hoje">
          <h3>Hoje</h3>
          {hoje}
        </div>
        <div data-lado="novo">
          <h3>Como ficaria</h3>
          {novo}
        </div>
      </div>
    </section>
  );
}
const Pedaco = ({ children }: { children: ReactNode }) => <div data-moldura-do-pedaco>{children}</div>;

/* ---------- 1. a hora do prazo ---------- */

const CARD = card({ id: 'p1', claquete: 'Show da Noite 09/01 SP', prazo: '2027-01-09T15:00:00-03:00', exibe: '2027-01-12' });
/** Datas de janeiro de 2027, para o prazo do exemplo não aparecer atrasado. */
const HOJE_DO_PRAZO = '2027-01-08';

function CabecaDoCard({ children }: { children: ReactNode }) {
  return (
    <Pedaco>
      <div className="pa cu">
        <header className="cu-cabeca">
          <span className="cu-sobre">
            <BolinhaDeEstado estado="produzindo" tam="ficha" />
            <span>Produzindo</span>
          </span>
          <div className="cu-titulo-linha">
            <h2 className="cu-titulo-h cu-titulo-lendo">{CARD.claquete}</h2>
          </div>
          <p className="cu-linha">
            <span className="cu-praca">São Paulo</span>
            {children}
          </p>
        </header>
      </div>
    </Pedaco>
  );
}

function PrazoDeHoje() {
  const [prazo, setPrazo] = useState(CARD.prazo ?? null);
  return (
    <CabecaDoCard>
      <PrazoDoCard c={{ ...CARD, prazo }} hoje={HOJE_DO_PRAZO} definir={(_, p) => setPrazo(p)} convidar livre />
    </CabecaDoCard>
  );
}

const HORAS = ['12:00', '15:00', '18:00', '20:00'];
const horaCurta = (h: string) => `${Number(h.slice(0, 2))}h${h.slice(3) === '00' ? '' : h.slice(3)}`;

/** A pílula da hora: as horas de sempre na lista e, embaixo, o campo da outra hora. */
function HoraDoPrazo({ hora, escolher, texto, escrever }: { hora: string; escolher: (h: string) => void; texto: string; escrever: (t: string) => void }) {
  const [ancora, setAncora] = useState<DOMRect | null>(null);
  const horas = [...new Set([...HORAS, hora])].sort();
  const fechar = () => (setAncora(null), escrever(''));
  const usarDigitada = () => {
    if (texto) escolher(texto);
    escrever('');
  };
  return (
    <span className="escolha-no-balao-caixa">
      <button type="button" className="escolha-no-balao alvo-de-toque" aria-haspopup="dialog" aria-expanded={!!ancora} aria-label={`Hora: ${horaCurta(hora)}`} onClick={(e) => (ancora ? fechar() : setAncora(e.currentTarget.getBoundingClientRect()))}>
        <Icone nome="relogio" tam={15} traco={2} />
        <span className="escolha-no-balao-valor">{horaCurta(hora)}</span>
        <Icone nome="baixo" tam={11} />
      </button>
      {ancora && (
        <BalaoDeEscolha
          titulo="Hora"
          className="escolha-no-balao-lista com-icones"
          busca={false}
          emOrdem
          teclado
          sobe
          pelaEsquerda
          largura={220}
          ancora={ancora}
          opcoes={horas.map((h) => ({ id: h, nome: horaCurta(h), icone: 'relogio' as const, nota: '', desligada: false }))}
          candidatos={[]}
          atuais={[hora]}
          escolher={(h) => (escolher(h), fechar())}
          fechar={fechar}
          pe={
            <CampoDaOutraHora texto={texto} escrever={escrever} usar={usarDigitada} />
          }
        />
      )}
    </span>
  );
}

/** Escreve no campo de hora do app (escondido) e confirma com o Enter: a conta, e a volta da hora inválida, são as dele. */
function escreverNoCampoDoApp(campo: HTMLInputElement, texto: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(campo, texto);
  flushSync(() => void campo.dispatchEvent(new Event('input', { bubbles: true })));
  campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
}

/** O balão do prazo é o do app (dias, plantão, calendário, pé). Só as horas dele dão lugar à pílula. */
function PrazoNovo() {
  const [prazo, setPrazo] = useState(CARD.prazo ?? null);
  const [horas, setHoras] = useState<HTMLElement | null>(null);
  const [hora, setHora] = useState('15:00');
  const [texto, setTexto] = useState('');
  const meu = useRef(false);
  const pendente = useRef('');
  const escrever = useCallback((t: string) => {
    pendente.current = t;
    setTexto(t);
  }, []);
  const escolher = (h: string) => {
    const radio = horas?.querySelectorAll<HTMLButtonElement>('[role="radiogroup"] > [role="radio"]')[HORAS.indexOf(h)];
    const campo = horas?.querySelector<HTMLInputElement>('input[inputmode="numeric"]');
    if (radio) radio.click();
    else if (campo) escreverNoCampoDoApp(campo, h);
  };
  const agora = useRef(escolher);
  agora.current = escolher;
  useEffect(() => {
    const olhar = () => {
      const alvo = meu.current ? document.querySelector<HTMLElement>('.prazo-balao .prazo-horas') : null;
      setHoras(alvo);
      if (!alvo) return;
      alvo.setAttribute('data-hora-na-pilula', '');
      setHora(alvo.querySelector<HTMLInputElement>('input[inputmode="numeric"]')!.value);
    };
    const observador = new MutationObserver(() => {
      olhar();
      if (!document.querySelector('.prazo-balao')) meu.current = false;
    });
    observador.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['value', 'aria-checked'] });
    // clique fora com a hora ainda no campo: vale, como hoje (antes de o balão do prazo fechar)
    const fora = (e: PointerEvent) => {
      if (!pendente.current || (e.target as Element).closest('.cfg-escolher input')) return;
      agora.current(pendente.current);
      pendente.current = '';
    };
    window.addEventListener('pointerdown', fora, true);
    return () => {
      observador.disconnect();
      window.removeEventListener('pointerdown', fora, true);
    };
  }, []);
  return (
    <CabecaDoCard>
      <span onClickCapture={() => (meu.current = true)}>
        <PrazoDoCard c={{ ...CARD, prazo }} hoje={HOJE_DO_PRAZO} definir={(_, p) => setPrazo(p)} convidar livre />
      </span>
      {horas && createPortal(<HoraDoPrazo hora={hora} escolher={escolher} texto={texto} escrever={escrever} />, horas)}
    </CabecaDoCard>
  );
}

/* ---------- 2. a praça do pedido avulso ---------- */

const PRACAS = [
  { id: 'RJ', nome: 'Rio', icone: 'pino' as const },
  { id: 'SP', nome: 'São Paulo', icone: 'pino' as const },
];
type Classificacao = 'nova' | 'alteracao';
const CLASSIFICACOES = [
  { id: 'nova' as const, nome: 'Arte nova', icone: <Icone nome="mais" tam={15} traco={2} /> },
  { id: 'alteracao' as const, nome: 'Alteração', icone: <Icone nome="lapis" tam={15} /> },
];

function CabecaDoPedido({ praca }: { praca: ReactNode }) {
  const [classificacao, setClassificacao] = useState<Classificacao>('nova');
  const [prazo, setPrazo] = useState<string | null>(null);
  return (
    <Pedaco>
      <div className="pa cu pedido-avulso">
        <header className="cu-cabeca">
          <span className="cu-sobre">
            <BolinhaDeEstado estado="entrada" tam="ficha" />
            <span>Pedido avulso · Entrada</span>
          </span>
          <div className="cu-titulo-linha">
            <h2 className="cu-titulo-h">
              <input className="cu-titulo-campo pedido-claquete" defaultValue="FESTA NA PRAÇA 06/12" aria-label="A claquete do pedido" />
            </h2>
          </div>
          <p className="cu-linha">
            {praca}
            <span className="pedido-classificacao-lugar">
              <SeletorComIcones rotulo="Arte nova ou Alteração" dado="classificacao" opcoes={CLASSIFICACOES} escolhida={classificacao} escolher={setClassificacao} />
            </span>
            <PrazoDoCard c={card({ id: 'pedido', claquete: 'Festa na Praça 06/12', praca: 'RJ', etapa: 'entrada', designers: [], prazo, exibe: null, semCard: true })} hoje={HOJE} definir={(_, p) => setPrazo(p)} convidar livre />
          </p>
        </header>
      </div>
    </Pedaco>
  );
}

function PracaDeHoje() {
  const [praca, setPraca] = useState('RJ');
  return (
    <CabecaDoPedido
      praca={
        <span className="pedido-pracas-lugar">
          <span className="segmento cu-pracas" role="radiogroup" aria-label="A praça do pedido">
            {PRACAS.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={p.id === praca} onClick={() => setPraca(p.id)}>
                {p.nome}
              </button>
            ))}
          </span>
        </span>
      }
    />
  );
}

function PracaNova() {
  const [praca, setPraca] = useState('RJ');
  return (
    <CabecaDoPedido
      praca={
        <span className="pedido-pracas-lugar">
          <EscolhaNoBalao rotulo="A praça do pedido" titulo="Praça" valor={praca} opcoes={PRACAS} escolher={setPraca} alvoDeToque pelaEsquerda largura={200} />
        </span>
      }
    />
  );
}

/* ---------- 3. o tipo de ausência ---------- */

const TIPOS = [
  { id: 'ferias' as const, nome: 'Férias' },
  { id: 'folga' as const, nome: 'Folga' },
  { id: 'dm' as const, nome: 'DM' },
  { id: 'licenca' as const, nome: 'Licença' },
];

function Ausencia({ novo = false }: { novo?: boolean }) {
  const [tipo, setTipo] = useState<Tipo>('folga');
  const periodo = tipo === 'ferias' || tipo === 'licenca';
  const nome = TIPOS.find((t) => t.id === tipo)!.nome;
  return (
    <Pedaco>
      <div className="aus-dlg" role="dialog" aria-label="Marcar ausência">
        <div className="aus-dlg-topo">
          <h2>Marcar ausência</h2>
          <button type="button" className="botao-icone" aria-label="Fechar">
            <Icone nome="fechar" tam={15} />
          </button>
        </div>
        <form onSubmit={(e) => e.preventDefault()}>
          <label className="aus-rot">
            Quem
            <input className="aus-in" defaultValue="Clara Modelo" />
          </label>
          {novo ? (
            <div data-campo-novo>
              <CampoTipoDeAusencia valor={tipo} escolher={setTipo} />
            </div>
          ) : (
            <div className="segmento aus-tipos" role="radiogroup" aria-label="Tipo">
              {TIPOS.map((t) => (
                <button key={t.id} type="button" role="radio" aria-checked={tipo === t.id} onClick={() => setTipo(t.id)}>
                  {t.nome}
                </button>
              ))}
            </div>
          )}
          <div className="aus-datas">
            <label className="aus-rot">
              {periodo ? 'De' : 'Dia'}
              <input className="aus-in" type="date" defaultValue="2026-12-07" />
            </label>
            {periodo && (
              <label className="aus-rot">
                Até (o último dia ausente)
                <input className="aus-in" type="date" defaultValue="2026-12-11" />
              </label>
            )}
          </div>
          <label className="aus-rot">
            Observação
            <input className="aus-in" placeholder="comp, aniversário, volta dia 2…" />
          </label>
          <p className="aus-efeito" aria-live="polite">
            {periodo ? 'Cobre 5 dias, de seg 7/12 a sex 11/12: marcada uma vez, vale para todas as pautas do período.' : 'Só seg 7/12.'} Clara não está na escala no período.
          </p>
          <div className="aus-dlg-pe">
            <button type="button" className="botao">
              Cancelar
            </button>
            <button type="submit" className="botao primario">
              Marcar {tipo === 'dm' ? 'DM' : nome.toLowerCase()}
            </button>
          </div>
        </form>
      </div>
    </Pedaco>
  );
}

/* ---------- 4 e 5. o Comparar ---------- */

type Vista = 'texto' | 'original';
type Resposta = 'v2' | 'mesmo' | 'outro' | 'substituir' | 'manter';
const DA_FILA: { id: Resposta; nome: string; dica: string }[] = [
  { id: 'manter', nome: 'Manter as duas', dica: 'As duas versões ficam na fila' },
  { id: 'substituir', nome: 'Substituir a anterior', dica: 'Fica a nova, com os tipos de arte, o editor e as marcas da anterior' },
];
const DO_CARD: { id: Resposta; nome: string; dica: string }[] = [
  { id: 'v2', nome: 'Atualizar o card', dica: 'Ao mandar, o card que já existe ganha as artes novas e este roteiro' },
  { id: 'outro', nome: 'Novo card', dica: 'Ao mandar, vira um card novo' },
  { id: 'mesmo', nome: 'Ignorar', dica: 'Não manda nada: liga ao card que já existe e volta para a fila' },
];
const ANTERIOR = { letra: 'A', versao: 1 };
/** Os avisos que o app dá depois de cada decisão. */
const AVISOS: Record<Resposta, string> = {
  manter: 'As duas versões ficam na fila.',
  substituir: avisoDaSubstituicao({ herdadas: 0, cardHerdado: false }),
  v2: 'Ao mandar, o card que já existe recebe as artes novas e este roteiro.',
  outro: 'Vai como um card novo.',
  mesmo: 'Ignorado: ficou ligado ao card que já estava no Trello.',
};

/** A cabeça do Comparar, como no app. `novo` diz qual das duas peças aparece trocada. */
function CabecaDoComparar({ daFila, mesmo = false, novo }: { daFila: boolean; mesmo?: boolean; novo?: 'vista' | 'decisao' }) {
  const [vista, setVista] = useState<Vista>('texto');
  const [escolha, setEscolha] = useState<Resposta | null>(null);
  const [perguntando, setPerguntando] = useState(false);
  const [aviso, setAviso] = useState('');
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(''), 4000);
    return () => clearTimeout(t);
  }, [aviso]);
  const { opcao, rotulo } = decisaoDaComparacao({ daFila, escolha, mesmo });
  const pergunta = <PerguntaDaLiberacao anterior={ANTERIOR} responder={() => (setPerguntando(false), setAviso(AVISOS.substituir))} cancelar={() => setPerguntando(false)} />;
  const decidir = (r: Resposta) => () => (r === 'substituir' ? setPerguntando(true) : setAviso(AVISOS[r]));
  const dica = (r: Resposta) => (daFila ? DA_FILA : DO_CARD).find((o) => o.id === r)!.dica;
  const botao = (nome: string, r: Resposta) => (
    <button type="button" className="botao quebra" title={dica(r)} onClick={decidir(r)}>
      {nome}
    </button>
  );
  const principal = (nome: string, r: Resposta) => (
    <button type="button" className="botao primario quebra" title={dica(r)} onClick={decidir(r)}>
      {nome}
    </button>
  );
  return (
    <Pedaco>
      <div className="comparar-corpo">
        <div className="comparar-cabeca">
          <div>
            <h1>{daFila ? 'Versão nova do roteiro' : 'É o mesmo roteiro?'}</h1>
            {daFila &&
              (novo === 'vista' ? (
                <SeletorComIcones
                  className="comparar-vista"
                  rotulo="Ver os roteiros"
                  escolhida={vista}
                  escolher={setVista}
                  opcoes={[
                    { id: 'texto', nome: 'Diferenças', icone: <Icone nome="corrido" tam={14} traco={2} /> },
                    { id: 'original', nome: 'Originais', icone: <Icone nome="arquivo" tam={14} traco={2} /> },
                  ]}
                />
              ) : (
                <div className="segmento comparar-vista" role="radiogroup" aria-label="Ver os roteiros">
                  <button type="button" role="radio" aria-checked={vista === 'texto'} onClick={() => setVista('texto')}>
                    Diferenças
                  </button>
                  <button type="button" role="radio" aria-checked={vista === 'original'} onClick={() => setVista('original')}>
                    Originais
                  </button>
                </div>
              ))}
          </div>
          {novo === 'decisao' ? (
            <div className="comparar-decisao">
              {perguntando ? (
                pergunta
              ) : daFila ? (
                <>
                  {botao('Manter as duas e revisar', 'manter')}
                  {botao('Substituir a anterior e revisar', 'substituir')}
                </>
              ) : mesmo ? (
                <>
                  {botao('Novo card e revisar', 'outro')}
                  {botao('Atualizar o card e revisar', 'v2')}
                  {principal('Ignorar e voltar', 'mesmo')}
                </>
              ) : (
                <>
                  {botao('Ignorar e voltar', 'mesmo')}
                  {botao('Novo card e revisar', 'outro')}
                  {principal('Atualizar o card e revisar', 'v2')}
                </>
              )}
            </div>
          ) : (
            <div className="comparar-decisao">
              <div className="segmento" role="radiogroup" aria-label={daFila ? 'O que fazer com a versão anterior' : 'O que fazer com o card'}>
                {(daFila ? DA_FILA : DO_CARD).map((o) => (
                  <button key={o.id} type="button" role="radio" aria-checked={opcao === o.id} title={o.dica} onClick={() => (setEscolha(o.id), setPerguntando(false))}>
                    {o.nome}
                  </button>
                ))}
              </div>
              {perguntando ? (
                pergunta
              ) : (
                <button type="button" className="botao primario" disabled={!opcao} onClick={() => opcao && (opcao === 'substituir' ? setPerguntando(true) : setAviso(AVISOS[opcao]))}>
                  {rotulo}
                </button>
              )}
            </div>
          )}
        </div>
        {aviso && (
          <p className="cu-suave" role="status">
            {aviso}
          </p>
        )}
      </div>
    </Pedaco>
  );
}

/* ---------- 6. a liberação da versão anterior ---------- */

const DICA_NAO = 'Um ajuste antes de liberar: a versão seguinte, na mesma letra';
const DICA_SIM = 'Um ajuste depois de liberada: a letra seguinte, de volta ao início';

function CardComALiberacao({ novo }: { novo: boolean }) {
  const [liberada, setLiberada] = useState(false);
  return (
    <Pedaco>
      <div className="pa cu cr">
        <header className="cu-cabeca">
          <div className="cr-titulo">
            <div className="cu-titulo-linha">
              <h2 className="cu-titulo-h cu-titulo-lendo">Cozinha de Exemplo 12/12 SP</h2>
            </div>
            <span className="cr-rubrica">
              <small>rev.</small> <b>Beto F.</b>
            </span>
          </div>
          <p className="cu-linha">
            <span className="cu-praca">São Paulo</span>
            <span>
              entrou <b>qua 2/12</b>
            </span>
          </p>
        </header>
        <div className="card-semana-liberacao">
          {novo ? (
            <span title={liberada ? DICA_SIM : DICA_NAO}>
              <Interruptor ligado={liberada} mudar={setLiberada}>
                A versão anterior já foi liberada para exibição
              </Interruptor>
            </span>
          ) : (
            <>
              <span>Já tinha sido liberada para exibição?</span>
              <div className="segmento" role="radiogroup" aria-label="A versão anterior já tinha sido liberada para exibição?">
                <button type="button" role="radio" aria-checked={!liberada} title={DICA_NAO} onClick={() => setLiberada(false)}>
                  Não
                </button>
                <button type="button" role="radio" aria-checked={liberada} title={DICA_SIM} onClick={() => setLiberada(true)}>
                  Sim
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </Pedaco>
  );
}

function Prototipo() {
  return (
    <main data-pagina data-corpo>
      <h1>Os seis seletores só de texto</h1>
      <p>Rascunho com dados fictícios. Cada bloco mostra o pedaço da tela como é hoje e como ficaria.</p>
      <Caso emColuna titulo="1. Balão do prazo: a hora" frase="Os quatro botões e o campo viram uma escolha só, com o relógio. Toque no prazo para abrir." hoje={<PrazoDeHoje />} novo={<PrazoNovo />} />
      <Caso titulo="2. Pedido avulso: a praça" frase="A praça vira uma pílula com o pino, que abre as outras num balão." hoje={<PracaDeHoje />} novo={<PracaNova />} />
      <Caso titulo="3. Marcar ausência: o tipo" frase="Os quatro tipos viram uma pílula com o rótulo Tipo e um ícone para cada um. No celular e no tablet, os nomes somem hoje; é um defeito do app." hoje={<Ausencia />} novo={<Ausencia novo />} />
      <Caso emColuna titulo="4. Comparar: a vista dos roteiros" frase="Continua seletor, agora com ícones. O nome aparece só na vista aberta." hoje={<CabecaDoComparar daFila />} novo={<CabecaDoComparar daFila novo="vista" />} />
      <Caso emColuna titulo="5a. Comparar: versão anterior" frase="Sai o seletor e cada botão já executa a escolha. Os dois são iguais, porque substituir apaga e nenhum vem escolhido." hoje={<CabecaDoComparar daFila />} novo={<CabecaDoComparar daFila novo="decisao" />} />
      <Caso emColuna titulo="5b. Comparar: card que já existe" frase="Quando a claquete já tem card, são três botões. Atualizar o card continua principal, como hoje." hoje={<CabecaDoComparar daFila={false} />} novo={<CabecaDoComparar daFila={false} novo="decisao" />} />
      <Caso emColuna titulo="5c. Comparar: card que já existe, com os roteiros iguais" frase="Sem diferença entre os dois, o principal é Ignorar e voltar." hoje={<CabecaDoComparar daFila={false} mesmo />} novo={<CabecaDoComparar daFila={false} mesmo novo="decisao" />} />
      <Caso titulo="6. Card da Fila: a versão anterior foi liberada?" frase="O Sim | Não vira o interruptor do app, com a pergunta escrita como afirmação." hoje={<CardComALiberacao novo={false} />} novo={<CardComALiberacao novo />} />
    </main>
  );
}

createRoot(document.getElementById('raiz')!).render(<Prototipo />);
