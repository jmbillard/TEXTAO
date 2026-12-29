import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cadastrarDesigner, lerPessoas, mudarDesigner, type AcaoNasPessoas, type NovidadeDoQuadro, type PessoaComPapel, type PessoasDaConfiguracao } from '../dados/armazenamento';
import { ehDemonstracao } from '../dados/demonstracao';
import { funcoesMisturadas, textoDaMistura } from '../modelo/papeis';
import { contagensDasPessoas, estadoDaMarcacao, marcavel, mudancasDoGrupo, pessoasDaTabela, proximaOrdem, textoDasPracas, type ColunaDaOrdem, type FiltroDasPessoas, type OrdemDaTabela } from '../modelo/tabelaDasPessoas';
import { BalaoDeEscolha } from './BalaoDeEscolha';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { CardAberto, FecharOCardAberto, useFecharCardAberto } from './CardAberto';
import { CaixinhaDoDesfazer, useDesfazerAdiado, type Desfazivel } from './desfazer';
import { Icone } from './icones';
import { TabelaDosPapeis } from './PapeisDaConfiguracao';
import { AbaDosCadastros } from './CadastrosDaEquipe';
import { AbaDaLista, BolinhaDeAviso, BotaoDeIncluir, Interruptor, NadaNaBusca, PilulaDeFiltro, useSaida, Vazio } from './pecas';
import { CabecaDaPagina, LinhaForaDoAr, SecaoDaConfiguracao, plural } from './pecasDaConfiguracao';
import type { ResumoDaPagina } from './ColunaDaConfiguracao';
import { Vagas, useDeslize } from './vagas';
import type { EstadoDaConfiguracao } from './estadoDaConfiguracao';
import { TextoDaBolinha } from './TextoDaBolinha';
import { comHoraCurta } from '../modelo/prazo';
import './configuracao.css';

/* A página Pessoas e papéis da Configuração (#218, #219), só do administrador, em duas abas (a AbaDaLista, com o
   ícone): as Pessoas e os Papéis. A lupa do topo busca na aba aberta.

   As Pessoas (#77, #203, #219): no topo, só o "Precisa de você": quem espera o seu OK, quem tem o OK sem função, quem
   tem um papel que mistura o Redator com o Editor ou o Designer (#326: o conflito de antes, que ninguém muda sozinho; o
   balão do papel não oferece o papel misturado) e as novidades da produção da arte (quem apareceu nela e não é designer, o designer sem produção há 60 dias), com o
   "Cadastrar como designer" e o "Marcar inativo" no cadastro do PROMeiro (#423; o Teable conectado recebe a cópia).
   A terceira aba, Cadastros (#423), tem os designers, os editores e os redatores (CadastrosDaEquipe.tsx).
   Embaixo, a tabela densa de todas as pessoas com papel: os filtros por papel e por praça, a ordem pelas colunas (o
   que muda de lugar desliza), o nome em preto para quem já entrou e em cinza para quem ainda não, o papel e as praças
   de cada uma (o balão), e a marcação para mudar o papel ou as praças de várias de uma vez (a barra da seleção, com a
   caixinha do desfazer). "+ Adicionar pelo e-mail" abre o card aberto. No celular, só consulta. */

/** Onde a chave-mestra mora: o CADASTRO_ADMINS do Portainer. #437: a demonstração ignora as variáveis do stack (a
    chave-mestra dela é fixa) e não fala de onde elas moram. */
const naChaveMestra = () => (ehDemonstracao() ? 'na chave-mestra' : 'no CADASTRO_ADMINS do Portainer');
const ajudaDasPessoas = () =>
  `Quem usa o PROMeiro e o papel de cada um (uma pessoa, um papel, e as praças em que ele vale). Quem entra pela primeira vez é Convidado e espera o seu OK (com o OK, vê tudo sem mexer) ou um papel. Quem está ${naChaveMestra()} é sempre administrador${ehDemonstracao() ? '' : ' (chave-mestra)'}, ninguém muda o próprio papel e sempre sobra um administrador.`;
