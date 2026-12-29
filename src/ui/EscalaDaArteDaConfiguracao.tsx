import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { confirmarPlantaoDaArte, desconfirmarPlantaoDaArte, lerEscalaDaArte, marcarExcecaoDaArte, marcarTrocaDaSupervisao, mudarPadraoDaArte, mudarRodizioDaSupervisao, tirarExcecaoDaArte, tirarTrocaDaSupervisao, voltarExcecaoDaArte, voltarTrocaDaSupervisao, type SemanaDaEscalaDaArte } from '../dados/armazenamento';
import { chaveDaSupervisao, ehFimDeSemana, plantaoQueComecaEm, supervisaoNoDia, type RodizioDaSupervisao, type TrocaDaSupervisao } from '../modelo/supervisaoDoPlantao';
import { horarioEntendido, horarioNaTela, lerHorario } from '../modelo/escala';
import { Bolinha } from './pecasDoCard';
import { useMedia } from './useMedia';
import { horaCurta, horasNoCelular } from '../modelo/prazo';
import { DIAS_CURTOS, DIA_SEM_HORARIO, ORDEM_DOS_DIAS, ausenciaDoSupervisor, diasEscritos, naoBatePonto, naoFazPlantao, nomeDaExcecao, nomeDoMotivo, semanaDaArte, type CelulaDaArte, type ExcecaoDaArte } from '../modelo/escalaDaArte';
import { diaEmSaoPaulo, diasDaEscalaDesde, diasDaSemana, segundaDaSemana, segundasDosDias } from '../modelo/pauta';
import { BalaoDeEscolha, type OpcaoDoBalao } from './BalaoDeEscolha';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';
import { Icone } from './icones';
import { Vazio } from './pecas';
import { SecaoDaConfiguracao, casaComABusca, plural, quandoFoi, quebraNoArroba } from './pecasDaConfiguracao';
import { SemanaDaEscala, type CelulaDaSemana, type LinhaDaSemana } from './SemanaDaEscala';
import { Vagas } from './vagas';
import { TextoDaBolinha } from './TextoDaBolinha';
import './configuracao.css';

/* A escala da arte (#224), na Configuração › Design: o padrão de cada pessoa da arte (o turno da arte e os dias
   da semana), na tabela das pessoas, e as exceções por data (folga, férias, troca e plantão), num calendário curto por
   semana. Todos veem; quem tem a permissão "escala da arte" muda (o servidor confere), e cada mudança vai na hora, com
   a caixinha do desfazer. A semana anda como a da Pauta: as setas, o gesto de lado, o período que conta e o "voltar
   para hoje". As regras ficam em modelo/escalaDaArte.ts. A supervisão do plantão (#384): a marca de quem supervisiona e
   a ordem do rodízio, com o início, logo abaixo do padrão; na semana, a linha da supervisão (quem supervisiona cada fim
   de semana; a troca à mão e o feriado pelo balão da célula). No plantão, o horário da pessoa no dia: um dos turnos de
   plantão (Configuração › Design) ou escrito à mão. */

const AJUDA =
  'Quais dias e em que turno do design cada designer trabalha. O padrão é fixo: o turno e os dias da semana. Por cima dele entram as exceções por data: a folga, as férias (um período), a troca de turno e o plantão (trabalhar num dia fora do padrão, num dos turnos de plantão ou num horário escrito à mão). A supervisão do plantão é um rodízio por fim de semana entre as pessoas marcadas, na ordem escolhida; a troca de um fim de semana e o supervisor de um feriado vão à mão, na linha da supervisão, sem deslocar o rodízio. Quem tem um papel que não bate ponto (a marca fica nos Papéis) tem só os dias, sem turno e sem horário, e cada dia trabalhado conta uma diária inteira. Quem tem um papel que não faz plantão (a marca também fica nos Papéis) não fica de plantão. O rodízio da supervisão não pula sozinho: o supervisor de folga ou de férias vem avisado na linha da supervisão, para a troca à mão; supervisionar num dia de folga conta como dia trabalhado. As pessoas do design são as do papel Designer e as do Produtor do design. Muda quem tem a permissão "escala do design". As diárias contam por aqui.';

