import { useRef, useState, type ReactNode } from 'react';
import { mudarApelido } from '../dados/apelidos';
import type { AlvoDoApelido, ArteDoCard, ArteEmDuvida } from '../dados/armazenamento';
import type { Comentario } from '../modelo/comentarios';
import { corDe, iniciais, primeiroNome } from '../dados/colaboracao';
import { semOPrefixo } from '../modelo/alteracoes';
import { chaveDeArte } from '../modelo/diferencas';
import type { ItemDaLinhaDoTempo } from '../modelo/linhaDoTempo';
import { quandoEscrito } from '../modelo/prazo';
import { ArteDaProducao, ListaDasArtes } from './ArteDaProducao';
import { BalaoDeEscolha, EscolhaNoBalao } from './BalaoDeEscolha';
import { BalaoDaNota } from './ComentariosDaFolha';
import { Icone } from './icones';
import { BotaoDeIncluir, Vazio } from './pecas';
import { Riscado } from './Riscado';
import { resumoDoForaDoCard, textosDaOrigem, type ArtesForaDoCard as ArtesForaDoCardDoTexto, type OrigemDaArte } from '../modelo/exportar';
import { BalaoAoPassar } from './BalaoAoPassar';
import { Vagas } from './vagas';
import './cardUniversal.css';

/* As peças do card aberto universal (#233) que outras telas usam igual (#240, a revisão informativa): a pessoa (a
   bolinha das iniciais e o balão), o título que edita o apelido e a lista das Alterações (#234). */

/** Uma pessoa do card: o nome, o e-mail (a cor da bolinha) e o papel (o balão). */
export interface PessoaDoCard {
  nome: string;
  email: string;
  papel: string;
}

/** A bolinha das iniciais na cor fixa da pessoa (a que ela escolheu ou a sorteada pelo e-mail; sem ele, pelo nome).
    Com `dica` (#402, as bolinhas dos designers no card das Produções), a bolinha fala por si: o nome na dica e no leitor
    de tela. */
export function Bolinha({ p, grande = false, dica }: { p: PessoaDoCard; grande?: boolean; dica?: string }) {
  return (
    <span className={`cu-bolinha${grande ? ' grande' : ''}`} style={{ '--cor': corDe(p.email || p.nome) } as React.CSSProperties} {...(dica ? { title: dica, role: 'img', 'aria-label': dica } : { 'aria-hidden': true })}>
      {iniciais(p.nome).toUpperCase()}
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
      ancora={ancora}
      opcoes={[]}
      candidatos={[]}
      atuais={[]}
      escolher={() => {}}
      fechar={fechar}
      antes={
        <div className="cu-cartao-pessoa" style={{ '--cor': corDe(p.email || p.nome) } as React.CSSProperties}>
          <span className="cu-foto" aria-hidden="true">
            {iniciais(p.nome).toUpperCase()}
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
    claquete fica com a largura inteira. */
export function PosterDoFilme({ src }: { src: string }) {
  const [falhou, setFalhou] = useState(false);
  return falhou ? null : <img className="prod-poster" src={src} alt="" loading="lazy" onError={() => setFalhou(true)} />;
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
 * partir da V2 ou de uma letra. O clique no título edita o apelido ali mesmo (Enter ou sair do campo guarda; Esc
 * desiste); com apelido, a claquete original vem embaixo, com "voltar ao original".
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
              // o card aberto, ao abrir, pega o foco para ele (o lápis da Pauta abre o card já no campo): não é sair
              if ((e.relatedTarget as Element | null)?.classList.contains('card-aberto')) return void requestAnimationFrame(() => e.target.focus());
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
              <button type="button" className="cu-titulo" title={mudar ? `Clique para mudar o ${(rotulo ?? 'título').toLowerCase()}` : apelido ? `Claquete: ${claquete} · clique para mudar o apelido` : 'Clique para dar um apelido'} aria-describedby={`${id}-dica`} onClick={() => setEditando(apelido || claquete)}>
                {children}
              </button>
            ) : (
              <span className="cu-titulo">{children}</span>
            )}
          </h2>
        )}
        {podeEditar && (
          <span id={`${id}-dica`} hidden>
            {mudar ? `Editar o ${(rotulo ?? 'título').toLowerCase()}` : apelido ? 'Editar o apelido' : 'Dar um apelido'}
          </span>
        )}
        {versaoDoRoteiro && (
          <span className="cu-versao pa-versao" title="A versão do roteiro (a V1 não aparece)">
            {versaoDoRoteiro}
          </span>
        )}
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
 * (o card aberto deixa um balão aberto por vez); sem ele, a pessoa cuida do dela.
 */