const quando = (iso: string) => (iso ? comHoraCurta(new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })) : '');
const diaCurto = (iso: string) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '');
const iniciaisDe = (nome: string) =>
  nome
    .split(/[\s@.]+/)
    .filter(Boolean)
    .map((x) => x[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
const nomeDe = (p: { nome: string; email: string }) => p.nome || p.email;
type Mudar = (a: AcaoNasPessoas, feito: string) => Promise<boolean>;

/** A página Pessoas e papéis (#218, #219): as abas, a lupa e a aba aberta. */
export function PaginaDasPessoas({ e, resumo, celular, avisar }: { e: EstadoDaConfiguracao; resumo: ResumoDaPagina; celular: boolean; avisar: (t: string) => void }) {
  const { pessoas } = e;
  const [aba, setAba] = useState<'pessoas' | 'papeis' | 'cadastros'>('pessoas');
  const [busca, setBusca] = useBuscaDaTela();
  const nPessoas = (pessoas?.pessoas ?? []).filter((p) => p.grupo === 'comPapel').length;
  const nPapeis = pessoas?.papeis?.length ?? 0;
  // o número da aba Cadastros: o que o servidor contou, e o que a aba conta depois de cada mudança
  const [contados, setContados] = useState<number | null>(null);
  const nCadastros = contados ?? pessoas?.cadastros ?? 0;
  return (
    <>
      <CabecaDaPagina titulo="Pessoas e papéis" quem="só o admin" resumo={resumo} />
      <div className="abas-cad cfg-abas-da-pagina" role="tablist" aria-label="Pessoas e papéis">
        <AbaDaLista nome="Pessoas" icone={<Icone nome="pessoas" tam={16} />} aba={{ ativa: aba === 'pessoas', total: nPessoas, abrir: () => setAba('pessoas') }} />
        <AbaDaLista nome="Papéis" icone={<Icone nome="cadeado" tam={16} />} aba={{ ativa: aba === 'papeis', total: nPapeis, abrir: () => setAba('papeis') }} />
        {/* #423: os designers, os editores e os redatores no cadastro do PROMeiro */}
        <AbaDaLista nome="Cadastros" icone={<Icone nome="lista" tam={16} />} aba={{ ativa: aba === 'cadastros', total: nCadastros, abrir: () => setAba('cadastros') }} />
      </div>
      {pessoas && <BuscaDaTela valor={busca} mudar={setBusca} ativa dica={aba === 'pessoas' ? 'Buscar pessoa, e-mail ou papel' : aba === 'cadastros' ? 'Buscar nome, e-mail ou key' : 'Buscar permissão'} rotulo={aba === 'pessoas' ? 'Buscar pessoas' : aba === 'cadastros' ? 'Buscar nos cadastros' : 'Buscar nos papéis'} />}
      {e.falhaDasPessoas && <p className="cfg-falha">{e.falhaDasPessoas}</p>}
      {aba === 'cadastros' ? (
        <AbaDosCadastros podeMudar={!celular} busca={busca} avisar={avisar} contou={setContados} />
      ) : aba === 'pessoas' ? (
        pessoas && <AbaDasPessoas pessoas={pessoas} podeMudar={!celular} mudar={e.mudarAsPessoas} busca={busca} recarregar={() => void lerPessoas().then(e.setPessoas, () => {})} avisar={avisar} />
      ) : (
        pessoas?.papeis && <TabelaDosPapeis papeis={pessoas.papeis} podeMudar={!celular} celular={celular} busca={busca} mudou={(papeis) => e.setPessoas((p) => (p ? { ...p, papeis } : p))} avisar={avisar} />
      )}
    </>
  );
}

/* ---------- a aba Pessoas ---------- */

type Item = { tipo: 'pessoa'; p: PessoaComPapel } | { tipo: 'mistura'; p: PessoaComPapel; mistura: string } | { tipo: 'novidade'; x: NovidadeDoQuadro };
type Escolha = { quem: string; o: 'papel' | 'pracas'; ancora: DOMRect } | null;
/** O e-mail que faz as vezes do nome passa para a linha de baixo depois do "@", sem partir o que cabe. */
const quebraNoArroba = (nome: string) => {
  const depois = nome.indexOf('@') + 1;
  return depois ? (
    <>
      {nome.slice(0, depois)}
      <wbr />
      {nome.slice(depois)}
    </>
  ) : (
    nome
  );
};

const GRUPO = '\u0000grupo';
const NOVA = '\u0000nova';

const COLUNAS: { id: ColunaDaOrdem | null; nome: string; classe: string }[] = [
  { id: 'nome', nome: 'Pessoa', classe: 'c-nome' },
  { id: null, nome: 'E-mail', classe: 'c-email' },
  { id: 'papel', nome: 'Papel', classe: 'c-papel' },
  { id: 'pracas', nome: 'Praças', classe: 'c-pracas' },
  { id: 'entrou', nome: 'Entrou', classe: 'c-entrou' },
];

/**
 * A aba Pessoas: o "Precisa de você" e a tabela densa.
 * @param mudar a ação nas Pessoas (vale na hora), com a frase do aviso; devolve se deu certo
 */
export function AbaDasPessoas({ pessoas, podeMudar, mudar, busca, recarregar, avisar }: { pessoas: PessoasDaConfiguracao; podeMudar: boolean; mudar: Mudar; busca: string; recarregar: () => void; avisar: (t: string) => void }) {
  const [escolha, setEscolha] = useState<Escolha>(null);
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  const [filtro, setFiltro] = useState<Omit<FiltroDasPessoas, 'busca'>>({ papel: null, praca: null });
  const [ordem, setOrdem] = useState<OrdemDaTabela>({ coluna: 'nome', sentido: 'asc' });
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [adicionando, setAdicionando] = useState<HTMLElement | null>(null);
  const [nova, setNova] = useState({ email: '', nome: '', papel: 'convidado', ok: true });
  const [pedindoEmail, setPedindoEmail] = useState<string | null>(null);
  const [emailDigitado, setEmailDigitado] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const { escondidos, desfazer: desfazerAdiado, comDesfazer } = useDesfazerAdiado();
  const papeis = pessoas.papeis ?? [];
  const nomeDoPapel = (id: string) => papeis.find((p) => p.id === id)?.nome ?? id;
  const todas = (pessoas.pessoas ?? []).filter((p) => !escondidos.includes(p.email));
  const comPapel = todas.filter((p) => p.grupo === 'comPapel');
  const ignoradas = todas.filter((p) => p.grupo === 'ignorada');
  const esperam: Item[] = [...todas.filter((p) => p.grupo === 'esperando'), ...todas.filter((p) => p.grupo === 'comOk')].map((p) => ({ tipo: 'pessoa', p }));
  const novidades: Item[] = pessoas.novidades.filter((x) => !escondidos.includes(x.chave)).map((x) => ({ tipo: 'novidade', x }));
  /** #326: o papel que mistura o Redator com o Editor ou o Designer ("Redator e Editor"), ou '' quando não mistura. */
  const misturaDe = (id: string) => textoDaMistura(funcoesMisturadas(id, papeis.find((p) => p.id === id)?.permissoes ?? []));
  // quem já tem um papel misturado (o conflito de antes): fica no "Precisa de você" até o administrador escolher um só
  const misturadas: Item[] = comPapel.flatMap((p) => (misturaDe(p.papel) ? [{ tipo: 'mistura' as const, p, mistura: misturaDe(p.papel) }] : []));
  const precisa = [...esperam, ...misturadas, ...novidades];
  const linhas = pessoasDaTabela(comPapel, papeis, { ...filtro, busca }, ordem);
  const contagens = contagensDasPessoas(comPapel);
  const marcadasVivas = new Set(comPapel.filter((p) => marcadas.has(p.email) && marcavel(p)).map((p) => p.email));
  const nMarcadas = marcadasVivas.size;
  const marcacao = estadoDaMarcacao(linhas, marcadasVivas);

  /* o que muda de lugar (a ordem nova, um filtro) desliza; o que sai ou entra abre e fecha a vaga */
  const corpo = useRef<HTMLDivElement>(null);
  useDeslize(corpo, '[data-card]', `${ordem.coluna}:${ordem.sentido}|${linhas.map((p) => p.email).join(',')}`, true);
  // a caixa do topo, no meio (algumas marcadas)
  const caixaDoTopo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (caixaDoTopo.current) caixaDoTopo.current.indeterminate = marcacao === 'algumas';
  }, [marcacao]);
  // a barra da seleção desce esmaecendo: o último número fica à vista enquanto ela sai
  const ultimoN = useRef(0);
  if (nMarcadas) ultimoN.current = nMarcadas;
  const barraSaindo = useSaida(nMarcadas > 0, 180);

  const fazer = async (a: AcaoNasPessoas, feito: string) => {
    setOcupado(true);
    const ok = await mudar(a, feito);
    setOcupado(false);
    return ok;
  };
  /** Resolver quem espera: some na hora, a caixinha oferece desfazer, e no fim do prazo vai ao servidor. */
  const resolver = (p: PessoaComPapel, a: AcaoNasPessoas, texto: ReactNode) => comDesfazer(p.email, texto, async () => void (await mudar(a, '')));
  const tirarNovidade = (x: NovidadeDoQuadro, a: AcaoNasPessoas, texto: ReactNode) => comDesfazer(x.chave, texto, async () => void (await mudar(a, '')));
  /** O papel ou as praças de quem já tem papel (uma ou várias): vale na hora, e o desfazer volta o de antes. */
  const trocar = async (a: AcaoNasPessoas, volta: AcaoNasPessoas, texto: ReactNode) => {
    if (!(await mudar(a, ''))) return false;
    setCaixinha({ id: Date.now(), texto, desfazer: () => void mudar(volta, '').then(() => setCaixinha(null)), fechar: () => setCaixinha(null) });
    return true;
  };
  const escolherPapel = (p: PessoaComPapel, id: string) => {
    setEscolha(null);
    if (id === p.papel) return;
    const texto = <><b>{nomeDe(p)}</b> agora é {nomeDoPapel(id)}.</>;
    if (p.grupo === 'comPapel') void trocar({ acao: 'papel', email: p.email, papel: id }, { acao: 'papel', email: p.email, papel: p.papel }, texto);
    else resolver(p, { acao: 'papel', email: p.email, papel: id }, texto);
  };
  const escolherPraca = (p: PessoaComPapel, sigla: string) => {
    const atuais = p.pracas ?? [];
    const novas = sigla === 'todas' ? null : atuais.includes(sigla) ? atuais.filter((x) => x !== sigla) : [...atuais, sigla];
    const limpas = novas && novas.length ? novas : null;
    void trocar({ acao: 'pracas', email: p.email, pracas: limpas }, { acao: 'pracas', email: p.email, pracas: p.pracas }, <><b>{nomeDe(p)}</b>: {textoDasPracas(limpas)}.</>);
    setEscolha(null);
  };
  /** A ação em grupo: todas as marcadas de uma vez; o desfazer devolve o de antes de cada uma. */
  const emGrupo = (mudanca: { papel: string } | { pracas: string[] | null }) => {
    setEscolha(null);
    const { ida, volta } = mudancasDoGrupo(comPapel, marcadasVivas, mudanca);
    if (!ida.length) return;
    const quem = plural(ida.length, 'pessoa', 'pessoas');
    const texto = 'papel' in mudanca ? <><b>{quem}</b> agora {ida.length === 1 ? 'é' : 'são'} {nomeDoPapel(mudanca.papel)}.</> : <><b>{quem}</b>: {textoDasPracas(mudanca.pracas)}.</>;
    void trocar({ acao: 'grupo', mudancas: ida }, { acao: 'grupo', mudancas: volta }, texto).then((ok) => ok && setMarcadas(new Set()));
  };
  const abrir = (quem: string, o: 'papel' | 'pracas') => (e: React.MouseEvent<HTMLElement>) => setEscolha({ quem, o, ancora: e.currentTarget.getBoundingClientRect() });
  const daEscolha = escolha && escolha.quem !== GRUPO && escolha.quem !== NOVA ? (pessoas.pessoas ?? []).find((p) => p.email === escolha.quem) : null;
  const marcar = (email: string, sim: boolean) =>
    setMarcadas((m) => {
      const n = new Set(m);
      if (sim) n.add(email);
      else n.delete(email);
      return n;
    });
  const marcarAVista = () =>
    setMarcadas((m) => {
      const n = new Set(m);
      const vis = linhas.filter(marcavel);
      if (marcacao === 'todas') for (const p of vis) n.delete(p.email);
      else for (const p of vis) n.add(p.email);
      return n;
    });
  const filtrar = (f: Partial<typeof filtro>) => setFiltro((x) => ({ ...x, ...f }));

  const linhaQuePrecisa = (it: Item) => {
    if (it.tipo === 'mistura') {
      const p = it.p;
      return (
        <div className="cfg-precisa-l mistura" data-email={p.email}>
          <span className="cfg-pessoa-av" aria-hidden>
            <TextoDaBolinha texto={iniciaisDe(nomeDe(p))} />
          </span>
          <span className="cfg-precisa-t">
            <strong>
              {nomeDe(p)}
              <BolinhaDeAviso rotulo={`${nomeDoPapel(p.papel)} junta ${it.mistura}`} className="cfg-aviso-pessoa" />
            </strong>
            <span>{[p.nome && p.email, `${nomeDoPapel(p.papel)} junta ${it.mistura}`, 'escolha um papel só'].filter(Boolean).join(' · ')}</span>
          </span>
          {podeMudar && !p.mestra && !p.eu && (
            <span className="cfg-exc-acoes">
              <button type="button" className="botao" aria-haspopup="dialog" onClick={abrir(p.email, 'papel')}>
                Escolher o papel <Icone nome="baixo" tam={12} />
              </button>
            </span>
          )}
        </div>
      );
    }
    if (it.tipo === 'pessoa') {
      const p = it.p;
      return (
        <div className={`cfg-precisa-l ${p.grupo}`} data-email={p.email}>
          <span className="cfg-pessoa-av" aria-hidden>
            <TextoDaBolinha texto={iniciaisDe(nomeDe(p))} />
          </span>
          <span className="cfg-precisa-t">
            <strong>
              {nomeDe(p)}
              {p.grupo === 'esperando' && <BolinhaDeAviso rotulo="esperando o seu OK" className="cfg-aviso-pessoa" />}
            </strong>
            <span>{[p.nome && p.email, p.dica ? `escolha o papel · ${p.dica}` : p.grupo === 'comOk' ? 'tem o OK e vê tudo, sem função' : p.entrouEm ? 'entrou e espera o seu OK' : 'ainda não entrou'].filter(Boolean).join(' · ')}</span>
          </span>
          {podeMudar && (
            <span className="cfg-exc-acoes">
              {p.grupo === 'esperando' && (
                <button type="button" className="botao" onClick={() => resolver(p, { acao: 'ok', email: p.email }, <><b>{nomeDe(p)}</b> agora vê o PROMeiro.</>)}>
                  Dar o OK
                </button>
              )}
              <button type="button" className="botao" aria-haspopup="dialog" onClick={abrir(p.email, 'papel')}>
                Escolher o papel <Icone nome="baixo" tam={12} />
              </button>
              <button type="button" className="botao-texto" onClick={() => resolver(p, { acao: 'ignorarPessoa', email: p.email }, <><b>{nomeDe(p)}</b> ignorado.</>)}>
                ignorar
              </button>
            </span>
          )}
        </div>
      );
    }
    const x = it.x;
    return (
      <div className={`cfg-precisa-l novidade ${x.tipo}`} data-chave={x.chave}>
        <span className="cfg-pessoa-av" aria-hidden>
          <TextoDaBolinha texto={iniciaisDe(x.nome)} />
        </span>
        <span className="cfg-precisa-t">
          <strong>
            {x.tipo === 'entrou' ? `${x.nome} apareceu na produção` : `${x.nome} sem produção há 60 dias`}
            {(x.vezes ?? 0) > 1 && (
              <small className="cfg-exc-vezes" title={`apareceu em ${x.vezes} produções`} aria-label={`em ${x.vezes} produções`}>
                {x.vezes}
              </small>
            )}
          </strong>
          <span>{x.tipo === 'entrou' ? ['não está nos designers', x.administrador && 'já é administrador'].filter(Boolean).join(' · ') : ['designer ativo', x.email, x.administrador && 'administrador'].filter(Boolean).join(' · ')}</span>
        </span>
        {podeMudar && (
          <span className="cfg-exc-acoes">
            {/* #423: o cadastro dos designers é do PROMeiro (o Teable conectado recebe a cópia) */}
            <button
              type="button"
              className="botao"
              disabled={ocupado}
              onClick={() =>
                comDesfazer(x.chave, <><b>{x.nome}</b> {x.tipo === 'entrou' ? 'agora é designer' : 'ficou inativo'}.</>, async () => {
                  try {
                    if (x.tipo === 'entrou') await cadastrarDesigner({ nome: x.nome, ...(x.emailSugerido ? { email: x.emailSugerido } : {}) });
                    else if (x.registro) await mudarDesigner(x.registro, { ativo: false });
                  } catch (erro) {
                    avisar((erro as Error).message || 'Não consegui gravar.');
                  }
                  recarregar();
                })
              }
            >
              {x.tipo === 'entrou' ? 'Cadastrar como designer' : 'Marcar inativo'}
            </button>
            {x.tipo === 'entrou' && !x.administrador && (
              <button
                type="button"
                className="botao"
                disabled={ocupado}
                onClick={() => {
                  if (x.emailSugerido) return tirarNovidade(x, { acao: 'administrador', email: x.emailSugerido, chave: x.chave }, <><b>{x.nome}</b> agora é administrador.</>);
                  setEmailDigitado('');
                  setPedindoEmail(x.chave);
                }}
              >
                Tornar admin
              </button>
            )}
            {x.tipo === 'saiu' && x.salvo && (
              <button type="button" className="botao" disabled={ocupado} onClick={() => void fazer({ acao: 'tirar', email: x.emailSugerido }, `${x.nome} não é mais administrador.`)}>
                Tirar de admin
              </button>
            )}
            <button type="button" className="botao-texto" disabled={ocupado} onClick={() => tirarNovidade(x, { acao: 'ignorar', chave: x.chave }, <><b>{x.nome}</b> ignorado.</>)}>
              ignorar
            </button>
          </span>
        )}
        {pedindoEmail === x.chave && (
          <form
            className="cfg-pessoa-email"
            onSubmit={(e) => {
              e.preventDefault();
              setPedindoEmail(null);
              tirarNovidade(x, { acao: 'administrador', email: emailDigitado, chave: x.chave }, <><b>{x.nome}</b> agora é administrador.</>);
            }}
          >
            <label htmlFor={`email-${x.chave}`}>Qual é o e-mail de {x.nome}?</label>
            <input id={`email-${x.chave}`} type="email" value={emailDigitado} onChange={(e) => setEmailDigitado(e.target.value)} placeholder="nome@empresa.com" autoFocus />
            <button className="botao primario" disabled={!emailDigitado.trim() || ocupado}>Tornar admin</button>
            <button type="button" className="botao-texto" onClick={() => setPedindoEmail(null)}>cancelar</button>
          </form>
        )}
      </div>
    );
  };

  const chip = (ativo: boolean, rotulo: string, n: number | null, aoClicar: () => void, chave: string) => (
    <PilulaDeFiltro key={chave} ligado={ativo} n={n} alternar={aoClicar} semTirar={chave === 'todos' || chave === 'qualquer'}>
      {rotulo}
    </PilulaDeFiltro>
  );
  const pracasComGente = [...(pessoas.pracas ?? []), ...Object.keys(contagens.porPraca).filter((s) => s !== 'todas' && !(pessoas.pracas ?? []).includes(s))].filter((s) => contagens.porPraca[s]);

  return (
    <SecaoDaConfiguracao
      id="cfg-quem-usa"
      secao="pessoas"
      className="cfg-pessoas-aba"
      icone="pessoas"
      titulo="Quem usa o PROMeiro"
      conta={{ n: comPapel.length, rotulo: plural(comPapel.length, 'pessoa', 'pessoas') }}
      ajuda={ajudaDasPessoas()}
      mudaNoComputador
      extra={
        podeMudar && (
          <BotaoDeIncluir className="cfg-mais-pessoa" onClick={(e) => setAdicionando(e.currentTarget)}>
            + Adicionar pelo e-mail
          </BotaoDeIncluir>
        )
      }
    >
      {pessoas.foraDoAr ? (
        <LinhaForaDoAr f={{ ...pessoas.foraDoAr, lidoEm: pessoas.verificadoEm }} travado="As novidades da produção ficam paradas" />
      ) : (
        pessoas.erro && <p className="cfg-falha">{pessoas.erro}{pessoas.verificadoEm ? ` Valem as novidades de ${quando(pessoas.verificadoEm)}.` : ''}</p>
      )}

      {/* o "Precisa de você": só quem espera o administrador */}
      <Vagas itens={precisa.length ? ['precisa'] : []} chave={(k) => k}>
        {() => (
          <div className="cfg-precisa" role="region" aria-label="Precisa de você">
            <div className="cfg-precisa-topo">
              <h2>Precisa de você</h2>
            </div>
            <ul className="cfg-precisa-lista">
              <Vagas como="li" itens={precisa} chave={(it) => (it.tipo === 'pessoa' ? it.p.email : it.tipo === 'mistura' ? `mistura:${it.p.email}` : it.x.chave)}>
                {linhaQuePrecisa}
              </Vagas>
            </ul>
          </div>
        )}
      </Vagas>

      <div className="cfg-filtros" role="group" aria-label="Filtrar por papel">
        {chip(!filtro.papel, 'Todos', comPapel.length, () => filtrar({ papel: null }), 'todos')}
        {papeis.filter((p) => contagens.porPapel[p.id]).map((p) => chip(filtro.papel === p.id, p.nome, contagens.porPapel[p.id], () => filtrar({ papel: filtro.papel === p.id ? null : p.id }), p.id))}
      </div>
      {pracasComGente.length > 0 && (
        <div className="cfg-filtros cfg-filtros-praca" role="group" aria-label="Filtrar por praça">
          <span className="cfg-filtros-rotulo">praças</span>
          {chip(!filtro.praca, 'todas', null, () => filtrar({ praca: null }), 'qualquer')}
          {contagens.porPraca.todas ? chip(filtro.praca === 'todas', 'sem limite', contagens.porPraca.todas, () => filtrar({ praca: filtro.praca === 'todas' ? null : 'todas' }), 'sem-limite') : null}
          {pracasComGente.map((s) => chip(filtro.praca === s, `só ${s}`, contagens.porPraca[s], () => filtrar({ praca: filtro.praca === s ? null : s }), s))}
        </div>
      )}

      <div className={`cfg-tabela-pessoas cfg-tabela-acesso${podeMudar ? ' com-marca' : ''}`} role="table" aria-label="As pessoas e os papéis" aria-rowcount={linhas.length + 1}>
        <div className="cfg-tp-cabeca" role="row">
          {podeMudar && (
            <span role="columnheader" className="c-marca">
              <input ref={caixaDoTopo} type="checkbox" className="cfg-marca" aria-label="Marcar todas as que estão à vista" checked={marcacao === 'todas'} disabled={!linhas.some(marcavel)} onChange={marcarAVista} />
            </span>
          )}
          {COLUNAS.map((c) => (
            <span key={c.nome} role="columnheader" className={c.classe} aria-sort={c.id && ordem.coluna === c.id ? (ordem.sentido === 'asc' ? 'ascending' : 'descending') : undefined}>
              {c.id ? (
                <button type="button" className="cfg-ordem" onClick={() => setOrdem((o) => proximaOrdem(o, c.id!))}>
                  {c.nome}
                  <span className={`cfg-ordem-seta${ordem.coluna === c.id ? ` ${ordem.sentido}` : ''}`} aria-hidden>
                    <Icone nome="baixo" tam={12} />
                  </span>
                </button>
              ) : (
                c.nome
              )}
            </span>
          ))}
        </div>
        <div className="cfg-tp-corpo" ref={corpo} role="rowgroup">
          <Vagas itens={linhas} chave={(p) => p.email} vazio={busca.trim() ? <NadaNaBusca termo={busca} onde="nas pessoas" /> : <Vazio pequeno>ninguém</Vazio>}>
            {(p) => {
              const pode = podeMudar && marcavel(p);
              const marcada = marcadasVivas.has(p.email);
              return (
                <div className={`cfg-tp-linha${marcada ? ' marcada' : ''}`} role="row" data-card={p.email} data-email={p.email}>
                  {podeMudar && (
                    <span role="cell" className="c-marca">
                      {pode && <input type="checkbox" className="cfg-marca" aria-label={`Marcar ${nomeDe(p)}`} checked={marcada} onChange={(e) => marcar(p.email, e.target.checked)} />}
                    </span>
                  )}
                  <span role="cell" className="c-nome">
                    <b className={p.entrouEm ? 'entrou' : 'ainda-nao'} title={p.entrouEm ? undefined : 'ainda não entrou no PROMeiro'}>
                      {quebraNoArroba(nomeDe(p))}
                    </b>
                    {p.eu && <span className="cfg-selo-voce">você</span>}
                    {p.mestra && (
                      <span className="cfg-selo-mestra" title={`${naChaveMestra()}: sempre administrador`}>
                        <Icone nome="chave" tam={11} /> chave-mestra
                      </span>
                    )}
                  </span>
                  <span role="cell" className="c-email">
                    {p.nome && <span>{p.email}</span>}
                    {/* sem lugar para a coluna Entrou, a data vai ao lado do e-mail */}
                    <small className="c-entrou-junto">{p.entrouEm ? `entrou em ${diaCurto(p.entrouEm)}` : 'ainda não entrou'}</small>
                  </span>
                  <span role="cell" className="c-papel">
                    <button type="button" className="cfg-papel-da-pessoa" aria-haspopup="dialog" disabled={!podeMudar || p.mestra || p.eu} title={p.eu ? 'Não dá para mudar o seu próprio papel.' : p.mestra ? 'Chave-mestra: sempre administrador.' : undefined} onClick={abrir(p.email, 'papel')}>
                      {nomeDoPapel(p.papel)}
                      {podeMudar && !p.mestra && !p.eu && <Icone nome="baixo" tam={11} />}
                    </button>
                  </span>
                  <span role="cell" className="c-pracas">
                    <button type="button" className={`cfg-pracas-da-pessoa${p.pracas ? ' limitada' : ''}`} aria-haspopup="dialog" disabled={!podeMudar || p.mestra} aria-label={`Praças de ${nomeDe(p)}: ${textoDasPracas(p.pracas)}`} onClick={abrir(p.email, 'pracas')}>
                      {textoDasPracas(p.pracas)}
                    </button>
                  </span>
                  <span role="cell" className="c-entrou" title={p.entrouEm ? quando(p.entrouEm) : undefined}>
                    {p.entrouEm ? diaCurto(p.entrouEm) : 'ainda não'}
                  </span>
                </div>
              );
            }}
          </Vagas>
        </div>
      </div>
      {podeMudar && (nMarcadas > 0 || barraSaindo) && (
        <div className={`cfg-selecao${nMarcadas ? '' : ' saindo'}`} role="region" aria-label="As marcadas" inert={!nMarcadas || undefined}>
          <span className="cfg-selecao-n">{plural(nMarcadas || ultimoN.current, 'marcada', 'marcadas')}</span>
          <button type="button" className="cfg-selecao-botao" aria-haspopup="dialog" onClick={abrir(GRUPO, 'papel')}>
            Mudar o papel <Icone nome="baixo" tam={12} />
          </button>
          <button type="button" className="cfg-selecao-botao" aria-haspopup="dialog" onClick={abrir(GRUPO, 'pracas')}>
            Mudar as praças <Icone nome="baixo" tam={12} />
          </button>
          <button type="button" className="botao-texto cfg-selecao-desmarcar" onClick={() => setMarcadas(new Set())}>
            desmarcar
          </button>
        </div>
      )}

      {(ignoradas.length > 0 || pessoas.ignoradas.length > 0) && (
        <details className="cfg-ignoradas">
          <summary>ignoradas · {ignoradas.length + pessoas.ignoradas.length}</summary>
          {ignoradas.map((p) => (
            <div className="cfg-tudo-l" key={p.email} data-email={p.email}>
              <span className="cfg-tudo-rotulo">{nomeDe(p)}</span>
              <span className="cfg-tudo-valor">{p.email}</span>
              {podeMudar && (
                <button type="button" className="botao-texto" onClick={() => void mudar({ acao: 'voltarPessoa', email: p.email }, `${nomeDe(p)} voltou para a espera.`)}>
                  desfazer
                </button>
              )}
            </div>
          ))}
          {pessoas.ignoradas.map((x) => (
            <div className="cfg-tudo-l" key={x.chave} data-chave={x.chave}>
              <span className="cfg-tudo-rotulo">{x.nome}</span>
              <span className="cfg-tudo-valor">
                {x.tipo === 'entrou' ? 'apareceu na produção' : 'sem produção há 60 dias'}
                {x.em ? ` · ignorada em ${quando(x.em)}` : ''}
              </span>
              {podeMudar && (
                <button type="button" className="botao-texto" disabled={ocupado} onClick={() => void fazer({ acao: 'desfazer', chave: x.chave }, `${x.nome} voltou para as novidades.`)}>
                  desfazer
                </button>
              )}
            </div>
          ))}
          {pessoas.verificadoEm && <p className="cfg-nota">A produção da arte foi olhada em {quando(pessoas.verificadoEm)}; o PROMeiro olha de novo uma vez por dia.</p>}
        </details>
      )}

      {adicionando && (
        <CardAberto origem={adicionando} titulo="cfg-nova-pessoa-titulo" fechar={() => setAdicionando(null)}>
          <PessoaNova nova={nova} setNova={setNova} nomeDoPapel={nomeDoPapel} escolherPapel={abrir(NOVA, 'papel')} mudar={mudar} />
        </CardAberto>
      )}

      {escolha?.o === 'papel' && (
        <BalaoDeEscolha
          titulo={escolha.quem === GRUPO ? `O papel das ${plural(nMarcadas, 'marcada', 'marcadas')}` : daEscolha ? `O papel de ${nomeDe(daEscolha)}` : 'O papel de quem chega'}
          ancora={escolha.ancora}
          opcoes={papeis.map((p) => ({ id: p.id, nome: p.nome, nota: misturaDe(p.id) ? `junta ${misturaDe(p.id)}` : p.id === 'convidado' ? 'sem função' : p.herda ? `tudo do ${nomeDoPapel(p.herda)}${p.proprias.length ? ` e mais ${p.proprias.length}` : ''}` : `${p.permissoes.length} permissões`, desligada: !!misturaDe(p.id) }))}
          candidatos={[]}
          atuais={escolha.quem === GRUPO ? [] : [daEscolha?.papel ?? nova.papel]}
          emOrdem
          escolher={(id) => (escolha.quem === GRUPO ? emGrupo({ papel: id }) : daEscolha ? escolherPapel(daEscolha, id) : (setNova({ ...nova, papel: id }), setEscolha(null)))}
          fechar={() => setEscolha(null)}
        />
      )}
      {escolha?.o === 'pracas' && (escolha.quem === GRUPO || daEscolha) && (
        <BalaoDeEscolha
          titulo={escolha.quem === GRUPO ? `As praças das ${plural(nMarcadas, 'marcada', 'marcadas')}` : `As praças de ${nomeDe(daEscolha!)}`}
          ancora={escolha.ancora}
          opcoes={[{ id: 'todas', nome: 'todas', nota: 'sem limite', desligada: false }, ...(pessoas.pracas ?? []).map((s) => ({ id: s, nome: escolha.quem === GRUPO ? `só ${s}` : s, nota: '', desligada: false }))]}
          candidatos={[]}
          atuais={escolha.quem === GRUPO ? [] : (daEscolha!.pracas ?? ['todas'])}
          varios={escolha.quem !== GRUPO}
          emOrdem
          escolher={(id) => (escolha.quem === GRUPO ? emGrupo({ pracas: id === 'todas' ? null : [id] }) : escolherPraca(daEscolha!, id))}
          fechar={() => setEscolha(null)}
        />
      )}
      <CaixinhaDoDesfazer caixinha={desfazerAdiado ?? caixinha} />
    </SecaoDaConfiguracao>
  );
}

