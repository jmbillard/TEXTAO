import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { lerEscalaDaArte, marcarExcecaoDaArte, mudarPadraoDaArte, tirarExcecaoDaArte, voltarExcecaoDaArte, type SemanaDaEscalaDaArte } from '../dados/armazenamento';
import { DIAS_CURTOS, DIA_SEM_HORARIO, ORDEM_DOS_DIAS, diasEscritos, naoBatePonto, nomeDaExcecao, semanaDaArte, type CelulaDaArte, type ExcecaoDaArte } from '../modelo/escalaDaArte';
import { diaEmSaoPaulo, segundaDaSemana } from '../modelo/pauta';
import { BalaoDeEscolha, type OpcaoDoBalao } from './BalaoDeEscolha';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';
import { Icone } from './icones';
import { Vazio } from './pecas';
import { TopoDaSecao, casaComABusca, plural } from './pecasDaConfiguracao';
import { SemanaDaEscala, type CelulaDaSemana, type LinhaDaSemana } from './SemanaDaEscala';
import { Vagas } from './vagas';
import './configuracao.css';

/* A escala da arte (#224), na Configuração › Arte: o padrão de cada pessoa da arte (o turno da arte e os dias
   da semana), na tabela das pessoas, e as exceções por data (folga, férias, troca e plantão), num calendário curto por
   semana. Todos veem; quem tem a permissão "escala da arte" muda (o servidor confere), e cada mudança vai na hora, com
   a caixinha do desfazer. A semana anda como a da Pauta: as setas, o gesto de lado, o período que conta e o "voltar
   para hoje". As regras ficam em modelo/escalaDaArte.ts. */

const AJUDA =
  'Quais dias e em que turno da arte cada designer trabalha. O padrão é fixo: o turno e os dias da semana. Por cima dele entram as exceções por data: a folga, as férias (um período), a troca de turno e o plantão (trabalhar num dia fora do padrão). Quem tem um papel que não bate ponto (a marca fica nos Papéis) tem só os dias, sem turno e sem horário, e cada dia trabalhado conta uma diária inteira. As pessoas da arte são as do papel Designer e as do Produtor do design. Muda quem tem a permissão "escala da arte". As diárias contam por aqui.';

type Pessoa = SemanaDaEscalaDaArte['pessoas'][number];
const diaCurto = (d: string) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;

/** O que a célula escreve: o turno (e o horário), ou o motivo de não trabalhar. */
function textoDaCelula(c: CelulaDaArte, horario: (id: string) => string) {
  // #383: quem não bate ponto trabalha o dia sem turno nem horário
  if (c.trabalhou) return { titulo: c.turno?.nome ?? DIA_SEM_HORARIO, sub: c.turno ? horario(c.turno.id) : '', marca: c.motivo === 'padrao' ? '' : nomeDaExcecao(c.motivo) };
  if (c.motivo === 'folga' || c.motivo === 'ferias') return { titulo: nomeDaExcecao(c.motivo), sub: c.motivo === 'ferias' && c.excecao ? `até ${diaCurto(c.excecao.ate)}` : '', marca: '' };
  return { titulo: '', sub: '', marca: '' };
}

