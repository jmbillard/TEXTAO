import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Riscado } from './Riscado';
import { apelidoDoRoteiro, useApelidos } from '../dados/apelidos';
import { NomeDaClaquete, versoesDoResumo } from './Apelido';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import { extensoesDoRoteiro } from '../editor/extensoes';
import { armazenamento, lerCaminhosDoRoteiro, roteiroDa, type Leitura, type MeuRoteiro, type MeusRoteiros as Lidos } from '../dados/armazenamento';
import type { AreaDosRoteiros } from '../modelo/areas';
import type { ArteDoRoteiro, ArtesDoRoteiro, EstadoDaArte } from '../modelo/artesDoRoteiro';
import { CICLO, frasesDoCiclo, type CicloDoRoteiro } from '../modelo/cicloDoRoteiro';
import { NOMES_COLUNAS, type NoJSON, type Roteiro } from '../modelo/tipos';
import type { CaminhosDaArte as Caminhos } from '../modelo/caminhosDaArte';
import { artesDoTexto } from '../modelo/trecho';
import { blocosDaDecupagem, type BlocoDaDecupagem } from '../modelo/blocosDaDecupagem';
import { ArtesDaEscrita } from './EscritaNaFolha';
import { CartaoQueRecolhe } from './ArtesQueRecolhem';
import { BotaoDeCopiar, CaminhosDaArte } from './CaminhosDaArte';
import { ehDocx, ehPdf, SeletorDoOriginal, VisorOriginal } from './VisorOriginal';
import { Icone } from './icones';
import { plural, semMovimento } from './util';
import './areas.css';

/* O roteiro aberto do Redator e do Editor (#104): o texto só para leitura (o mesmo documento do editor, com as artes
   sublinhadas, sem digitar), o ciclo com os passos e as datas e, no Editor, as artes do roteiro com o estado e a
   origem. Tem endereço próprio (#/redator/r/<id>) e vai ao anterior e ao próximo de "meus roteiros" sem voltar à lista.
   A lista ("meus roteiros") vem de MeusRoteiros, que continua a relê-la. Nada vem do Trello.

   Aberto pela Pauta (#228), é a mesma tela: a folha no centro, o botão do original (o mesmo da revisão) e, à esquerda,
   a lateral com o que a edição precisa: a lista das artes (a da folha de escrita, recolhível, só para ler), os
   caminhos da arte de cada Produção do roteiro (`CaminhosDaArte`) e os blocos de decupagem (as linhas com o bloco e o
   timecode, cada timecode com o `BotaoDeCopiar`; o clique leva à linha). Com a tela estreita, a lateral vira seções
   recolhíveis acima da folha. O voltar leva para de onde a pessoa veio (modelo/voltaDoRoteiro.ts). */

interface Props {
  area: AreaDosRoteiros;
  id: string;
  /** a linha do logo: o caminho "PROMeiro / redator ▾", a Pauta da edição e o perfil */
  /** "meus roteiros" como a lista leu (e relê na cadência da agenda): o ciclo, as artes e a ordem da navegação */
  lido: Lidos | null;
  topo: ReactNode;
  abrir: (id: string) => void;
  voltar: () => void;
  /** o rótulo do voltar: o destino ("Pauta", "Roteiros"…, #228) */
  rotuloDoVoltar?: string;
}

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/** A data de exibição: "qua, 3/12"; sem data completa, null. */
function diaDaExibicao(iso: string | undefined) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '')) return null;
  const [a, m, d] = (iso as string).split('-').map(Number);
  return `${DIAS[new Date(a, m - 1, d).getDay()]}, ${d}/${m}`;
}

/** O texto do roteiro com as extensões do editor, sem digitar: as artes e as etiquetas aparecem como na revisão. */
function useTextoSoLeitura(doc: NoJSON | undefined) {
  return useEditor(
    {
      extensions: extensoesDoRoteiro(),
      content: doc ?? { type: 'doc', content: [{ type: 'paragraph' }] },
      editable: false,
      editorProps: { attributes: { class: 'texto', lang: 'pt-BR', 'aria-label': 'Texto do roteiro', 'aria-readonly': 'true' } },
    },
    [doc],
  );
}

