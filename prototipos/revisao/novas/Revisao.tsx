/* As peças novas da tela única de revisão: as três direções (a Fila, a Grade e o Foco) e o que elas dividem.
   O que é novo de verdade, por dentro:
   - a Falta: o buraco de uma propriedade, que já vem com o palpite do PROMeiro e se resolve ali (aceitar, escrever ou
     escolher), sem abrir ficha;
   - a Comparação das duplicadas, que mostra só o que difere entre os cards e deixa marcar quem sai;
   - o trilho dos tipos (a Fila), a barra do lote (a Grade) e o palco do Foco.
   O resto é peça do app: `PilulaDeFiltro`, `AbaDaLista`, `EscolhaNoBalao`, `BolinhaDeEstado`, `BolinhaDeAviso`,
   `SeloDaPraca`, `Vagas`, `Dobra`, `Vazio`, `Icone`. */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { AbaDaLista, BolinhaDeAviso, BolinhaDeEstado, PilulaDeFiltro, Vazio } from '../../../src/ui/pecas';
import { Dobra } from '../../../src/ui/ArtesQueRecolhem';
import { EscolhaNoBalao } from '../../../src/ui/BalaoDeEscolha';
import { Icone } from '../../../src/ui/icones';
import { SeloDaPraca } from '../../../src/ui/SeloDaPraca';
import { Vagas } from '../../../src/ui/vagas';
import { pecaNova } from '../../base/PecaNova';
import { ACERVOS, ATRACOES_PARA_LIGAR, CATEGORIAS, DE_ESCOLHER, ITENS, NOME_DO_CAMPO, REDATORES, TIPOS, type Campo, type Card, type Item, type Tipo } from '../dados';
import type { Revisao } from '../estado';
import './revisao.css';

interface Props {
  r: Revisao;
  busca: string;
  /** a cena do começo, para as capturas: "corrigir" ou "duplicada" */
  cena: string | null;
}

type Escolha = Tipo | 'tudo' | 'novos' | 'resolvidos';
const PRACAS = ['RJ', 'SP', 'IN'];
const GRUPOS = ['Atrações', 'Produções', 'Duplicadas', 'Manutenção'] as const;
const tipoDe = (id: Tipo) => TIPOS.find((t) => t.id === id)!;
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const casa = (item: Item, busca: string) => !busca.trim() || `${item.titulo} ${item.sub} ${item.key ?? ''}`.toLowerCase().includes(busca.trim().toLowerCase());
const emCampo = (e: KeyboardEvent) => (e.target as HTMLElement).closest('input, textarea, [role="dialog"], [role="listbox"]') !== null;

/** Depois de resolver, o foco vai para o que falta na mesma linha ou, se ela fechou, para a linha seguinte. */
function focarDepois(id: string, raiz: HTMLElement | null, ativar?: (id: string) => void) {
  const linhas = [...(raiz?.querySelectorAll<HTMLElement>('[data-linha]') ?? [])];
  const i = linhas.findIndex((l) => l.dataset.linha === id);
  const seguinte = linhas[i + 1]?.dataset.linha;
  setTimeout(() => {
    const aqui = raiz?.querySelector<HTMLElement>(`[data-linha="${id}"]:not([inert] *) [data-foco]`);
    const la = seguinte ? raiz?.querySelector<HTMLElement>(`[data-linha="${seguinte}"] [data-foco]`) : null;
    const alvo = aqui ?? la;
    if (!aqui && seguinte) ativar?.(seguinte);
    alvo?.focus({ preventScroll: false });
  }, 40);
}

/** Preenche a falta. Ligar a atração vale para todas as Produções da mesma key: é uma decisão só. */
function gravar(r: Revisao, item: Item, campo: Campo, valor: string) {
  const v = valor.trim();
  if (!v) return;
  if (campo === 'atracao' && item.key) {
    const irmas = ITENS.filter((i) => i.classe === 'producao' && i.key === item.key && r.temTipo(i, 'atracao'));
    if (irmas.length > 1) return r.preencher(irmas.map((i) => ({ item: i, campo, valor: v })), `${v}: ligada às ${irmas.length} Produções da key ${item.key}`);
  }
  r.preencher([{ item, campo, valor: v }], `${item.titulo}: ${NOME_DO_CAMPO[campo]} ${v}`);
}

/** Aceita de uma vez os palpites de um campo; uma atração por key nas Produções. */
function aceitarPalpites(r: Revisao, itens: Item[], campo: Campo) {
  const pares = itens.filter((i) => r.temTipo(i, campo) && i.palpites[campo]).map((i) => ({ item: i, campo, valor: i.palpites[campo]!.valor }));
  if (pares.length) r.preencher(pares, `${plural(pares.length, 'palpite aceito', 'palpites aceitos')}: ${NOME_DO_CAMPO[campo]}`);
}
const comPalpite = (r: Revisao, itens: Item[], campo: Campo) => itens.filter((i) => r.temTipo(i, campo) && i.palpites[campo]).length;

const opcoesDe = (campo: Campo, item: Item) => {
  const nomes = campo === 'categoria' ? CATEGORIAS : campo === 'acervo' ? ACERVOS : campo === 'redator' ? REDATORES : ATRACOES_PARA_LIGAR;
  const p = item.palpites[campo]?.valor;
  return (p && !nomes.includes(p) ? [p, ...nomes] : nomes).map((n) => ({ id: n, nome: n, nota: n === p && !nomes.includes(n) ? 'cadastrar' : undefined }));
};