type Pessoa = SemanaDaEscalaDaArte['pessoas'][number];
/** O que a célula marca: o tipo, o dia (e o fim, nas férias), o turno e, no plantão à mão (#384), o horário. */
type MarcarNaCelula = { tipo: ExcecaoDaArte['tipo']; de: string; ate?: string; turno?: string | null; horario?: string };
const diaCurto = (d: string) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;

/** "8h–17h", das horas do dia trabalhado; '' sem elas. */
const horasDoDia = (c: Extract<CelulaDaArte, { trabalhou: true }>) => (c.inicio && c.fim ? `${horaCurta(c.inicio.slice(11, 16))}–${horaCurta(c.fim.slice(11, 16))}` : '');

/** O que a célula escreve: o turno (e o horário), ou o motivo de não trabalhar. */
function textoDaCelula(c: CelulaDaArte, horario: (id: string) => string) {
  // #383: quem não bate ponto trabalha o dia sem turno nem horário
  // #384: o plantão num turno de plantão ou à mão: as horas do próprio dia
  // #394: o plantão de quem não bate ponto, com o horário total do plantão do dia; a supervisão num dia de folga
  if (c.trabalhou) return { titulo: c.turno?.nome ?? DIA_SEM_HORARIO, sub: (c.turno && horario(c.turno.id)) || horasDoDia(c), marca: nomeDoMotivo(c.motivo) };
  if (c.motivo === 'folga' || c.motivo === 'ferias') return { titulo: nomeDaExcecao(c.motivo), sub: c.motivo === 'ferias' && c.excecao ? `até ${diaCurto(c.excecao.ate)}` : '', marca: '' };
  return { titulo: '', sub: '', marca: '' };
}

const comArtigo = (tipo: ExcecaoDaArte['tipo']) => `${{ folga: 'a', ferias: 'as', plantao: 'o', troca: 'a' }[tipo]} ${nomeDaExcecao(tipo)}`;

/** A escala lida: a semana pedida e o que vale para todas (as pessoas, os turnos e o padrão), da última leitura. */
function useEscalaDaArte(inicio: string, avisar: (t: string) => void) {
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
      (e: Error) => setFalha(e.message || 'Não consegui ler a escala do design.'),
    );
  }, []);
  // os sete dias a partir de `inicio` tocam uma ou duas semanas de segunda a domingo
  const segundas = segundasDosDias(diasDaEscalaDesde(inicio)).join(',');
  useEffect(() => {
    for (const s of segundas.split(',')) if (!semanas[s]) ler(s);
  }, [segundas]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Depois de mudar: esquece as outras semanas (as férias atravessam) e relê as de agora. */
  const reler = useCallback(() => {
    const de = segundas.split(',');
    setSemanas((m) => Object.fromEntries(de.filter((s) => m[s]).map((s) => [s, m[s]])));
    for (const s of de) ler(s);
  }, [segundas, ler]);
  const fazer = useCallback(
    async (acao: () => Promise<unknown>) => {
      try {
        await acao();
        return true;
      } catch (e) {
        avisar((e as Error).message || 'Não consegui mudar a escala do design.');
        return false;
      } finally {
        reler();
      }
    },
    [avisar, reler],
  );
  return { semanas, ultima, falha, fazer };
}