/** A tela estreita (o tablet e o celular, #228): a lateral sobe para antes da folha, em seções recolhíveis (a mesma
    medida do areas.css). */
const EM_PE = '(max-width: 1239px)';
const emPe = () => typeof matchMedia === 'function' && matchMedia(EM_PE).matches;

/** Uma seção da lateral que recolhe, a mesma peça da lista das artes; com a tela estreita, começa recolhida. */
function SecaoQueRecolhe({ n, palavras, rotulo, extra, className, children }: { n: number; palavras: [string, string]; rotulo: string; extra?: ReactNode; className: string; children: ReactNode }) {
  const [recolhida, setRecolhida] = useState(emPe);
  return (
    <CartaoQueRecolhe n={n} palavras={palavras} rotulo={rotulo} extra={extra} className={className} recolhida={recolhida} alternar={() => setRecolhida((r) => !r)}>
      {children}
    </CartaoQueRecolhe>
  );
}

/** Leva a folha até a linha (a posição no texto) e a realça por um instante. */
function irALinha(editor: Editor, onde: number) {
  const el = editor.view.nodeDOM(onde);
  if (!(el instanceof HTMLElement)) return;
  el.scrollIntoView({ block: 'center', behavior: semMovimento() ? 'auto' : 'smooth' });
  el.classList.remove('linha-realcada');
  void el.offsetWidth;
  el.classList.add('linha-realcada');
  setTimeout(() => el.classList.remove('linha-realcada'), 1600);
}

/** Os trechos do texto, cada um com a posição dele (a quebra de linha dentro do trecho vira "\n"). */
function trechosDo(editor: Editor) {
  const trechos: { texto: string; onde: number }[] = [];
  editor.state.doc.descendants((no, pos) => {
    if (!no.isTextblock) return true;
    trechos.push({ texto: no.textBetween(0, no.content.size, '\n', '\n'), onde: pos });
    return false;
  });
  return trechos;
}

/** Os blocos de decupagem do roteiro (#228): o bloco, a entrada e a saída (cada uma com o copiar) e a observação; o
    clique no bloco leva à linha dele na folha. Sem nenhum, nada aparece. */
function BlocosDaDecupagem({ editor, blocos }: { editor: Editor; blocos: BlocoDaDecupagem[] }) {
  if (!blocos.length) return null;
  return (
    <SecaoQueRecolhe n={blocos.length} palavras={['bloco', 'blocos']} rotulo="Blocos de decupagem" extra={<span className="rotulo">de decupagem</span>} className="blocos-da-decupagem">
      <ol className="bdd-lista">
        {blocos.map((b, i) => (
          <li key={`${b.onde}-${i}`} className="bdd-item" style={{ '--ordem': Math.min(i, 10) } as React.CSSProperties}>
            <button type="button" className="bdd-ir" title="Ir à linha no roteiro" onClick={() => irALinha(editor, b.onde)}>
              <b className="bdd-bloco">{b.rotulo}</b>
              {b.observacao && <span className="bdd-obs">{b.observacao}</span>}
            </button>
            <span className="bdd-tcs">
              <BotaoDeCopiar texto={b.entrada} rotulo={b.entrada} descricao={`Copiar a entrada do ${b.rotulo} (${b.entrada})`} />
              {b.saida && (
                <>
                  <span className="bdd-ate" aria-hidden="true">
                    –
                  </span>
                  <BotaoDeCopiar texto={b.saida} rotulo={b.saida} descricao={`Copiar a saída do ${b.rotulo} (${b.saida})`} />
                </>
              )}
            </span>
          </li>
        ))}
      </ol>
    </SecaoQueRecolhe>
  );
}

/** Os caminhos da arte das Produções do roteiro (#228), na seção que recolhe: a peça da ficha da Pauta, com a praça
    no título quando há mais de uma. Sem caminho, nada aparece. */