/**
 * A Falta: o buraco de uma propriedade. Com palpite, um toque (ou Enter) aceita; o lápis troca por outro valor.
 * Sem palpite, o campo já vem aberto para escrever, ou a lista para escolher.
 */
function Falta({ r, item, campo, depois, curta = false }: { r: Revisao; item: Item; campo: Campo; depois?: () => void; curta?: boolean }) {
  const p = item.palpites[campo];
  const [escrevendo, setEscrevendo] = useState(false);
  const [texto, setTexto] = useState('');
  const fim = (valor: string) => {
    if (!valor.trim()) return;
    gravar(r, item, campo, valor);
    depois?.();
  };
  const nome = NOME_DO_CAMPO[campo];
  const palpite = p && (
    <button type="button" className="pr-palpite" data-foco onClick={() => fim(p.valor)} title={`Palpite: ${p.motivo}`}>
      {!curta && <span className="pr-palpite-campo">{nome}</span>}
      <span className="pr-palpite-valor">{p.valor}</span>
      <b>aceitar</b>
    </button>
  );
  if (DE_ESCOLHER.includes(campo))
    return (
      <span className="pr-falta" data-campo={campo}>
        {palpite}
        <EscolhaNoBalao valor="" opcoes={opcoesDe(campo, item)} escolher={fim} rotulo={`${nome} de ${item.titulo}`} vazio={p ? 'outra' : curta ? 'escolher' : `escolher ${nome}`} fixo emOrdem={false} noPeNoCelular />
      </span>
    );
  if (p && !escrevendo)
    return (
      <span className="pr-falta" data-campo={campo}>
        {palpite}
        <button type="button" className="botao-icone pequeno" title={`Escrever outro valor para ${nome}`} aria-label={`Escrever outro valor para ${nome} de ${item.titulo}`} onClick={() => (setTexto(p.valor), setEscrevendo(true))}>
          <Icone nome="lapis" tam={14} />
        </button>
      </span>
    );
  return (
    <span className="pr-falta" data-campo={campo}>
      <input
        className="pr-campo"
        data-foco
        autoFocus={escrevendo}
        value={texto}
        placeholder={campo === 'keys' ? 'key (várias com vírgula)' : `pasta de ${nome}`}
        aria-label={`${nome} de ${item.titulo}`}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') fim(texto);
          if (e.key === 'Escape' && p) setEscrevendo(false);
        }}
      />
      {texto.trim() !== '' && (
        <button type="button" className="botao pr-botao-curto" onClick={() => fim(texto)}>
          Guardar
        </button>
      )}
    </span>
  );
}

const ATRIBUTOS: [keyof Card, string][] = [['etapa', 'etapa'], ['entrada', 'entrou'], ['entrega', 'entregue'], ['designers', 'designers'], ['artes', 'artes'], ['status', 'status'], ['roteiro', 'roteiro']];
const Etapa = ({ etapa }: { etapa: string }) => (
  <span className="pr-etapa">
    <BolinhaDeEstado estado={etapa} />
    {etapa}
  </span>
);
const valorDoCard = (c: Card, k: keyof Card) => (k === 'etapa' ? <Etapa etapa={c.etapa} /> : c[k] || <span className="pr-vazio">nada</span>);

/** O apagar do card que sai (com a confirmação e o desfazer de 60 s) e o "não é duplicada". */
function AcoesDaDuplicada({ r, item, depois }: { r: Revisao; item: Item; depois?: () => void }) {
  const [confirmando, setConfirmando] = useState(false);
  const sai = r.saiDe(item);
  const card = item.cards![sai];
  return (
    <div className="pr-acoes" data-confirmando={confirmando || undefined}>
      {confirmando && card ? (
        <>
          <span className="pr-acoes-texto">
            Apaga a Produção {card.codigo} e a linha do Teable. O card do Trello fica. Dá para desfazer por 60 s.
          </span>
          <button
            type="button"
            className="botao primario"
            data-foco
            autoFocus
            onClick={() => {
              r.fechar([item], 'apagada', `${item.titulo}: apagado o ${card.codigo}`, 60000);
              depois?.();
            }}
          >
            Apagar o {card.codigo}
          </button>
          <button type="button" className="botao" onClick={() => setConfirmando(false)}>
            Cancelar
          </button>
        </>
      ) : (
        <>
          <button type="button" className="botao pr-com-icone" data-foco disabled={!card} title={card ? undefined : 'Marque antes qual card sai'} onClick={() => setConfirmando(true)}>
            <Icone nome="lixo" tam={15} />
            {card ? `Apagar o ${card.codigo}` : 'Marque qual sai'}
          </button>
          <button
            type="button"
            className="botao-texto"
            onClick={() => {
              r.fechar([item], 'ignorada', `${item.titulo}: não é duplicada`);
              depois?.();
            }}
          >
            Não é duplicada
          </button>
        </>
      )}
    </div>
  );
}

