import { useEffect, useRef, useState, type ReactNode } from 'react';
import { mudarApelido } from '../dados/apelidos';
import { pode, type AlvoDoApelido, type ArteDoCard, type ArteEmDuvida } from '../dados/armazenamento';
import type { Comentario } from '../modelo/comentarios';
import { corDe, iniciais } from '../dados/cores';
import { nomeCurto } from '../modelo/cardResumido';
import { comOPrefixo, semEspacoSobrando, semOPrefixo } from '../modelo/alteracoes';
import { chaveDeArte } from '../modelo/diferencas';
import { ArteDaProducao, CAMPO_DA_ALTERACAO, CAMPO_DA_ARTE, ListaDasArtes, type CampoDoItem } from './ArteDaProducao';
import { BalaoDeEscolha, EscolhaNoBalao } from './BalaoDeEscolha';
import { BalaoDaNota } from './FioDoComentario';
import { CapaReserva } from './GradeDoBanco';
import { Icone } from './icones';
import { BotaoDeIncluir, Vazio } from './pecas';
import { Riscado } from './Riscado';
import { resumoDoForaDoCard, textosDaOrigem, type ArtesForaDoCard as ArtesForaDoCardDoTexto, type OrigemDaArte } from '../modelo/exportar';
import { BalaoAoPassar } from './BalaoAoPassar';
import { Vagas } from './vagas';
import { SeloDaVersao } from './Apelido';
import { focoDoCardAoAbrir } from './CardAberto';
import { TextoDaBolinha } from './TextoDaBolinha';
import './cardUniversal.css';

/* As peças do card aberto universal (#233) que outras telas usam igual (#240, a revisão informativa): a pessoa (a
   bolinha das iniciais e o balão), o título que edita o apelido e a lista das Alterações (#234). */

/** Uma pessoa do card: o nome, o e-mail (a cor da bolinha) e o papel (o balão). */
export interface PessoaDoCard {
  nome: string;
  email: string;
  papel: string;
}

/** A bolinha das iniciais na cor fixa da pessoa (a que ela escolheu ou a sorteada pelo e-mail; sem ele, pelo nome). Com
    `neutra` (#403: a pessoa que o PROMeiro só conhece pelo nome), as iniciais na cor neutra. Com `dica` (#402, as
    bolinhas das pessoas no card das Produções), a bolinha fala por si: o nome na dica e no leitor de tela. */
export function Bolinha({ p, grande = false, neutra = false, dica }: { p: PessoaDoCard; grande?: boolean; neutra?: boolean; dica?: string }) {
  return (
    <span className={`cu-bolinha${grande ? ' grande' : ''}${neutra ? ' neutra' : ''}`} style={neutra ? undefined : ({ '--cor': corDe(p.email || p.nome) } as React.CSSProperties)} {...(dica ? { title: dica, role: 'img', 'aria-label': dica } : { 'aria-hidden': true })}>
      <TextoDaBolinha texto={iniciais(p.nome)} />
    </span>
  );
}

/** O balão da pessoa: o lugar da foto (a que virá do Microsoft 365), o nome completo, o papel, o e-mail e, para quem
    tira (os designers), "Tirar da Produção"; com `trocar`, a troca da pessoa ("Trocar o redator", #240). O
    BalaoDeEscolha sem a lista. */
export function BalaoDaPessoa({ p, ancora, tirar, trocar, fechar }: { p: PessoaDoCard; ancora: DOMRect; tirar?: () => void; trocar?: { rotulo: string; fazer: () => void }; fechar: () => void }) {
  return (
    <BalaoDeEscolha
      className="cu-balao-pessoa"
      titulo={p.nome}
      semLista
      busca={false}
      largura={300}
      sobe
      pelaEsquerda
      ancora={ancora}
      opcoes={[]}
      candidatos={[]}
      atuais={[]}
      escolher={() => {}}
      fechar={fechar}
      antes={
        <div className="cu-cartao-pessoa" style={{ '--cor': corDe(p.email || p.nome) } as React.CSSProperties}>
          <span className="cu-foto" aria-hidden="true">
            <TextoDaBolinha texto={iniciais(p.nome)} />
            <Icone nome="camera" tam={12} traco={1.8} />
          </span>
          <strong>{p.nome}</strong>
          <span>{p.papel}</span>
          {p.email && <span className="cu-email">{p.email}</span>}
          <p className="cu-foto-nota">a foto virá do Microsoft 365</p>
        </div>
      }
      pe={
        (tirar || trocar) && (
          <div className="cu-balao-pe">
            {trocar && (
              <button type="button" className="botao-texto cu-trocar" onClick={() => (fechar(), trocar.fazer())}>
                {trocar.rotulo}
              </button>
            )}
            {tirar && (
              <button type="button" className="botao-texto cu-tirar" onClick={tirar} aria-label={`Tirar ${p.nome}`}>
                Tirar da Produção
              </button>
            )}
          </div>
        )
      }
    />
  );
}

