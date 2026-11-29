import { useRef, useState, type ReactNode } from 'react';
import { mudarApelido } from '../dados/apelidos';
import type { AlvoDoApelido, ArteDoCard } from '../dados/armazenamento';
import type { Comentario } from '../modelo/comentarios';
import { corDe, iniciais } from '../dados/colaboracao';
import { semOPrefixo } from '../modelo/alteracoes';
import { chaveDeArte } from '../modelo/diferencas';
import { ArteDaProducao } from './ArteDaProducao';
import { BalaoDeEscolha } from './BalaoDeEscolha';
import { BalaoDaNota } from './ComentariosDaFolha';
import { Icone } from './icones';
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

/** A bolinha das iniciais na cor fixa da pessoa (a que ela escolheu ou a sorteada pelo e-mail; sem ele, pelo nome). */
export function Bolinha({ p, grande = false }: { p: PessoaDoCard; grande?: boolean }) {
  return (
    <span className={`cu-bolinha${grande ? ' grande' : ''}`} style={{ '--cor': corDe(p.email || p.nome) } as React.CSSProperties} aria-hidden="true">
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
export function PessoaNoCard({ p, voce = false, tirar, trocar, aberto, alternar, fechar, nomeInteiro = false }: { p: PessoaDoCard; voce?: boolean; /** o nome inteiro ao lado da bolinha (o card resumido da Agenda, #241); sem ele, o primeiro nome */ nomeInteiro?: boolean; tirar?: () => void; trocar?: { rotulo: string; fazer: () => void }; aberto?: boolean; alternar?: () => void; fechar?: () => void }) {
  const [local, setLocal] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const controlado = aberto !== undefined;
  const estaAberto = controlado ? aberto : local;
  return (
    <span className="cu-pessoa-lugar">
      <button ref={botao} type="button" className={`cu-pessoa${voce ? ' voce' : ''}`} aria-expanded={estaAberto} aria-haspopup="dialog" title={p.nome} onClick={() => (controlado ? alternar?.() : setLocal((v) => !v))}>
        <Bolinha p={p} />
        <span className="cu-nome">{nomeInteiro ? p.nome : p.nome.split(/\s+/)[0]}</span>
        {voce && <span className="cu-voce"> (você)</span>}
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
  const [nova, setNova] = useState<string | null>(null);
  const [notaAberta, setNotaAberta] = useState<string | null>(null);
  const guardar = (texto: string) => {
    setNova(null);
    if (texto.trim()) incluir?.(texto.trim());
  };
  return (
    <>
      {alteracoes.length ? (
        <ol className={`artes so-lista pa-artes cu-artes cu-alteracoes${fogo ? '' : ' sem-fogo'}`}>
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
                        title={dela.length ? 'O que muda nesta alteração' : 'Sem nota (opcional)'}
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
        </ol>
      ) : null /* #255: sem alteração, só o "+ alteração" */}
      {incluir &&
        (nova === null ? (
          <button type="button" className="botao-texto pa-nova-arte cu-nova-alteracao" onClick={() => setNova('')}>
            + alteração
          </button>
        ) : (
          <form
            className="pa-nova-arte-campo"
            onSubmit={(e) => {
              e.preventDefault();
              guardar(nova);
            }}
          >
            <input
              autoFocus
              value={nova}
              maxLength={100}
              placeholder="o texto da alteração"
              aria-label="O texto da alteração nova"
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
        ))}
    </>
  );
}

/**
 * O "+ arte" do card (#160): o botão que vira o campo do nome (em maiúsculas), com "incluir" e "cancelar"; o Esc
 * desiste. Ao incluir, o campo volta a ser o botão. O mesmo no card aberto e no rascunho do Pedido avulso (#211).
 * @param incluir recebe o nome (já sem espaço sobrando; o vazio só fecha o campo)
 */
export function MaisArte({ incluir, rotulo = '+ arte' }: { incluir: (nome: string) => void; rotulo?: string }) {
  const [nova, setNova] = useState<string | null>(null);
  if (nova === null)
    return (
      <button type="button" className="botao-texto pa-nova-arte" onClick={() => setNova('')}>
        {rotulo}
      </button>
    );
  return (
    <form
      className="pa-nova-arte-campo"
      onSubmit={(e) => {
        e.preventDefault();
        const n = nova.trim();
        setNova(null);
        if (n) incluir(n);
      }}
    >
      <input
        autoFocus
        value={nova}
        maxLength={120}
        placeholder="o nome da arte"
        aria-label="O nome da arte nova"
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
 * "N no texto" (#255): quantas artes o texto do roteiro tem (as artes a produzir, a conta do checklist), ao lado do
 * contador das artes, para comparar com o que está no card. A mesma peça na revisão e no card aberto.
 */
export function ArtesNoTexto({ n }: { n: number | null | undefined }) {
  if (n === null || n === undefined) return null;
  return (
    <span className="cu-no-texto" title="As artes que o texto do roteiro tem">
      {n} no texto
    </span>
  );
}

/**
 * As artes que saíram do texto do roteiro (#255): continuam no card até alguém confirmar. Cada uma pergunta "tirar do
 * card" (o apagar das artes, com o desfazer de sempre) ou "manter" (não pergunta mais). A mesma peça na revisão e no
 * card aberto; sem quem possa mexer, só avisa.
 */
export function ForaDoTexto({ artes, tirar, manter }: { artes: readonly string[]; tirar?: (nome: string) => void; manter?: (nome: string) => void }) {
  // a pergunta respondida fecha a vaga (#261); a lista fica montada para a última fechar a dela (vazia, some pelo CSS)
  return (
    <ul className="cu-fora-do-texto" aria-label="Saíram do texto do roteiro">
      <Vagas como="li" itens={[...artes]} chave={(nome) => nome}>
        {(nome) => (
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
        )}
      </Vagas>
    </ul>
  );
}