/** A Comparação: só o que difere entre os cards, um card por coluna; o toque na cabeça da coluna marca quem sai. */
function Comparacao({ r, item, depois }: { r: Revisao; item: Item; depois?: () => void }) {
  const cards = item.cards!;
  const sai = r.saiDe(item);
  const diferem = ATRIBUTOS.filter(([k]) => new Set(cards.map((c) => c[k])).size > 1);
  const iguais = ATRIBUTOS.filter(([k]) => new Set(cards.map((c) => c[k])).size === 1);
  return (
    <div className="pr-comp">
      <div className="pr-comp-grade" data-cards={cards.length} role="table" aria-label={`Os cards de ${item.titulo}`}>
        <span />
        {cards.map((c, i) => (
          <button key={c.codigo} type="button" className="pr-comp-card" aria-pressed={sai === i} onClick={() => r.marcarSai(item, i)} title={sai === i ? 'Este card sai' : 'Marcar este card para sair'}>
            <b>{c.codigo}</b>
            <span className="pr-comp-papel">{sai === i ? 'sai' : sai < 0 ? 'marcar para sair' : 'fica'}</span>
          </button>
        ))}
        {diferem.map(([k, nome]) => [
          <span key={k} className="pr-comp-rotulo">
            {nome}
          </span>,
          ...cards.map((c, i) => (
            <span key={k + c.codigo} className="pr-comp-valor" data-sai={sai === i || undefined}>
              {valorDoCard(c, k)}
            </span>
          )),
        ])}
      </div>
      <p className="pr-nota">
        Igual nos {cards.length}: claquete, praça, versão{iguais.map(([, n]) => `, ${n}`).join('')}.
      </p>
      <p className="pr-nota pr-nota-forte">{sai >= 0 && item.sai === sai ? `Palpite: sai o ${cards[sai].codigo}, que ${item.motivoDoSai}.` : sai >= 0 ? `Você marcou o ${cards[sai].codigo} para sair.` : `Sem palpite: ${item.motivoDoSai}.`}</p>
      {item.fatos.map((f) => (
        <p key={f} className="pr-nota">
          {f}
        </p>
      ))}
      <AcoesDaDuplicada r={r} item={item} depois={depois} />
    </div>
  );
}

/** As ações do aviso de manutenção: cada tipo traz as suas. */
function AcoesDoAviso({ r, item, depois }: { r: Revisao; item: Item; depois?: () => void }) {
  return (
    <div className="pr-acoes">
      {item.acoes!.map((a, i) => (
        <button
          key={a.id}
          type="button"
          className="botao"
          {...(i === 0 ? { 'data-foco': true } : {})}
          onClick={() => {
            r.fechar([item], a.id, `${item.titulo}: ${a.feito.toLowerCase()}`, a.perigo ? 60000 : undefined);
            depois?.();
          }}
        >
          {a.nome}
        </button>
      ))}
    </div>
  );
}

const CAMPOS_DA_ATRACAO: Campo[] = ['categoria', 'keys', 'projeto', 'output', 'acervo'];
const CAMPOS_DA_PRODUCAO = ['etapa', 'entrada', 'designers', 'artes', 'roteiro', 'atracao', 'redator'] as const;
const ROTULOS: Record<string, string> = { ...NOME_DO_CAMPO, etapa: 'etapa', entrada: 'entrou', designers: 'designers', artes: 'artes', roteiro: 'roteiro' };

/** O contexto para decidir: o que o item já tem, o que falta e de onde veio cada palpite. */
function Contexto({ r, item, semAcoes = false }: { r: Revisao; item: Item; semAcoes?: boolean }) {
  if (item.classe === 'duplicada') return <Comparacao r={r} item={item} />;
  const campos = item.classe === 'atracao' ? CAMPOS_DA_ATRACAO : item.classe === 'producao' ? CAMPOS_DA_PRODUCAO : (['etapa', 'entrada', 'designers', 'artes'] as const).filter((c) => item.tem[c]);
  const faltas = r.faltasDe(item);
  return (
    <div className="pr-contexto">
      {campos.length > 0 && (
        <dl className="pr-ficha">
          {campos.map((c) => {
            const v = c === 'etapa' ? item.tem.etapa : r.valorDe(item, c as Campo) ?? item.tem[c];
            return [
              <dt key={`t${c}`}>{ROTULOS[c]}</dt>,
              <dd key={`d${c}`} data-falta={!v || undefined}>
                {c === 'etapa' && v ? <Etapa etapa={v} /> : v || 'falta'}
              </dd>,
            ];
          })}
        </dl>
      )}
      {faltas
        .filter((c) => item.palpites[c])
        .map((c) => (
          <p key={c} className="pr-nota">
            <b>Palpite de {NOME_DO_CAMPO[c]}:</b> {item.palpites[c]!.motivo}.
          </p>
        ))}
      {item.fatos.map((f) => (
        <p key={f} className="pr-nota">
          {f}
        </p>
      ))}
      {!semAcoes && item.classe !== 'aviso' && (
        <div className="pr-acoes">
          <button type="button" className="botao-texto">
            {item.classe === 'atracao' ? 'Abrir a ficha' : 'Abrir o card'}
          </button>
          <button type="button" className="botao-texto" onClick={() => r.fechar([item], 'ignorada', `${item.titulo}: ignorada`)}>
            Ignorar
          </button>
        </div>
      )}
    </div>
  );
}

/** O que já foi resolvido hoje: cada passo, com o desfazer que não expira enquanto a tela está aberta. */
function Resolvidos({ r }: { r: Revisao }) {
  return (
    <div className="pr-resolvidos">
      <Vagas itens={r.passos} chave={(p) => String(p.n)} vazio={<Vazio>Nada resolvido ainda hoje.</Vazio>}>
        {(p) => (
          <div className="pr-resolvido">
            <BolinhaDeEstado estado="ok" />
            <span>{p.texto}</span>
            <button type="button" className="botao-texto" onClick={() => r.desfazer(p.n)}>
              Desfazer
            </button>
          </div>
        )}
      </Vagas>
    </div>
  );
}

