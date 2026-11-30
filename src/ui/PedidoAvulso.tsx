import { useEffect, useMemo, useRef, useState } from 'react';
import { anexarNoCard, lerORascunhoDoPedido, papelDeQuemUsa, salvarOPedido, sugestoesDoPedido, type AnexoDoCard, type RascunhoDoPedidoLido, type RespostaDoPedido } from '../dados/armazenamento';
import { ROTULO_DA_CLASSIFICACAO, claqueteSugerida, oQueFalta, type Classificacao } from '../modelo/pedidoAvulso';
import { comOPrefixo } from '../modelo/alteracoes';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { hojeEmSaoPaulo } from '../modelo/prazo';
import { AnexosDoCard } from './AnexosDoCard';
import { ArteDaProducao } from './ArteDaProducao';
import { CardAberto, FecharOCardAberto, useFecharCardAberto } from './CardAberto';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { Icone } from './icones';
import { MaisArte } from './pecasDoCard';
import { SeletorDeAtracao, comoKey } from './pecasDosCadastros';
import { useCadastroDeAtracao } from './cadastroDeAtracao';
import { CaixinhaDoDesfazer } from './desfazer';
import { BolinhaDeEstado, Vazio } from './pecas';
import { PrazoDoCard } from './PrazoDaProducao';
import { Secao } from './ProducaoAberta';
import { CardDaTela } from './Producoes';
import { Vagas } from './vagas';
import './cardUniversal.css';
import './pedidoAvulso.css';

/* O Pedido avulso na Entrada (#211, GLOSSARY): o rascunho no card aberto, para quem tem a permissão "pedir arte". A
   claquete (sugerida pela atração e pelo dia, editável), a praça (a da pessoa), as artes (o mesmo "+ arte" do card), a
   classificação (Nova ou Alteração) e, opcionais, a atração, o prazo e os anexos. Enquanto a pessoa digita, as
   Produções parecidas (as da mesma atração e da mesma praça, dos últimos 14 dias e as que ainda vão ao ar, a regra pura
   em modelo/pedidoAvulso.ts) aparecem como os cards das Produções; escolher uma é o "Juntar a [claquete]". O "Criar card
   novo" fica travado quando a claquete é a de uma Produção aberta na mesma praça. Salvo, a tela recebe o card e a
   caixinha do desfazer; os anexos sobem depois, para a Produção do pedido. */

const OPCOES_DA_CLASSIFICACAO: readonly OpcaoDoSeletor<Classificacao>[] = [
  { id: 'nova', nome: ROTULO_DA_CLASSIFICACAO.nova, icone: <Icone nome="mais" tam={15} traco={2} />, dica: 'Arte nova: vai para as artes do pedido' },
  { id: 'alteracao', nome: ROTULO_DA_CLASSIFICACAO.alteracao, icone: <Icone nome="lapis" tam={15} traco={2} />, dica: 'Alteração: vai para a lista Alterações' },
];
/** Quanto a sugestão espera a pessoa parar de digitar. */
const ESPERA_DA_SUGESTAO_MS = 250;

/** O que a tela faz depois de salvar: o card (novo ou juntado), a frase e o desfazer. */
export interface PedidoSalvo {
  resposta: RespostaDoPedido;
  acao: 'juntar' | 'criar';
  claquete: string;
}

/** O arquivo do rascunho como os anexos do card mostram (o endereço local, até subir). */
interface AnexoLocal extends AnexoDoCard {
  arquivo: File;
}

/**
 * O rascunho do pedido, no card aberto.
 * @param origem o "+ pedido" clicado: o painel cresce dele e volta para ele
 * @param praca a praça do bloco de onde veio (a da pessoa, quando ela pede ali)
 * @param salvou o pedido salvo (juntado ou criado), para a tela mostrar e oferecer o desfazer
 */
export function PedidoAvulso({ origem, praca: daColuna = '', salvou, fechar }: { origem: HTMLElement | null; praca?: string; salvou: (s: PedidoSalvo) => void; fechar: () => void }) {
  return (
    <CardAberto origem={origem} titulo="pedido-titulo" fechar={fechar}>
      <RascunhoDoPedido daColuna={daColuna} salvou={salvou} />
    </CardAberto>
  );
}

