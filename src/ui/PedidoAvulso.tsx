import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { anexarNoRascunhoDoPedido, descartarORascunhoDoPedido, guardarORascunhoDoPedido, lerORascunhoDoPedido, papelDeQuemUsa, salvarOPedido, sugestoesDoPedido, tirarDoRascunhoDoPedido, type AnexoDoCard, type RascunhoDoPedidoLido, type RespostaDoPedido } from '../dados/armazenamento';
import { ROTULO_DA_CLASSIFICACAO, claqueteSugerida, oQueFalta, rascunhoVazio, type Classificacao, type RascunhoGuardado } from '../modelo/pedidoAvulso';
import { nomeDaColada, recusaDoAnexo } from '../modelo/anexosDoCard';
import { comOPrefixo } from '../modelo/alteracoes';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { dataDaClaquete } from '../modelo/vocabularios';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { hojeEmSaoPaulo } from '../modelo/prazo';
import { AnexosDoCard } from './AnexosDoCard';
import { ArteDaProducao, ListaDasArtes } from './ArteDaProducao';
import { CardAberto, FecharOCardAberto, useFecharCardAberto } from './CardAberto';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { Icone } from './icones';
import { CAMPO_DA_ALTERACAO, MaisArte } from './pecasDoCard';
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
   caixinha do desfazer.

   O rascunho não se perde (#289): enquanto a pessoa escreve, ele é guardado no servidor (por pessoa, um instante depois
   da última mudança e na saída da página), e os anexos sobem na hora (ficam com a pessoa até salvar; ao salvar, vão para
   a Produção do pedido). Sair das Produções (outra tela, recarregar) com o pedido aberto e voltar reabre o pedido igual;
   fechado no ×, ele volta no próximo "+ pedido". Some quando o card é criado ou juntado, ou no "Descartar" (com o
   desfazer). A classificação "Arte nova | Alteração" fica na cabeça, ao lado da praça e do prazo, sem rótulo. */

const OPCOES_DA_CLASSIFICACAO: readonly OpcaoDoSeletor<Classificacao>[] = [
  { id: 'nova', nome: ROTULO_DA_CLASSIFICACAO.nova, icone: <Icone nome="mais" tam={15} traco={2} />, dica: 'Arte nova: vai para as artes do pedido' },
  { id: 'alteracao', nome: ROTULO_DA_CLASSIFICACAO.alteracao, icone: <Icone nome="lapis" tam={15} />, dica: 'Alteração: vai para a lista Alterações' },
];
/** Quanto a sugestão espera a pessoa parar de digitar. */
const ESPERA_DA_SUGESTAO_MS = 250;
/** Quanto o rascunho espera a pessoa parar de mexer para ser guardado (#289). */
export const GUARDA_DEPOIS_MS = 400;

/** O que a tela faz depois de salvar: o card (novo ou juntado), a frase e o desfazer. */
export interface PedidoSalvo {
  resposta: RespostaDoPedido;
  acao: 'juntar' | 'criar';
  claquete: string;
}

/** O pedido descartado (#289), para a caixinha do desfazer: o rascunho e os anexos que saíram com ele. */
export interface PedidoDescartado {
  rascunho: RascunhoGuardado;
  anexos: string[];
}

/**
 * O rascunho do pedido, no card aberto.
 * @param origem o "+ pedido" clicado: o painel cresce dele e volta para ele (null: reaberto ao voltar à tela, #289)
 * @param praca a praça do bloco de onde veio (a da pessoa, quando ela pede ali); o rascunho guardado tem a dele
 * @param lido o que a tela já leu (o rascunho reaberto ao voltar); sem ele, o pedido lê
 * @param salvou o pedido salvo (juntado ou criado), para a tela mostrar e oferecer o desfazer
 * @param descartou o rascunho descartado, para a tela oferecer o desfazer
 */