const Titulo = ({ item }: { item: Item }) => (
  <span className="pr-nome">
    {item.novo && <BolinhaDeAviso rotulo="Chegou desde ontem" />}
    <b>{item.titulo}</b>
    {item.praca && <SeloDaPraca praca={item.praca} />}
    <span className="pr-sub">{item.sub}</span>
  </span>
);

/** As praças só filtram os tipos que têm praça. */
function Pracas({ praca, mudar, itens }: { praca: string | null; mudar: (p: string | null) => void; itens: Item[] }) {
  return (
    <div className="cfg-filtros">
      {PRACAS.map((p) => (
        <PilulaDeFiltro key={p} ligado={praca === p} n={itens.filter((i) => i.praca === p).length} alternar={() => mudar(praca === p ? null : p)} rotulo={`Só a praça ${p}`}>
          <SeloDaPraca praca={p} forma="solta" />
        </PilulaDeFiltro>
      ))}
    </div>
  );
}

/* ───────────────────────── A · a Fila ───────────────────────── */

/** O que a linha oferece para resolver ali mesmo. */
function ConsertoNaLinha({ r, item, primeiro, depois }: { r: Revisao; item: Item; primeiro?: Campo; depois: () => void }) {
  if (item.classe === 'duplicada') {
    const sai = r.saiDe(item);
    return (
      <span className="pr-linha-conserto pr-conserto-dup">
        <span className="pr-sub">{sai >= 0 ? `sai o ${item.cards![sai].codigo}: ${item.sai === sai ? item.motivoDoSai : 'você marcou'}` : `sem palpite: ${item.motivoDoSai}`}</span>
        <AcoesDaDuplicada r={r} item={item} depois={depois} />
      </span>
    );
  }
  if (item.classe === 'aviso')
    return (
      <span className="pr-linha-conserto">
        <AcoesDoAviso r={r} item={item} depois={depois} />
      </span>
    );
  const faltas = r.faltasDe(item);
  const emOrdem = primeiro && faltas.includes(primeiro) ? [primeiro, ...faltas.filter((c) => c !== primeiro)] : faltas;
  return (
    <span className="pr-linha-conserto">
      {emOrdem.map((c) => (
        <Falta key={c} r={r} item={item} campo={c} depois={depois} />
      ))}
    </span>
  );
}

export const FilaDeRevisao = pecaNova('FilaDeRevisao', function FilaDeRevisao({ r, busca, cena }: Props) {
  const [escolha, setEscolha] = useState<Escolha>(cena === 'duplicada' ? 'duplicada' : cena === 'corrigir' ? 'keys' : 'tudo');
  const [praca, setPraca] = useState<string | null>(null);
  const [ativo, setAtivo] = useState<string | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const doTipo = escolha === 'resolvidos' ? [] : r.abertos(escolha).filter((i) => casa(i, busca));
  const temPraca = doTipo.some((i) => i.praca);
  const itens = doTipo.filter((i) => !praca || !temPraca || i.praca === praca);
  const atual = itens.find((i) => i.id === ativo) ?? itens[0] ?? null;
  const campo = TIPOS.some((t) => t.id === escolha && !['duplicada', 'fora', 'apagar', 'sumiu'].includes(t.id)) ? (escolha as Campo) : undefined;
  const nPalpites = campo ? comPalpite(r, itens, campo) : 0;
  const titulo = escolha === 'tudo' ? 'Tudo' : escolha === 'novos' ? 'Chegou desde ontem' : escolha === 'resolvidos' ? 'Resolvidos hoje' : tipoDe(escolha).grupo === 'Duplicadas' ? 'Duplicadas' : `${tipoDe(escolha).grupo} · ${tipoDe(escolha).nome}`;
  const teclas = (e: KeyboardEvent) => {
    if (emCampo(e) || !atual) return;
    const i = itens.indexOf(atual);
    const vai = e.key === 'ArrowDown' || e.key === 'j' ? itens[i + 1] : e.key === 'ArrowUp' || e.key === 'k' ? itens[i - 1] : null;
    if (vai) {
      e.preventDefault();
      setAtivo(vai.id);
      raiz.current?.querySelector<HTMLElement>(`[data-linha="${vai.id}"] [data-foco]`)?.focus();
      raiz.current?.querySelector(`[data-linha="${vai.id}"]`)?.scrollIntoView({ block: 'nearest' });
    }
  };
  const entrada = (id: Escolha, nome: string, icone: ReactNode, n: number) => (
    <button key={id} type="button" className="pr-trilho-item" aria-pressed={escolha === id} title={nome} onClick={() => (setEscolha(id), setAtivo(null))}>
      {icone}
      <span className="pr-trilho-nome">{nome}</span>
      <b>{n}</b>
    </button>
  );
  return (
    <div className="pr-tela pr-fila" ref={raiz} onKeyDown={teclas}>
      <nav className="pr-trilho" aria-label="O que revisar">
        <div className="prod-cabeca">
          <h1>Revisão</h1>
        </div>
        <div className="pr-trilho-rolo">
          {entrada('tudo', 'Tudo', <Icone nome="lista" tam={16} />, r.conta('tudo'))}
          {entrada('novos', 'Chegou desde ontem', <Icone nome="brilho" tam={16} />, r.conta('novos'))}
          {GRUPOS.map((g) => (
            <div key={g} className="pr-trilho-grupo" role="group" aria-label={g}>
              <span className="pr-trilho-titulo">{g}</span>
              {TIPOS.filter((t) => t.grupo === g).map((t) => entrada(t.id, t.nome, <Icone nome={t.icone} tam={16} />, r.conta(t.id)))}
            </div>
          ))}
          <div className="pr-trilho-grupo">{entrada('resolvidos', 'Resolvidos hoje', <Icone nome="historico" tam={16} />, r.passos.length)}</div>
        </div>
      </nav>
      <section className="pr-fila-lista" aria-label={titulo}>
        <header className="pr-cabeca">
          <h2>
            {titulo} <span className="pr-conta">{escolha === 'resolvidos' ? r.passos.length : itens.length}</span>
          </h2>
          {temPraca && <Pracas praca={praca} mudar={setPraca} itens={doTipo} />}
          {campo && nPalpites > 1 && (
            <button type="button" className="botao primario" onClick={() => aceitarPalpites(r, itens, campo)}>
              Aceitar os {nPalpites} palpites
            </button>
          )}
        </header>
        {escolha === 'resolvidos' ? (
          <Resolvidos r={r} />
        ) : (
          <div className="pr-linhas">
            <Vagas itens={itens} chave={(i) => i.id} vazio={<Vazio>{busca ? 'Nada com esse nome aqui.' : 'Nada para resolver aqui.'}</Vazio>}>
              {(item) => (
                <div className="pr-linha" data-linha={item.id} data-ativa={atual?.id === item.id || undefined} onClick={() => setAtivo(item.id)} onFocus={() => setAtivo(item.id)}>
                  <Titulo item={item} />
                  <ConsertoNaLinha r={r} item={item} primeiro={campo} depois={() => focarDepois(item.id, raiz.current, setAtivo)} />
                  <Dobra dobrada={atual?.id !== item.id} className="pr-na-linha">
                    <Contexto r={r} item={item} />
                  </Dobra>
                </div>
              )}
            </Vagas>
          </div>
        )}
      </section>
      <aside className="pr-fila-contexto" aria-label="Contexto">
        {atual && escolha !== 'resolvidos' ? (
          <div key={atual.id} className="pr-painel pr-surge">
            <span className="pr-painel-tipo">{atual.classe === 'atracao' ? 'Atração' : atual.classe === 'producao' ? 'Produção' : atual.classe === 'duplicada' ? 'Duplicada' : tipoDe(atual.tipo!).nome}</span>
            <h3>{atual.titulo}</h3>
            <Contexto r={r} item={atual} />
          </div>
        ) : (
          <Vazio pequeno>O contexto do item escolhido aparece aqui.</Vazio>
        )}
      </aside>
    </div>
  );
});

