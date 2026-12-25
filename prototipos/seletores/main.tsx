/* PROTÓTIPO, pode apagar. Dados fictícios.
   Pergunta: como ficam os seis seletores só de texto, trocando cada um pela peça que o app já tem? Um bloco por caso,
   "Hoje" ao lado de "Como ficaria". */
import { useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './novas/pagina';
import { CampoDaOutraHora } from './novas/OutraHora';
import { CampoTipoDeAusencia, type Tipo } from './novas/TipoDeAusencia';
import { BalaoDeEscolha, EscolhaNoBalao } from '../../src/ui/BalaoDeEscolha';
import { decisaoDaComparacao } from '../../src/ui/Comparar';
import { Icone } from '../../src/ui/icones';
import { SeletorComIcones } from '../../src/ui/IconeDoSeletor';
import { BolinhaDeEstado, Interruptor } from '../../src/ui/pecas';
import { PerguntaDaLiberacao } from '../../src/ui/PerguntaDaLiberacao';
import { PrazoDoCard } from '../../src/ui/PrazoDaProducao';
import { HOJE, card } from '../../src/ui/vitrine/dadosFicticios';

function Caso({ titulo, frase, hoje, novo }: { titulo: string; frase: string; hoje: ReactNode; novo: ReactNode }) {
  return (
    <section data-caso>
      <h2>{titulo}</h2>
      <p>{frase}</p>
      <div data-lados>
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
      <PrazoDoCard c={{ ...CARD, prazo }} hoje={HOJE_DO_PRAZO} definir={(_, p) => setPrazo(p)} livre />
    </CabecaDoCard>
  );
}

const DIAS = [
  { id: '08', nome: 'hoje', nota: 'sex 8/1' },
  { id: '09', nome: 'amanhã', nota: 'sáb 9/1', marca: 'plantão' },
  { id: '10', nome: 'dom 10/1', nota: '', marca: 'plantão' },
  { id: '11', nome: 'seg 11/1', nota: '' },
  { id: '12', nome: 'ter 12/1', nota: '' },
  { id: '13', nome: 'qua 13/1', nota: '' },
];
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const escrito = (dia: string) => DIAS.find((d) => d.id === dia)?.nome ?? `${SEMANA[new Date(2027, 0, Number(dia)).getDay()]} ${Number(dia)}/1`;
const horaCurta = (h: string) => `${h.slice(0, 2).replace(/^0/, '')}h${h.slice(3) === '00' ? '' : h.slice(3)}`;
const HORAS = ['12:00', '15:00', '18:00', '20:00'];
const opcaoDaHora = (h: string) => ({ id: h, nome: horaCurta(h), icone: 'relogio' as const });
/** "16", "16h30" ou "16:30" viram a hora; o resto, nada. */
const horaDigitada = (t: string) => {
  const m = /^\s*(\d{1,2})\s*(?:[h:]\s*(\d{2})?)?\s*$/i.exec(t);
  if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) return null;
  return `${m[1].padStart(2, '0')}:${m[2] ?? '00'}`;
};
/** Janeiro de 2027 começa numa sexta. */
const CASAS = [null, null, null, null, null, ...Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'))];

/** A pílula da hora: as horas de sempre na lista e, embaixo, o campo da outra hora. */
function HoraDoPrazo({ hora, horas, escolher }: { hora: string; horas: string[]; escolher: (h: string) => void }) {
  const [ancora, setAncora] = useState<DOMRect | null>(null);
  const [texto, setTexto] = useState('');
  const digitada = horaDigitada(texto);
  const opcoes = digitada && !horas.includes(digitada) ? [...horas, digitada] : horas;
  const usar = (h: string) => (escolher(h), setTexto(''), setAncora(null));
  return (
    <span className="escolha-no-balao-caixa">
      <button type="button" className="escolha-no-balao alvo-de-toque" aria-haspopup="dialog" aria-expanded={!!ancora} aria-label={`Hora: ${horaCurta(hora)}`} onClick={(e) => setAncora(ancora ? null : e.currentTarget.getBoundingClientRect())}>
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
          opcoes={opcoes.map((h) => ({ ...opcaoDaHora(h), nota: '', desligada: false }))}
          candidatos={[]}
          atuais={[hora]}
          escolher={usar}
          fechar={() => (setAncora(null), setTexto(''))}
          pe={<CampoDaOutraHora texto={texto} escrever={setTexto} usar={() => digitada && usar(digitada)} />}
        />
      )}
    </span>
  );
}