/** O pôster pequeno do filme (#223, #283): o mesmo no card da lista, no card aberto e no card resumido, à esquerda da
    claquete e alinhado pelo topo do texto dela. Só no card com um filme só; sem a imagem (o pedido falha), some, e a
    claquete fica com a largura inteira. Com `reserva` (#522, o card do filme no quadro), em vez de sumir mostra a capa
    reserva do app, o ícone do filme sobre o papel tingido: nunca o quadrado vazio nem a imagem quebrada. */
/** As imagens de pôster que já carregaram nesta visita: de novo na tela (a troca para a Lista), entram direto. */
const postersCarregados = new Set<string>();
/** O pôster que não veio: a peça já nasce sem o lugar dele. Nascendo com o lugar, o card encolhia quando a imagem falhava
    de novo, e a volta da revisão parava fora do ponto. */
const postersQueNaoVieram = new Set<string>();

/** #571: o card cujo roteiro ainda espera a revisão (o envio herdado): "falta revisar". Para quem revisa, o texto leva
    à revisão do roteiro na fila; para os outros, é só o aviso. O mesmo no Chegou do Hoje e no card aberto. */
export function FaltaRevisar({ roteiro }: { roteiro: string }) {
  if (!pode('revisar')) return <span className="falta-revisar">falta revisar</span>;
  return (
    <a className="falta-revisar botao-texto" href={`#/r/${encodeURIComponent(roteiro)}`} title="Abrir a revisão do roteiro">
      falta revisar
    </a>
  );
}

export function PosterDoFilme({ src, reserva = false }: { src?: string | null; reserva?: boolean }) {
  const [falhou, setFalhou] = useState(() => !!src && postersQueNaoVieram.has(src));
  const [carregou, setCarregou] = useState(() => !!src && postersCarregados.has(src));
  const naoVeio = () => {
    if (src) postersQueNaoVieram.add(src);
    setFalhou(true);
  };
  // o que não tinha vindo pode existir agora: pergunta de novo sem mexer no card à vista, e ele aparece na próxima vez
  useEffect(() => {
    if (!src || !postersQueNaoVieram.has(src)) return;
    const img = new Image();
    img.onload = () => {
      postersQueNaoVieram.delete(src);
      postersCarregados.add(src);
    };
    img.src = src;
  }, [src]);
  if (src && !falhou && carregou) return <img className="prod-poster" src={src} alt="" onError={naoVeio} />;
  // enquanto a imagem carrega (auditoria, 12/12/2026), a capa reserva no lugar dela, nunca a imagem quebrada
  const carregando = !!src && !falhou;
  if (!reserva && !carregando) return null;
  return (
    <span className="prod-poster reserva" aria-hidden="true">
      <CapaReserva icone="filme" />
      {carregando && (
        <img
          className="prod-poster-carregando"
          src={src}
          alt=""
          loading="lazy"
          onLoad={() => {
            postersCarregados.add(src);
            setCarregou(true);
          }}
          onError={naoVeio}
        />
      )}
    </span>
  );
}

/** O cabeçalho do card aberto e do resumido com o pôster do filme (#283): o pôster à esquerda, o título e a linha da
    praça à direita dele. Sem pôster, o título e a linha como sempre, na largura inteira. */
export function ComPosterDoFilme({ poster, children }: { poster?: string | null; children: ReactNode }) {
  if (!poster) return <>{children}</>;
  return (
    <div className="cu-com-poster">
      <PosterDoFilme key={poster} src={poster} />
      <div className="cu-com-poster-texto">{children}</div>
    </div>
  );
}

/**
 * O título do card: a claquete (ou o apelido), com o código das versões pela preferência, e a versão do roteiro só a
 * partir da V2 ou de uma letra. O clique no título edita o apelido ali mesmo (Enter ou sair do campo guarda, também com
 * o clique em qualquer canto do card; Esc desiste); com apelido, a claquete original vem embaixo, com "voltar ao original".
 */
