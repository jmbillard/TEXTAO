import { useCallback, useEffect, useRef, useState } from 'react';
import { apagarAusencia, lerAusencias, marcarAusencia, ondeEstaEscalada, tirarDoDia } from '../dados/armazenamento';
import { iniciais } from '../dados/cores';
import { comEsseNome, editorDoNome, motivoDaAusencia, nomeDoTipo, temPeriodo, TIPOS_DE_AUSENCIA, type Ausencia, type EscaladaNoDia, type PainelDasAusencias, type TipoDeAusencia } from '../modelo/ausencias';
import type { TurnoDaEscala } from '../modelo/escala';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { EscolhaNoBalao, useComBalaoNoToque } from './BalaoDeEscolha';
import { Icone, type NomeIcone } from './icones';
import { DIAS_DA_SEMANA, partes } from './pecasDaPauta';
import { BALAO_DE_ESCOLHER, useFocoDeQuemAbriu } from './porCima';
import { prenderOTab } from './prenderOTab';
import './ausenciasDaPauta.css';
import { BotaoDeIncluir, ListaDeNomes, nomesQueBatem } from './pecas';
import { nomeCurto } from '../modelo/cardResumido';
import { GrupoDaColuna } from './ColunaDaPauta';
import { PessoaNoCard } from './pecasDoCard';
import { TextoDaBolinha } from './TextoDaBolinha';
import { Vagas } from './vagas';

/* Montar a pauta, ausências (#128): a caixa "Ausentes" da coluna lateral (#126). Ela mostra quem está fora no dia, com o
   motivo (só a coordenação vê esta tela), e o "marcar ausência". O diálogo de marcar tem quem, o tipo, o período (de e
   até, nas férias e na licença) e a observação, e diz antes onde a pessoa está escalada: nos rascunhos a posição vira
   vaga; num dia já publicado, a caixa oferece tirar a pessoa, e tirar manda as demandas dela para "Para distribuir" e
   deixa o dia alterado. */

const ICONE_DO_TIPO: Record<TipoDeAusencia, NomeIcone> = { ferias: 'sol', folga: 'casa', dm: 'cruzMedica', licenca: 'arquivo' };
const OPCOES_DO_TIPO = TIPOS_DE_AUSENCIA.map((t) => ({ id: t.id, nome: t.nome.charAt(0).toUpperCase() + t.nome.slice(1), icone: ICONE_DO_TIPO[t.id], dica: t.id === 'dm' ? 'Dispensa médica' : undefined }));

interface Props {
  dia: string;
  turnos: readonly TurnoDaEscala[];
  editores: readonly string[];
  /** os primeiros nomes de mais de uma pessoa do dia: a pílula leva a inicial do último */
  xaras: ReadonlySet<string>;
  /** grava o que falta do rascunho antes de mexer nele no servidor */
  antes: () => Promise<void>;
  /** o servidor mexeu nos rascunhos: a tela lê o dia de novo */
  mudou: () => void;
  /** quem está fora no dia, a cada leitura, com o dia lido (para a caixa "Sem escala") */
  foraNoDia: (dia: string, nomes: string[] | null) => void;
  /** muda quando a outra pessoa da coordenação mexeu no dia (#131): o painel lê de novo */
  releitura?: number;
  /** só para ler (#373: sem a Escala da edição): quem está fora e o motivo, sem marcar nem tirar */
  soLer?: boolean;
}