function PrazoNovo() {
  const [dia, setDia] = useState<string | null>('09');
  const [hora, setHora] = useState('15:00');
  const [ancora, setAncora] = useState<DOMRect | null>(null);
  const [calendario, setCalendario] = useState(false);
  const horas = HORAS.includes(hora) ? HORAS : [...HORAS, hora].sort();
  const escolher = (d: string) => {
    setDia(d);
    setCalendario(false);
    setAncora(null);
  };
  return (
    <CabecaDoCard>
      <button type="button" className="prod-prazo definir" data-abrir="prazo" aria-haspopup="dialog" aria-expanded={!!ancora} onClick={(e) => setAncora(ancora ? null : e.currentTarget.getBoundingClientRect())}>
        {dia ? (
          <>
            prazo <b>{escrito(dia)} · {horaCurta(hora)}</b>
          </>
        ) : (
          'definir o prazo'
        )}
      </button>
      {ancora && (
        <BalaoDeEscolha
          className="prazo-balao"
          titulo="Prazo"
          subtitulo={CARD.claquete}
          busca={false}
          emOrdem
          pelaEsquerda
          largura={Math.min(300, window.innerWidth - 24)}
          ancora={ancora}
          opcoes={[...DIAS.map((d) => ({ ...d, desligada: false })), { id: 'calendario', nome: 'outra data', nota: '', desligada: false }]}
          candidatos={[]}
          atuais={dia ? [dia] : []}
          semLista={calendario}
          escolher={(id) => (id === 'calendario' ? setCalendario(true) : escolher(id))}
          fechar={() => (setAncora(null), setCalendario(false))}
          antes={
            <>
              <div className="prazo-horas">
                <HoraDoPrazo hora={hora} horas={horas} escolher={setHora} />
              </div>
              {calendario && (
                <div className="prazo-calendario">
                  <div className="prazo-calendario-topo">
                    <button type="button" className="botao-icone" aria-label="Mês anterior" disabled>
                      <Icone nome="voltar" tam={14} traco={2.2} />
                    </button>
                    <span className="prazo-calendario-mes">janeiro 2027</span>
                    <button type="button" className="botao-icone" aria-label="Próximo mês" disabled>
                      <Icone nome="direita" tam={14} traco={2.2} />
                    </button>
                  </div>
                  <div className="prazo-calendario-grade" role="grid" aria-label="janeiro 2027">
                    {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
                      <span key={i} className="prazo-calendario-semana" aria-hidden="true">
                        {d}
                      </span>
                    ))}
                    {CASAS.map((d, i) =>
                      d ? (
                        <button key={d} type="button" className="prazo-calendario-dia" aria-current={d === dia || undefined} aria-label={escrito(d)} disabled={Number(d) < 8} onClick={() => escolher(d)}>
                          {Number(d)}
                        </button>
                      ) : (
                        <span key={`v${i}`} aria-hidden="true" />
                      ),
                    )}
                  </div>
                  <button type="button" className="botao-texto prazo-calendario-voltar" onClick={() => setCalendario(false)}>
                    próximos dias
                  </button>
                </div>
              )}
            </>
          }
          pe={
            <div className="prazo-pe">
              {dia && (
                <button type="button" className="botao-texto" onClick={() => (setDia(null), setAncora(null))}>
                  Tirar o prazo
                </button>
              )}
              <span className="prazo-exibe">
                exibe <b>ter 12/1</b>
              </span>
            </div>
          }
        />
      )}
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

function VistaDosRoteiros({ novo }: { novo: boolean }) {
  const [vista, setVista] = useState<Vista>('texto');
  return (
    <Pedaco>
      <div className="comparar-cabeca">
        <div>
          <h1>Versão nova do roteiro</h1>
          {novo ? (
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
              <button type="button" role="radio" aria-checked={vista === 'texto'} onClick={() => setVista('texto')}>Diferenças</button>
              <button type="button" role="radio" aria-checked={vista === 'original'} onClick={() => setVista('original')}>Originais</button>
            </div>
          )}
        </div>
      </div>
      <p className="cu-suave">{vista === 'texto' ? 'Os dois textos, com o que mudou marcado.' : 'Os dois arquivos como chegaram.'}</p>
    </Pedaco>
  );
}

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

function Feito({ texto, voltar }: { texto: string; voltar: () => void }) {
  return (
    <p className="cu-suave" role="status">
      {texto}{' '}
      <button type="button" className="botao-texto" onClick={voltar}>
        Voltar
      </button>
    </p>
  );
}

function DecisaoDeHoje({ daFila }: { daFila: boolean }) {
  const [escolha, setEscolha] = useState<Resposta | null>(null);
  const [perguntando, setPerguntando] = useState(false);
  const [feito, setFeito] = useState('');
  const { opcao, rotulo } = decisaoDaComparacao({ daFila, escolha, mesmo: false });
  return (
    <Pedaco>
      <div className="comparar-cabeca">
        <div>
          <h1>{daFila ? 'Versão nova do roteiro' : 'É o mesmo roteiro?'}</h1>
        </div>
        <div className="comparar-decisao">
          <div className="segmento" role="radiogroup" aria-label={daFila ? 'O que fazer com a versão anterior' : 'O que fazer com o card'}>
            {(daFila ? DA_FILA : DO_CARD).map((o) => (
              <button key={o.id} type="button" role="radio" aria-checked={opcao === o.id} title={o.dica} onClick={() => (setEscolha(o.id), setPerguntando(false), setFeito(''))}>
                {o.nome}
              </button>
            ))}
          </div>
          {perguntando ? (
            <PerguntaDaLiberacao anterior={ANTERIOR} responder={() => (setPerguntando(false), setFeito('Substituiu a anterior.'))} cancelar={() => setPerguntando(false)} />
          ) : (
            <button type="button" className="botao primario" disabled={!opcao} onClick={() => (opcao === 'substituir' ? setPerguntando(true) : setFeito(`Fez: ${rotulo}.`))}>
              {rotulo}
            </button>
          )}
        </div>
      </div>
      {feito && <Feito texto={feito} voltar={() => setFeito('')} />}
    </Pedaco>
  );
}