/** "+ Adicionar pelo e-mail", no card aberto: o e-mail, o nome e o papel de quem ainda não entrou. */
function PessoaNova({ nova, setNova, nomeDoPapel, escolherPapel, mudar }: { nova: { email: string; nome: string; papel: string; ok: boolean }; setNova: (n: { email: string; nome: string; papel: string; ok: boolean }) => void; nomeDoPapel: (id: string) => string; escolherPapel: (e: React.MouseEvent<HTMLElement>) => void; mudar: Mudar }) {
  const fechar = useFecharCardAberto();
  return (
    <div className="cfg-nova-pessoa">
      <header className="cfg-nova-pessoa-topo">
        <h2 id="cfg-nova-pessoa-titulo">Adicionar pelo e-mail</h2>
        <FecharOCardAberto />
      </header>
      <form
        className="cfg-nova-pessoa-form"
        onSubmit={(e) => {
          e.preventDefault();
          const a: AcaoNasPessoas = { acao: 'adicionar', email: nova.email, nome: nova.nome, ...(nova.papel !== 'convidado' ? { papel: nova.papel } : { ok: nova.ok }) };
          void mudar(a, `${nova.nome || nova.email.trim()} adicionado: quando entrar, já cai com isso.`).then((ok) => {
            if (!ok) return;
            setNova({ email: '', nome: '', papel: 'convidado', ok: true });
            fechar();
          });
        }}
      >
        <p className="cfg-nota">Quem ainda não entrou: o e-mail, o nome e o papel. Quando entrar, já cai com eles.</p>
        <label>
          E-mail
          <input id="cfg-nova-pessoa" type="email" value={nova.email} onChange={(e) => setNova({ ...nova, email: e.target.value })} placeholder="nome@empresa.com" autoFocus />
        </label>
        <label>
          Nome
          <input value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} placeholder="o nome (opcional)" maxLength={120} />
        </label>
        <div className="cfg-nova-pessoa-papel">
          <span>Papel</span>
          <button type="button" className="cfg-papel-da-pessoa" aria-haspopup="dialog" aria-label={`O papel: ${nomeDoPapel(nova.papel)}`} onClick={escolherPapel}>
            {nomeDoPapel(nova.papel)} <Icone nome="baixo" tam={11} />
          </button>
          {nova.papel === 'convidado' && (
            <Interruptor ligado={nova.ok} mudar={(ok) => setNova({ ...nova, ok })}>
              com o OK (vê tudo)
            </Interruptor>
          )}
        </div>
        <div className="cfg-nova-pessoa-acoes">
          <button type="button" className="botao-texto" onClick={fechar}>
            cancelar
          </button>
          <button className="botao primario" disabled={!nova.email.trim()}>
            Adicionar
          </button>
        </div>
      </form>
    </div>
  );
}
