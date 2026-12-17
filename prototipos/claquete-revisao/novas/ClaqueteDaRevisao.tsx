/* Peça nova (protótipo): a claquete da revisão com a cara da claquete da folha de escrita (#460). Em cima, "CLAQUETE"
   com a seta, o nome (aqui editável) e, recolhida, o resumo "praça · duração · atração · exibição". Aberta, os campos
   no arranjo da escrita, com o que só a revisão corrige: a Exibição com o calendário, a Atração com o "+ cadastrar" e a
   key em conflito, a Duração com o fecha/máx. e o "≈ lidos", o Locutor, a Classificação com o selo e as pessoas.
   Por dentro, as peças reais; o CSS que falta fica em `claqueteDaRevisao.css`. */
import { useRef, useState, type ReactNode } from 'react';
import { BotaoDeIncluir, EscolhaDeNome, SeletorDePraca, SugestoesEmBotoes } from '../../../src/ui/pecas';
import { EscolhaNoBalao } from '../../../src/ui/BalaoDeEscolha';
import { Dobra } from '../../../src/ui/ArtesQueRecolhem';
import { Icone } from '../../../src/ui/icones';
import { useTelaDeCelular } from '../../../src/ui/faixa';
import { dataCurtaComDia, dataPorExtenso } from '../../../src/ui/util';
import type { Meta } from '../../../src/modelo/tipos';
import { pecaNova } from '../../base/PecaNova';
import './claqueteDaRevisao.css';

// no protótipo, as contas do app (`comoDuracao`, a leitura da duração livre e os selos) ficam simplificadas aqui
const DURACOES = [10, 15, 20, 30, 45, 60, 90, 120];
const comoDuracao = (seg: number) => (seg < 60 ? `${seg}''` : `${Math.floor(seg / 60)}'${seg % 60 ? `${String(seg % 60).padStart(2, '0')}''` : ''}`);
const duracaoLivre = (q: string) => {
  const seg = parseInt(q.replace(/\D/g, ''), 10);
  return seg > 0 && seg <= 600 ? { id: String(seg), nome: `usar ${comoDuracao(seg)}`, nota: 'fora do padrão' } : null;
};
const SELOS = ['Livre', 'A10', 'A12', 'A14', 'A16', 'A18', 'Verificar'];

interface Props {
  dados: Meta;
  recolhidaDeComeco: boolean;
  estimadaSeg: number;
  atracoes: string[];
  /** as atrações da key em conflito (#220) */
  conflito?: string[];
  pessoas: ReactNode;
}