function DecisaoNova({ daFila }: { daFila: boolean }) {
  const [perguntando, setPerguntando] = useState(false);
  const [feito, setFeito] = useState('');
  return (
    <Pedaco>
      <div className="comparar-cabeca">
        <div>
          <h1>{daFila ? 'Versão nova do roteiro' : 'É o mesmo roteiro?'}</h1>
        </div>
        {feito ? (
          <Feito texto={feito} voltar={() => setFeito('')} />
        ) : perguntando ? (
          <div className="comparar-decisao">
            <PerguntaDaLiberacao anterior={ANTERIOR} responder={() => (setPerguntando(false), setFeito('Substituiu a anterior. Segue para a revisão.'))} cancelar={() => setPerguntando(false)} />
          </div>
        ) : daFila ? (
          <div className="comparar-decisao">
            <button type="button" className="botao quebra" title={DA_FILA[0].dica} onClick={() => setFeito('As duas ficam na fila. Segue para a revisão.')}>
              Manter as duas e revisar
            </button>
            <button type="button" className="botao quebra" title={DA_FILA[1].dica} onClick={() => setPerguntando(true)}>
              Substituir a anterior e revisar
            </button>
          </div>
        ) : (
          <div className="comparar-decisao">
            <button type="button" className="botao quebra" title={DO_CARD[2].dica} onClick={() => setFeito('Ligou ao card que já existe e voltou para a fila.')}>
              Ignorar e voltar
            </button>
            <button type="button" className="botao quebra" title={DO_CARD[1].dica} onClick={() => setFeito('Vai como um card novo. Segue para a revisão.')}>
              Novo card e revisar
            </button>
            <button type="button" className="botao primario quebra" title={DO_CARD[0].dica} onClick={() => setFeito('O card que já existe recebe este roteiro. Segue para a revisão.')}>
              Atualizar o card e revisar
            </button>
          </div>
        )}
      </div>
    </Pedaco>
  );
}

/* ---------- 6. a liberação da versão anterior ---------- */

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
            <Interruptor ligado={liberada} mudar={setLiberada}>
              A versão anterior já foi liberada para exibição
            </Interruptor>
          ) : (
            <>
              <span>Já tinha sido liberada para exibição?</span>
              <div className="segmento" role="radiogroup" aria-label="A versão anterior já tinha sido liberada para exibição?">
                <button type="button" role="radio" aria-checked={!liberada} onClick={() => setLiberada(false)}>
                  Não
                </button>
                <button type="button" role="radio" aria-checked={liberada} onClick={() => setLiberada(true)}>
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
      <Caso titulo="1. Balão do prazo: a hora" frase="Os quatro botões e o campo viram uma escolha só, com o relógio. Toque no prazo para abrir." hoje={<PrazoDeHoje />} novo={<PrazoNovo />} />
      <Caso titulo="2. Pedido avulso: a praça" frase="A praça vira uma pílula com o pino, que abre as outras num balão." hoje={<PracaDeHoje />} novo={<PracaNova />} />
      <Caso titulo="3. Marcar ausência: o tipo" frase="Os quatro tipos viram uma pílula com o rótulo Tipo e um ícone para cada um." hoje={<Ausencia />} novo={<Ausencia novo />} />
      <Caso titulo="4. Comparar: a vista dos roteiros" frase="Continua seletor, agora com ícones. O nome aparece só na vista aberta." hoje={<VistaDosRoteiros novo={false} />} novo={<VistaDosRoteiros novo />} />
      <Caso titulo="5. Comparar: versão anterior" frase="Sai o seletor e cada botão já executa a escolha. Os dois são iguais, porque substituir apaga e nenhum vem escolhido." hoje={<DecisaoDeHoje daFila />} novo={<DecisaoNova daFila />} />
      <Caso titulo="5. Comparar: card que já existe" frase="Quando a claquete já tem card, são três botões. Atualizar o card continua principal, como hoje." hoje={<DecisaoDeHoje daFila={false} />} novo={<DecisaoNova daFila={false} />} />
      <Caso titulo="6. Card da Fila: a versão anterior foi liberada?" frase="O Sim | Não vira o interruptor do app, com a pergunta escrita como afirmação." hoje={<CardComALiberacao novo={false} />} novo={<CardComALiberacao novo />} />
    </main>
  );
}

createRoot(document.getElementById('raiz')!).render(<Prototipo />);