function CaminhosDoRoteiro({ producoes }: { producoes: { praca: string; caminhos: Caminhos }[] }) {
  const n = producoes.reduce((t, p) => t + (p.caminhos.saida ? 1 : 0) + (p.caminhos.projeto ? 1 : 0), 0);
  if (!n) return null;
  return (
    <SecaoQueRecolhe n={n} palavras={['caminho', 'caminhos']} rotulo="Caminhos da arte" extra={<span className="rotulo">da arte</span>} className="caminhos-do-roteiro">
      {producoes.map((p, i) => (
        <CaminhosDaArte key={`${p.praca}-${i}`} caminhos={p.caminhos} titulo={producoes.length > 1 ? p.praca || undefined : undefined} />
      ))}
    </SecaoQueRecolhe>
  );
}

/** O ciclo em pé: cada passo com a data e, no Produzindo, quem da arte está com ele; os da aprovação (em breve) e o
    Escrevendo do roteiro que chegou de fora (fora do PROMeiro) apagados. */
function CicloEmPe({ ciclo, daArte }: { ciclo: CicloDoRoteiro; daArte: string[] }) {
  const ultimoAntes = ciclo.passos.filter((p) => p.situacao === 'em-breve').at(-1)?.id;
  return (
    <ol className="ciclo-em-pe">
      {ciclo.passos.map((p) => {
        const [frase] = frasesDoCiclo([p]);
        const com = p.id === 'produzindo' && p.situacao !== 'depois' && daArte.length ? `com ${daArte.join(' e ')}` : '';
        const quando = [frase, com].filter(Boolean).join(' · ');
        return [
          <li key={p.id} className={p.situacao} data-passo={p.id} aria-current={p.situacao === 'agora' ? 'step' : undefined}>
            <span className="ponto" />
            <span className="nome">{p.nome}</span>
            {quando && <span className="quando">{quando}</span>}
          </li>,
          p.id === ultimoAntes && (
            <li key="nota" className="ciclo-nota" aria-hidden="true">
              a aprovação no PROMeiro: em breve
            </li>
          ),
        ];
      })}
    </ol>
  );
}

const NOME_DO_ESTADO: Record<EstadoDaArte, string> = { 'a-fazer': 'a fazer', produzindo: 'produzindo', entregue: 'entregue', 'ja-existe': 'já existe' };

/** As artes do roteiro no Editor: cada uma com o estado e a origem, e quantas já foram entregues no topo. */
function ArtesDoEditor({ artes }: { artes: ArtesDoRoteiro }) {
  const arte = (a: ArteDoRoteiro, k: number) => (
    <li key={`${a.origem}-${k}`} className={`arte-aberta ${a.estado}`} data-estado={a.estado} data-origem={a.origem}>
      <span className="st" aria-hidden="true" />
      <span className="t">{a.estado === 'ja-existe' ? <Riscado semente={k}>{a.texto}</Riscado> : a.texto}</span>
      <span className="estado-da-arte">{NOME_DO_ESTADO[a.estado]}</span>
      <span className="meta">
        {a.tipos.length > 0 && <span>{a.tipos.join(' · ')}</span>}
        <span className={`origem ${a.origem}`}>{a.origem === 'designer' ? 'do designer' : 'do roteiro'}</span>
      </span>
    </li>
  );
  return (
    <section className="cartao-lado" aria-label="Artes">
      <h3>
        Artes
        <small className="artes-entregues">{artes.aProduzir ? `${artes.entregues} de ${artes.aProduzir} entregues` : 'nenhuma a produzir'}</small>
      </h3>
      {artes.lista.length ? <ul className="artes-abertas">{artes.lista.map(arte)}</ul> : <p className="cartao-vazio">O roteiro não tem artes marcadas.</p>}
      <p className="artes-pe">Pela revisão e pela produção da arte.</p>
    </section>
  );
}

