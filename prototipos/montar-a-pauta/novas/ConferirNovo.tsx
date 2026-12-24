/* As duas telas que saem do "Conferir e publicar": a conferência e o dia publicado, com o título e a volta no lugar das
   outras duas e os mesmos cartões. A conferência é a de src/ui/ConferirPauta.tsx; os números viram uma linha só. */
import { pecaNova } from '../../base/PecaNova';
import { diaEHoraEmSaoPaulo, diaVizinho, horarioNoPadrao, lerDemanda, nomeComparavel, primeiroNome, rotuloDaIlha } from '../../base/montar';
import type { AlvoDaPendencia, Pendencia } from '../../../src/modelo/conferenciaDaEscala';
import type { DiaDaEscala, PosicaoDaEscala } from '../../../src/modelo/escala';
import { NomeComVersoes } from '../../../src/ui/CodigoDasVersoes';
import { conferenciaDaTela } from '../../../src/ui/ConferirPauta';
import { BolinhaDeEstado, BotaoDeVoltar, CartaoDeAviso } from '../../../src/ui/pecas';
import { partes } from '../../../src/ui/pecasDaPauta';
import { TituloDaPagina } from '../../../src/ui/TituloDaPagina';
import { dataPorExtenso } from '../../../src/ui/util';
import { rubricaDoNome } from '../../../src/modelo/cardResumido';
import { quantas, quantasClaquetes } from '../contas';
import { BlocoDoEditor, CartaoComFios } from './PecasDaPauta';
import './conferirNovo.css';

const diaMes = (iso: string) => `${partes(iso).dia}/${partes(iso).mes + 1}`;
const nomeNaTela = (nome: string, xaras: ReadonlySet<string>) => (xaras.has(primeiroNome(nome)) ? rubricaDoNome(nome) : primeiroNome(nome));
const horaDe = (iso: string) => diaEHoraEmSaoPaulo(iso).hora.replace(':', 'h');