/** A escala lida: a semana pedida e o que vale para todas (as pessoas, os turnos e o padrão), da última leitura. */
function useEscalaDaArte(segunda: string, avisar: (t: string) => void) {
  const [semanas, setSemanas] = useState<Record<string, SemanaDaEscalaDaArte>>({});
  const [ultima, setUltima] = useState<SemanaDaEscalaDaArte | null>(null);
  const [falha, setFalha] = useState('');
  const ler = useCallback((s: string) => {
    lerEscalaDaArte(s).then(
      (r) => {
        setSemanas((m) => ({ ...m, [r.semana]: r }));
        setUltima(r);
        setFalha('');
      },
      (e: Error) => setFalha(e.message || 'Não consegui ler a escala da arte.'),
    );
  }, []);
  useEffect(() => {
    if (!semanas[segunda]) ler(segunda);
  }, [segunda]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Depois de mudar: esquece as outras semanas (as férias atravessam) e relê a de agora. */
  const reler = useCallback(() => {
    setSemanas((m) => (m[segunda] ? { [segunda]: m[segunda] } : {}));
    ler(segunda);
  }, [segunda, ler]);
  const fazer = useCallback(
    async (acao: () => Promise<unknown>) => {
      try {
        await acao();
        return true;
      } catch (e) {
        avisar((e as Error).message || 'Não consegui mudar a escala da arte.');
        return false;
      } finally {
        reler();
      }
    },
    [avisar, reler],
  );
  return { semanas, ultima, falha, fazer };
}

/** A seção Escala da arte da página Arte (#368). */
export function SecaoDaEscalaDaArte({ busca, celular, avisar, aoAchar }: { busca: string; celular: boolean; avisar: (t: string) => void; aoAchar?: (achou: boolean) => void }) {
  const hoje = diaEmSaoPaulo();
  const [segunda, setSegunda] = useState(() => segundaDaSemana(hoje, hoje));
  const { semanas, ultima, falha, fazer } = useEscalaDaArte(segunda, avisar);
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  const comDesfazer = (texto: ReactNode, desfazer: () => Promise<unknown>) => {
    const id = Date.now();
    setCaixinha({ id, texto, fechar: () => setCaixinha((c) => (c?.id === id ? null : c)), desfazer: () => (setCaixinha(null), void fazer(desfazer)) });
  };
  const podeMudar = !!ultima?.podeMudar && !celular;
  const todas = ultima?.pessoas ?? [];
  const pessoas = casaComABusca(busca, 'escala da arte', 'folga', 'férias', 'plantão') ? todas : todas.filter((p) => casaComABusca(busca, p.nome, p.email));
  const turnos = ultima?.turnos ?? [];
  const nomeDoTurno = (id: string | null) => turnos.find((t) => t.id === id)?.nome ?? id ?? '';
  const nDaSemana = semanas[segunda]?.excecoes.length ?? 0;
  // com a busca, a seção só fica quando acha alguém (ou o nome dela); a página diz "nada" quando nenhuma acha
  const achou = !busca.trim() || !ultima || pessoas.length > 0 || casaComABusca(busca, 'escala da arte', 'folga', 'férias', 'plantão');
  useEffect(() => aoAchar?.(achou), [achou, aoAchar]);
  if (!achou) return <CaixinhaDoDesfazer caixinha={caixinha} />;
  return (
    <section className="cfg-secao cfg-escala-arte" aria-labelledby="cfg-escala-arte" data-secao="escala-arte">
      <TopoDaSecao
        id="cfg-escala-arte"
        titulo="Escala da arte"
        ajuda={AJUDA}
        cor={falha ? 'falta' : 'ok'}
        resumo={ultima ? `${plural(ultima.pessoas.length, 'pessoa da arte', 'pessoas da arte')} · ${plural(nDaSemana, 'exceção na semana', 'exceções na semana')}` : falha ? 'não consegui ler' : 'lendo…'}
        verTudo={null}
        alternarVerTudo={() => {}}
      />
      <div className="cfg-secao-corpo">
        {falha && <p className="cfg-falha">{falha}</p>}
        {ultima && (
          <TabelaDoPadrao
            pessoas={pessoas}
            dados={ultima}
            podeMudar={podeMudar}
            busca={busca}
            mudar={(p, turno, dias) => {
              const antes = ultima.padroes.find((x) => x.email === p.email) ?? { turno: null, dias: [] as number[] };
              void fazer(() => mudarPadraoDaArte(p.email, turno, dias)).then(
                (ok) => ok && comDesfazer(`${p.nome}: ${turno ? `${nomeDoTurno(turno)}, ${diasEscritos(dias)}` : naoBatePonto(p.email, ultima) && dias.length ? diasEscritos(dias) : 'sem padrão'}.`, () => mudarPadraoDaArte(p.email, antes.turno, antes.dias)),
              );
            }}
          />
        )}
        {ultima && (
          <SemanaDaArte
            segunda={segunda}
            hoje={hoje}
            irPara={setSegunda}
            semanas={semanas}
            pessoas={pessoas}
            podeMudar={podeMudar}
            marcar={(p, x, rotulo) => {
              let feito: { excecao: ExcecaoDaArte; substituidas: string[] } | null = null;
              void fazer(async () => (feito = await marcarExcecaoDaArte({ ...x, email: p.email }))).then(
                (ok) =>
                  ok &&
                  feito &&
                  comDesfazer(`${p.nome}: ${rotulo}.`, async () => {
                    await tirarExcecaoDaArte(feito!.excecao.id);
                    for (const id of feito!.substituidas) await voltarExcecaoDaArte(id);
                  }),
              );
            }}
            tirar={(p, x) => void fazer(() => tirarExcecaoDaArte(x.id)).then((ok) => ok && comDesfazer(`${p.nome}: sem a ${nomeDaExcecao(x.tipo)} de ${diaCurto(x.de)}.`, () => voltarExcecaoDaArte(x.id)))}
          />
        )}
      </div>
      <CaixinhaDoDesfazer caixinha={caixinha} />
    </section>
  );
}

/** O padrão: uma linha por pessoa da arte (a mesma tabela densa das Pessoas), com o turno (o balão de escolher) e os
    dias da semana (um botão por dia, de segunda a domingo). */
function TabelaDoPadrao({ pessoas, dados, podeMudar, busca, mudar }: { pessoas: Pessoa[]; dados: SemanaDaEscalaDaArte; podeMudar: boolean; busca: string; mudar: (p: Pessoa, turno: string | null, dias: number[]) => void }) {
  const [balao, setBalao] = useState<{ email: string; ancora: DOMRect } | null>(null);
  const padraoDe = (email: string) => dados.padroes.find((x) => x.email === email) ?? { email, turno: null, dias: [] as number[] };
  const aberta = balao && pessoas.find((p) => p.email === balao.email);
  const opcoes: OpcaoDoBalao[] = [...dados.turnos.map((t) => ({ id: t.id, nome: t.nome, nota: t.horario, desligada: false })), { id: '', nome: 'Sem turno', nota: 'fora da escala', desligada: false }];
  return (
    <div className="cfg-tabela-pessoas cfg-tabela-padrao" role="table" aria-label="O padrão de cada pessoa da arte">
      <div className="cfg-tp-cabeca" role="row">
        <span role="columnheader">Pessoa</span>
        <span role="columnheader">Turno</span>
        <span role="columnheader">Dias</span>
      </div>
      <div className="cfg-tp-corpo" role="rowgroup">
        <Vagas itens={pessoas} chave={(p) => p.email} vazio={busca.trim() ? <Vazio pequeno>ninguém com “{busca.trim()}”</Vazio> : <Vazio pequeno>ninguém da arte ainda</Vazio>}>
          {(p) => {
            const padrao = padraoDe(p.email);
            // #383: quem não bate ponto tem só os dias: sem o turno
            const semPonto = naoBatePonto(p.email, dados);
            return (
              <div className="cfg-tp-linha" role="row" data-email={p.email}>
                <span role="cell" className="c-nome">
                  <b className="entrou">{p.nome}</b>
                </span>
                <span role="cell" className="c-turno">
                  {semPonto ? (
                    <span className="cfg-sem-horario" aria-label={`${p.nome} não bate ponto: sem turno e sem horário`}>
                      sem horário
                    </span>
                  ) : (
                  <button type="button" className="cfg-papel-da-pessoa" aria-haspopup="dialog" disabled={!podeMudar} aria-label={`Turno de ${p.nome}: ${padrao.turno ? dados.turnos.find((t) => t.id === padrao.turno)?.nome ?? padrao.turno : 'sem turno'}`} onClick={(e) => setBalao({ email: p.email, ancora: e.currentTarget.getBoundingClientRect() })}>
                    {padrao.turno ? (dados.turnos.find((t) => t.id === padrao.turno)?.nome ?? padrao.turno) : 'sem turno'}
                    {podeMudar && <Icone nome="baixo" tam={11} />}
                  </button>
                  )}
                </span>
                <span role="cell" className="c-dias" aria-label={`Dias de ${p.nome}: ${diasEscritos(padrao.dias)}`}>
                  {ORDEM_DOS_DIAS.map((d) => {
                    const tem = padrao.dias.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        className="cfg-dia-do-padrao"
                        aria-pressed={tem}
                        disabled={!podeMudar}
                        title={DIAS_CURTOS[d]}
                        aria-label={`${DIAS_CURTOS[d]}${tem ? ', trabalha' : ''}`}
                        onClick={() => mudar(p, semPonto ? null : (padrao.turno ?? dados.turnos[0]?.id ?? null), tem ? padrao.dias.filter((x) => x !== d) : [...padrao.dias, d].sort())}
                      >
                        {DIAS_CURTOS[d].slice(0, 1).toUpperCase()}
                      </button>
                    );
                  })}
                </span>
              </div>
            );
          }}
        </Vagas>
      </div>
      {aberta && balao && (
        <BalaoDeEscolha
          titulo="Turno"
          subtitulo={aberta.nome}
          ancora={balao.ancora}
          busca={false}
          emOrdem
          largura={260}
          opcoes={opcoes}
          candidatos={[]}
          atuais={[padraoDe(aberta.email).turno ?? '']}
          fechar={() => setBalao(null)}
          escolher={(id) => {
            setBalao(null);
            const padrao = padraoDe(aberta.email);
            mudar(aberta, id || null, id && !padrao.dias.length ? [1, 2, 3, 4, 5] : padrao.dias);
          }}
        />
      )}
    </div>
  );
}

