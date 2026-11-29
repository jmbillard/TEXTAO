import { useEffect, useRef, useState, type ReactNode } from 'react';
import { armazenamento, escreverNotaDaAlteracao, funcaoDeQuemUsa, incluirAlteracao, lerProducaoAberta, lerProducoesDoRoteiro, mudarArteDaProducao, pode, type ArteDoCard, type ProducaoAberta as Lida, type RespostaDoCardAberto } from '../dados/armazenamento';
import { comOPrefixo, semOPrefixo, separarAsAlteracoes } from '../modelo/alteracoes';
import { frasesDaLinhaDoTempo } from '../modelo/linhaDoTempo';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { ROTULO_DA_COLUNA } from '../modelo/producoesPorPraca';
import { CaixinhaDoDesfazer } from './desfazer';
import { BolinhaDeEstado, Vazio } from './pecas';
import { ListaDeAlteracoes, PessoaNoCard, type PessoaDoCard } from './pecasDoCard';
import { useDesdeDaMarca } from './riscos';
import { dataCurtaComDia } from './util';

/* A revisão informativa (#240): "temos os dados, não tem por que não usar". Ao lado da claquete, como o card aberto
   mostra: o status (a etapa da Produção, com a bolinha), o andamento (a linha do tempo), as pessoas (o redator, o
   editor, que vem da Pauta, e os designers, com as bolinhas e o balão) e as Alterações (#234), com a mesma lista e a
   mesma regra do card aberto (o espelho no Trello com "ALTERAÇÃO: "). Antes de ir para a produção da arte, sem
   Produção: "na revisão" e as pessoas que o roteiro já diz. */

interface Props {
  /** o roteiro da fila */
  roteiro: string;
  /** a praça da claquete: com uma Produção por praça, a dela */
  praca: string;
  /** o editor que o roteiro sabe (da Pauta, sozinho) */
  editor: string;
  /** o redator: o nome, se quem revisa pode trocar e o campo da escolha (o palpite e a lista), que abre pelo balão da
      pessoa ("Trocar o redator") ou, sem redator, ao lado da bolinha tracejada */
  redator: { nome: string; podeTrocar: boolean; campo: ReactNode };
  /** quando o roteiro chegou */
  chegou: string;
  /** muda quando o roteiro vai para o Trello: lê a Produção de novo */
  vez: string;
  /** false no exemplo do tour: ele nunca vai ao servidor */
  ler?: boolean;
}

type Desfazivel = { texto: ReactNode; alteracao: ArteDoCard; vez: number };