/* ───────────────────────── B · a Grade ───────────────────────── */

type AbaDaGrade = 'Atrações' | 'Produções' | 'Duplicadas' | 'Manutenção' | 'Resolvidos';
const ICONE_DA_ABA = { Atrações: 'atracao', Produções: 'quadro', Duplicadas: 'duplicar', Manutenção: 'ajustes', Resolvidos: 'historico' } as const;

/** A barra do lote: o que foi marcado ganha o mesmo valor de uma vez. */
function BarraDoLote({ r, marcados, campos, limpar }: { r: Revisao; marcados: Item[]; campos: Campo[]; limpar: () => void }) {
  const escolhiveis = campos.filter((c) => DE_ESCOLHER.includes(c));
  const nPalpites = campos.reduce((s, c) => s + comPalpite(r, marcados, c), 0);
  return (
    <Dobra dobrada={marcados.length === 0}>
      <div className="pr-lote" role="toolbar" aria-label="O que fazer com as marcadas">
        <b>{plural(marcados.length, 'marcada', 'marcadas')}</b>
        {escolhiveis.map((c) => (
          <EscolhaNoBalao
            key={c}
            valor=""
            fixo
            vazio={`${NOME_DO_CAMPO[c]} para todas`}
            rotulo={`${NOME_DO_CAMPO[c]} das marcadas`}
            opcoes={opcoesDe(c, marcados[0] ?? ITENS[0])}
            escolher={(v) => {
              const pares = marcados.filter((i) => r.temTipo(i, c)).map((i) => ({ item: i, campo: c, valor: v }));
              if (pares.length) r.preencher(pares, `${NOME_DO_CAMPO[c]} ${v} em ${plural(pares.length, 'linha', 'linhas')}`);
              limpar();
            }}
          />
        ))}
        {nPalpites > 0 && (
          <button
            type="button"
            className="botao"
            onClick={() => {
              const pares = campos.flatMap((c) => marcados.filter((i) => r.temTipo(i, c) && i.palpites[c]).map((i) => ({ item: i, campo: c, valor: i.palpites[c]!.valor })));
              r.preencher(pares, `${plural(pares.length, 'palpite aceito', 'palpites aceitos')} nas marcadas`);
              limpar();
            }}
          >
            Aceitar os {nPalpites} palpites
          </button>
        )}
        <button
          type="button"
          className="botao-texto"
          onClick={() => {
            r.fechar(marcados, 'ignorada', `${plural(marcados.length, 'linha ignorada', 'linhas ignoradas')}`);
            limpar();
          }}
        >
          Ignorar
        </button>
        <button type="button" className="botao-texto" onClick={limpar}>
          Desmarcar
        </button>
      </div>
    </Dobra>
  );
}