export function TituloDoCard({ alvo, claquete, apelido, podeMudar, versaoDoRoteiro, editar = false, id = 'prod-aberta-titulo', compacto = false, mudar, rotulo, children }: { alvo?: AlvoDoApelido; claquete: string; apelido: string; podeMudar: boolean; versaoDoRoteiro: string; editar?: boolean; /** o id do título (o card aberto o usa como o nome do diálogo) */ id?: string; /** numa linha só (o topo da revisão, #240): a claquete original vai na dica, e o campo vazio volta ao original */ compacto?: boolean; /** o título que se muda de verdade, sem apelido (o título do filme na ficha, #216): o valor novo, nunca vazio, vai para cá */ mudar?: (valor: string) => Promise<void>; /** o nome do que se muda, com `mudar` ("Título do filme") */ rotulo?: string; children: ReactNode }) {
  const [editando, setEditando] = useState<string | null>(editar && podeMudar && claquete.trim() ? apelido || claquete : null);
  const [erro, setErro] = useState('');
  const guardar = async (novo: string) => {
    setEditando(null);
    if (mudar) {
      // o título de verdade: o vazio e o mesmo não mudam nada
      const valor = novo.trim();
      if (!valor || valor === claquete.trim()) return;
      setErro('');
      try {
        await mudar(valor);
      } catch (e) {
        setErro(`Não guardou o ${(rotulo ?? 'título').toLowerCase()}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
      }
      return;
    }
    const valor = novo.trim() === claquete.trim() ? '' : novo.trim();
    if (valor === apelido) return;
    setErro('');
    try {
      if (alvo) await mudarApelido(alvo, valor);
    } catch (e) {
      setErro(`Não guardou o apelido: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
    }
  };
  const podeEditar = podeMudar && !!claquete.trim();
  /* #459, #508: o selo da versão do roteiro (só o que não é a A V1) colado no fim do título, depois do "(PAH)": um span de texto
     sem espaço antes, para a linha nunca quebrar entre os dois (o título quebra só entre as palavras) */
  const selo = versaoDoRoteiro ? <SeloDaVersao marca={versaoDoRoteiro} noTitulo /> : null;
  return (
    <>
      <div className={`cu-titulo-linha${compacto ? ' compacto' : ''}`}>
        {editando !== null ? (
          <input
            autoFocus
            className="cu-titulo-campo"
            value={editando}
            aria-label={rotulo ?? 'Apelido da claquete'}
            placeholder={mudar ? claquete : compacto ? `${claquete} (vazio volta ao original)` : claquete}
            autoComplete="off"
            spellCheck={false}
            maxLength={200}
            onChange={(e) => setEditando(e.target.value)}
            onBlur={(e) => {
              // o foco que o card aberto dá a si mesmo ao abrir (o lápis da Pauta abre o card já no campo) não é sair: o
              // campo fica. Todo o resto (o clique num canto vazio do card, o Tab, outra janela) sai e guarda como o Enter
              if (focoDoCardAoAbrir(e.relatedTarget)) return void requestAnimationFrame(() => e.target.focus());
              void guardar(editando);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void guardar(editando);
              }
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setEditando(null);
              }
            }}
          />
        ) : (
          <h2 id={id} className="cu-titulo-h">
            {podeEditar ? (
              <button type="button" className="cu-titulo" title={!mudar && apelido ? `Claquete: ${claquete}` : undefined} aria-describedby={`${id}-dica`} onClick={() => setEditando(apelido || claquete)}>
                {children}
                {selo}
              </button>
            ) : (
              <span className="cu-titulo">
                {children}
                {selo}
              </span>
            )}
          </h2>
        )}
        {podeEditar && (
          <span id={`${id}-dica`} hidden>
            {mudar ? `Editar o ${(rotulo ?? 'título').toLowerCase()}` : apelido ? 'Editar o apelido' : 'Dar um apelido'}
          </span>
        )}
        {/* no campo de editar, o selo fica ao lado */}
        {editando !== null && selo}
      </div>
      {apelido && editando === null && !compacto && (
        <p className="cu-original">
          claquete {claquete}
          {podeMudar && (
            <>
              {' · '}
              <button type="button" className="botao-texto" onClick={() => void guardar('')}>
                voltar ao original
              </button>
            </>
          )}
        </p>
      )}
      {erro && (
        <p className="apelido-erro" role="alert">
          {erro}
        </p>
      )}
    </>
  );
}