/** A seção Escala da arte da página Design (#368). */
export function SecaoDaEscalaDaArte({ busca, celular, avisar, aoAchar }: { busca: string; celular: boolean; avisar: (t: string) => void; aoAchar?: (achou: boolean) => void }) {
  const hoje = diaEmSaoPaulo();
  // a semana vai de segunda a domingo, nas colunas da Agenda (no celular, as sete na largura da tela)
  const casa = segundaDaSemana(hoje, hoje);
  const [inicio, setInicio] = useState(casa);
  const { semanas, ultima, falha, fazer } = useEscalaDaArte(inicio, avisar);
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  const comDesfazer = (texto: ReactNode, desfazer: () => Promise<unknown>) => {
    const id = Date.now();
    setCaixinha({ id, texto, fechar: () => setCaixinha((c) => (c?.id === id ? null : c)), desfazer: () => (setCaixinha(null), void fazer(desfazer)) });
  };
  const podeMudar = !!ultima?.podeMudar && !celular;
  const todas = ultima?.pessoas ?? [];
  const pessoas = casaComABusca(busca, 'escala do design', 'folga', 'férias', 'plantão') ? todas : todas.filter((p) => casaComABusca(busca, p.nome, p.email));
  const turnos = ultima?.turnos ?? [];
  const nomeDoTurno = (id: string | null) => turnos.find((t) => t.id === id)?.nome ?? id ?? '';
  const nDaSemana = new Set(segundasDosDias(diasDaEscalaDesde(inicio)).flatMap((s) => semanas[s]?.excecoes.map((x) => x.id) ?? [])).size;
  // com a busca, a seção só fica quando acha alguém (ou o nome dela); a página diz "nada" quando nenhuma acha
  const achou = !busca.trim() || !ultima || pessoas.length > 0 || casaComABusca(busca, 'escala do design', 'folga', 'férias', 'plantão');
  useEffect(() => aoAchar?.(achou), [achou, aoAchar]);
  if (!achou) return <CaixinhaDoDesfazer caixinha={caixinha} />;
  return (
    <>
    <SecaoDaConfiguracao
        id="cfg-escala-arte"
        className="cfg-escala-arte"
        icone="calendario"
        titulo="Escala do design"
        conta={ultima ? { n: ultima.pessoas.length, rotulo: plural(ultima.pessoas.length, 'pessoa do design', 'pessoas do design') } : undefined}
        ajuda={AJUDA}
        cor={falha ? 'falta' : 'ok'}
        resumo={ultima ? plural(nDaSemana, 'exceção na semana', 'exceções na semana') : falha ? 'não consegui ler' : 'lendo…'}
        mudaNoComputador
    >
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
          <RodizioDaSupervisaoNaArte
            pessoas={todas}
            rodizio={ultima.supervisao.rodizio}
            podeMudar={podeMudar}
            mudar={(novo, rotulo) => {
              const antes = ultima.supervisao.rodizio;
              void fazer(() => mudarRodizioDaSupervisao(novo)).then((ok) => ok && comDesfazer(`Supervisão do plantão: ${rotulo}.`, () => mudarRodizioDaSupervisao(antes)));
            }}
          />
        )}
        {ultima && (
          <SemanaDaArte
            inicio={inicio}
            hoje={hoje}
            casa={casa}
            irPara={setInicio}
            semanas={semanas}
            pessoas={pessoas}
            todas={todas}
            podeMudar={podeMudar}
            trocarSupervisor={(dia, p, rotulo) => {
              let feito: { troca: TrocaDaSupervisao; substituidas: string[] } | null = null;
              void fazer(async () => (feito = await marcarTrocaDaSupervisao(dia, p.email))).then(
                (ok) =>
                  ok &&
                  feito &&
                  comDesfazer(`Supervisão do plantão: ${rotulo}.`, async () => {
                    await tirarTrocaDaSupervisao(feito!.troca.id);
                    for (const id of feito!.substituidas) await voltarTrocaDaSupervisao(id);
                  }),
              );
            }}
            voltarAoRodizio={(t, rotulo) => void fazer(() => tirarTrocaDaSupervisao(t.id)).then((ok) => ok && comDesfazer(`Supervisão do plantão: ${rotulo}.`, () => voltarTrocaDaSupervisao(t.id)))}
            confirmarPlantao={(dia, chave, rotulo) => void fazer(() => confirmarPlantaoDaArte(dia)).then((ok) => ok && comDesfazer(`${rotulo}.`, () => desconfirmarPlantaoDaArte(chave)))}
            marcar={(p, x: MarcarNaCelula, rotulo) => {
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
            tirar={(p, x) => void fazer(() => tirarExcecaoDaArte(x.id)).then((ok) => ok && comDesfazer(`${p.nome}: sem ${comArtigo(x.tipo)} de ${diaCurto(x.de)}.`, () => voltarExcecaoDaArte(x.id)))}
          />
        )}
    </SecaoDaConfiguracao>
    <CaixinhaDoDesfazer caixinha={caixinha} />
    </>
  );
}

/** O padrão: uma linha por pessoa da arte (a mesma tabela densa das Pessoas), com o turno (o balão de escolher) e os
    dias da semana (um botão por dia, de segunda a domingo). */
