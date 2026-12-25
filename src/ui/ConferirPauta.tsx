import { useContext, type ReactNode } from 'react';
import { temConector } from '../dados/armazenamento';
import { nomeCurto, nomeNoDia } from '../modelo/cardResumido';
import { conferirODia, type AlvoDaPendencia, type Pendencia } from '../modelo/conferenciaDaEscala';
import { horarioNoPadrao, lerDemanda, quantasClaquetes, type DiaDaEscala, type PosicaoDaEscala } from '../modelo/escala';
import { rotuloDaIlha } from '../modelo/ilhas';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { diaVizinho, horaEmSaoPaulo } from '../modelo/pauta';
import { CartaoComFios } from './CartaoComFios';
import { NomeComVersoes } from './CodigoDasVersoes';
import { VersoesNoMontar } from './ColunaDaPauta';
import { Icone } from './icones';
import { BolinhaDeEstado, BotaoDeVoltar, CartaoDeAviso } from './pecas';
import { partes } from './pecasDaPauta';
import { PessoaNoCard } from './pecasDoCard';
import { TituloDaPagina } from './TituloDaPagina';
import { dataPorExtenso } from './util';
import './conferirPauta.css';

/* Montar a pauta, conferir e publicar (#127): a conferência antes de publicar e o dia publicado, com o voltar e o título
   no lugar das outras telas. A conferência é a regra pura de src/modelo/conferenciaDaEscala.ts, sobre o que está na tela;
   as pendências avisam, não travam: publicar funciona com elas e guarda quantas "para olhar" ficaram. Com a chave da
   virada desligada, o dia publicado aparece na Pauta junto com a do Teable; ligada (#134), publicar grava o dia no
   Teable, e a tela diz quando gravou (ou o erro). Os avisos de cada posição e o recado do dia (#125) entram na conta e
   no dia publicado. */

/** "24/12". */
const diaMes = (iso: string) => `${partes(iso).dia}/${partes(iso).mes + 1}`;
/** "18h42", no horário de São Paulo. */
const hora = (iso: string) => horaEmSaoPaulo(new Date(iso)).replace(':', 'h');
export const quantas = (n: number, uma: string, varias: string) => `${n} ${n === 1 ? uma : varias}`;

/** As posições como o servidor grava: sem as linhas de demanda e de aviso vazias. */
const semLinhaVazia = (ps: readonly PosicaoDaEscala[]) => ps.map((p) => ({ ...p, demandas: p.demandas.filter((d) => d.texto.trim()), avisos: p.avisos.filter((a) => a.texto.trim()) }));

/** O dia em números, numa linha: "3 claquetes, 2 posições, 2 editores" (cada nome uma vez; o recado conta como um aviso). */
function resumoDoDia(posicoes: readonly PosicaoDaEscala[], dia: string, recado: string) {
  const claquetes = quantasClaquetes(posicoes, dia);
  const editores = new Set(posicoes.map((p) => nomeComparavel(p.editor)).filter(Boolean)).size;
  const avisos = posicoes.reduce((n, p) => n + p.avisos.length, 0) + (recado.trim() ? 1 : 0);
  return [quantas(claquetes, 'claquete', 'claquetes'), quantas(posicoes.length, 'posição', 'posições'), quantas(editores, 'editor', 'editores'), avisos && quantas(avisos, 'aviso', 'avisos')].filter(Boolean).join(', ');
}

/** A conferência do que está na tela, com as dispensadas separadas. */
function conferenciaDaTela(dados: DiaDaEscala, posicoes: readonly PosicaoDaEscala[]) {
  const c = conferirODia({ dia: dados.dia, posicoes, editores: dados.editores, turnos: dados.turnos });
  const certa = (p: Pendencia) => dados.dispensadas.includes(p.chave);
  return { paraOlhar: c.paraOlhar.filter((p) => !certa(p)), soParaSaber: c.soParaSaber.filter((p) => !certa(p)), conferidas: [...c.paraOlhar, ...c.soParaSaber].filter(certa) };
}

interface PropsDoConferir {
  dados: DiaDaEscala;
  posicoes: readonly PosicaoDaEscala[];
  /** os primeiros nomes repetidos: os mesmos da tela de montar, para a pessoa ter um nome só */
  xaras: ReadonlySet<string>;
  recado: string;
  hoje: string;
  publicando: boolean;
  erro: string;
  voltar: () => void;
  corrigir: (alvo: AlvoDaPendencia) => void;
  marcar: (chave: string, certo: boolean) => void;
  publicar: () => void;
}