export function RoteiroAberto({ area, id, lido, topo, abrir, voltar, rotuloDoVoltar = 'Roteiros' }: Props) {
  // o apelido da claquete (#120) aparece no lugar dela: redesenha quando ele muda
  useApelidos();
  const [leitura, setLeitura] = useState<{ id: string; l: Leitura } | null>(null);
  // o texto: o roteiro guardado, como o editor o lê
  useEffect(() => {
    let vivo = true;
    void armazenamento.ler(id).then((l) => vivo && setLeitura({ id, l }));
    return () => {
      vivo = false;
    };
  }, [id]);
  // os caminhos da arte das Produções do roteiro (#228), pelo servidor; sem eles, nada
  const [caminhos, setCaminhos] = useState<{ id: string; producoes: { praca: string; caminhos: Caminhos }[] } | null>(null);
  useEffect(() => {
    if (armazenamento.tipo !== 'servidor') return;
    let vivo = true;
    lerCaminhosDoRoteiro(id).then(
      (r) => vivo && setCaminhos({ id, producoes: r.producoes }),
      () => vivo && setCaminhos({ id, producoes: [] }),
    );
    return () => {
      vivo = false;
    };
  }, [id]);
  // Texto | Original (#228): o mesmo botão da revisão, quando o roteiro tem o arquivo como chegou
  const [vista, setVista] = useState<'texto' | 'original'>('texto');
  useEffect(() => setVista('texto'), [id]);

  const roteiros = lido?.roteiros ?? [];
  const k = roteiros.findIndex((r) => r.id === id);
  const meu: MeuRoteiro | undefined = roteiros[k];
  const anterior = k > 0 ? roteiros[k - 1] : undefined;
  const proximo = k >= 0 ? roteiros[k + 1] : undefined;
  const roteiro: Roteiro | undefined = leitura?.id === id ? roteiroDa(leitura.l) : undefined;
  const editor = useTextoSoLeitura(roteiro?.doc);
  const blocos = useMemo(() => (editor && roteiro ? blocosDaDecupagem(trechosDo(editor)) : []), [editor, roteiro]);
  const meta = roteiro?.meta ?? meu?.meta;
  const colunas = roteiro ? NOMES_COLUNAS[roteiro.meta.layout] : null;
  const nomeDe = (r: MeuRoteiro | undefined) => apelidoDoRoteiro(r?.id) || r?.meta.claquete || 'sem claquete';
  const dia = diaDaExibicao(meta?.dataExibicao);
  const original = roteiro?.original;
  const temOriginal = ehDocx(original?.nome) || ehPdf(original?.nome);
  const artesDoOriginal = useMemo(() => (roteiro ? artesDoTexto(roteiro.doc).map((a) => a.texto) : []), [roteiro]);

  return (
    <div className="pagina">
      {topo}
      <main className="roteiro-aberto" aria-busy={!leitura}>
        <div className="aberto-topo">
          <button type="button" className="aberto-voltar" onClick={voltar}>
            <Icone nome="voltar" tam={16} /> {rotuloDoVoltar}
          </button>
          {k >= 0 && (
            <nav className="aberto-nav" aria-label="Anterior e próximo">
              <button type="button" className="botao-icone" disabled={!anterior} aria-label="Roteiro anterior" title={anterior ? `Anterior: ${nomeDe(anterior)}` : 'É o primeiro'} onClick={() => anterior && abrir(anterior.id)}>
                <Icone nome="voltar" tam={16} traco={2.2} />
              </button>
              <span className="aberto-posicao">
                <b>{k + 1}</b> de {roteiros.length}
              </span>
              <button type="button" className="botao-icone" disabled={!proximo} aria-label="Próximo roteiro" title={proximo ? `Próximo: ${nomeDe(proximo)}` : 'É o último'} onClick={() => proximo && abrir(proximo.id)}>
                <Icone nome="voltar" tam={16} traco={2.2} style={{ transform: 'scaleX(-1)' }} />
              </button>
            </nav>
          )}
          <span className="aberto-leitura">
            <Icone nome="olho" tam={13} /> só leitura
          </span>
        </div>
        <div className="aberto-grade">
          {/* a lateral, à esquerda da folha (#228); na tela estreita, as seções recolhíveis acima dela */}
          <aside className="lado aberto-lado" aria-label="Ao lado do roteiro">
            {meu && (
              <section className="cartao-lado" aria-label="Onde ele está">
                <h3>
                  Onde ele está <small>{CICLO.find((c) => c.id === meu.ciclo.estado)?.nome}</small>
                </h3>
                <CicloEmPe ciclo={meu.ciclo} daArte={meu.daArte ?? []} />
              </section>
            )}
            {meu &&
              (area === 'editor' && meu.artes ? (
                <ArtesDoEditor artes={meu.artes} />
              ) : (
                <section className="cartao-lado" aria-label="Quem">
                  <h3>Quem</h3>
                  <p className="quem-aberto">
                    redator: <b>{meu.meta.redator || '—'}</b>
                    <br />
                    edição: <b>{meu.meta.editor || '—'}</b>
                    {meu.artes && (
                      <>
                        <br />
                        {plural(meu.artes.aProduzir, 'arte pedida', 'artes pedidas')} · {plural(meu.artes.entregues, 'entregue', 'entregues')}
                      </>
                    )}
                  </p>
                </section>
              ))}
            {/* a lista das artes da folha de escrita, recolhível, só para ler: o clique leva à arte no texto */}
            {editor && roteiro && <ArtesDaEscrita editor={editor} escreve={false} arteAberta={null} abrirArte={() => {}} />}
            {caminhos?.id === id && <CaminhosDoRoteiro producoes={caminhos.producoes} />}
            {editor && <BlocosDaDecupagem editor={editor} blocos={blocos} />}
          </aside>
          <article className="folha folha-aberta" key={id}>
            {temOriginal && <SeletorDoOriginal vista={vista} mudar={setVista} nome={original?.nome} />}
            <div className="cab">
              <span className="aberto-claquete" title={apelidoDoRoteiro(id) ? `Claquete: ${meta?.claquete ?? ''}` : undefined}>{apelidoDoRoteiro(id) || meta?.claquete ? <NomeDaClaquete nome={apelidoDoRoteiro(id) || meta?.claquete || ''} versoes={meu ? versoesDoResumo(meu) : undefined} /> : 'Sem claquete'}</span>
              <div className="cab-titulo">{meta?.programa || meta?.titulo || 'Sem atração'}</div>
              <div className="cab-frase">
                {[
                  meta?.praca && (
                    <span key="p">
                      Praça <b>{meta.praca}</b>
                    </span>
                  ),
                  dia && (
                    <span key="d">
                      exibe <b>{dia}</b>
                    </span>
                  ),
                  <span key="r">
                    redator <b>{meta?.redator || '—'}</b>
                  </span>,
                  <span key="e">
                    edição <b>{meta?.editor || '—'}</b>
                  </span>,
                ]
                  .filter(Boolean)
                  .flatMap((x, i) => (i ? [' · ', x] : [x]))}
              </div>
            </div>
            {colunas && vista === 'texto' && (
              <div className="colunas-topo rotulo">
                <span>{colunas[0]}</span>
                <span>{colunas[1]}</span>
              </div>
            )}
            <div className={colunas ? 'corpo em-colunas' : 'corpo'} hidden={vista === 'original' && temOriginal}>
              {roteiro ? (
                <EditorContent editor={editor} />
              ) : leitura?.id === id ? (
                <p className="aviso-meus erro" role="alert">
                  {leitura.l.estado === 'sem-permissao' ? 'Você não tem acesso ao texto deste roteiro.' : leitura.l.estado === 'erro' ? leitura.l.mensagem : 'Este roteiro não está mais no PROMeiro.'}
                </p>
              ) : (
                <p className="aberto-lendo">Lendo o roteiro…</p>
              )}
            </div>
            {vista === 'original' && temOriginal && roteiro && (
              <div className="corpo-original">
                <VisorOriginal id={id} nome={original?.nome} artes={artesDoOriginal} />
              </div>
            )}
          </article>
          {/* o espelho da lateral: guarda o lugar à direita, para a folha ficar no centro */}
          <span className="aberto-espelho" aria-hidden="true" />
        </div>
      </main>
    </div>
  );
}