/** A grade das faltas: uma linha por cadastro, uma coluna por propriedade; o que falta é a Falta, o resto é contexto. */
function GradeDasFaltas({ r, itens, campos, fixas, classe, marcados, marcar }: { r: Revisao; itens: Item[]; campos: Campo[]; fixas: (keyof Item['tem'])[]; classe: string; marcados: Set<string>; marcar: (ids: string[], sim: boolean) => void }) {
  const raiz = useRef<HTMLDivElement>(null);
  const todas = itens.length > 0 && itens.every((i) => marcados.has(i.id));
  return (
    <div className="pr-grade-rolo">
      <div className={`pr-grade ${classe}`} role="table" ref={raiz}>
        <div className="pr-grade-linha pr-grade-cabeca" role="row">
          <span role="columnheader">
            <input type="checkbox" aria-label="Marcar todas" checked={todas} onChange={(e) => marcar(itens.map((i) => i.id), e.target.checked)} />
          </span>
          <span role="columnheader">{classe === 'pr-colunas-atracoes' ? 'atração' : 'claquete'}</span>
          {fixas.map((c) => (
            <span key={c} role="columnheader">
              {ROTULOS[c]}
            </span>
          ))}
          {campos.map((c) => {
            const n = comPalpite(r, itens, c);
            return (
              <span key={c} role="columnheader">
                {NOME_DO_CAMPO[c]}
                {n > 1 && (
                  <button type="button" className="botao-texto pr-aceitar-coluna" title={`Aceitar os ${n} palpites de ${NOME_DO_CAMPO[c]} que estão à vista`} onClick={() => aceitarPalpites(r, itens, c)}>
                    aceitar {n}
                  </button>
                )}
              </span>
            );
          })}
        </div>
        <Vagas itens={itens} chave={(i) => i.id} vazio={<Vazio>Nada falta aqui.</Vazio>}>
          {(item) => (
            <div className="pr-grade-linha" role="row" data-linha={item.id} data-marcada={marcados.has(item.id) || undefined}>
              <span role="cell">
                <input type="checkbox" aria-label={`Marcar ${item.titulo}`} checked={marcados.has(item.id)} onChange={(e) => marcar([item.id], e.target.checked)} />
              </span>
              <span role="cell" className="pr-grade-nome">
                {item.novo && <BolinhaDeAviso rotulo="Chegou desde ontem" />}
                <b>{item.titulo}</b>
                {item.praca && <SeloDaPraca praca={item.praca} />}
              </span>
              {fixas.map((c) => (
                <span key={c} role="cell" className="pr-cheia" data-rotulo={ROTULOS[c]}>
                  {c === 'etapa' ? <Etapa etapa={item.tem.etapa!} /> : item.tem[c]}
                </span>
              ))}
              {campos.map((c) =>
                r.temTipo(item, c) ? (
                  <span key={c} role="cell" className="pr-buraco" data-rotulo={NOME_DO_CAMPO[c]}>
                    <Falta r={r} item={item} campo={c} curta depois={() => focarDepois(item.id, raiz.current)} />
                  </span>
                ) : (
                  <span key={c} role="cell" className="pr-cheia" data-rotulo={NOME_DO_CAMPO[c]}>
                    {r.valorDe(item, c)}
                  </span>
                ),
              )}
            </div>
          )}
        </Vagas>
      </div>
    </div>
  );
}