function TabelaDoPadrao({ pessoas, dados, podeMudar, busca, mudar }: { pessoas: Pessoa[]; dados: SemanaDaEscalaDaArte; podeMudar: boolean; busca: string; mudar: (p: Pessoa, turno: string | null, dias: number[]) => void }) {
  const [balao, setBalao] = useState<{ email: string; ancora: DOMRect } | null>(null);
  const padraoDe = (email: string) => dados.padroes.find((x) => x.email === email) ?? { email, turno: null, dias: [] as number[] };
  const aberta = balao && pessoas.find((p) => p.email === balao.email);
  const opcoes: OpcaoDoBalao[] = [...dados.turnos.map((t) => ({ id: t.id, nome: t.nome, nota: horarioNaTela(t.horario), desligada: false })), { id: '', nome: 'Sem turno', nota: 'fora da escala', desligada: false }];
  return (
    <div className="cfg-tabela-pessoas cfg-tabela-padrao" role="table" aria-label="O padrão de cada pessoa do design">
      <div className="cfg-tp-cabeca" role="row">
        <span role="columnheader">Pessoa</span>
        <span role="columnheader">Turno</span>
        <span role="columnheader">Dias</span>
      </div>
      <div className="cfg-tp-corpo" role="rowgroup">
        <Vagas itens={pessoas} chave={(p) => p.email} vazio={busca.trim() ? <Vazio pequeno>ninguém com “{busca.trim()}”</Vazio> : <Vazio pequeno>ninguém do design ainda</Vazio>}>
          {(p) => {
            const padrao = padraoDe(p.email);
            // #383: quem não bate ponto tem só os dias: sem o turno
            const semPonto = naoBatePonto(p.email, dados);
            return (
              <div className="cfg-tp-linha" role="row" data-email={p.email}>
                <span role="cell" className="c-nome">
                  <b className="entrou">{quebraNoArroba(p.nome)}</b>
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
                        <TextoDaBolinha texto={DIAS_CURTOS[d].slice(0, 1).toUpperCase()} />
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
  inicio,
  hoje,
  casa,
  irPara,
  semanas,
  pessoas,
  todas,
  podeMudar,
  marcar,
  tirar,
  trocarSupervisor,
  voltarAoRodizio,
  confirmarPlantao,
}: {
  inicio: string;
  hoje: string;
  casa: string;
  irPara: (s: string) => void;
  semanas: Record<string, SemanaDaEscalaDaArte>;
  pessoas: Pessoa[];
  /** todas as pessoas da arte (sem a busca): os nomes da supervisão */
  todas: Pessoa[];
  podeMudar: boolean;
  marcar: (p: Pessoa, x: MarcarNaCelula, rotulo: string) => void;
  tirar: (p: Pessoa, x: ExcecaoDaArte) => void;
  trocarSupervisor: (dia: string, p: Pessoa, rotulo: string) => void;
  voltarAoRodizio: (t: TrocaDaSupervisao, rotulo: string) => void;
  /** #389: o "Confirmar plantão" (o dia, a chave do plantão para o desfazer e o texto da caixinha) */
  confirmarPlantao: (dia: string, chave: string, rotulo: string) => void;
}) {
  const [balao, setBalao] = useState<{ email: string; dia: string; ancora: DOMRect } | null>(null);
  const [daSupervisao, setDaSupervisao] = useState<{ dia: string; ancora: DOMRect } | null>(null);
  const nomeDe = (email: string) => todas.find((p) => p.email === email)?.nome ?? email;
  // o balão é da semana da célula que o abriu
  const daCelula = balao ? segundaDaSemana(balao.dia, hoje) : segundaDaSemana(inicio, hoje);
  const dados = semanas[daCelula];
  const semana = dados ? semanaDaArte(pessoas, daCelula, dados, dados.turnos) : null;
  // o nome do turno só sai onde o dia não o comporta
  const estreito = useMedia('(max-width: 600px)');
  const linhasDe = (m: string): LinhaDaSemana[] | null => {
    const d = semanas[m];
    if (!d) return null;
    const hor = (id: string) => horarioNaTela(d.turnos.find((t) => t.id === id)?.horario ?? '');
    const linhas = semanaDaArte(pessoas, m, d, d.turnos).linhas.map(({ pessoa, celulas }): LinhaDaSemana => ({
      chave: pessoa.email,
      quem: <span className="cfg-arte-quem-nome">{quebraNoArroba(pessoa.nome)}</span>,
      atributos: { 'data-email': pessoa.email },
      celulas: celulas.map((cel): CelulaDaSemana => {
        const t = textoDaCelula(cel, hor);
        const estado = cel.trabalhou ? (cel.motivo === 'padrao' ? 'trabalha' : 'excecao') : cel.motivo === 'folga' || cel.motivo === 'ferias' ? 'ausente' : 'livre';
        const rotulo = `${pessoa.nome}, ${diaCurto(cel.dia)}: ${cel.trabalhou ? `${cel.turno?.nome ?? DIA_SEM_HORARIO}${t.sub ? `, ${t.sub}` : ''}${t.marca ? ` (${t.marca})` : ''}` : t.titulo || 'não trabalha'}`;
        return { dia: cel.dia, estado, titulo: t.titulo, sub: t.sub, noCelular: estreito && cel.trabalhou && t.sub ? horasNoCelular(t.sub) : undefined, marca: t.marca, destaque: cel.trabalhou && cel.motivo === 'plantao' ? 'plantao' : undefined, rotulo, abrir: podeMudar ? (ancora) => setBalao({ email: pessoa.email, dia: cel.dia, ancora }) : undefined };
      }),
    }));
    // #384: a linha da supervisão do plantão, quando há alguém marcado (ou uma troca na semana)
    if (!d.supervisao.rodizio.ordem.length && !d.supervisao.trocas.length) return linhas;
    const supervisao: LinhaDaSemana = {
      chave: 'supervisao',
      quem: <span className="cfg-arte-quem-nome">Supervisão do plantão</span>,
      atributos: { 'data-supervisao': '' },
      celulas: diasDaSemana(m).map((dia): CelulaDaSemana => {
        const s = supervisaoNoDia(dia, d.supervisao);
        const quem = s ? nomeDe(s.email) : '';
        // na célula estreita, a bolinha das iniciais no lugar do nome, que partiria no meio
        const titulo = s && (
          <>
            <span className="cfg-arte-nome-inteiro">{quebraNoArroba(quem)}</span>
            <span className="cfg-arte-nome-curto">
              <Bolinha p={{ nome: quem, email: s.email, papel: '' }} dica={quem} />
            </span>
          </>
        );
        // o feriado (dia de semana) só abre para quem muda; o fim de semana, sempre que há alguém marcado
        const abre = podeMudar && d.supervisao.rodizio.ordem.length > 0;
        // #394: o rodízio não pula sozinho: o supervisor de folga ou de férias no dia vem avisado, para a troca à mão
        const falta = ausenciaDoSupervisor(dia, d, d.turnos);
        const sub = falta ? (falta.motivo === 'ferias' ? 'de férias' : 'de folga') : '';
        return { dia, estado: falta ? 'ausente' : s ? (s.motivo === 'troca' ? 'excecao' : 'trabalha') : 'livre', titulo, sub, marca: '', rotulo: `Supervisão do plantão, ${diaCurto(dia)}: ${quem || 'ninguém'}${sub ? `, ${sub}: troque à mão` : ''}`, abrir: abre ? (ancora) => setDaSupervisao({ dia, ancora }) : undefined };
      }),
    };
    return [...linhas, supervisao];
  };
  const sup = daSupervisao && semanas[segundaDaSemana(daSupervisao.dia, hoje)]?.supervisao;
  return (
    <>
      <SemanaDaEscala inicio={inicio} hoje={hoje} casa={casa} irPara={irPara} linhasDe={linhasDe} rotulo="A escala do design na semana" vazio={<Vazio pequeno>ninguém</Vazio>} className="cfg-parte" />
      {balao && semana && dados && (
        <BalaoDaCelula
          {...balao}
          pessoa={semana.linhas.find((l) => l.pessoa.email === balao.email)!.pessoa}
          celula={semana.linhas.find((l) => l.pessoa.email === balao.email)!.celulas.find((x) => x.dia === balao.dia)!}
          turnos={dados.turnos}
          dePlantao={dados.turnosDePlantao ?? []}
          semPonto={naoBatePonto(balao.email, dados)}
          semPlantao={naoFazPlantao(balao.email, dados)}
          fechar={() => setBalao(null)}
          marcar={(x, rotulo) => (setBalao(null), marcar(semana.linhas.find((l) => l.pessoa.email === balao.email)!.pessoa, x, rotulo))}
          tirar={(x) => (setBalao(null), tirar(semana.linhas.find((l) => l.pessoa.email === balao.email)!.pessoa, x))}
        />
      )}
      {daSupervisao && sup && (
        <BalaoDaSupervisao
          {...daSupervisao}
          supervisao={sup}
          pessoas={todas}
          fechar={() => setDaSupervisao(null)}
          trocar={(p, rotulo) => (setDaSupervisao(null), trocarSupervisor(daSupervisao.dia, p, rotulo))}
          voltar={(t, rotulo) => (setDaSupervisao(null), voltarAoRodizio(t, rotulo))}
          confirmar={(chave, rotulo) => (setDaSupervisao(null), confirmarPlantao(daSupervisao.dia, chave, rotulo))}
        />
      )}
    </>
  );
}

/** "12 e 13/12", o fim de semana do dia; o feriado, "25/12". */
function quandoDaSupervisao(dia: string) {
  const sab = chaveDaSupervisao(dia);
  const dom = diasDaSemana(segundaDaSemana(sab, sab))[6];
  return ehFimDeSemana(dia) ? `${sab.slice(5, 7) === dom.slice(5, 7) ? Number(sab.slice(8, 10)) : diaCurto(sab)} e ${diaCurto(dom)}` : diaCurto(dia);
}

/** O balão da linha da supervisão (#384): quem supervisiona o fim de semana (ou o feriado), entre as pessoas marcadas;
    a troca à mão volta ao rodízio. O mesmo balão de escolher das células. #389: no dia de plantão (o fim de semana ou o
    feriado), o "Confirmar plantão" (o rascunho vira o plantão que vai ao Teams); confirmado, o pé diz quem e quando. */
function BalaoDaSupervisao({ dia, ancora, supervisao, pessoas, fechar, trocar, voltar, confirmar }: { dia: string; ancora: DOMRect; supervisao: SemanaDaEscalaDaArte['supervisao']; pessoas: Pessoa[]; fechar: () => void; trocar: (p: Pessoa, rotulo: string) => void; voltar: (t: TrocaDaSupervisao, rotulo: string) => void; confirmar: (chave: string, rotulo: string) => void }) {
  const agora = supervisaoNoDia(dia, supervisao);
  const quando = quandoDaSupervisao(dia);
  const marcadas = supervisao.rodizio.ordem.map((email) => pessoas.find((p) => p.email === email)).filter((p): p is Pessoa => !!p);
  const opcoes: (OpcaoDoBalao & { fazer: () => void })[] = marcadas.map((p) => ({ id: p.email, nome: p.nome, nota: '', desligada: false, fazer: () => trocar(p, `${p.nome} em ${quando}`) }));
  const troca = agora?.troca;
  const plantao = plantaoQueComecaEm(chaveDaSupervisao(dia), supervisao.trocas);
  const confirmacao = plantao ? supervisao.confirmacoes?.find((c) => c.chave === plantao.chave) : undefined;
  if (plantao && !confirmacao) opcoes.push({ id: 'confirmar', nome: 'Confirmar plantão', nota: '', desligada: false, fazer: () => confirmar(plantao.chave, `Plantão de ${quando} confirmado`) });
  if (troca) opcoes.push({ id: 'rodizio', nome: ehFimDeSemana(dia) ? 'Voltar ao rodízio' : 'Tirar o supervisor do feriado', nota: '', desligada: false, fazer: () => voltar(troca, ehFimDeSemana(dia) ? `${quando} volta ao rodízio` : `sem supervisor em ${quando}`) });
  return (
    <BalaoDeEscolha
      titulo="Supervisão do plantão"
      subtitulo={ehFimDeSemana(dia) ? quando : `${quando} · feriado`}
      ancora={ancora}
      busca={false}
      emOrdem
      largura={260}
      className="cfg-balao-arte"
      opcoes={opcoes}
      candidatos={[]}
      atuais={agora ? [agora.email] : []}
      fechar={fechar}
      escolher={(id) => opcoes.find((o) => o.id === id)?.fazer()}
      pe={
        confirmacao && (
          <p className="cfg-arte-confirmado" data-confirmado={confirmacao.chave}>
            Plantão confirmado {confirmacao.por === 'API' ? 'pela API' : `por ${confirmacao.quem ?? confirmacao.por ?? 'alguém'}`}, {quandoFoi(confirmacao.em)}.
          </p>
        )
      }
    />
  );
}

/** A supervisão do plantão (#384), logo abaixo do padrão: a marca "Supervisiona plantão" em cada pessoa da arte (as
    marcadas primeiro, na ordem do rodízio, com as setas para mudar a ordem) e o início do rodízio. Cada mudança vai na
    hora, com o desfazer. A marca não mexe nos papéis. */
function RodizioDaSupervisaoNaArte({ pessoas, rodizio, podeMudar, mudar }: { pessoas: Pessoa[]; rodizio: RodizioDaSupervisao; podeMudar: boolean; mudar: (r: RodizioDaSupervisao, rotulo: string) => void }) {
  const ordem = rodizio.ordem.filter((e) => pessoas.some((p) => p.email === e));
  const nome = (email: string) => pessoas.find((p) => p.email === email)?.nome ?? email;
  const mover = (i: number, para: number) => {
    const nova = [...ordem];
    const [e] = nova.splice(i, 1);
    nova.splice(para, 0, e);
    mudar({ ...rodizio, ordem: nova }, `${nome(e)} ${para < i ? 'sobe' : 'desce'} no rodízio`);
  };
  const fora = pessoas.filter((p) => !ordem.includes(p.email));
  return (
    <div className="cfg-parte cfg-supervisao" role="group" aria-label="Supervisão do plantão">
      <h3>Supervisiona plantão</h3>
      <ol className="cfg-supervisao-ordem" aria-label="O rodízio da supervisão, na ordem">
        {ordem.map((email, i) => (
          <li key={email} className="cfg-supervisao-pessoa" data-email={email}>
            <button type="button" className="cfg-supervisao-marca" aria-pressed="true" disabled={!podeMudar} aria-label={`${nome(email)}: supervisiona plantão (${i + 1}º no rodízio). Desmarcar`} onClick={() => mudar({ ...rodizio, ordem: ordem.filter((x) => x !== email) }, `${nome(email)} não supervisiona`)}>
              <span className="cfg-supervisao-n">{i + 1}</span>
              <span>{quebraNoArroba(nome(email))}</span>
            </button>
            {podeMudar && ordem.length > 1 && (
              <span className="cfg-turno-ordem">
                <button type="button" className="botao-icone pequeno" aria-label={`Subir ${nome(email)} no rodízio`} disabled={i === 0} onClick={() => mover(i, i - 1)}>
                  <Icone nome="baixo" tam={13} style={{ transform: 'rotate(180deg)' }} />
                </button>
                <button type="button" className="botao-icone pequeno" aria-label={`Descer ${nome(email)} no rodízio`} disabled={i === ordem.length - 1} onClick={() => mover(i, i + 1)}>
                  <Icone nome="baixo" tam={13} />
                </button>
              </span>
            )}
          </li>
        ))}
        {fora.map((p) =>
          podeMudar ? (
            <li key={p.email} className="cfg-supervisao-pessoa" data-email={p.email}>
              <button type="button" className="cfg-supervisao-marca" aria-pressed="false" aria-label={`${p.nome}: não supervisiona plantão. Marcar`} onClick={() => mudar({ ...rodizio, ordem: [...ordem, p.email] }, `${p.nome} supervisiona`)}>
                <span>{quebraNoArroba(p.nome)}</span>
              </button>
            </li>
          ) : null,
        )}
      </ol>
      {!ordem.length && !podeMudar && <span className="cfg-supervisao-nada">ninguém marcado</span>}
      <label className="cfg-supervisao-inicio">
        a partir de
        <input type="date" value={rodizio.inicio ?? ''} disabled={!podeMudar} aria-label="O início do rodízio da supervisão" onChange={(e) => mudar({ ...rodizio, ordem, inicio: e.target.value || null }, e.target.value ? `rodízio a partir de ${diaCurto(e.target.value)}` : 'rodízio sem início')} />
      </label>
    </div>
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
  dePlantao,
  semPonto,
  semPlantao,
  fechar,
  marcar,
  tirar,
}: {
  dia: string;
  ancora: DOMRect;
  pessoa: Pessoa;
  celula: CelulaDaArte;
  turnos: SemanaDaEscalaDaArte['turnos'];
  /** #384: os turnos de plantão (os horários do plantão) */
  dePlantao: readonly SemanaDaEscalaDaArte['turnos'][number][];
  /** #383: a pessoa não bate ponto: sem a troca de turno, e o plantão vai sem turno */
  semPonto: boolean;
  /** #394: o papel da pessoa não faz plantão: a escala não oferece o plantão */
  semPlantao: boolean;
  fechar: () => void;
  marcar: (x: MarcarNaCelula, rotulo: string) => void;
  tirar: (x: ExcecaoDaArte) => void;
}) {
  const [ate, setAte] = useState(dia);
  const [aMao, setAMao] = useState('');
  const trabalhaPeloPadrao = celula.trabalhou && celula.motivo === 'padrao';
  // #394: a supervisão num dia de folga não é o dia trabalhado da escala: o balão é o do dia de folga
  const trabalha = celula.trabalhou && celula.motivo !== 'supervisao';
  const turnoDoDia = celula.trabalhou ? (celula.turno?.id ?? null) : null;
  const opcoes: (OpcaoDoBalao & { fazer: () => void })[] = [];
  const quando = diaCurto(dia);
  if (trabalha) opcoes.push({ id: 'folga', nome: 'Folga', nota: 'não trabalha no dia', desligada: false, fazer: () => marcar({ tipo: 'folga', de: dia }, `folga ${quando}`) });
  if (semPonto && !semPlantao && !trabalha) opcoes.push({ id: 'plantao', nome: 'Plantão', nota: 'trabalha no dia, sem horário', desligada: false, fazer: () => marcar({ tipo: 'plantao', de: dia }, `plantão ${quando}`) });
  // #384: o plantão (o dia fora do padrão, ou o plantão que já está marcado) vai num dos turnos de plantão; a troca de
  // turno, nos turnos da arte
  const diaDePlantao = !trabalha || (celula.trabalhou && celula.motivo === 'plantao');
  const noPlantao = !semPonto && !semPlantao && diaDePlantao;
  for (const t of semPonto || diaDePlantao ? [] : turnos) {
    if (t.id === turnoDoDia) continue;
    opcoes.push({ id: `troca-${t.id}`, nome: `Troca para a ${t.nome}`, nota: horarioNaTela(t.horario), desligada: false, fazer: () => marcar({ tipo: 'troca', de: dia, turno: t.id }, `troca para a ${t.nome} ${quando}`) });
  }
  for (const t of noPlantao ? dePlantao : []) {
    if (t.id === turnoDoDia) continue;
    opcoes.push({ id: `plantao-${t.id}`, nome: t.nome, nota: horarioNaTela(t.horario), desligada: false, fazer: () => marcar({ tipo: 'plantao', de: dia, turno: t.id }, `${t.nome} ${quando}`) });
  }
  const h = lerHorario(aMao);
  const x = celula.excecao;
  if (x) opcoes.push({ id: 'tirar', nome: x.tipo === 'ferias' ? `Tirar as férias (${diaCurto(x.de)} a ${diaCurto(x.ate)})` : `Tirar ${comArtigo(x.tipo)}`, nota: trabalhaPeloPadrao ? '' : 'volta ao padrão', desligada: false, fazer: () => tirar(x) });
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
        <>
        {noPlantao && (
          <form
            className="cfg-arte-ferias"
            onSubmit={(e) => {
              e.preventDefault();
              if (horarioEntendido(h)) marcar({ tipo: 'plantao', de: dia, horario: h.padrao }, `plantão ${horarioNaTela(h.padrao)}, ${quando}`);
            }}
          >
            <label>
              Plantão à mão
              <input type="text" value={aMao} placeholder="ex.: 9h às 18h" spellCheck={false} onChange={(e) => setAMao(e.target.value)} aria-label="O horário do plantão, à mão" />
            </label>
            <button type="submit" className="botao-texto" disabled={!horarioEntendido(h)}>
              Marcar
            </button>
          </form>
        )}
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
        </>
      }
    />
  );
}