/** O dia em números, numa linha: "3 claquetes, 2 posições, 2 editores". */
function resumo(posicoes: readonly PosicaoDaEscala[], dia: string, recado: string) {
  const claquetes = quantasClaquetes(posicoes, dia);
  const editores = new Set(posicoes.map((p) => nomeComparavel(p.editor)).filter(Boolean)).size;
  const avisos = posicoes.flatMap((p) => p.avisos).filter((a) => a.texto.trim()).length + (recado.trim() ? 1 : 0);
  return [quantas(claquetes, 'claquete', 'claquetes'), quantas(posicoes.length, 'posição', 'posições'), quantas(editores, 'editor', 'editores'), ...(avisos ? [quantas(avisos, 'aviso', 'avisos')] : [])].join(', ');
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

export const ConferirNovo = pecaNova('conferir antes de publicar', function ConferirNovo({ dados, posicoes, xaras, recado, hoje, publicando, erro, voltar, corrigir, marcar, publicar }: PropsDoConferir) {
  const c = conferenciaDaTela(dados, posicoes);
  const nome = dados.dia === diaVizinho(hoje, 1) ? 'amanhã' : dados.dia === hoje ? 'hoje' : diaMes(dados.dia);
  // o nome da pessoa como na posição; onde a dúvida é o próprio nome, ele fica como foi escrito
  const comNomeCurto = (p: Pendencia, texto: string) => (/^Nome /.test(p.tipo) ? texto : posicoes.reduce((t, { editor }) => (editor.trim() ? t.replaceAll(editor.trim(), nomeNaTela(editor.trim(), xaras)) : t), texto));
  const grupo = (titulo: string, itens: readonly Pendencia[], conferidas = false) =>
    itens.length > 0 && (
      <CartaoComFios titulo={titulo} n={itens.length} rotulo={quantas(itens.length, 'item', 'itens')}>
        {itens.map((p) => (
          <li key={p.chave} className="pr-pendencia" data-chave={p.chave}>
            <div className="pr-pendencia-texto">
              <span className="pr-pendencia-tipo">
                <BolinhaDeEstado estado={titulo === 'Para olhar' ? 'falta' : 'neutro'} />
                {p.tipo}
              </span>
              <strong className={p.alvo.campo === 'demanda' ? 'mono' : undefined}>{comNomeCurto(p, p.titulo)}</strong>
              <span>{comNomeCurto(p, p.detalhe)}</span>
            </div>
            <div className="pr-pendencia-acoes">
              <button type="button" className="botao-texto" onClick={() => marcar(p.chave, !conferidas)}>
                {conferidas ? 'reabrir' : 'está certo'}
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
    <>
      <div className="pr-cabeca">
        <TituloDaPagina>Conferir antes de publicar</TituloDaPagina>
        <BotaoDeVoltar rotulo="Montar a pauta" voltar={voltar} className="pr-voltar" />
      </div>
      <p className="pr-conferir-dia">
        <b>{dataPorExtenso(dados.dia)}</b> · {resumo(posicoes, dados.dia, recado)}
      </p>
      <div className={`pr-conferir${c.paraOlhar.length + c.soParaSaber.length + c.conferidas.length ? '' : ' pr-tudo-certo'}`}>
        <div className="pr-conferir-lista">
          {grupo('Para olhar', c.paraOlhar)}
          {grupo('Só para saber', c.soParaSaber)}
          {grupo('Conferidas', c.conferidas, true)}
        </div>
        <aside className="pr-cartao pr-publicar">
          <p>
            <b>{c.paraOlhar.length ? `${quantas(c.paraOlhar.length, 'item', 'itens')} para olhar.` : 'Nada para olhar.'}</b> {c.paraOlhar.length ? 'Dá para publicar assim mesmo.' : ''}
          </p>
          <button type="button" className="botao primario" title={`Os editores veem na Pauta da edição${dados.noTeable?.ligada ? ', e o dia vai para o Teable' : ''}. Dá para mudar depois e publicar de novo`} disabled={publicando || !posicoes.length} onClick={publicar}>
            {publicando ? 'Publicando…' : `${dados.publicacao ? 'Publicar de novo' : 'Publicar'} a pauta de ${nome}`}
          </button>
          {erro && (
            <p className="montar-alerta" role="alert">
              {erro}
            </p>
          )}
        </aside>
      </div>
    </>
  );
});

export const PublicadaNovo = pecaNova('dia publicado', function PublicadaNovo({ dados, posicoes, xaras, recado, voltar, desfazer, irPara }: { dados: DiaDaEscala; posicoes: readonly PosicaoDaEscala[]; xaras: ReadonlySet<string>; recado: string; voltar: () => void; desfazer: () => void; irPara: (dia: string) => void }) {
  const pub = dados.publicacao;
  const proximo = diaVizinho(dados.dia, 1);
  const teable = dados.noTeable?.ligada ? dados.noTeable : null;
  const ilhaDe = (id: string) => {
    const ilha = dados.ilhas.find((i) => i.id === id);
    return ilha ? rotuloDaIlha(ilha) : '';
  };
  const semEditor = quantasClaquetes(posicoes.filter((p) => !p.editor.trim()), dados.dia);
  return (
    <>
      <div className="pr-cabeca">
        <TituloDaPagina>A pauta de {dataPorExtenso(dados.dia)} está no ar</TituloDaPagina>
        <BotaoDeVoltar rotulo="Montar a pauta" voltar={voltar} className="pr-voltar" />
      </div>
      <div className="pr-barra">
        <p className="pr-conferir-dia">
          <BolinhaDeEstado estado="ok" />
          <span>
            <b>Publicada{pub ? ` às ${horaDe(pub.em)}` : ''}</b> · {resumo(posicoes, dados.dia, recado)}
            {semEditor > 0 && ` · ${quantas(semEditor, 'claquete', 'claquetes')} ainda sem editor`}
            {!!pub?.pendencias && ` · ${quantas(pub.pendencias, 'pendência ficou', 'pendências ficaram')} para olhar`}
            {teable?.gravadoEm && !teable.erro && ` · gravada no Teable às ${horaDe(teable.gravadoEm)}`}
            {teable?.erro && <span className="montar-alerta"> {teable.erro}</span>}
          </span>
        </p>
        <div className="pr-barra-acoes">
          <button type="button" className="botao" onClick={desfazer}>
            Desfazer a publicação
          </button>
          <button type="button" className="botao primario" onClick={() => irPara(proximo)}>
            Montar {dataPorExtenso(proximo).split(',')[0]}, {diaMes(proximo)} <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
      {recado.trim() && (
        <CartaoDeAviso className="pr-recado" rotulo="Recado do dia">
          {recado.trim()}
        </CartaoDeAviso>
      )}
      <div className="pr-publicada">
        {dados.turnos.map((t) => {
          const doTurno = posicoes.filter((p) => p.turno === t.id);
          if (!doTurno.length) return null;
          const claquetes = quantasClaquetes(doTurno, dados.dia);
          return (
            <CartaoComFios key={t.id} titulo={t.nome} n={claquetes} rotulo={quantas(claquetes, 'claquete', 'claquetes')}>
              {doTurno.map((p) => (
                <li key={p.id}>
                  <BlocoDoEditor nome={p.editor.trim()} xara={xaras.has(primeiroNome(p.editor))} ilha={ilhaDe(p.ilha)} horario={horarioNoPadrao(p.horario)}>
                    <ul className="pr-publicada-itens">
                      {p.demandas
                        .filter((d) => d.texto.trim())
                        .map((d) => {
                          const l = lerDemanda(d.texto, dados.dia);
                          return l.tipo === 'claquete' ? (
                            <li key={d.id}>
                              <NomeComVersoes nome={l.padrao} versoes={l.versoes} de="da claquete" />
                            </li>
                          ) : (
                            <li key={d.id} className="pr-publicada-info">
                              {d.texto}
                            </li>
                          );
                        })}
                    </ul>
                    {p.avisos.some((a) => a.texto.trim()) && (
                      <ul className="pr-avisos">
                        {p.avisos
                          .filter((a) => a.texto.trim())
                          .map((a) => (
                            <li key={a.id}>
                              <span aria-hidden="true">⚑</span> {a.texto}
                            </li>
                          ))}
                      </ul>
                    )}
                  </BlocoDoEditor>
                </li>
              ))}
            </CartaoComFios>
          );
        })}
      </div>
    </>
  );
});