/**
 * Uma pessoa do card: a bolinha e o primeiro nome; o clique abre o balão (o nome completo, o lugar da foto, o papel, o
 * e-mail e, com `tirar`, "Tirar da Produção"; com `trocar`, a troca da pessoa). Com `aberto`, quem usa controla o balão
 * (o card aberto deixa um balão aberto por vez); sem ele, a pessoa cuida do dela. Com `neutra` (a edição, que o
 * PROMeiro só conhece pelo nome), a bolinha neutra. Com `xara` (outra pessoa do dia tem o mesmo primeiro nome), o nome
 * leva a inicial do último; `chamado` é o nome já resolvido, quando nem a inicial separa os dois (`comoChamar`).
 */
export function PessoaNoCard({ p, voce = false, neutra = false, xara = false, chamado, tirar, trocar, aberto, alternar, fechar }: { p: PessoaDoCard; voce?: boolean; neutra?: boolean; xara?: boolean; chamado?: string; tirar?: () => void; trocar?: { rotulo: string; fazer: () => void }; aberto?: boolean; alternar?: () => void; fechar?: () => void }) {
  const [local, setLocal] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const controlado = aberto !== undefined;
  const estaAberto = controlado ? aberto : local;
  return (
    <span className="cu-pessoa-lugar">
      <button ref={botao} type="button" className={`cu-pessoa${voce ? ' voce' : ''}`} aria-label={voce ? `${p.nome} (você)` : undefined} aria-expanded={estaAberto} aria-haspopup="dialog" title={p.nome} onClick={() => (controlado ? alternar?.() : setLocal((v) => !v))}>
        <Bolinha p={p} neutra={neutra} />
        {/* o nome curto do app (#336); o inteiro fica no title e no balão */}
        <span className="cu-nome">{chamado ?? nomeCurto(p.nome, xara)}</span>
      </button>
      {estaAberto && botao.current && <BalaoDaPessoa p={p} ancora={botao.current.getBoundingClientRect()} tirar={tirar} trocar={trocar} fechar={() => (controlado ? fechar?.() : setLocal(false))} />}
    </span>
  );
}

/**
 * A lista das Alterações (#234): cada uma como a arte da Produção (a bolinha numerada depois das artes, a pronta riscada,
 * o fogo para quem é da arte), com a nota no balão de comentário da escrita, e o "+ alteração" para quem inclui. A
 * mesma no card aberto e na revisão (#240).
 * @param antes quantas artes do pedido vêm antes (a numeração continua delas)
 */
export function ListaDeAlteracoes({ alteracoes, antes, desde, fogo, notas, marcar, renomear, podeEditar, subirFogo, subirIa, apagar, incluir, escreverNota, avisar }: {
  alteracoes: readonly ArteDoCard[];
  antes: number;
  desde: ReadonlyMap<string, number>;
  fogo: boolean;
  notas: Record<string, Comentario[]>;
  marcar?: (a: ArteDoCard) => void;
  /** #605: o texto editado no item, como o nome da arte; o nome novo já vem com o prefixo do checklist */
  renomear?: (a: ArteDoCard, nome: string) => void;
  /** #605: as que se editam (quem edita chamadas, a que ele incluiu); sem ele, todas */
  podeEditar?: (a: ArteDoCard) => boolean;
  subirFogo?: (a: ArteDoCard) => void;
  subirIa?: (a: ArteDoCard) => void;
  apagar?: (a: ArteDoCard) => void;
  /** sem ele, sem o "+ alteração" (quem só olha) */
  incluir?: (texto: string) => void;
  /** sem ele, a nota só para ler */
  escreverNota?: (a: ArteDoCard) => (texto: string) => Promise<void>;
  avisar: (t: string) => void;
}) {
  const [notaAberta, setNotaAberta] = useState<string | null>(null);
  return (
    <>
      {alteracoes.length ? (
        <ListaDasArtes n={alteracoes.length} fogo={fogo} apagar={!!apagar} className="cu-alteracoes">
          <Vagas itens={[...alteracoes]} chave={(a) => a.nome}>
            {(a) => {
              const n = antes + alteracoes.findIndex((x) => x.nome === a.nome) + 1;
              const dela = notas[chaveDeArte(a.nome)] ?? [];
              const aberta = notaAberta === a.nome;
              return (
                <>
                  <ArteDaProducao
                    arte={a}
                    n={n}
                    alteracao
                    rotulo={semOPrefixo(a.nome)}
                    desde={desde.get(a.nome)}
                    fogo={fogo}
                    marcar={marcar ? () => marcar(a) : undefined}
                    renomear={renomear && (podeEditar?.(a) ?? true) ? (texto) => renomear(a, comOPrefixo(texto)) : undefined}
                    subirFogo={subirFogo ? () => subirFogo(a) : undefined}
                    subirIa={subirIa ? () => subirIa(a) : undefined}
                    apagar={apagar ? () => apagar(a) : undefined}
                    extra={
                      <button
                        type="button"
                        className={`cu-nota${dela.length ? ' tem' : ''}`}
                        aria-expanded={aberta}
                        aria-label={`${dela.length ? 'A nota' : 'Escrever uma nota'}: ${semOPrefixo(a.nome)}`}
                        title={dela.length ? 'Nota' : 'Escrever uma nota'}
                        onClick={() => setNotaAberta(aberta ? null : a.nome)}
                      >
                        <Icone nome="comentario" tam={15} traco={2} />
                      </button>
                    }
                  />
                  {aberta && <BalaoDaNota notas={dela} escrever={escreverNota?.(a)} fechar={() => setNotaAberta(null)} avisar={avisar} />}
                </>
              );
            }}
          </Vagas>
        </ListaDasArtes>
      ) : null /* #255: sem alteração, só o "+ alteração" */}
      {incluir && <MaisArte incluir={incluir} rotulo="+ alteração" campo={CAMPO_DA_ALTERACAO} className="cu-nova-alteracao" />}
    </>
  );
}