type Formulario = Omit<Ausencia, 'id'>;
const diaCurto = (iso: string) => {
  const p = partes(iso);
  return `${DIAS_DA_SEMANA[p.semana]} ${p.dia}/${p.mes + 1}`;
};
const nomeDoTurno = (turnos: readonly TurnoDaEscala[], id: string) => turnos.find((t) => t.id === id)?.nome.toLowerCase() ?? id;
const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? nome;
const ondeEscrito = (es: readonly EscaladaNoDia[], turnos: readonly TurnoDaEscala[]) => es.map((e) => `${diaCurto(e.dia)} (${e.turnos.map((t) => nomeDoTurno(turnos, t)).join(' e ')})`).join(', ');
const diasDoPeriodo = (de: string, ate: string) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000) + 1;
const erroDe = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function AusenciasDoDia({ dia, turnos, editores, xaras, antes, mudou, foraNoDia, releitura = 0, soLer = false }: Props) {
  const [painel, setPainel] = useState<PainelDasAusencias | null>(null);
  const [form, setForm] = useState<Formulario | null>(null);
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  // a leitura do painel; só vale a mais recente (a de um dia anterior, ou uma releitura velha, que chega depois é jogada fora)
  const leitura = useRef(0);
  const ler = useCallback(() => {
    const esta = ++leitura.current;
    lerAusencias(dia).then(
      (p) => esta === leitura.current && setPainel(p),
      (e) => esta === leitura.current && (setErro(erroDe(e)), foraNoDia(dia, null)),
    );
  }, [dia, foraNoDia]);
  useEffect(() => {
    setAviso('');
    setErro('');
    ler();
  }, [ler]);
  // a outra pessoa da coordenação mudou o dia (#131): lê de novo, sem fechar o que está aberto aqui
  const lida = useRef(releitura);
  useEffect(() => {
    if (lida.current === releitura) return;
    lida.current = releitura;
    ler();
  }, [releitura, ler]);
  const doDia = painel?.dia === dia ? painel : null;
  const nomesFora = doDia ? doDia.fora.map((a) => a.editor).join('\n') : null;
  useEffect(() => {
    if (nomesFora !== null) foraNoDia(dia, nomesFora ? nomesFora.split('\n') : []);
  }, [dia, nomesFora, foraNoDia]);

  /** Uma ação no servidor: grava o rascunho antes, e depois a tela lê o dia de novo. */
  const fazer = async (f: () => Promise<PainelDasAusencias>, depois?: (p: PainelDasAusencias) => string) => {
    setOcupado(true);
    setErro('');
    try {
      await antes();
      const p = await f();
      // a resposta da ação é mais nova que uma leitura ainda em curso
      leitura.current += 1;
      setPainel(p);
      setAviso(depois?.(p) ?? '');
      mudou();
      return true;
    } catch (e) {
      setErro(erroDe(e));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const marcar = async (f: Formulario) => {
    const feito = await fazer(
      () => marcarAusencia(dia, f),
      (p) => {
        const r = p as PainelDasAusencias & { marcada: Ausencia; escalada: EscaladaNoDia[] };
        const vagas = r.escalada.filter((e) => !e.publicado);
        const publicados = r.escalada.filter((e) => e.publicado);
        return [
          `${r.marcada.editor}: ${motivoDaAusencia(r.marcada)}.`,
          vagas.length ? `A posição ficou vaga em ${ondeEscrito(vagas, turnos)}.` : '',
          publicados.length ? `${publicados.map((e) => diaCurto(e.dia)).join(', ')} já ${publicados.length === 1 ? 'foi publicado' : 'foram publicados'}: veja abaixo.` : '',
        ]
          .filter(Boolean)
          .join(' ');
      },
    );
    if (feito) setForm(null);
  };

  const acao = doDia && !soLer && (
    <BotaoDeIncluir className="aus-marcar" onClick={() => (setErro(''), setForm({ editor: '', tipo: 'folga', de: dia, ate: dia, observacao: '' }))}>
      + marcar ausência
    </BotaoDeIncluir>
  );
  return (
    <GrupoDaColuna titulo="Ausentes" n={doDia?.fora.length ?? null} acao={acao} className="coluna-ausentes aus-painel">
      {!doDia && !erro && <p className="coluna-ninguem">lendo quem está ausente…</p>}
      <ul className="coluna-itens">
        <Vagas como="li" itens={doDia?.fora ?? []} chave={(a) => a.id}>
          {(a) => (
            <div className="coluna-pessoa parada" data-pessoa={a.editor}>
              <PessoaNoCard p={{ nome: a.editor, email: '', papel: ['Editor', motivoDaAusencia(a), a.observacao].filter(Boolean).join(' · ') }} neutra xara={xaras.has(nomeCurto(a.editor))} />
              <span className="aus-motivo" title={a.observacao || undefined}>
                {motivoDaAusencia(a)}
              </span>
            </div>
          )}
        </Vagas>
      </ul>
      {aviso && (
        <p className="aus-aviso" role="status">
          {aviso}
        </p>
      )}
      {erro && !form && (
        <p className="aus-erro" role="alert">
          {erro}
        </p>
      )}
      {!soLer && doDia?.noPublicado.map((o) => (
        <div key={`${o.ausencia}:${o.dia}`} className="aus-oferta">
          <span>
            <strong>{o.editor}</strong> está ausente, mas está na pauta publicada de {diaCurto(o.dia)} ({o.turnos.map((t) => nomeDoTurno(turnos, t)).join(' e ')}).
          </span>
          <button type="button" className="botao" disabled={ocupado} onClick={() => void fazer(() => tirarDoDia(o.dia, o.editor).then(() => lerAusencias(dia)), () => `${o.editor} saiu de ${diaCurto(o.dia)}: as claquetes foram para "Para distribuir", e o dia ficou alterado. Publique de novo para a equipe ver.`)}>
            Tirar {primeiroNome(o.editor)} de {diaCurto(o.dia)}
          </button>
        </div>
      ))}
      {form && doDia && (
        <DialogoDaAusencia
          form={form}
          mudar={setForm}
          dia={dia}
          turnos={turnos}
          editores={editores}
          marcadas={doDia.ausencias}
          ocupado={ocupado}
          erro={erro}
          fechar={() => setForm(null)}
          marcar={(f) => void marcar(f)}
          apagar={(id) => void fazer(() => apagarAusencia(dia, id), () => 'Ausência apagada.')}
        />
      )}
    </GrupoDaColuna>
  );
}

interface PropsDoDialogo {
  form: Formulario;
  mudar: (f: Formulario) => void;
  dia: string;
  turnos: readonly TurnoDaEscala[];
  editores: readonly string[];
  marcadas: readonly Ausencia[];
  ocupado: boolean;
  erro: string;
  fechar: () => void;
  marcar: (f: Formulario) => void;
  apagar: (id: string) => void;
}

/** O diálogo de marcar: quem, o tipo, o período e a observação; e, antes de marcar, onde a pessoa está escalada. */
function DialogoDaAusencia({ form, mudar, dia, turnos, editores, marcadas, ocupado, erro, fechar, marcar, apagar }: PropsDoDialogo) {
  const periodo = temPeriodo(form.tipo);
  const ate = periodo ? form.ate : form.de;
  // quem o nome escrito quer dizer: o primeiro nome que só um tem é dele; o de ninguém ou de dois não marca
  const quemE = editorDoNome(form.editor, editores);
  const opcoes = useCallback(() => [...editores], [editores]);
  // o nome que não marca diz o que fazer: depois de sair do campo ou do Enter, e na hora quando nenhum nome o contém
  const [saiu, setSaiu] = useState(false);
  const quemRef = useRef<HTMLDivElement>(null);
  const escrito = nomeComparavel(form.editor);
  // a mesma conta das sugestões da `ListaDeNomes`: com alguém na lista, a frase não diz que não há ninguém
  const naLista = nomesQueBatem(form.editor, editores, new Set()).length > 0;
  const frase =
    escrito && !quemE && (saiu || !naLista)
      ? comEsseNome(form.editor, editores).length > 1
        ? 'Há mais de uma pessoa com esse nome: escolha na lista.'
        : naLista
          ? 'Escolha o nome na lista.'
          : 'Ninguém com esse nome: escolha um da lista.'
      : '';
  const escrever = (editor: string) => (setSaiu(false), mudar({ ...form, editor }));
  const valido = !!quemE && !!form.de && !!ate && ate >= form.de;
  const [escalada, setEscalada] = useState<EscaladaNoDia[] | null>(null);
  // onde a pessoa está escalada no período, um instante depois de parar de digitar
  useEffect(() => {
    setEscalada(null);
    if (!valido) return;
    let vivo = true;
    const t = setTimeout(() => ondeEstaEscalada(quemE, form.de, ate).then((r) => vivo && setEscalada(r.escalada), () => undefined), 250);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [quemE, form.de, ate, valido]);
  // o clique no véu fecha; com o balão do tipo aberto, só o balão
  const comBalao = useComBalaoNoToque();
  const janela = useRef<HTMLDivElement>(null);
  useFocoDeQuemAbriu(true);
  // Esc fecha; com o balão do tipo aberto, o Esc é só dele (na captura, esta escuta olha antes de ele sumir)
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector(`${BALAO_DE_ESCOLHER}, .nome-livre-menu`) && fechar();
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [fechar]);

  const n = valido ? diasDoPeriodo(form.de, ate) : 0;
  const vagas = escalada?.filter((e) => !e.publicado) ?? [];
  const publicados = escalada?.filter((e) => e.publicado) ?? [];
  const quem = primeiroNome(quemE) || 'A pessoa';
  const tipo = (t: TipoDeAusencia) => mudar({ ...form, tipo: t, ate: temPeriodo(t) ? (form.ate < form.de ? form.de : form.ate) : form.de });
  return (
    <div className="aus-veu" onMouseDown={(e) => e.target === e.currentTarget && !comBalao.current && fechar()} onKeyDown={(e) => e.key === 'Tab' && janela.current && prenderOTab(e, janela.current)}>
      <div ref={janela} tabIndex={-1} className="aus-dlg" role="dialog" aria-modal="true" aria-label="Marcar ausência">
        <div className="aus-dlg-topo">
          <h2>Marcar ausência</h2>
          <button type="button" className="botao-icone" aria-label="Fechar" onClick={fechar}>
            <Icone nome="fechar" tam={15} />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (valido && !ocupado) marcar({ ...form, editor: quemE });
          }}
        >
          <div
            className="aus-rot aus-quem"
            ref={quemRef}
            onBlur={() => {
              setSaiu(true);
              if (quemE && quemE !== form.editor) mudar({ ...form, editor: quemE });
            }}
          >
            Quem
            <ListaDeNomes
              campo
              focar
              todas
              rotulo="Quem"
              vazio="o nome do editor"
              valor={form.editor}
              opcoes={opcoes}
              aoDigitar={escrever}
              escolher={escrever}
              depoisDoEnter={(v) => {
                const editor = editorDoNome(v, editores);
                // sem quem marcar, o foco fica no campo, com a frase embaixo
                if (!editor) {
                  quemRef.current?.querySelector('textarea')?.focus();
                  setSaiu(true);
                } else if (!!form.de && !!ate && ate >= form.de && !ocupado) marcar({ ...form, editor });
              }}
            />
            <Vagas como="div" itens={frase ? [frase] : []} chave={(x) => x}>
              {(x) => (
                <p className="aus-aviso" role="status">
                  {x}
                </p>
              )}
            </Vagas>
          </div>
          <div className="aus-rot">
            Tipo
            <EscolhaNoBalao className="aus-tipos" rotulo="Tipo" valor={form.tipo} opcoes={OPCOES_DO_TIPO} escolher={(id) => tipo(id as TipoDeAusencia)} largura={200} pelaEsquerda alvoDeToque />
          </div>
          <div className="aus-datas">
            <label className="aus-rot">
              {periodo ? 'De' : 'Dia'}
              <input className="aus-in" type="date" value={form.de} onChange={(e) => mudar({ ...form, de: e.target.value, ate: form.ate < e.target.value ? e.target.value : form.ate })} />
            </label>
            {periodo && (
              <label className="aus-rot">
                Até (o último dia ausente)
                <input className="aus-in" type="date" value={form.ate} min={form.de} onChange={(e) => mudar({ ...form, ate: e.target.value })} />
              </label>
            )}
          </div>
          <label className="aus-rot">
            Observação
            <input className="aus-in" value={form.observacao} maxLength={200} placeholder="comp, aniversário, volta dia 2…" onChange={(e) => mudar({ ...form, observacao: e.target.value })} />
          </label>
          <p className="aus-efeito" aria-live="polite">
            {valido && (periodo ? `Cobre ${n} ${n === 1 ? 'dia' : 'dias'}, de ${diaCurto(form.de)} a ${diaCurto(ate)}: marcada uma vez, vale para todas as pautas do período.` : `Só ${diaCurto(form.de)}.`)}
            {vagas.length > 0 && ` ${quem} está na escala em ${ondeEscrito(vagas, turnos)}: lá a posição vira vaga.`}
            {publicados.length > 0 && ` ${publicados.map((e) => diaCurto(e.dia)).join(', ')} já ${publicados.length === 1 ? 'foi publicado' : 'foram publicados'} com ${quem}: depois de marcar, dá para tirar de lá.`}
            {escalada && !escalada.length && ` ${quem} não está na escala no período.`}
          </p>
          {erro && (
            <p className="aus-erro" role="alert">
              {erro}
            </p>
          )}
          <div className="aus-dlg-pe">
            <button type="button" className="botao" onClick={fechar}>
              Cancelar
            </button>
            <button type="submit" className="botao primario" disabled={!valido || ocupado}>
              Marcar {nomeDoTipo(form.tipo)}
            </button>
          </div>
        </form>
        {marcadas.length > 0 && (
          <div className="aus-ja">
            <span className="aus-rotulo">Já marcadas</span>
            <ul>
              {marcadas.map((a) => (
                <li key={a.id}>
                  <span className="pauta-avatar" aria-hidden="true">
                    <TextoDaBolinha texto={iniciais(a.editor)} />
                  </span>
                  <span className="aus-ja-nome">{a.editor}</span>
                  <span className="aus-motivo">
                    {nomeDoTipo(a.tipo)}
                    {a.observacao && ` ${a.observacao}`} · {a.de === a.ate ? diaCurto(a.de) : `${diaCurto(a.de)} a ${diaCurto(a.ate)}`}
                    {a.de <= dia && dia <= a.ate && ' · no dia'}
                  </span>
                  <button type="button" className="botao-texto perigo" disabled={ocupado} onClick={() => apagar(a.id)}>
                    apagar
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