function RascunhoDoPedido({ daColuna, salvou }: { daColuna: string; salvou: (s: PedidoSalvo) => void }) {
  const fecharOCard = useFecharCardAberto();
  const hoje = hojeEmSaoPaulo();
  const [lido, setLido] = useState<RascunhoDoPedidoLido | null>(null);
  const [erro, setErro] = useState('');
  const [praca, setPraca] = useState('');
  const [atracao, setAtracao] = useState('');
  const [claquete, setClaquete] = useState('');
  // a claquete que a pessoa escreveu à mão não muda mais com a atração e o prazo
  const [claqueteAMao, setClaqueteAMao] = useState(false);
  const [artes, setArtes] = useState<string[]>([]);
  // o editor pede sobretudo alteração; quem é da arte, arte nova (a pessoa troca no seletor)
  const [classificacao, setClassificacao] = useState<Classificacao>(() => (/editor|edicao/.test(papelDeQuemUsa()?.id ?? '') ? 'alteracao' : 'nova'));
  const [prazo, setPrazo] = useState<string | null>(null);
  const [anexos, setAnexos] = useState<AnexoLocal[]>([]);
  const [menuAtracao, setMenuAtracao] = useState(false);
  const [parecidas, setParecidas] = useState<CardDaProducao[]>([]);
  const [igual, setIgual] = useState<{ id: string; claquete: string } | null>(null);
  const [juntarA, setJuntarA] = useState<CardDaProducao | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [recusa, setRecusa] = useState('');
  // #281: a atração cadastrada pelo seletor entra na lista do rascunho (com a key do nome, a da claquete sugerida) e
  // fica escolhida; o desfazer tira o cadastro e volta à de antes
  const cadastro = useCadastroDeAtracao(setRecusa);
  const ligarACadastrada = (nome: string) => {
    const antes = atracao;
    setLido((l) => l && { ...l, atracoes: [...l.atracoes.filter((a) => a.nome !== nome), { nome, chaves: [comoKey(nome)] }] });
    setAtracao(nome);
    setMenuAtracao(false);
    return () => {
      setLido((l) => l && { ...l, atracoes: l.atracoes.filter((a) => a.nome !== nome) });
      setAtracao(antes);
    };
  };

  useEffect(() => {
    let vivo = true;
    lerORascunhoDoPedido().then(
      (l) => {
        if (!vivo) return;
        setLido(l);
        const da = l.pracas.includes(daColuna) ? daColuna : l.praca || l.pracas[0] || '';
        setPraca(da);
      },
      (e) => vivo && setErro(e instanceof Error ? e.message : 'Não deu para abrir o pedido.'),
    );
    return () => {
      vivo = false;
    };
  }, [daColuna]);

  // a claquete sugerida (#211): a key da atração e o dia (o do prazo, ou hoje), enquanto a pessoa não escreve a dela
  const daAtracao = lido?.atracoes.find((a) => nomeComparavel(a.nome) === nomeComparavel(atracao)) ?? null;
  const sugerida = claqueteSugerida(daAtracao, prazo ? prazo.slice(0, 10) : hoje);
  useEffect(() => {
    if (!claqueteAMao && daAtracao) setClaquete(sugerida);
  }, [sugerida, claqueteAMao, daAtracao]);

  // a sugestão enquanto digita: as parecidas e a claquete igual
  const vez = useRef(0);
  useEffect(() => {
    if (!praca || (!atracao && !claquete.trim())) {
      setParecidas([]);
      setIgual(null);
      return;
    }
    const minha = ++vez.current;
    const t = setTimeout(() => {
      sugestoesDoPedido({ praca, atracao, claquete }).then(
        (r) => {
          if (minha !== vez.current) return;
          setParecidas(r.parecidas);
          setIgual(r.igual);
        },
        () => {},
      );
    }, ESPERA_DA_SUGESTAO_MS);
    return () => clearTimeout(t);
  }, [praca, atracao, claquete]);
  // a escolhida que saiu da sugestão (outra praça, outra atração) deixa de ser o "juntar"; a igual vira a escolhida
  useEffect(() => {
    if (igual) {
      const daLista = parecidas.find((p) => p.id === igual.id);
      if (daLista) setJuntarA(daLista);
    } else if (juntarA && !parecidas.some((p) => p.id === juntarA.id)) setJuntarA(null);
  }, [parecidas, igual]); // eslint-disable-line react-hooks/exhaustive-deps

  const falta = oQueFalta({ claquete, praca, artes, classificacao });
  const comoVao = useMemo(() => artes.map((a) => (classificacao === 'alteracao' ? comOPrefixo(a) : a)), [artes, classificacao]);
  const incluir = (nome: string) => setArtes((l) => (l.some((x) => nomeComparavel(x) === nomeComparavel(nome)) ? l : [...l, nome]));
  const tirar = (nome: string) => setArtes((l) => l.filter((x) => x !== nome));
  const anexar = (arquivos: File[]) =>
    setAnexos((l) => [...l, ...arquivos.map((f, i) => ({ id: `local-${Date.now()}-${i}`, nome: f.name, mime: f.type, tamanho: f.size, em: new Date().toISOString(), quem: 'você', caminho: URL.createObjectURL(f), arquivo: f }))]);
  useEffect(() => () => anexos.forEach((a) => URL.revokeObjectURL(a.caminho)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const salvar = async (acao: 'juntar' | 'criar') => {
    if (falta.length || salvando || (acao === 'juntar' && !juntarA)) return;
    setSalvando(true);
    setRecusa('');
    try {
      const resposta = await salvarOPedido(acao === 'juntar' ? { acao, producao: juntarA!.id, artes, classificacao, praca } : { acao, claquete, praca, artes, classificacao, atracao, prazo });
      // os anexos sobem para a Produção do pedido; o que falhar fica no aviso
      const id = resposta.producao?.id;
      const falharam: string[] = [];
      if (id) for (const a of anexos) await anexarNoCard(id, a.arquivo).catch(() => falharam.push(a.nome));
      if (falharam.length) resposta.aviso = [resposta.aviso, `Não anexou ${falharam.join(', ')}: anexe de novo no card.`].filter(Boolean).join(' ');
      salvou({ resposta, acao, claquete: acao === 'juntar' ? juntarA!.claquete : claquete.toUpperCase() });
      fecharOCard();
    } catch (e) {
      setRecusa(e instanceof Error ? e.message : 'O servidor não respondeu.');
      setSalvando(false);
    }
  };

  if (erro)
    return (
      <div className="pa cu pedido-avulso">
        <header className="cu-cabeca">
          <h2 id="pedido-titulo" className="cu-titulo-lendo">
            Pedido avulso
          </h2>
          <FecharOCardAberto />
        </header>
        <p className="cu-aviso" role="alert">
          <BolinhaDeEstado estado="falta" />
          {erro}
        </p>
      </div>
    );

  return (
    <div className="pa cu pedido-avulso">
      <header className="cu-cabeca">
        <span className="cu-sobre">
          <BolinhaDeEstado estado="entrada" tam="ficha" />
          <span>Pedido avulso · Entrada</span>
        </span>
        <FecharOCardAberto rotulo="Fechar o pedido" />
        <div className="cu-titulo-linha">
          <h2 id="pedido-titulo" className="cu-titulo-h">
            <input
              className="cu-titulo-campo pedido-claquete"
              value={claquete}
              maxLength={120}
              placeholder={sugerida || 'a claquete'}
              aria-label="A claquete do pedido"
              onChange={(e) => {
                setClaquete(e.target.value.toUpperCase());
                setClaqueteAMao(true);
              }}
            />
          </h2>
        </div>
        <p className="cu-linha">
          {(lido?.pracas.length ?? 0) > 1 ? (
            <span className="segmento cu-pracas" role="radiogroup" aria-label="A praça do pedido">
              {lido!.pracas.map((p) => (
                <button key={p} type="button" role="radio" aria-checked={p === praca} onClick={() => setPraca(p)}>
                  {p}
                </button>
              ))}
            </span>
          ) : (
            <span className="cu-praca">{praca || 'sem praça'}</span>
          )}
          <PrazoDoCard c={{ id: 'pedido', claquete, atracao, praca, etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: null, entregues: 0 }, alta: false, prazo, semCard: true, entregaEm: null }} hoje={hoje} definir={(_, p) => setPrazo(p)} convidar livre />
        </p>
      </header>

      {recusa && (
        <p className="pa-recusa cu-aviso" role="alert">
          <BolinhaDeEstado estado="falta" />
          {recusa}
        </p>
      )}

      <div className="cu-colunas pedido-colunas">
        <div className="cu-principal">
          <Secao id="pedido-classificacao" titulo="O pedido" fixa>
            <SeletorComIcones className="pedido-classificacao" rotulo="Nova ou Alteração" dado="classificacao" opcoes={OPCOES_DA_CLASSIFICACAO} escolhida={classificacao} escolher={setClassificacao} />
          </Secao>
          <Secao id="pedido-artes" titulo={classificacao === 'alteracao' ? 'Alterações' : 'Artes'} extra={artes.length ? <span className="cu-conta">{artes.length}</span> : undefined} fixa>
            {artes.length ? (
              <ol className={`artes so-lista pa-artes cu-artes sem-fogo${classificacao === 'alteracao' ? ' cu-alteracoes' : ''}`}>
                <Vagas itens={comoVao} chave={(a) => a}>
                  {(a) => <ArteDaProducao arte={{ nome: a, itens: [a], feita: false, fogo: 1 }} n={comoVao.indexOf(a) + 1} fogo={false} alteracao={classificacao === 'alteracao'} rotulo={artes[comoVao.indexOf(a)]} apagar={() => tirar(artes[comoVao.indexOf(a)])} />}
                </Vagas>
              </ol>
            ) : (
              <Vazio pequeno>nenhuma arte ainda</Vazio>
            )}
            <MaisArte incluir={incluir} rotulo={classificacao === 'alteracao' ? '+ alteração' : '+ arte'} />
          </Secao>
          <Secao id="pedido-anexos" titulo="Anexos" extra={anexos.length ? <span className="cu-conta">{anexos.length === 1 ? '1 anexo' : `${anexos.length} anexos`}</span> : undefined} fixa>
            <AnexosDoCard anexos={anexos} subindo={[]} anexar={anexar} tirar={(a) => setAnexos((l) => l.filter((x) => x.id !== a.id))} />
          </Secao>
        </div>
        <div className="cu-lado">
          <div className="cu-secao cu-secao-ficha">
            <dl className="cu-ficha">
              <dt id="pedido-rotulo-atracao">Atração</dt>
              <dd>
                <span className="cu-pessoa-lugar">
                  <button type="button" className={`cu-valor pa-valor${atracao ? '' : ' vazio'}`} aria-labelledby="pedido-rotulo-atracao" aria-expanded={menuAtracao} disabled={!lido} onClick={() => setMenuAtracao((m) => !m)}>
                    <span>{atracao || 'ligar uma atração'}</span>
                    <Icone nome="baixo" tam={12} traco={2} />
                  </button>
                </span>
                {/* #281: o mesmo seletor do card, por cima, com o "Cadastrar «nome»" */}
                <SeletorDeAtracao
                  aberto={menuAtracao}
                  atracoes={(lido?.atracoes ?? []).map((a) => a.nome)}
                  ligar={(nome) => {
                    setAtracao(nome);
                    setMenuAtracao(false);
                  }}
                  cadastrar={cadastro.cadastrar && ((nome, outra) => cadastro.cadastrar!(nome, { outra, ligar: ligarACadastrada }))}
                  desligar={
                    atracao
                      ? () => {
                          setAtracao('');
                          setMenuAtracao(false);
                        }
                      : undefined
                  }
                  fechar={() => setMenuAtracao(false)}
                />
              </dd>
            </dl>
          </div>
          <Secao id="pedido-parecidas" titulo="Juntar a uma Produção" extra={parecidas.length ? <span className="cu-conta">{parecidas.length}</span> : undefined} fixa>
            {parecidas.length ? (
              <ul className="pedido-parecidas" role="radiogroup" aria-label="As Produções parecidas: escolha uma para juntar">
                {parecidas.map((c) => (
                  <li key={c.id} className={`pedido-parecida${juntarA?.id === c.id ? ' escolhida' : ''}`} role="radio" aria-checked={juntarA?.id === c.id}>
                    <CardDaTela como="div" c={c} hoje={hoje} acoes={null} abrir={() => setJuntarA((j) => (j?.id === c.id && !igual ? null : c))} forma={{ status: true }} />
                  </li>
                ))}
              </ul>
            ) : (
              <Vazio pequeno>{praca ? 'nenhuma parecida: escolha a atração ou escreva a claquete' : 'escolha a praça'}</Vazio>
            )}
          </Secao>
        </div>
      </div>

      <footer className="pedido-pe">
        {igual && (
          <p className="pedido-igual cu-aviso" role="note">
            <BolinhaDeEstado estado="falta" />
            Já existe {igual.claquete} aberta no {praca}: junte o pedido a ela, ou mude a claquete (ex.: {igual.claquete} CHROMA).
          </p>
        )}
        <span className="pedido-botoes">
          {/* #266: o motivo do botão cinza fica junto dele (e o leitor de tela o lê com o botão) */}
          {falta.length > 0 && (
            <span className="pedido-falta" id="pedido-falta">
              Falta {falta.join(', ').replace(/, ([^,]*)$/, ' e $1')}
            </span>
          )}
          {juntarA && (
            <button type="button" className="botao primario pedido-juntar" disabled={!!falta.length || salvando} onClick={() => void salvar('juntar')}>
              Juntar a {juntarA.claquete}
            </button>
          )}
          <button type="button" className={`botao pedido-criar${juntarA ? '' : ' primario'}`} disabled={!!falta.length || salvando || !!igual} aria-describedby={falta.length ? 'pedido-falta' : undefined} title={igual ? `Já existe ${igual.claquete} aberta no ${praca}` : undefined} onClick={() => void salvar('criar')}>
            {salvando ? 'Salvando…' : 'Criar card novo'}
          </button>
        </span>
      </footer>
      <CaixinhaDoDesfazer caixinha={cadastro.caixinha} />
    </div>
  );
}