/**
 * O "+ arte" do card (#160): o botão que vira o campo do nome (na caixa do item: a arte em maiúsculas), com "incluir" e
 * "cancelar". Em sequência
 * (#289): o Enter (e o "incluir") grava o item e já deixa o campo do próximo aberto, vazio e com o foco; o Enter no
 * campo vazio, o Esc e o "cancelar" encerram, sem item vazio. A mesma peça nas artes e nas alterações do card aberto e
 * no rascunho do Pedido avulso (#211).
 * @param incluir recebe o nome (já sem espaço sobrando; o vazio só fecha o campo)
 * @param campo o do "+ alteração" (sem ele, o da arte)
 */
export function MaisArte({ incluir, rotulo = '+ arte', campo = CAMPO_DA_ARTE, className = '' }: { incluir: (nome: string) => void; rotulo?: string; campo?: CampoDoItem; className?: string }) {
  const [nova, setNova] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  if (nova === null)
    return (
      <BotaoDeIncluir className={`pa-nova-arte${className ? ` ${className}` : ''}`} onClick={() => setNova('')}>
        {rotulo}
      </BotaoDeIncluir>
    );
  return (
    <form
      className="pa-nova-arte-campo"
      onSubmit={(e) => {
        e.preventDefault();
        const n = semEspacoSobrando(nova);
        if (!n) return setNova(null);
        incluir(n);
        // o campo do próximo: o mesmo, vazio, com o foco (o "incluir" clicado também volta para ele)
        setNova('');
        entrada.current?.focus();
      }}
    >
      <input
        ref={entrada}
        autoFocus
        value={nova}
        maxLength={campo.maximo}
        placeholder={campo.nome}
        aria-label={campo.rotulo}
        onChange={(e) => setNova(campo.naCaixa(e.target.value))}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          e.preventDefault();
          e.stopPropagation();
          setNova(null);
        }}
      />
      <button type="submit" className="botao">
        incluir
      </button>
      <button type="button" className="botao-texto" onClick={() => setNova(null)}>
        cancelar
      </button>
    </form>
  );
}

/**
 * O que ficou fora do card (#391): as artes do texto que não viraram item do checklist, embaixo de "Do pedido", com os
 * nomes riscados (arte que já existe é riscada, #343): as que já existem, de onde vêm (o acervo da atração ou a marca ✓
 * da revisão), e as "não produzir" (✕), riscadas em cinza. Sem nenhuma arte do pedido no card, o resumo
 * ("nenhuma a produzir · 3 já existem") fica no lugar do "sem a lista de artes". Só lê: nenhuma regra muda. A mesma
 * peça na lateral da revisão e no card aberto. #401: cada grupo diz só a contagem e de onde ("3 do acervo"), e o nome da
 * arte do acervo abre, ao passar o mouse ou ao tocar, o balão de onde ela veio (o `BalaoAoPassar`: a claquete e quando).
 */