export function PedidoAvulso({ origem, praca: daColuna = '', lido, salvou, descartou, fechar }: { origem: HTMLElement | null; praca?: string; lido?: RascunhoDoPedidoLido; salvou: (s: PedidoSalvo) => void; descartou: (d: PedidoDescartado) => void; fechar: () => void }) {
  // fechado pela pessoa (o ×, o Esc, fora): o rascunho fica, mas não reabre sozinho ao voltar à tela
  const fechou = useRef(false);
  return (
    <CardAberto
      origem={origem}
      titulo="pedido-titulo"
      fechar={() => {
        fechou.current = true;
        fechar();
      }}
    >
      <RascunhoDoPedido daColuna={daColuna} jaLido={lido} fechou={fechou} salvou={salvou} descartou={descartou} />
    </CardAberto>
  );
}

function RascunhoDoPedido({ daColuna, jaLido, fechou, salvou, descartou }: { daColuna: string; jaLido?: RascunhoDoPedidoLido; fechou: { current: boolean }; salvou: (s: PedidoSalvo) => void; descartou: (d: PedidoDescartado) => void }) {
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
  // o prazo sugerido (#293), pela exibição da claquete que a pessoa escreveu
  const [prazoSugerido, setPrazoSugerido] = useState<string | null>(null);
  const [anexos, setAnexos] = useState<AnexoDoCard[]>([]);
  const [subindo, setSubindo] = useState<string[]>([]);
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
    (jaLido ? Promise.resolve(jaLido) : lerORascunhoDoPedido()).then(
      (l) => {
        if (!vivo) return;
        setLido(l);
        // o rascunho guardado (#289) volta como estava; sem ele, a praça do bloco (ou a da pessoa)
        const r = l.rascunho;
        if (r) {
          setPraca(r.praca);
          setPrazo(r.prazo);
          setClaquete(r.claquete);
          setClaqueteAMao(r.claqueteAMao);
          setAtracao(r.atracao);
          setClassificacao(r.classificacao);
          setArtes(r.artes);
          setAnexos(r.anexos);
        } else setPraca(l.pracas.includes(daColuna) ? daColuna : l.praca || l.pracas[0] || '');
      },
      (e) => vivo && setErro(e instanceof Error ? e.message : 'Não deu para abrir o pedido.'),
    );
    return () => {
      vivo = false;
    };
  }, [daColuna]); // eslint-disable-line react-hooks/exhaustive-deps

  /* O rascunho guardado (#289): um instante depois da última mudança, na saída da página e ao fechar (o × deixa o
     rascunho, mas ele não reabre sozinho). Acabado (salvo ou descartado), nada mais é guardado. */
  const rascunho: RascunhoGuardado = { praca, prazo, claquete, claqueteAMao, atracao, classificacao, artes, aberto: true };
  const agora = useRef(rascunho);
  agora.current = rascunho;
  const guardado = useRef('');
  const acabou = useRef(false);
  const guardar = useCallback((aberto: boolean, keepalive = false) => {
    if (acabou.current) return;
    const r = { ...agora.current, aberto };
    const json = JSON.stringify(r);
    if (json === guardado.current) return;
    guardado.current = json;
    void guardarORascunhoDoPedido(r, { keepalive }).catch(() => {
      guardado.current = '';
    });
  }, []);
  const comecou = !!lido;
  const mudou = JSON.stringify(rascunho);
  useEffect(() => {
    if (!comecou) return;
    // o que acabou de chegar do servidor já está guardado (como estava: o fechado no × passa a aberto no próximo guardar)
    if (!guardado.current) guardado.current = JSON.stringify({ ...agora.current, aberto: lido?.rascunho?.aberto ?? true });
    const t = setTimeout(() => guardar(true), GUARDA_DEPOIS_MS);
    return () => clearTimeout(t);
  }, [comecou, mudou, guardar]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!comecou) return;
    const sair = () => guardar(true, true);
    addEventListener('pagehide', sair);
    return () => {
      removeEventListener('pagehide', sair);
      // a tela que sai com o pedido aberto o reabre ao voltar; o fechado pela pessoa, não
      guardar(!fechou.current);
    };
  }, [comecou, guardar, fechou]);

  // a claquete sugerida (#211): a key da atração e o dia (o do prazo, ou hoje), enquanto a pessoa não escreve a dela
  const daAtracao = lido?.atracoes.find((a) => nomeComparavel(a.nome) === nomeComparavel(atracao)) ?? null;
  const sugerida = claqueteSugerida(daAtracao, prazo ? prazo.slice(0, 10) : hoje);
  useEffect(() => {
    if (!claqueteAMao && daAtracao) setClaquete(sugerida);
  }, [sugerida, claqueteAMao, daAtracao]);

  // a sugestão enquanto digita: as parecidas e a claquete igual
  const vez = useRef(0);
  // #293: a exibição só da claquete que a pessoa escreveu (a sugerida sai do dia do prazo, ou de hoje: não é exibição)
  const exibe = claqueteAMao ? dataDaClaquete(claquete) : '';
  const nArtes = artes.filter((a) => a.trim()).length;
  useEffect(() => {
    if (!praca || (!atracao && !claquete.trim())) {
      setParecidas([]);
      setIgual(null);
      setPrazoSugerido(null);
      return;
    }
    const minha = ++vez.current;
    const t = setTimeout(() => {
      sugestoesDoPedido({ praca, atracao, claquete, exibe, artes: String(nArtes || '') }).then(
        (r) => {
          if (minha !== vez.current) return;
          setParecidas(r.parecidas);
          setIgual(r.igual);
          setPrazoSugerido(r.prazoSugerido ?? null);
        },
        () => {},
      );
    }, ESPERA_DA_SUGESTAO_MS);
    return () => clearTimeout(t);
  }, [praca, atracao, claquete, exibe, nArtes]);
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
  // os anexos (#289) sobem na hora, como os do card aberto: ficam com a pessoa até o pedido ser salvo
  const anexar = async (arquivos: File[]) => {
    setRecusa('');
    for (const f of arquivos) {
      const nome = nomeDaColada(f.name, new Date());
      const recusado = recusaDoAnexo({ nome, tamanho: f.size });
      if (recusado) {
        setRecusa(`Não anexou: ${recusado}`);
        continue;
      }
      setSubindo((s) => [...s, nome]);
      try {
        const { anexo } = await anexarNoRascunhoDoPedido(f, nome);
        setAnexos((l) => [...l, anexo]);
      } catch (e) {
        setRecusa(`Não anexou ${nome}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      } finally {
        setSubindo((s) => {
          const i = s.indexOf(nome);
          return i < 0 ? s : [...s.slice(0, i), ...s.slice(i + 1)];
        });
      }
    }
  };
  const tirarAnexo = (a: AnexoDoCard) => {
    setAnexos((l) => l.filter((x) => x.id !== a.id));
    tirarDoRascunhoDoPedido(a.id).catch((e) => {
      setAnexos((l) => (l.some((x) => x.id === a.id) ? l : [...l, a]));
      setRecusa(`Não tirou ${a.nome}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
    });
  };
  const vazio = rascunhoVazio(rascunho, anexos.length);
  /** Descartar (#289): o rascunho sai (com os anexos) e a tela oferece o desfazer. */
  const descartar = async () => {
    if (salvando) return;
    setSalvando(true);
    try {
      acabou.current = true;
      const d = await descartarORascunhoDoPedido();
      descartou({ rascunho: d.rascunho ?? { ...rascunho, aberto: true }, anexos: d.anexos });
      fecharOCard();
    } catch (e) {
      acabou.current = false;
      setRecusa(`Não descartou: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      setSalvando(false);
    }
  };

  const salvar = async (acao: 'juntar' | 'criar') => {
    if (falta.length || salvando || (acao === 'juntar' && !juntarA)) return;
    setSalvando(true);
    setRecusa('');
    try {
      // o servidor leva os anexos do rascunho para a Produção do pedido e apaga o rascunho (#289)
      acabou.current = true;
      const resposta = await salvarOPedido(acao === 'juntar' ? { acao, producao: juntarA!.id, artes, classificacao, praca } : { acao, claquete, praca, artes, classificacao, atracao, prazo });
      salvou({ resposta, acao, claquete: acao === 'juntar' ? juntarA!.claquete : claquete.toUpperCase() });
      fecharOCard();
    } catch (e) {
      acabou.current = false;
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
            // o "·" da linha fica no lugar, fora do seletor: a primeira opção inteira, dentro do raio (#282)
            <span className="pedido-pracas-lugar">
              <span className="segmento cu-pracas" role="radiogroup" aria-label="A praça do pedido">
                {lido!.pracas.map((p) => (
                  <button key={p} type="button" role="radio" aria-checked={p === praca} onClick={() => setPraca(p)}>
                    {lido!.nomes?.[p] ?? p}
                  </button>
                ))}
              </span>
            </span>
          ) : (
            <span className="cu-praca">{(praca && lido?.nomes?.[praca]) || praca || 'sem praça'}</span>
          )}
          {/* #289: a classificação na cabeça, sem rótulo (o "·" da linha fica no lugar dela, fora do seletor) */}
          <span className="pedido-classificacao-lugar">
            <SeletorComIcones className="pedido-classificacao" rotulo="Arte nova ou Alteração" dado="classificacao" opcoes={OPCOES_DA_CLASSIFICACAO} escolhida={classificacao} escolher={setClassificacao} />
          </span>
          <PrazoDoCard c={{ id: 'pedido', claquete, atracao, praca, etapa: 'entrada', marcador: '', designers: [], artes: { aProduzir: null, entregues: 0 }, alta: false, prazo, ...(prazoSugerido ? { prazoSugerido } : {}), exibe: exibe || null, semCard: true, entregaEm: null }} hoje={hoje} definir={(_, p) => setPrazo(p)} convidar livre />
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
          <Secao id="pedido-artes" titulo={classificacao === 'alteracao' ? 'Alterações' : 'Artes'} extra={artes.length ? <span className="cu-conta">{artes.length}</span> : undefined} fixa>
            {artes.length ? (
              <ListaDasArtes n={artes.length} fogo={false} className={classificacao === 'alteracao' ? 'cu-alteracoes' : ''}>
                <Vagas itens={comoVao} chave={(a) => a}>
                  {(a) => <ArteDaProducao arte={{ nome: a, itens: [a], feita: false, fogo: 1 }} n={comoVao.indexOf(a) + 1} fogo={false} alteracao={classificacao === 'alteracao'} rotulo={artes[comoVao.indexOf(a)]} apagar={() => tirar(artes[comoVao.indexOf(a)])} />}
                </Vagas>
              </ListaDasArtes>
            ) : (
              <Vazio pequeno>nenhuma arte ainda</Vazio>
            )}
            {/* o rascunho guarda as artes em maiúsculas (artesLimpas), também a alteração: o campo escreve como vai ficar */}
            {classificacao === 'alteracao' ? <MaisArte incluir={incluir} rotulo="+ alteração" campo={{ ...CAMPO_DA_ALTERACAO, caixaAlta: true }} /> : <MaisArte incluir={incluir} />}
          </Secao>
          <Secao id="pedido-anexos" titulo="Anexos" extra={anexos.length ? <span className="cu-conta">{anexos.length === 1 ? '1 anexo' : `${anexos.length} anexos`}</span> : undefined} fixa>
            <AnexosDoCard anexos={anexos} subindo={subindo} anexar={(a) => void anexar(a)} tirar={tirarAnexo} />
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
                  cadastrar={cadastro.cadastrar && ((nome, opcoes) => cadastro.cadastrar!(nome, { ...opcoes, ligar: ligarACadastrada }))}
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
            Já existe {igual.claquete} aberta {lido?.nomes?.[praca] ? `em ${lido.nomes[praca]}` : `no ${praca}`}: junte o pedido a ela, ou mude a claquete (ex.: {igual.claquete} CHROMA).
          </p>
        )}
        <span className="pedido-botoes">
          {!vazio && (
            <button type="button" className="botao-texto pedido-descartar" disabled={salvando} onClick={() => void descartar()}>
              Descartar
            </button>
          )}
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