export const ClaqueteDaRevisao = pecaNova('ClaqueteDaRevisao', function ClaqueteDaRevisao({ dados, recolhidaDeComeco, estimadaSeg, atracoes, conflito, pessoas }: Props) {
  const celular = useTelaDeCelular();
  const [m, setM] = useState(dados);
  const [recolhida, setRecolhida] = useState(recolhidaDeComeco);
  const [qual, setQual] = useState(conflito);
  const data = useRef<HTMLInputElement>(null);
  const mudar = (p: Partial<Meta>) => setM((x) => ({ ...x, ...p }));
  const duracao = m.duracaoAlvoSeg ?? null;
  const resumo = [m.praca, duracao ? comoDuracao(duracao) : '', m.programa, dataCurtaComDia(m.dataExibicao)].filter(Boolean).join(' · ');
  const opcoesDaDuracao = [...DURACOES, ...(duracao && !DURACOES.includes(duracao) ? [duracao] : [])].sort((a, b) => a - b).map((d) => ({ id: String(d), nome: comoDuracao(d) }));
  const nome = (
    <input className="pr-claquete-nome" value={m.claquete} placeholder="NOME DA CHAMADA" aria-label="Claquete" autoComplete="off" spellCheck={false} onChange={(e) => mudar({ claquete: e.target.value })} />
  );
  return (
    <section className="claquete claquete-da-escrita pr-claquete-revisao" data-recolhida={recolhida || undefined} aria-label="Claquete do roteiro">
      <div className="ripa" aria-hidden="true" />
      <div className="quadro">
        <div className="campo-c nome">
          <button type="button" className="claquete-cabeca" aria-expanded={!recolhida} onClick={() => setRecolhida((r) => !r)}>
            <small>Claquete</small>
            {celular && <span className="claquete-resumo-na-cabeca">{recolhida ? resumo : ''}</span>}
            <Icone nome="baixo" tam={14} traco={2.2} />
          </button>
          {!celular && <span className="claquete-nome pr-nome-linha">{nome}</span>}
          {!celular && (
            <Dobra dobrada={!recolhida}>
              <p className="claquete-resumo">{resumo}</p>
            </Dobra>
          )}
        </div>
        <Dobra dobrada={recolhida}>
          <div className="claquete-campos">
            {celular && (
              <label className="campo-c largo pr-campo-texto">
                <small>Claquete</small>
                {nome}
              </label>
            )}
            <div className="campo-c largo">
              <small>Exibição</small>
              <span className="campo-data">
                <button type="button" className={m.dataExibicao ? '' : 'vago'} onClick={() => data.current?.showPicker?.()}>
                  {m.dataExibicao ? dataPorExtenso(m.dataExibicao) : 'escolher a data'}
                </button>
                <input ref={data} type="date" tabIndex={-1} aria-label="Data de exibição" value={m.dataExibicao} onChange={(e) => mudar({ dataExibicao: e.target.value })} />
              </span>
            </div>
            <div className="campo-c largo claquete-atracao atracao-c pr-atracao">
              <small>Atração</small>
              <span className="linha-atracao">
                {/* a key em conflito (#220): a pergunta fica no lugar da escolha até alguém responder */}
                {qual && !m.programa ? (
                  <SugestoesEmBotoes className="qual-atracao-c" rotulo="A key é de mais de uma atração: qual é?" pergunta="a key é de mais de uma: qual é?" opcoes={qual.map((n) => ({ valor: n, nome: n }))} escolher={(n) => (mudar({ programa: n }), setQual(undefined))} />
                ) : (
                  <EscolhaDeNome rotulo="Atração" valor={m.programa ?? ''} opcoes={() => atracoes} semente="atracao" mudar={(v) => mudar({ programa: v })} />
                )}
                {!atracoes.includes(m.programa ?? '') && !qual && <BotaoDeIncluir className="cadastrar-c">+ cadastrar</BotaoDeIncluir>}
              </span>
            </div>
            <div className="campo-c">
              <small>Praça</small>
              <SeletorDePraca className="praca-c claquete-praca" valor={m.praca ?? ''} escolher={(p) => mudar({ praca: p })} noPeNoCelular />
            </div>
            <div className="campo-c tempo-c pr-tempo">
              <small>Duração</small>
              <span className="claquete-linha">
                <button type="button" className="pr-modo-tempo" title="Alternar entre fechar com e no máximo" onClick={() => mudar({ duracaoModo: m.duracaoModo === 'max' ? 'fechar' : 'max' })}>
                  {m.duracaoModo === 'max' ? 'máx.' : 'fecha'}
                </button>
                <EscolhaNoBalao
                  className="seletor-de-praca praca-c claquete-duracao"
                  valor={duracao ? String(duracao) : ''}
                  opcoes={opcoesDaDuracao}
                  escolher={(id) => mudar({ duracaoAlvoSeg: +id })}
                  livre={duracaoLivre}
                  noPeNoCelular
                  rotulo="Duração"
                  titulo="Duração da chamada"
                  vazio="tempo?"
                  largura={240}
                  alvoDeToque
                />
              </span>
              {duracao ? <span className={`estimada pr-estimada${estimadaSeg > duracao * 1.1 ? ' estourou' : ''}`}>≈ {estimadaSeg}'' lidos</span> : null}
            </div>
            <label className="campo-c pr-campo-texto">
              <small>Locutor</small>
              <input value={m.locutor ?? ''} placeholder="???" aria-label="Locutor" autoComplete="off" spellCheck={false} onChange={(e) => mudar({ locutor: e.target.value })} />
            </label>
            <div className="campo-c">
              <small>Classificação</small>
              <span className="claquete-linha">
                {/^(Livre|A1[0268])$/.test(m.selo ?? '') && (
                  <span className="selo-da-classificacao" data-selo={m.selo} aria-hidden="true">
                    {m.selo === 'Livre' ? 'L' : (m.selo ?? '').slice(1)}
                  </span>
                )}
                <EscolhaNoBalao
                  className="seletor-de-praca praca-c"
                  valor={m.selo ?? ''}
                  opcoes={SELOS.map((x) => ({ id: x, nome: x }))}
                  escolher={(x) => mudar({ selo: x })}
                  noPeNoCelular
                  rotulo="Classificação indicativa"
                  vazio="selo?"
                  largura={220}
                  alvoDeToque
                />
              </span>
            </div>
            <div className="campo-c largo pr-pessoas">{pessoas}</div>
          </div>
        </Dobra>
      </div>
    </section>
  );
});