/** O calendário curto da semana (a `SemanaDaEscala`, a mesma da escala da equipe do Hoje, #320): uma linha por pessoa,
    uma célula por dia; quem pode mudar abre o balão da célula (folga, troca, plantão, férias ou tirar a exceção). */
function SemanaDaArte({
  segunda,
  hoje,
  irPara,
  semanas,
  pessoas,
  podeMudar,
  marcar,
  tirar,
}: {
  segunda: string;
  hoje: string;
  irPara: (s: string) => void;
  semanas: Record<string, SemanaDaEscalaDaArte>;
  pessoas: Pessoa[];
  podeMudar: boolean;
  marcar: (p: Pessoa, x: { tipo: ExcecaoDaArte['tipo']; de: string; ate?: string; turno?: string | null }, rotulo: string) => void;
  tirar: (p: Pessoa, x: ExcecaoDaArte) => void;
}) {
  const [balao, setBalao] = useState<{ email: string; dia: string; ancora: DOMRect } | null>(null);
  // o balão é da semana da célula que o abriu
  const daCelula = balao ? segundaDaSemana(balao.dia, hoje) : segunda;
  const dados = semanas[daCelula];
  const semana = dados ? semanaDaArte(pessoas, daCelula, dados, dados.turnos) : null;
  const linhasDe = (m: string): LinhaDaSemana[] | null => {
    const d = semanas[m];
    if (!d) return null;
    const hor = (id: string) => (d.turnos.find((t) => t.id === id)?.horario ?? '').replace(' às ', '–');
    return semanaDaArte(pessoas, m, d, d.turnos).linhas.map(({ pessoa, celulas }) => ({
      chave: pessoa.email,
      quem: pessoa.nome,
      atributos: { 'data-email': pessoa.email },
      celulas: celulas.map((cel): CelulaDaSemana => {
        const t = textoDaCelula(cel, hor);
        const estado = cel.trabalhou ? (cel.motivo === 'padrao' ? 'trabalha' : 'excecao') : cel.motivo === 'folga' || cel.motivo === 'ferias' ? 'ausente' : 'livre';
        const rotulo = `${pessoa.nome}, ${diaCurto(cel.dia)}: ${cel.trabalhou ? `${cel.turno?.nome ?? DIA_SEM_HORARIO}${t.marca ? ` (${t.marca})` : ''}` : t.titulo || 'não trabalha'}`;
        return { dia: cel.dia, estado, titulo: t.titulo, sub: t.sub, marca: t.marca, rotulo, abrir: podeMudar ? (ancora) => setBalao({ email: pessoa.email, dia: cel.dia, ancora }) : undefined };
      }),
    }));
  };
  return (
    <>
      <SemanaDaEscala segunda={segunda} hoje={hoje} irPara={irPara} linhasDe={linhasDe} titulo="Semana" rotulo="A escala da arte na semana" vazio={<Vazio pequeno>ninguém</Vazio>} />
      {balao && semana && dados && (
        <BalaoDaCelula
          {...balao}
          pessoa={semana.linhas.find((l) => l.pessoa.email === balao.email)!.pessoa}
          celula={semana.linhas.find((l) => l.pessoa.email === balao.email)!.celulas.find((x) => x.dia === balao.dia)!}
          turnos={dados.turnos}
          semPonto={naoBatePonto(balao.email, dados)}
          fechar={() => setBalao(null)}
          marcar={(x, rotulo) => (setBalao(null), marcar(semana.linhas.find((l) => l.pessoa.email === balao.email)!.pessoa, x, rotulo))}
          tirar={(x) => (setBalao(null), tirar(semana.linhas.find((l) => l.pessoa.email === balao.email)!.pessoa, x))}
        />
      )}
    </>
  );
}