export function ArtesForaDoCard({ fora, noCard, semArtes }: { fora: ArtesForaDoCardDoTexto | null | undefined; /** as artes do card (o nome e os itens): a do texto que está nele não se repete aqui */ noCard: readonly { nome: string; itens?: readonly string[] }[]; /** o card sem arte do pedido */ semArtes: boolean }) {
  const doCard = new Set(noCard.flatMap((a) => [a.nome, ...(a.itens ?? [])]).map(chaveDeArte));
  const fica = (t: string) => !doCard.has(chaveDeArte(t));
  const grupos: { id: string; artes: { nome: string; origem?: OrigemDaArte }[]; um: string; varios: string }[] = fora
    ? [
        { id: 'acervo', artes: fora.jaExistem.filter((a) => a.deOnde === 'acervo' && fica(a.texto)).map((a) => ({ nome: a.texto, origem: a.origem })), um: 'do acervo', varios: 'do acervo' },
        { id: 'marcada', artes: fora.jaExistem.filter((a) => a.deOnde === 'marcada' && fica(a.texto)).map((a) => ({ nome: a.texto })), um: 'marcada na revisão', varios: 'marcadas na revisão' },
        { id: 'nao-produzir', artes: fora.naoProduzir.filter(fica).map((nome) => ({ nome })), um: 'não produzir', varios: 'não produzir' },
      ].filter((g) => g.artes.length)
    : [];
  const resumo = fora ? resumoDoForaDoCard(fora) : '';
  return (
    <>
      {semArtes && <Vazio pequeno>{resumo || 'sem a lista de artes'}</Vazio>}
      {grupos.length > 0 && (
        <div className="cu-fora-do-card" aria-label="As artes do texto fora do card">
          {grupos.map((g) => (
            <div key={g.id} className="cu-fora-grupo" data-grupo={g.id}>
              <span className="cu-fora-rotulo">
                <b>{g.artes.length}</b> {g.artes.length === 1 ? g.um : g.varios}
              </span>
              <ul>
                {g.artes.map(({ nome, origem }, i) => {
                  const riscado = (
                    <Riscado semente={i + 1} className={g.id === 'nao-produzir' ? 'apagado' : ''}>
                      {nome}
                    </Riscado>
                  );
                  return (
                    <li key={nome}>
                      {origem ? (
                        <BalaoAoPassar
                          className="cu-fora-origem"
                          classeDoBalao="cu-balao-origem"
                          rotulo={`${nome}: de onde veio`}
                          botao={riscado}
                          balao={textosDaOrigem(origem).map((t, j) => (
                            <span key={j} className={j ? 'cu-origem-quando' : 'cu-origem-claquete'}>
                              {t}
                            </span>
                          ))}
                        />
                      ) : (
                        riscado
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/**
 * A pergunta "qual arte é esta?" (#347): a arte do texto mudada que não casou sozinha com nenhuma do card, no fundo
 * tingido, com a `EscolhaNoBalao` (a escolha que age e não guarda). A mesma peça na revisão e no card aberto; sem quem
 * possa mexer, só avisa. #414: a arte que saiu do texto não pergunta mais nada (fica no card, sem marca; antes, o
 * "tirar do card / manter" do #255, nesta mesma lista).
 */
export function ArtesEmDuvida({
  emDuvida,
  apontar,
}: {
  /** as artes do texto mudadas que não casaram sozinhas com nenhuma do card */
  emDuvida: readonly ArteEmDuvida[];
  /** a arte do card que é a do texto (quem pode mexer); sem ela, a pergunta só avisa */
  apontar?: (duvida: ArteEmDuvida, arte: string) => void;
}) {
  // a pergunta respondida fecha a vaga (#261); a lista fica montada para a última fechar a dela (vazia, some pelo CSS)
  return (
    <ul className="cu-fora-do-texto" aria-label="O texto do roteiro e o card">
      <Vagas como="li" itens={emDuvida} chave={(d) => `duvida:${d.texto}`}>
        {(duvida) => (
          <div className="cu-fora-item">
            <span>
              <b>{duvida.texto}</b> no texto{duvida.antes ? `, antes ${duvida.antes}` : ''}
            </span>
            {apontar ? (
              <EscolhaNoBalao
                rotulo={`Qual arte do card é ${duvida.texto}?`}
                titulo="Qual arte é esta?"
                valor=""
                fixo
                vazio="qual arte é esta?"
                opcoes={duvida.opcoes.map((o) => ({ id: o, nome: o }))}
                escolher={(arte) => apontar(duvida, arte)}
              />
            ) : (
              <span className="cu-fora-pergunta">qual arte é esta?</span>
            )}
          </div>
        )}
      </Vagas>
    </ul>
  );
}