/** As Duplicadas na grade: um grupo por caso, uma linha por card, todos abertos; o que difere vem em destaque. */
function GradeDasDuplicadas({ r, itens }: { r: Revisao; itens: Item[] }) {
  return (
    <div className="pr-casos">
      <Vagas itens={itens} chave={(i) => i.id} vazio={<Vazio>Nenhuma duplicada para olhar.</Vazio>}>
        {(item) => {
          const cards = item.cards!;
          const sai = r.saiDe(item);
          const difere = (k: keyof Card) => new Set(cards.map((c) => c[k])).size > 1;
          return (
            <div className="pr-caso" data-linha={item.id}>
              <div className="pr-caso-cabeca">
                <Titulo item={item} />
                <span className="pr-sub">{sai >= 0 && item.sai === sai ? `palpite: sai o ${cards[sai].codigo}, que ${item.motivoDoSai}` : sai >= 0 ? `você marcou o ${cards[sai].codigo}` : `sem palpite: ${item.motivoDoSai}`}</span>
              </div>
              <div className="pr-grade-rolo">
                <div className="pr-grade pr-colunas-duplicadas" role="table">
                  {cards.map((c, i) => (
                    <div key={c.codigo} className="pr-grade-linha" role="row" data-sai={sai === i || undefined}>
                      <span role="cell">
                        <button type="button" className="pr-comp-card" aria-pressed={sai === i} onClick={() => r.marcarSai(item, i)}>
                          <b>{c.codigo}</b>
                          <span className="pr-comp-papel">{sai === i ? 'sai' : sai < 0 ? 'marcar' : 'fica'}</span>
                        </button>
                      </span>
                      {ATRIBUTOS.map(([k, nome]) => (
                        <span key={k} role="cell" className="pr-cheia" data-rotulo={nome} data-difere={difere(k) || undefined}>
                          {valorDoCard(c, k)}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
              <AcoesDaDuplicada r={r} item={item} />
            </div>
          );
        }}
      </Vagas>
    </div>
  );
}

export const GradeDeRevisao = pecaNova('GradeDeRevisao', function GradeDeRevisao({ r, busca, cena }: Props) {
  const [aba, setAba] = useState<AbaDaGrade>(cena === 'duplicada' ? 'Duplicadas' : 'Atrações');
  const [filtro, setFiltro] = useState<Campo[]>([]);
  const [praca, setPraca] = useState<string | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(new Set(cena === 'corrigir' ? ['a26', 'a27', 'a28'] : []));
  const marcar = (ids: string[], sim: boolean) => setMarcados((m) => new Set(sim ? [...m, ...ids] : [...m].filter((x) => !ids.includes(x))));
  const classeDe = { Atrações: 'atracao', Produções: 'producao', Duplicadas: 'duplicada', Manutenção: 'aviso' } as const;
  const daAba = (a: Exclude<AbaDaGrade, 'Resolvidos'>) => r.abertos('tudo').filter((i) => i.classe === classeDe[a]);
  const campos: Campo[] = aba === 'Atrações' ? ['categoria', 'keys', 'projeto', 'output', 'acervo'] : ['atracao', 'redator'];
  const base = aba === 'Resolvidos' ? [] : daAba(aba).filter((i) => casa(i, busca));
  const itens = base.filter((i) => (!filtro.length || filtro.some((c) => r.temTipo(i, c))) && (!praca || !i.praca || i.praca === praca));
  const trocar = (a: AbaDaGrade) => (setAba(a), setFiltro([]), setMarcados(new Set()), setPraca(null));
  const comFaltas = aba === 'Atrações' || aba === 'Produções';
  return (
    <div className="pr-tela pr-grade-tela">
      <div className="prod-cabeca pr-topo">
        <h1>Revisão</h1>
        <div className="abas-cad" role="tablist" aria-label="O que revisar">
          {(['Atrações', 'Produções', 'Duplicadas', 'Manutenção'] as const).map((a) => (
            <AbaDaLista key={a} nome={a} icone={<Icone nome={ICONE_DA_ABA[a]} tam={16} />} aba={{ ativa: aba === a, total: daAba(a).length, abrir: () => trocar(a) }} />
          ))}
          <AbaDaLista nome="Resolvidos hoje" icone={<Icone nome="historico" tam={16} />} aba={{ ativa: aba === 'Resolvidos', total: r.passos.length, abrir: () => trocar('Resolvidos') }} />
        </div>
      </div>
      {aba !== 'Resolvidos' && aba !== 'Manutenção' && (
        <div className="pr-filtros">
          {comFaltas && (
            <div className="cfg-filtros">
              <span className="cfg-filtros-rotulo">falta</span>
              {campos.map((c) => (
                <PilulaDeFiltro key={c} ligado={filtro.includes(c)} n={base.filter((i) => r.temTipo(i, c)).length} alternar={() => setFiltro((f) => (f.includes(c) ? f.filter((x) => x !== c) : [...f, c]))}>
                  {NOME_DO_CAMPO[c]}
                </PilulaDeFiltro>
              ))}
            </div>
          )}
          {aba !== 'Atrações' && <Pracas praca={praca} mudar={setPraca} itens={base} />}
        </div>
      )}
      {comFaltas && <BarraDoLote r={r} marcados={itens.filter((i) => marcados.has(i.id))} campos={campos} limpar={() => setMarcados(new Set())} />}
      {aba === 'Atrações' && <GradeDasFaltas r={r} itens={itens} campos={campos} fixas={[]} classe="pr-colunas-atracoes" marcados={marcados} marcar={marcar} />}
      {aba === 'Produções' && <GradeDasFaltas r={r} itens={itens} campos={campos} fixas={['etapa', 'designers', 'artes']} classe="pr-colunas-producoes" marcados={marcados} marcar={marcar} />}
      {aba === 'Duplicadas' && <GradeDasDuplicadas r={r} itens={itens} />}
      {aba === 'Manutenção' && (
        <div className="pr-linhas">
          <Vagas itens={itens} chave={(i) => i.id} vazio={<Vazio>Nada para conferir.</Vazio>}>
            {(item) => (
              <div className="pr-linha pr-linha-aviso" data-linha={item.id}>
                <span className="pr-nome">
                  <Icone nome={tipoDe(item.tipo!).icone} tam={16} />
                  <b>{item.titulo}</b>
                  {item.praca && <SeloDaPraca praca={item.praca} />}
                  <span className="pr-sub">{item.sub}</span>
                </span>
                <AcoesDoAviso r={r} item={item} />
                <div className="pr-na-linha-sempre">
                  <Contexto r={r} item={item} />
                </div>
              </div>
            )}
          </Vagas>
        </div>
      )}
      {aba === 'Resolvidos' && <Resolvidos r={r} />}
    </div>
  );
});

/* ───────────────────────── C · o Foco ───────────────────────── */

export const FocoDeRevisao = pecaNova('FocoDeRevisao', function FocoDeRevisao({ r, busca, cena }: Props) {
  const [tipo, setTipo] = useState<Tipo>(cena === 'duplicada' ? 'duplicada' : 'keys');
  const [pos, setPos] = useState(0);
  const [verResolvidos, setVerResolvidos] = useState(false);
  const palco = useRef<HTMLDivElement>(null);
  const noComeco = useRef<Record<string, number>>({});
  const fila = r.abertos(tipo).filter((i) => casa(i, busca));
  noComeco.current[tipo] = Math.max(noComeco.current[tipo] ?? 0, fila.length);
  const total = noComeco.current[tipo];
  const feitos = total - fila.length;
  const i = Math.min(pos, Math.max(0, fila.length - 1));
  const item = fila[i];
  const t = tipoDe(tipo);
  const proximoTipo = TIPOS.find((x) => x.id !== tipo && r.conta(x.id) > 0);
  // o que acabou de entrar no palco recebe o foco: Enter, Enter, Enter resolve uma fila de palpites
  const id = item?.id;
  useEffect(() => {
    palco.current?.querySelector<HTMLElement>('[data-foco]')?.focus({ preventScroll: true });
  }, [id, tipo]);
  const teclas = (e: KeyboardEvent) => {
    if (emCampo(e)) return;
    if (e.key === 'ArrowRight') setPos(Math.min(i + 1, fila.length - 1));
    if (e.key === 'ArrowLeft') setPos(Math.max(i - 1, 0));
  };
  const faltas = item ? r.faltasDe(item) : [];
  const emOrdem = faltas.includes(tipo as Campo) ? [tipo as Campo, ...faltas.filter((c) => c !== tipo)] : faltas;
  return (
    <div className="pr-tela pr-foco" onKeyDown={teclas}>
      <div className="prod-cabeca pr-topo">
        <h1>Revisão</h1>
        <button type="button" className="botao-texto" onClick={() => setVerResolvidos((v) => !v)}>
          {verResolvidos ? 'Voltar à fila' : `Resolvidos hoje: ${r.passos.length}`}
        </button>
      </div>
      <div className="pr-filas" role="tablist" aria-label="As filas">
        {TIPOS.filter((x) => r.conta(x.id) > 0 || x.id === tipo).map((x) => (
          <button key={x.id} type="button" role="tab" className="pr-fila-aba" aria-selected={x.id === tipo} title={x.id === tipo ? undefined : x.nome} aria-label={`${x.nome} ${r.conta(x.id)}`} onClick={() => (setTipo(x.id), setPos(0), setVerResolvidos(false))}>
            <Icone nome={x.icone} tam={16} />
            {x.id === tipo && <span>{x.nome}</span>}
            <b>{r.conta(x.id)}</b>
          </button>
        ))}
      </div>
      {verResolvidos ? (
        <Resolvidos r={r} />
      ) : !item ? (
        <div className="pr-fim pr-surge">
          <Vazio>{total ? `Acabou: nada mais em "${t.nome}".` : `Nada em "${t.nome}".`}</Vazio>
          {proximoTipo && (
            <button type="button" className="botao primario" onClick={() => (setTipo(proximoTipo.id), setPos(0))}>
              Ir para {proximoTipo.nome} ({r.conta(proximoTipo.id)})
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="pr-andamento" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={feitos} aria-label={`${feitos} de ${total} resolvidas`}>
            <span className="pr-andamento-texto">
              {feitos} de {total} resolvidas · esta é a {i + 1}ª das {fila.length} que sobram
            </span>
            <i className="pr-andamento-trilho">
              <i style={{ width: `${total ? (feitos / total) * 100 : 0}%` }} />
            </i>
          </div>
          <div className="pr-palco" ref={palco}>
            <div key={item.id} className="pr-cartao pr-surge" data-classe={item.classe}>
              <span className="pr-painel-tipo">{t.pergunta}</span>
              <h2>
                {item.novo && <BolinhaDeAviso rotulo="Chegou desde ontem" />}
                {item.titulo} {item.praca && <SeloDaPraca praca={item.praca} />}
              </h2>
              <span className="pr-sub">{item.sub}</span>
              {item.classe === 'duplicada' ? (
                <Comparacao r={r} item={item} />
              ) : item.classe === 'aviso' ? (
                <>
                  <Contexto r={r} item={item} semAcoes />
                  <AcoesDoAviso r={r} item={item} />
                </>
              ) : (
                <div className="pr-cartao-faltas">
                  {emOrdem.map((c) => (
                    <div key={c} className="pr-cartao-falta">
                      <Falta r={r} item={item} campo={c} />
                      {item.palpites[c] && <span className="pr-nota">{item.palpites[c]!.motivo}</span>}
                    </div>
                  ))}
                </div>
              )}
              <div className="pr-cartao-pe">
                <button type="button" className="botao-texto" disabled={i === 0} onClick={() => setPos(i - 1)}>
                  ← Anterior
                </button>
                <button type="button" className="botao-texto" disabled={i >= fila.length - 1} onClick={() => setPos(i + 1)}>
                  Pular →
                </button>
                {item.classe !== 'aviso' && item.classe !== 'duplicada' && (
                  <button type="button" className="botao-texto" onClick={() => r.fechar([item], 'ignorada', `${item.titulo}: ignorada`)}>
                    Ignorar
                  </button>
                )}
                <span className="pr-teclas">
                  <kbd>Enter</kbd> aceita · <kbd>→</kbd> pula
                </span>
              </div>
            </div>
            {(item.classe === 'atracao' || item.classe === 'producao') && (
              <aside key={`c${item.id}`} className="pr-painel pr-surge" aria-label="Contexto">
                <span className="pr-painel-tipo">{item.classe === 'atracao' ? 'A atração hoje' : 'A Produção'}</span>
                <Contexto r={r} item={item} semAcoes />
              </aside>
            )}
          </div>
          {fila.length > 1 && (
            <div className="pr-depois">
              <span className="pr-trilho-titulo">Depois</span>
              {fila.slice(i + 1, i + 5).map((x) => (
                <button key={x.id} type="button" className="botao-texto" onClick={() => setPos(fila.indexOf(x))}>
                  {x.titulo}
                </button>
              ))}
              {fila.length - i - 5 > 0 && <span className="pr-sub">e mais {fila.length - i - 5}</span>}
            </div>
          )}
        </>
      )}
    </div>
  );
});