export function PessoaNoCard({ p, voce = false, tirar, trocar, aberto, alternar, fechar }: { p: PessoaDoCard; voce?: boolean; tirar?: () => void; trocar?: { rotulo: string; fazer: () => void }; aberto?: boolean; alternar?: () => void; fechar?: () => void }) {
  const [local, setLocal] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const controlado = aberto !== undefined;
  const estaAberto = controlado ? aberto : local;
  return (
    <span className="cu-pessoa-lugar">
      <button ref={botao} type="button" className={`cu-pessoa${voce ? ' voce' : ''}`} aria-label={voce ? `${p.nome} (você)` : undefined} aria-expanded={estaAberto} aria-haspopup="dialog" title={p.nome} onClick={() => (controlado ? alternar?.() : setLocal((v) => !v))}>
        <Bolinha p={p} />
        {/* o nome curto do app (#336); o inteiro fica no title e no balão */}
        <span className="cu-nome">{primeiroNome(p.nome.trim())}</span>
      </button>
      {estaAberto && botao.current && <BalaoDaPessoa p={p} ancora={botao.current.getBoundingClientRect()} tirar={tirar} trocar={trocar} fechar={() => (controlado ? fechar?.() : setLocal(false))} />}
    </span>
  );
}

/** O campo do "+ arte" quando ele é de outro item (o "+ alteração"): o nome para o leitor de tela, a dica e o tamanho. */
export interface CampoDoMaisArte {
  rotulo: string;
  dica: string;
  maximo: number;
}
const CAMPO_DA_ARTE: CampoDoMaisArte = { rotulo: 'O nome da arte nova', dica: 'o nome da arte', maximo: 120 };
export const CAMPO_DA_ALTERACAO: CampoDoMaisArte = { rotulo: 'O texto da alteração nova', dica: 'o texto da alteração', maximo: 100 };

/**
 * A lista das Alterações (#234): cada uma como a arte da Produção (a bolinha numerada depois das artes, a pronta riscada,
 * o fogo para quem é da arte), com a nota no balão de comentário da escrita, e o "+ alteração" para quem inclui. A
 * mesma no card aberto e na revisão (#240).
 * @param antes quantas artes do pedido vêm antes (a numeração continua delas)
 */