export function InformacoesDaRevisao({ roteiro, praca, editor, redator, chegou, vez, ler = true }: Props) {
  const [lida, setLida] = useState<Lida | null>(null);
  const [recusa, setRecusa] = useState('');
  const [desfazivel, setDesfazivel] = useState<Desfazivel | null>(null);
  const comServidor = armazenamento.tipo === 'servidor' && ler;
  useEffect(() => {
    if (!comServidor) return;
    let vivo = true;
    lerProducoesDoRoteiro(roteiro)
      .then(({ producoes }) => {
        const dela = producoes.find((p) => p.praca === praca) ?? producoes[0];
        return dela ? lerProducaoAberta(dela.id) : null;
      })
      .then(
        (l) => vivo && setLida(l),
        // a revisão continua igual sem a Produção: só não mostra o que vem dela
        () => {},
      );
    return () => {
      vivo = false;
    };
  }, [comServidor, roteiro, praca, vez]);

  const card = lida?.card ?? null;
  const { artes, alteracoes } = separarAsAlteracoes(lida?.artesDoCard ?? []);
  const desde = useDesdeDaMarca((lida?.artesDoCard ?? []).filter((a) => a.feita).map((a) => a.nome));
  const daArte = funcaoDeQuemUsa() === 'designer';
  // a mesma regra do card aberto: quem atribui arte (com a ligação de designer) marca; quem edita também inclui
  const podeMudar = !!lida?.voce && comServidor && pode('producoes', card?.praca);
  const podeAlteracao = comServidor && (podeMudar || pode('editar'));

  /** A mudança na hora e, com a resposta, o que o servidor diz; recusada, volta atrás e diz o motivo (o aviso do
      Trello que falhou também aparece). */
  const agir = async (oQue: string, pedir: () => Promise<RespostaDoCardAberto>, naHora: (l: ArteDoCard[]) => ArteDoCard[]) => {
    const antes = lida;
    setRecusa('');
    if (lida) setLida({ ...lida, artesDoCard: naHora(lida.artesDoCard ?? []) });
    try {
      const r = await pedir();
      if (r.aberta) setLida(r.aberta);
      if (r.aviso) setRecusa(r.aviso);
    } catch (e) {
      setLida(antes);
      setRecusa(`Não ${oQue}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
    }
  };
  const incluir = (texto: string) => {
    if (!card) return;
    const nome = comOPrefixo(texto);
    void agir('incluiu a alteração', () => incluirAlteracao(card.id, texto), (l) => [...l, { nome, itens: [nome], feita: false, fogo: 1 }]);
  };
  const marcar = (a: ArteDoCard, desfazendo = false) => {
    if (!card) return;
    if (desfazendo) setDesfazivel(null);
    else setDesfazivel({ texto: <>{a.feita ? 'Voltou a fazer' : 'Pronta'}: <b>{semOPrefixo(a.nome)}</b></>, alteracao: { ...a, feita: !a.feita }, vez: Date.now() });
    void agir(a.feita ? 'desmarcou a alteração' : 'marcou a alteração', () => mudarArteDaProducao(card.id, a.nome, a.feita ? 'desmarcar' : 'marcar'), (l) => l.map((x) => (x.nome === a.nome ? { ...x, feita: !a.feita } : x)));
  };
  const escreverNota = (a: ArteDoCard) => async (texto: string) => {
    if (!card) return;
    const r = await escreverNotaDaAlteracao(card.id, a.nome, texto);
    if (r.aberta) setLida(r.aberta);
  };

  /** A pessoa pelo nome, com o e-mail (a cor) e o papel quando o PROMeiro sabe. */
  const pessoaDe = (nome: string, papel: string): PessoaDoCard => {
    const p = (lida?.pessoas ?? []).find((x) => nomeComparavel(x.nome) === nomeComparavel(nome));
    return { nome: p?.nome ?? nome, email: p?.email ?? '', papel: p?.papel ?? papel };
  };
  const ehVoce = (nome: string, quem?: string | null) => !!quem && nomeComparavel(nome) === nomeComparavel(quem);
  const editores = [...new Set([...(lida?.naPauta ?? []).map((l) => l.editor).filter(Boolean), ...(lida?.naPauta?.length ? [] : [editor].filter(Boolean))])];
  const designers = card?.designers ?? [];
  const frases = lida?.producao ? frasesDaLinhaDoTempo(lida.producao, lida.eventos) : [];
  const etapa = card?.etapa ?? null;

  return (
    <section className="cartao info-da-revisao" aria-label="A Produção">
      <div className="ir-status">
        <BolinhaDeEstado estado={etapa ?? 'card'} tam="ficha" />
        <b>{etapa ? ROTULO_DA_COLUNA[etapa] : 'Na revisão'}</b>
        <span className="ir-onde">{etapa ? 'no Trello' : 'ainda sem card'}</span>
      </div>
      <p className="ir-andamento" aria-label="O andamento">
        {frases.length ? frases.join(' · ') : chegou ? `chegou ${dataCurtaComDia(chegou.slice(0, 10))}` : ''}
      </p>
      <dl className="ir-pessoas">
        <div>
          <dt>redator</dt>
          <dd className="ir-redator">
            <RedatorNaRevisao redator={redator} pessoa={pessoaDe(redator.nome, 'Redator')} />
          </dd>
        </div>
        <div>
          <dt>editor</dt>
          <dd>{editores.length ? editores.map((n) => <PessoaNoCard key={n} p={pessoaDe(n, 'Editor')} voce={ehVoce(n, lida?.voceEditor)} />) : <Vazio pequeno como="span">fora da Pauta</Vazio>}</dd>
        </div>
        <div>
          <dt>{designers.length > 1 ? 'designers' : 'designer'}</dt>
          <dd>{designers.length ? designers.map((n) => <PessoaNoCard key={n} p={pessoaDe(n, 'Designer')} voce={ehVoce(n, lida?.voce)} />) : <Vazio pequeno como="span">sem designer</Vazio>}</dd>
        </div>
      </dl>
      {card && (
        <div className="ir-alteracoes">
          <div className="cab-artes">
            <b>Alterações</b>
            {alteracoes.length > 0 && (
              <span className="cu-conta">
                <BolinhaDeEstado estado={alteracoes.every((a) => a.feita) ? 'ok' : 'produzindo'} />
                <span>
                  <b>{alteracoes.filter((a) => a.feita).length}</b> de {alteracoes.length}
                </span>
              </span>
            )}
          </div>
          <ListaDeAlteracoes
            alteracoes={alteracoes}
            antes={artes.length}
            desde={desde}
            fogo={daArte}
            notas={lida?.notas ?? {}}
            marcar={podeMudar ? (a) => marcar(a) : undefined}
            incluir={podeAlteracao ? incluir : undefined}
            escreverNota={podeAlteracao ? escreverNota : undefined}
            avisar={setRecusa}
          />
        </div>
      )}
      {recusa && (
        <p className="pa-falha" role="alert">
          {recusa}
        </p>
      )}
      <CaixinhaDoDesfazer caixinha={desfazivel && { id: desfazivel.vez, texto: desfazivel.texto, desfazer: () => marcar(desfazivel.alteracao, true), fechar: () => setDesfazivel(null) }} />
    </section>
  );
}

/**
 * O redator na revisão (#240): a bolinha, como o editor e o designer (o clique abre o nome completo e a foto); quem pode
 * trocar vê "Trocar o redator" no balão, e a lista de nomes (com o palpite) abre ali mesmo. Sem redator, a bolinha
 * tracejada e "escolher" (ou o palpite à mão).
 */
function RedatorNaRevisao({ redator, pessoa }: { redator: Props['redator']; pessoa: PessoaDoCard }) {
  const [trocando, setTrocando] = useState(false);
  const lugar = useRef<HTMLSpanElement>(null);
  // escolhido o nome, a bolinha volta
  useEffect(() => setTrocando(false), [redator.nome]);
  // trocar: a lista de nomes abre na hora
  useEffect(() => {
    const el = lugar.current;
    if (!trocando || !el) return;
    el.querySelector<HTMLButtonElement>('.escolha-nome-valor')?.click();
    // fechada a lista sem escolher (Esc, o clique fora), a bolinha volta
    const ver = new MutationObserver(() => !el.querySelector('.escolha-nome-menu') && setTrocando(false));
    ver.observe(el, { childList: true, subtree: true });
    return () => ver.disconnect();
  }, [trocando]);
  if (redator.nome && !trocando) return <PessoaNoCard p={pessoa} trocar={redator.podeTrocar ? { rotulo: 'Trocar o redator', fazer: () => setTrocando(true) } : undefined} />;
  return (
    <span ref={lugar} className="ir-escolher-redator">
      {!redator.nome && <span className="cu-bolinha vaga" aria-hidden="true" />}
      {redator.campo}
    </span>
  );
}