/** Conferir antes de publicar: o dia em números, as pendências em dois grupos (e as conferidas) e o botão de publicar. */
export function ConferirODia({ dados, posicoes, xaras, recado, hoje, publicando, erro, voltar, corrigir, marcar, publicar }: PropsDoConferir) {
  const ps = semLinhaVazia(posicoes);
  const c = conferenciaDaTela(dados, ps);
  const n = c.paraOlhar.length;
  const semGrupo = !n && !c.soParaSaber.length && !c.conferidas.length;
  const nome = dados.dia === diaVizinho(hoje, 1) ? 'amanhã' : dados.dia === hoje ? 'hoje' : diaMes(dados.dia);
  const ondeVai = dados.noTeable?.ligada ? ', e o dia vai para o Teable' : temConector('teable') ? ', junto com o que vem do Teable' : '';
  // o nome da pessoa como na posição; onde a dúvida é o próprio nome, ele fica como foi escrito
  const comNomeCurto = (p: Pendencia, texto: string) => (p.tipo.startsWith('Nome ') ? texto : ps.reduce((t, { editor }) => (editor.trim() ? t.replaceAll(editor.trim(), nomeNoDia(editor, xaras)) : t), texto));
  const grupo = (titulo: string, itens: readonly Pendencia[], qual: 'olhar' | 'saber' | 'conferida') =>
    itens.length > 0 && (
      <CartaoComFios titulo={titulo} n={itens.length} rotulo={quantas(itens.length, 'item', 'itens')}>
        {itens.map((p) => (
          <li key={p.chave} className={`conf-prob ${qual}`} data-chave={p.chave}>
            <div className="conf-prob-texto">
              <span className="conf-prob-tipo">
                <BolinhaDeEstado estado={qual === 'olhar' ? 'falta' : 'neutro'} />
                {p.tipo}
              </span>
              <strong className={p.alvo.campo === 'demanda' ? 'mono' : undefined}>{comNomeCurto(p, p.titulo)}</strong>
              <span>{comNomeCurto(p, p.detalhe)}</span>
            </div>
            <div className="conf-prob-acoes">
              <button type="button" className="botao-texto" onClick={() => marcar(p.chave, qual !== 'conferida')}>
                {qual === 'conferida' ? 'reabrir' : 'está certo'}
              </button>
              <button type="button" className="botao" onClick={() => corrigir(p.alvo)}>
                Corrigir
              </button>
            </div>
          </li>
        ))}
      </CartaoComFios>
    );
  return (
    <div className="conferir">
      <BotaoDeVoltar rotulo="Montar a pauta" voltar={voltar} />
      <TituloDaPagina>Conferir antes de publicar</TituloDaPagina>
      <p className="conf-dia">
        <b>{dataPorExtenso(dados.dia)}</b> · {resumoDoDia(ps, dados.dia, recado)}
      </p>
      <div className={`conf-corpo${semGrupo ? ' tudo-certo' : ''}`}>
        {!semGrupo && (
          <section className="conf-lista" aria-label="Pendências">
            {grupo('Para olhar', c.paraOlhar, 'olhar')}
            {grupo('Só para saber', c.soParaSaber, 'saber')}
            {grupo('Conferidas', c.conferidas, 'conferida')}
          </section>
        )}
        <aside className="conf-publicar">
          <p>
            <b>{n ? `${quantas(n, 'item', 'itens')} para olhar.` : 'Nada para olhar.'}</b>
            {n > 0 && ' Dá para publicar assim mesmo.'}
          </p>
          <button type="button" className="botao primario" title={`Os editores veem na Pauta${ondeVai}. Dá para mudar depois e publicar de novo`} disabled={publicando || !ps.length} onClick={publicar}>
            {publicando ? 'Publicando…' : `${dados.publicacao ? 'Publicar de novo' : 'Publicar'} a pauta de ${nome}`}
          </button>
          {erro && (
            <p className="conf-erro" role="alert">
              {erro}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

/** O bloco de um editor no dia publicado, com as medidas da posição do Montar: a pessoa e, na ponta, o horário; embaixo do
    nome, a ilha; depois o que ele faz. */
function BlocoDoEditor({ nome, xara, ilha, horario, children }: { nome: string; xara: boolean; ilha: string; horario: string; children: ReactNode }) {
  return (
    <li className="bloco-do-editor">
      <div className="bloco-topo">
        {nome ? (
          <PessoaNoCard p={{ nome, email: '', papel: ['Editor', ilha, horario].filter(Boolean).join(' · ') }} neutra xara={xara} />
        ) : (
          <span className="bloco-sem-editor">
            <span className="cu-bolinha neutra" aria-hidden="true">
              <Icone nome="pessoa" tam={13} />
            </span>
            sem editor
          </span>
        )}
        <span className="bloco-horario">
          <Icone nome="relogio" tam={14} />
          {horario || 'sem horário'}
        </span>
      </div>
      <div className="bloco-ilha">{ilha}</div>
      {children}
    </li>
  );
}

interface PropsDaPublicada {
  dados: DiaDaEscala;
  posicoes: readonly PosicaoDaEscala[];
  xaras: ReadonlySet<string>;
  recado: string;
  voltar: () => void;
  desfazer: () => void;
  irPara: (dia: string) => void;
}

/** Depois de publicar: a linha do estado, o resumo do que foi publicado, o Desfazer e a pauta do dia por turno. */
export function DiaPublicado({ dados, posicoes, xaras, recado, voltar, desfazer, irPara }: PropsDaPublicada) {
  const versoesDoTexto = useContext(VersoesNoMontar);
  const ps = semLinhaVazia(posicoes);
  const pub = dados.publicacao;
  const proximo = diaVizinho(dados.dia, 1);
  const teable = dados.noTeable?.ligada ? dados.noTeable : null;
  const semEditor = quantasClaquetes(ps.filter((p) => !p.editor.trim()), dados.dia);
  const ilhaDe = (id: string) => {
    const ilha = dados.ilhas.find((i) => i.id === id);
    return ilha ? rotuloDaIlha(ilha) : '';
  };
  const linha = [
    resumoDoDia(ps, dados.dia, recado),
    semEditor > 0 && `${quantas(semEditor, 'claquete', 'claquetes')} ainda sem editor`,
    !!pub?.pendencias && `${quantas(pub.pendencias, 'pendência ficou', 'pendências ficaram')} para olhar`,
    teable?.gravadoEm && !teable.erro && `gravada no Teable às ${hora(teable.gravadoEm)}`,
  ].filter(Boolean);
  return (
    <div className="publicada">
      <BotaoDeVoltar rotulo="Montar a pauta" voltar={voltar} />
      <TituloDaPagina>A pauta de {dataPorExtenso(dados.dia)} está no ar</TituloDaPagina>
      <div className="pub-barra">
        <div className="conf-dia pub-estado">
          <BolinhaDeEstado estado="ok" />
          <span>
            <b>Publicada{pub ? ` às ${hora(pub.em)}` : ''}</b> · {linha.join(' · ')}
          </span>
        </div>
        <div className="pub-acoes">
          <button type="button" className="botao" onClick={desfazer}>
            Desfazer a publicação
          </button>
          <button type="button" className="botao primario" onClick={() => irPara(proximo)}>
            Montar {dataPorExtenso(proximo).split(',')[0]}, {diaMes(proximo)} <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
      {teable?.erro && (
        <p className="conf-erro" role="alert">
          {teable.erro}
        </p>
      )}
      {recado.trim() && (
        <CartaoDeAviso className="montar-recado" rotuloAria="Recado do dia" rotulo="Recado do dia">
          <p>{recado.trim()}</p>
        </CartaoDeAviso>
      )}
      <div className="pub-grade">
        {dados.turnos.map((t) => {
          const doTurno = ps.filter((p) => p.turno === t.id);
          if (!doTurno.length) return null;
          const claquetes = quantasClaquetes(doTurno, dados.dia);
          return (
            <CartaoComFios key={t.id} titulo={t.nome} n={claquetes} rotulo={quantas(claquetes, 'claquete', 'claquetes')}>
              {doTurno.map((p) => {
                const quem = p.editor.trim();
                return (
                  <BlocoDoEditor key={p.id} nome={quem} xara={xaras.has(nomeCurto(quem))} ilha={ilhaDe(p.ilha)} horario={horarioNoPadrao(p.horario)}>
                    <ul className="pub-itens">
                      {p.demandas.map((d) => {
                        const l = lerDemanda(d.texto, dados.dia);
                        const { lista } = versoesDoTexto(d.texto);
                        return (
                          <li key={d.id} className={l.tipo === 'claquete' ? 'pub-claquete' : 'pub-info'}>
                            {/* o código no fim do nome, uma vez só, se a pessoa liga (#152); a claquete do roteiro sem data no nome (#515) também o sabe */}
                            <NomeComVersoes nome={l.tipo === 'claquete' ? l.padrao : d.texto} versoes={lista} de="da claquete" />
                          </li>
                        );
                      })}
                    </ul>
                    {p.avisos.length > 0 && (
                      <ul className="montar-avisos" aria-label={`Avisos para ${quem || 'sem editor'}`}>
                        {p.avisos.map((a) => (
                          <li key={a.id}>
                            <span aria-hidden="true">⚑</span> <span>{a.texto}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </BlocoDoEditor>
                );
              })}
            </CartaoComFios>
          );
        })}
      </div>
    </div>
  );
}