export function ListaDeAlteracoes({ alteracoes, antes, desde, fogo, notas, marcar, subirFogo, apagar, incluir, escreverNota, avisar }: {
  alteracoes: readonly ArteDoCard[];
  antes: number;
  desde: ReadonlyMap<string, number>;
  fogo: boolean;
  notas: Record<string, Comentario[]>;
  marcar?: (a: ArteDoCard) => void;
  subirFogo?: (a: ArteDoCard) => void;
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
        <ListaDasArtes n={alteracoes.length} fogo={fogo} apagar={!!apagar} primeira="alteração" className="cu-alteracoes">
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
                    subirFogo={subirFogo ? () => subirFogo(a) : undefined}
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
 * O "+ arte" do card (#160): o botão que vira o campo do nome (em maiúsculas), com "incluir" e "cancelar". Em sequência
 * (#289): o Enter (e o "incluir") grava o item e já deixa o campo do próximo aberto, vazio e com o foco; o Enter no
 * campo vazio, o Esc e o "cancelar" encerram, sem item vazio. A mesma peça nas artes e nas alterações do card aberto e
 * no rascunho do Pedido avulso (#211).
 * @param incluir recebe o nome (já sem espaço sobrando; o vazio só fecha o campo)
 * @param campo o do "+ alteração" (sem ele, o da arte)
 */
export function MaisArte({ incluir, rotulo = '+ arte', campo = CAMPO_DA_ARTE, className = '' }: { incluir: (nome: string) => void; rotulo?: string; campo?: CampoDoMaisArte; className?: string }) {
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
        const n = nova.trim();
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
        placeholder={campo.dica}
        aria-label={campo.rotulo}
        onChange={(e) => setNova(e.target.value.toUpperCase())}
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
 * As artes que saíram do texto do roteiro (#255): continuam no card até alguém confirmar. Cada uma pergunta "tirar do
 * card" (o apagar das artes, com o desfazer de sempre) ou "manter" (não pergunta mais). A mesma peça na revisão e no
 * card aberto; sem quem possa mexer, só avisa. #347: com `emDuvida`, a arte do texto mudada que não casou sozinha com
 * nenhuma do card pergunta "qual arte é esta?" no mesmo lugar, com a `EscolhaNoBalao` (a escolha que age e não guarda).
 */
export function ForaDoTexto({
  artes,
  tirar,
  manter,
  emDuvida = [],
  apontar,
}: {
  artes: readonly string[];
  tirar?: (nome: string) => void;
  manter?: (nome: string) => void;
  /** #347: as artes do texto mudadas que não casaram sozinhas com nenhuma do card: a pergunta "qual arte é esta?" */
  emDuvida?: readonly ArteEmDuvida[];
  /** #347: a arte do card que é a do texto (quem pode mexer); sem ela, a pergunta só avisa */
  apontar?: (duvida: ArteEmDuvida, arte: string) => void;
}) {
  // a pergunta respondida fecha a vaga (#261); a lista fica montada para a última fechar a dela (vazia, some pelo CSS)
  const itens = [...artes.map((nome) => ({ chave: `fora:${nome}`, nome, duvida: null as ArteEmDuvida | null })), ...emDuvida.map((d) => ({ chave: `duvida:${d.texto}`, nome: d.texto, duvida: d as ArteEmDuvida | null }))];
  return (
    <ul className="cu-fora-do-texto" aria-label="O texto do roteiro e o card">
      <Vagas como="li" itens={itens} chave={(i) => i.chave}>
        {({ nome, duvida }) =>
          duvida ? (
            <div className="cu-fora-item">
              <span>
                <b>{nome}</b> no texto{duvida.antes ? `, antes ${duvida.antes}` : ''}
              </span>
              {apontar ? (
                <EscolhaNoBalao
                  rotulo={`Qual arte do card é ${nome}?`}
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
          ) : (
            <div className="cu-fora-item">
              <span>
                <b>{nome}</b> saiu do texto
              </span>
              {tirar && (
                <button type="button" className="botao-texto" onClick={() => tirar(nome)}>
                  tirar do card
                </button>
              )}
              {manter && (
                <button type="button" className="botao-texto" onClick={() => manter(nome)}>
                  manter
                </button>
              )}
            </div>
          )
        }
      </Vagas>
    </ul>
  );
}

/** Um evento da linha do tempo (#295): a bolinha, quem fez e o quê (quebra dentro da linha) e o quando relativo na
    ponta, com a data completa no `title`. A mesma peça na lista aberta e no resumo da recolhida (só spans: vai dentro
    do botão do resumo). */
export function ItemDoTempo({ i, ultimo = false, chave }: { i: ItemDoTempoComAcoes; ultimo?: boolean; /** a chave do item na lista (o e2e acha o que entrou por ela) */ chave?: string }) {
  const q = quandoEscrito(i.quando);
  return (
    <span className={`cu-tempo-item${i.doPROMeiro ? ' promeiro' : ''}${ultimo ? ' ultimo' : ''}${i.acoes ? ' com-acoes' : ''}`} data-card={chave}>
      <span className="cu-tempo-texto">{i.texto}</span>
      <time dateTime={i.quando} title={q.completo}>
        {q.curto}
      </time>
      {i.acoes && <span className="cu-tempo-acoes">{i.acoes}</span>}
    </span>
  );
}

/** O evento da linha do tempo com as ações dele embaixo da frase (#345: o "ver" e o "restaurar" da versão do texto). */
export interface ItemDoTempoComAcoes extends ItemDaLinhaDoTempo {
  acoes?: ReactNode;
}

/**
 * A linha do tempo do card (#295), a lista: vertical, a mais recente primeiro (o que acontece entra no topo abrindo a
 * vaga). A mesma no card aberto e na lateral do roteiro (#343): no card, inteira, rolando junto com ele (#349); na
 * lateral (`ir-tempo`), uns 8 à vista e o resto rolando dentro dela.
 */
export function ListaDoTempo({ itens, className = '' }: { itens: readonly ItemDoTempoComAcoes[]; className?: string }) {
  return (
    <ol className={`cu-tempo-lista${className ? ` ${className}` : ''}`} aria-label="Linha do tempo">
      <Vagas como="li" itens={[...itens]} chave={(i) => `${i.quando}|${i.texto}`}>
        {(i) => <ItemDoTempo i={i} ultimo={i === itens[0]} chave={`${i.quando}|${i.texto}`} />}
      </Vagas>
    </ol>
  );
}