/** O balão de uma célula: o que dá para marcar no dia (o mesmo balão de escolher das Pessoas e do prazo) e, no pé, as
    férias a partir dele, até o dia escolhido. */
function BalaoDaCelula({
  dia,
  ancora,
  pessoa,
  celula,
  turnos,
  semPonto,
  fechar,
  marcar,
  tirar,
}: {
  dia: string;
  ancora: DOMRect;
  pessoa: Pessoa;
  celula: CelulaDaArte;
  turnos: SemanaDaEscalaDaArte['turnos'];
  /** #383: a pessoa não bate ponto: sem a troca de turno, e o plantão vai sem turno */
  semPonto: boolean;
  fechar: () => void;
  marcar: (x: { tipo: ExcecaoDaArte['tipo']; de: string; ate?: string; turno?: string | null }, rotulo: string) => void;
  tirar: (x: ExcecaoDaArte) => void;
}) {
  const [ate, setAte] = useState(dia);
  const trabalhaPeloPadrao = celula.trabalhou && celula.motivo === 'padrao';
  const turnoDoDia = celula.trabalhou ? (celula.turno?.id ?? null) : null;
  const opcoes: (OpcaoDoBalao & { fazer: () => void })[] = [];
  const quando = diaCurto(dia);
  if (celula.trabalhou) opcoes.push({ id: 'folga', nome: 'Folga', nota: 'não trabalha no dia', desligada: false, fazer: () => marcar({ tipo: 'folga', de: dia }, `folga ${quando}`) });
  if (semPonto && !celula.trabalhou) opcoes.push({ id: 'plantao', nome: 'Plantão', nota: 'trabalha no dia, sem horário', desligada: false, fazer: () => marcar({ tipo: 'plantao', de: dia }, `plantão ${quando}`) });
  for (const t of semPonto ? [] : turnos) {
    if (t.id === turnoDoDia) continue;
    if (celula.trabalhou) opcoes.push({ id: `troca-${t.id}`, nome: `Troca para a ${t.nome}`, nota: t.horario, desligada: false, fazer: () => marcar({ tipo: 'troca', de: dia, turno: t.id }, `troca para a ${t.nome} ${quando}`) });
    else opcoes.push({ id: `plantao-${t.id}`, nome: `Plantão na ${t.nome}`, nota: t.horario, desligada: false, fazer: () => marcar({ tipo: 'plantao', de: dia, turno: t.id }, `plantão na ${t.nome} ${quando}`) });
  }
  const x = celula.excecao;
  if (x) opcoes.push({ id: 'tirar', nome: x.tipo === 'ferias' ? `Tirar as férias (${diaCurto(x.de)} a ${diaCurto(x.ate)})` : `Tirar a ${nomeDaExcecao(x.tipo)}`, nota: trabalhaPeloPadrao ? '' : 'volta ao padrão', desligada: false, fazer: () => tirar(x) });
  return (
    <BalaoDeEscolha
      titulo={pessoa.nome}
      subtitulo={quando}
      ancora={ancora}
      busca={false}
      emOrdem
      largura={290}
      className="cfg-balao-arte"
      opcoes={opcoes}
      candidatos={[]}
      atuais={[]}
      fechar={fechar}
      escolher={(id) => opcoes.find((o) => o.id === id)?.fazer()}
      pe={
        <form
          className="cfg-arte-ferias"
          onSubmit={(e) => {
            e.preventDefault();
            if (ate >= dia) marcar({ tipo: 'ferias', de: dia, ate }, `férias de ${quando} a ${diaCurto(ate)}`);
          }}
        >
          <label>
            Férias de {quando} até
            <input type="date" value={ate} min={dia} onChange={(e) => setAte(e.target.value)} aria-label="O último dia de férias" />
          </label>
          <button type="submit" className="botao-texto" disabled={!ate || ate < dia}>
            Marcar
          </button>
        </form>
      }
    />
  );
}
