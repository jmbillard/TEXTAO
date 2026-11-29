import { useEffect, useRef, useState } from 'react';
import { nomeNoFim, type CaminhosDaArte as Caminhos, type NosDoisSistemas } from '../modelo/caminhosDaArte';
import { REGRA_DAS_BASES, baseDaEdicao, pastaDaEdicao } from '../modelo/basesDaEdicao';
import { categoriaDaAtracao } from '../modelo/vocabularios';
import { caminhosDoCard, referenciasSobABase, subpastaDoTexto, type AjusteDosCaminhos, type ParteDoCaminho, type PastasDaAtracao, type QualCaminho, type SubpastaDaSaida, type SubpastaDoCard } from '../modelo/caminhosDoCard';
import type { ContextoDosTokens } from '../modelo/tokensDoCaminho';
import { CampoDeCaminho } from './CampoDeCaminho';
import { Icone } from './icones';
import { BotaoQueSeExpande } from './pecas';
import { copiarTexto, ehMac } from './util';
import './caminhosDaArte.css';

/* Os caminhos da arte (#202): a pasta de saída (em destaque: é de onde a edição pega o render) e o projeto (o `.aep`)
   de uma Produção, cada um com o copiar, no sistema de quem vê (#233). A mesma peça na ficha da claquete da Pauta e no card aberto
   de Produções. Sem caminho, quem usa não põe a peça: nada aparece. */

type Sistema = 'win' | 'mac';
const NOME_DO_SISTEMA: Record<Sistema, string> = { win: 'Windows', mac: 'Mac' };
const outro = (s: Sistema): Sistema => (s === 'win' ? 'mac' : 'win');

/* O sistema dos caminhos é o de quem vê (#233: a troca Windows / Mac saiu): o Mac no Mac; sem saber, o Windows. Vale
   para todo caminho à vista (o card aberto, a ficha da atração, o roteiro aberto); a pasta que só existe no outro
   sistema aparece nele, com o "só no …". */
export const SISTEMA_DE_QUEM_VE: Sistema = ehMac ? 'mac' : 'win';

/**
 * O botão de copiar um caminho: copia e troca o texto por "Copiado" (em laranja, nunca um ✓) por um instante; a falha
 * diz "Não consegui copiar". O mesmo dos caminhos dos Filmes e dos caminhos da arte.
 * @param aoCopiar o aviso de quem usa (o dos Filmes), depois de copiar ou de falhar
 * @param icone só o ícone, no canto do cartão (#254: os caminhos do card): o texto se abre no hover e no foco (o
 *   `BotaoQueSeExpande`), e o "Copiado" fica à vista enquanto vale
 */
export function BotaoDeCopiar({ texto, rotulo = 'Copiar caminho', descricao, primario = false, aoCopiar, icone = false }: { texto: string; rotulo?: string; descricao?: string; primario?: boolean; aoCopiar?: (ok: boolean) => void; icone?: boolean }) {
  const [copiado, setCopiado] = useState<'sim' | 'nao' | null>(null);
  useEffect(() => {
    if (!copiado) return;
    const t = setTimeout(() => setCopiado(null), 1800);
    return () => clearTimeout(t);
  }, [copiado]);
  const copiar = () =>
    void copiarTexto(texto).then(
      () => (setCopiado('sim'), aoCopiar?.(true)),
      () => (setCopiado('nao'), aoCopiar?.(false)),
    );
  if (icone)
    return (
      <BotaoQueSeExpande
        icone={<Icone nome="copiar" tam={15} traco={1.8} />}
        texto={copiado === 'sim' ? 'Copiado' : copiado === 'nao' ? 'Não consegui copiar' : rotulo}
        lado="antes"
        title={descricao}
        onClick={copiar}
        className={`cdc-acao copiar-caminho-icone${copiado ? ` ${copiado === 'sim' ? 'copiado' : 'falhou'}` : ''}`}
      />
    );
  return (
    <button
      type="button"
      className={`botao copiar-caminho${primario ? ' primario' : ''}${copiado === 'sim' ? ' copiado' : ''}`}
      aria-label={descricao}
      onClick={copiar}
    >
      <Icone nome="copiar" tam={14} traco={1.8} />
      <span className="copiar-caminho-texto" key={copiado ?? 'parado'} aria-live="polite">
        {copiado === 'sim' ? 'Copiado' : copiado === 'nao' ? 'Não consegui copiar' : rotulo}
      </span>
    </button>
  );
}

/** Um caminho da arte: o rótulo, o caminho no sistema escolhido (ou, sem ele, no outro, com o aviso) e o copiar. */
function UmCaminho({ tipo, caminho, sistema, ordem }: { tipo: 'saida' | 'projeto'; caminho: NosDoisSistemas; sistema: Sistema; ordem: number }) {
  const noSistema = caminho[sistema] ? sistema : outro(sistema);
  const texto = caminho[noSistema];
  const saida = tipo === 'saida';
  const nome = saida ? '' : nomeNoFim(texto);
  const pasta = nome ? texto.slice(0, texto.length - nome.length) : texto;
  return (
    <div className={`cda-caminho cda-${tipo}`} data-caminho={tipo} data-sistema={noSistema} style={{ '--ordem': ordem } as React.CSSProperties}>
      <div className="cda-cabeca-do-caminho">
        <span className="cda-rotulo">
          <Icone nome={saida ? 'producao' : 'arquivo'} tam={14} traco={1.8} />
          {saida ? 'Pasta de saída' : 'Projeto'}
        </span>
        {saida && <span className="cda-dica">a edição pega o render aqui</span>}
        {noSistema !== sistema && <span className="cda-so">só no {NOME_DO_SISTEMA[noSistema]}</span>}
      </div>
      <code className="cda-texto" key={noSistema} title={texto}>
        {pasta}
        {nome && <b>{nome}</b>}
      </code>
      <BotaoDeCopiar texto={texto} rotulo="Copiar" primario={saida} descricao={`Copiar o caminho ${saida ? 'da pasta de saída' : 'do projeto'} (${NOME_DO_SISTEMA[noSistema]})`} />
    </div>
  );
}

/**
 * As bases da edição (#220): a pasta por onde a edição manda as bases para o design, pela regra
 * `EDIT RJ / CATEGORIA / ATRAÇÃO / CLAQUETE` (a praça decide RJ ou SP; a claquete sem o código das versões), com o
 * copiar, no sistema de quem vê. O PROMeiro
 * não cria a pasta. Sem categoria (ou sem atração), a parte que falta aparece marcada e o copiar fica travado. A mesma
 * peça na ficha da claquete da Pauta, no card aberto de Produções e, com `exemplo`, na ficha da atração.
 * @param categoria sem ela, a do cadastro da atração (o vocabulário)
 * @param trocarPraca na ficha da atração: a troca EDIT RJ / EDIT SP do exemplo
 * @param exemplo a claquete é de exemplo (a ficha da atração): o rótulo diz
 */
export function BasesDaEdicao({ praca, atracao, claquete, categoria, trocarPraca, exemplo = false }: { praca: string; atracao: string; claquete: string; categoria?: string; trocarPraca?: (praca: 'RJ' | 'SP') => void; exemplo?: boolean }) {
  const sistema = SISTEMA_DE_QUEM_VE;
  const b = baseDaEdicao({ praca, atracao, claquete, categoria: categoria ?? categoriaDaAtracao(atracao) });
  const pasta = pastaDaEdicao(praca);
  const falta = b.partes.filter((p) => p.falta).map((p) => (p.texto === 'CATEGORIA?' ? 'a categoria da atração' : 'a atração'));
  return (
    <section className="bases-da-edicao" aria-label="Bases da edição">
      <div className="cda-cabeca">
        <span className="cda-titulo">Bases da edição</span>
        {trocarPraca ? (
          <div className="segmento cda-sistema bde-praca" role="radiogroup" aria-label="A pasta da edição" data-sistema={pasta === 'EDIT SP' ? 'mac' : 'win'}>
            <span className="cda-pastilha" aria-hidden="true" />
            {(['RJ', 'SP'] as const).map((p) => (
              <button key={p} type="button" role="radio" aria-checked={pastaDaEdicao(p) === pasta} onClick={() => trocarPraca(p)}>
                EDIT {p}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div className="cda-caminho cda-base" data-caminho="base" data-completa={b.completa || undefined}>
        <div className="cda-cabeca-do-caminho">
          <span className="cda-rotulo">
            <Icone nome="edicao" tam={14} traco={1.8} />
            {exemplo ? 'exemplo' : pasta}
          </span>
          <span className="cda-dica">{exemplo ? 'a praça da claquete decide; o PROMeiro não cria a pasta' : 'a edição põe as bases aqui; o PROMeiro não cria a pasta'}</span>
        </div>
        <code className="cda-texto bde-texto" key={sistema} title={b.completa ? b[sistema] : `Falta ${falta.join(' e ')}`}>
          {b.partes.map((p, i) => (
            <span key={i}>
              {i > 0 && <span className="bde-barra"> / </span>}
              <span className={p.falta ? 'bde-falta' : p.claquete ? 'bde-claquete' : undefined}>{p.texto}</span>
            </span>
          ))}
        </code>
        {b.completa ? (
          <BotaoDeCopiar texto={b[sistema]} rotulo="Copiar" descricao={`Copiar o caminho das bases da edição (${NOME_DO_SISTEMA[sistema]})`} />
        ) : (
          <button type="button" className="botao copiar-caminho" disabled title={`Falta ${falta.join(' e ')}: sem ela, não dá para copiar`}>
            <Icone nome="copiar" tam={14} traco={1.8} />
            <span className="copiar-caminho-texto">Copiar</span>
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * Os caminhos da arte de uma Produção, pelo registro do projeto do Padeiro, no sistema de quem vê.
 * @param titulo o que vem depois de "Caminhos da arte" (a praça, quando a claquete tem várias Produções)
 */
export function CaminhosDaArte({ caminhos, titulo }: { caminhos: Caminhos; titulo?: string }) {
  const sistema = SISTEMA_DE_QUEM_VE;
  const lista = [caminhos.saida && ({ tipo: 'saida', c: caminhos.saida } as const), caminhos.projeto && ({ tipo: 'projeto', c: caminhos.projeto } as const)].filter((x) => !!x);
  if (!lista.length) return null;
  return (
    <section className="caminhos-da-arte" aria-label={`Caminhos da arte${titulo ? ` · ${titulo}` : ''}`}>
      <div className="cda-cabeca">
        <span className="cda-titulo">
          Caminhos da arte
          {titulo && <small>{titulo}</small>}
        </span>
      </div>
      {lista.map(({ tipo, c }, i) => (
        <UmCaminho key={tipo} tipo={tipo} caminho={c} sistema={sistema} ordem={i} />
      ))}
    </section>
  );
}

/** O editar de um caminho do card (#249): o valor de agora (com os tokens) e o gravar; as referências e o contexto
    são os do campo de caminho (#244). */
interface EditarOCaminho {
  valor: string;
  gravar: (v: string) => void;
  referencias: readonly string[];
  contexto: ContextoDosTokens;
}

/** O campo de caminho aberto no lugar do caminho: Enter ou sair do campo grava; o Esc desiste (o card continua). */
function CaminhoEmEdicao({ rotulo, editar, fechar }: { rotulo: string; editar: EditarOCaminho; fechar: () => void }) {
  const [texto, setTexto] = useState(editar.valor);
  const desistiu = useRef(false);
  const lugar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const e = lugar.current?.querySelector('input');
    e?.focus();
    e?.setSelectionRange(e.value.length, e.value.length);
  }, []);
  return (
    <span
      ref={lugar}
      className="cdc-editando"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        desistiu.current = true;
        fechar();
      }}
    >
      <CampoDeCaminho
        rotulo={rotulo}
        valor={texto}
        mudar={setTexto}
        referencias={editar.referencias}
        contexto={editar.contexto}
        gravar={() => {
          if (desistiu.current) return;
          fechar();
          if (texto.trim() !== editar.valor.trim()) editar.gravar(texto.trim());
        }}
      />
    </span>
  );
}

/** "ajustado à mão" (o caminho vem do ajuste deste card) e, para quem muda, o "voltar ao da atração". */
function MarcaDoAjuste({ voltar }: { voltar?: () => void }) {
  return (
    <span className="cdc-ajustado">
      ajustado à mão{' '}
      {voltar && (
        <button type="button" className="botao-texto" onClick={voltar}>
          voltar ao da atração
        </button>
      )}
    </span>
  );
}

/** Um dos caminhos do card (#233): o rótulo e a dica, o caminho em partes (as barras do sistema em cinza, o fim
    em destaque, o pedaço que falta tracejado) e o copiar, só com o caminho inteiro. Com `editar` (#249), o "editar"
    abre o campo de caminho no lugar; com `ajustado`, a marca discreta e o "voltar ao da atração". */
function CaminhoEmPartes({ tipo, rotulo, partes, texto, sistema, ordem, novo, semPasta, editar, ajustado = false, voltar, sub = false, tirar }: { tipo: 'base' | 'saida' | 'projeto'; rotulo: string; partes: ParteDoCaminho[]; texto: string; sistema: Sistema; ordem: number; novo: boolean; /** a atração ligada não tem esta pasta no cadastro: o aviso no lugar do caminho (#241) */ semPasta?: string; editar?: EditarOCaminho; ajustado?: boolean; voltar?: () => void; /** uma subpasta da saída (#249): menor, embaixo da base */ sub?: boolean; /** tirar a subpasta (#254), com o desfazer de quem usa */ tirar?: () => void }) {
  const sep = sistema === 'mac' ? '/' : '\\';
  const [editando, setEditando] = useState(false);
  return (
    <div className={`cda-caminho cda-${tipo} cdc-caminho${sub ? ' cdc-sub' : ''}${novo ? ' novo' : ''}`} data-caminho={sub ? 'subpasta' : tipo} data-rotulo={sub ? rotulo : undefined} data-sistema={sistema} data-completo={!!texto || undefined} data-ajustado={ajustado || undefined} style={{ '--ordem': ordem } as React.CSSProperties}>
      <div className="cda-cabeca-do-caminho">
        <span className="cdc-cabeca-texto">
          <span className="cda-rotulo">{rotulo}</span>
          {sistema !== SISTEMA_DE_QUEM_VE && <span className="cda-so">só no {NOME_DO_SISTEMA[sistema]}</span>}
          {ajustado && <MarcaDoAjuste voltar={voltar} />}
        </span>
        {/* #254: o editar (o lápis) e o copiar, só ícones no canto do cartão; o texto se abre no hover e no foco */}
        {!editando && (editar || texto || tirar) && (
          <span className="cdc-acoes">
            {editar && <BotaoQueSeExpande icone={<Icone nome="lapis" tam={15} traco={1.8} />} texto="Editar" lado="antes" title={`Editar o caminho: ${rotulo} (só neste card)`} onClick={() => setEditando(true)} className="cdc-acao cdc-editar" />}
            {texto && <BotaoDeCopiar icone texto={texto} rotulo="Copiar" descricao={`Copiar o caminho ${sub ? `da subpasta ${rotulo}` : tipo === 'saida' ? 'da saída da arte' : tipo === 'projeto' ? 'do projeto' : 'das bases da edição'} (${NOME_DO_SISTEMA[sistema]})`} />}
            {tirar && <BotaoQueSeExpande icone={<Icone nome="fechar" tam={14} traco={2} />} texto="Tirar" lado="antes" title={`Tirar a subpasta ${rotulo}`} onClick={tirar} className="cdc-acao cdc-tirar" />}
          </span>
        )}
      </div>
      {editando && editar ? (
        <CaminhoEmEdicao rotulo={`O caminho: ${rotulo}`} editar={editar} fechar={() => setEditando(false)} />
      ) : semPasta ? (
        <p className="cdc-sem-pasta">
          a atração não tem {semPasta} · <a href="#/configuracao/atracoes">completar na Configuração</a>
        </p>
      ) : (
        <code className="cda-texto cdc-texto" title={texto || undefined}>
          {partes.map((p, i) => (
            <span key={`${i}-${p.texto}`} className="cdc-parte" style={{ '--o': i * 2 } as React.CSSProperties}>
              {/* a linha quebra nos separadores (#241): o caminho longo nunca passa da borda do cartão */}
              {i > 0 && <wbr />}
              {i > 0 && (
                <span className="cdc-sep" aria-hidden="true">
                  {sep}
                </span>
              )}
              <span className={p.falta ? 'cdc-falta' : p.fim ? 'cdc-fim' : undefined}>{p.texto}</span>
            </span>
          ))}
        </code>
      )}
    </div>
  );
}

/**
 * O campo da subpasta nova (#254): digita-se `/NOME DA PASTA` e o Enter inclui (o rótulo é o nome da pasta); o caminho
 * inteiro (`\\servidor…`, `/Volumes/…`) vira a saída solta. O campo de caminho do #244, com os tokens e o autocompletar
 * das pastas que o PROMeiro conhece embaixo da base. Sair do campo sem o Enter não inclui nada.
 */
export function CampoDaSubpasta({ incluir, referencias, contexto }: { incluir: (s: SubpastaDaSaida) => void; referencias: readonly string[]; contexto: ContextoDosTokens }) {
  const [texto, setTexto] = useState('');
  const comEnter = useRef(false);
  return (
    <span
      className="cdc-subpasta-nova"
      onKeyDownCapture={(e) => {
        // o Enter com a lista aberta escolhe a sugestão; só o Enter com ela fechada inclui
        comEnter.current = e.key === 'Enter' && (e.target as HTMLElement).getAttribute('aria-expanded') !== 'true';
      }}
    >
      <CampoDeCaminho
        rotulo="A subpasta nova"
        valor={texto}
        mudar={setTexto}
        referencias={referencias}
        contexto={contexto}
        gravar={() => {
          if (!comEnter.current) return;
          comEnter.current = false;
          const s = subpastaDoTexto(texto);
          if (!s) return;
          incluir(s);
          setTexto('');
        }}
      />
      {!texto && (
        <span className="cdc-subpasta-dica" aria-hidden="true">
          /NOME DA PASTA e Enter · ou o caminho inteiro, para uma saída solta
        </span>
      )}
    </span>
  );
}

/** As subpastas da saída como o card mostra (#249): cada uma com o caminho inteiro (a base + a subpasta) e o copiar; com
    `tirar` (#254), o "tirar" no canto, ao lado do copiar. */
export function SubpastasDaSaida({ subpastas, novo = false, ordem = 2, tirar }: { subpastas: readonly SubpastaDoCard[]; novo?: boolean; ordem?: number; tirar?: (i: number) => void }) {
  if (!subpastas.length) return null;
  return (
    <div className="cdc-subpastas" aria-label="Subpastas da saída">
      {subpastas.map((s, i) => (
        <CaminhoEmPartes key={`${i}-${s.rotulo}`} tipo="saida" sub rotulo={s.solta ? `${s.rotulo} · solta` : s.rotulo} partes={s.caminho.partes} texto={s.caminho.texto} sistema={s.caminho.sistema} ordem={ordem + i} novo={novo} tirar={tirar ? () => tirar(i) : undefined} />
      ))}
    </div>
  );
}

/** As subpastas com o campo da nova (#254): o card (o ajuste) e a ficha da atração (o padrão) usam o mesmo. */
export function SubpastasEditaveis({ subpastas, mostradas, gravar, referencias, contexto, novo = false, ordem = 2 }: { subpastas: readonly SubpastaDaSaida[]; mostradas: readonly SubpastaDoCard[]; gravar?: (l: SubpastaDaSaida[]) => void; referencias: readonly string[]; contexto: ContextoDosTokens; novo?: boolean; ordem?: number }) {
  return (
    <>
      <SubpastasDaSaida subpastas={mostradas} novo={novo} ordem={ordem} tirar={gravar ? (i) => gravar(subpastas.filter((_, k) => k !== i)) : undefined} />
      {gravar && <CampoDaSubpasta incluir={(s) => gravar([...subpastas, s])} referencias={referencias} contexto={contexto} />}
    </>
  );
}

/**
 * Os caminhos do card aberto universal (#233), no sistema de quem vê: as bases da edição (a regra do #220, sem o
 * código das versões), a saída da arte (em destaque), as subpastas da saída (#249) e o projeto (o `.aep`; sem
 * `projeto`, para o editor, que não tem acesso à pasta). Só o rótulo, o caminho e o copiar (#241: sem o texto de
 * ajuda). A saída e o projeto vêm das pastas da atração no cadastro; sem atração, o pedaço que falta aparece
 * tracejado; com a atração ligada e sem a pasta no cadastro, o aviso "a atração não tem pasta de saída · completar na
 * Configuração". O caminho longo quebra nos separadores, dentro do cartão. Com `novo` (a atração acabou de ser
 * ligada), as partes entram uma depois da outra.
 * Com `ajuste` (#249), o que foi ajustado à mão neste card vale sobre o da atração e leva a marca "ajustado à mão";
 * com `mudar` (quem mexe na Produção), cada caminho tem o "editar" e o "voltar ao da atração", e as subpastas, o editor.
 */
export function CaminhosDoCard({ praca, atracao, categoria, claquete, pastas, raizes, novo = false, projeto = true, ajuste = null, mudar, referencias = [] }: { praca: string; atracao: string; categoria?: string; claquete: string; pastas: PastasDaAtracao | null; raizes: PastasDaAtracao; novo?: boolean; projeto?: boolean; ajuste?: AjusteDosCaminhos | null; mudar?: (qual: QualCaminho, valor: string | SubpastaDaSaida[] | null) => void; referencias?: readonly string[] }) {
  const sistema = SISTEMA_DE_QUEM_VE;
  const tipo = categoria ?? categoriaDaAtracao(atracao);
  const contexto: ContextoDosTokens = { atracao, tipo, praca, claquete };
  const daAtracao = atracao ? pastas : null;
  const c = caminhosDoCard({ claquete, pastas: daAtracao, raizes, sistema, contexto: { atracao, tipo, praca }, ajuste });
  const ajustado = (q: QualCaminho) => c.ajustados.includes(q);
  const editar = (q: Exclude<QualCaminho, 'subpastas'>, padrao: string): EditarOCaminho | undefined => (mudar ? { valor: ajuste?.[q] ?? padrao, gravar: (v) => mudar(q, v), referencias, contexto } : undefined);
  const voltar = (q: QualCaminho) => (mudar && ajustado(q) ? () => mudar(q, null) : undefined);
  const subpastas = ajuste?.subpastas ?? daAtracao?.subpastas ?? [];
  return (
    <div className="caminhos-do-card" aria-label="Caminhos">
      <CaminhoEmPartes tipo="base" rotulo={`Bases · ${pastaDaEdicao(praca)}`} partes={c.bases.partes} texto={c.bases.texto} sistema={c.bases.sistema} ordem={0} novo={novo} editar={editar('bases', REGRA_DAS_BASES)} ajustado={ajustado('bases')} voltar={voltar('bases')} />
      <CaminhoEmPartes tipo="saida" rotulo="Saída da arte" partes={c.saida.partes} texto={c.saida.texto} sistema={c.saida.sistema} ordem={1} novo={novo} semPasta={atracao && !daAtracao?.saida && !ajustado('saida') ? 'pasta de saída' : undefined} editar={editar('saida', daAtracao?.saida ?? '')} ajustado={ajustado('saida')} voltar={voltar('saida')} />
      {(c.subpastas.length > 0 || mudar || ajustado('subpastas')) && (
        <div className="cdc-subpastas-bloco">
          {(mudar || ajustado('subpastas')) && (
            <div className="cdc-subpastas-cabeca">
              <span className="cda-rotulo">Subpastas da saída</span>
              {ajustado('subpastas') && <MarcaDoAjuste voltar={voltar('subpastas')} />}
            </div>
          )}
          <SubpastasEditaveis subpastas={subpastas} mostradas={c.subpastas} gravar={mudar ? (l) => mudar('subpastas', l) : undefined} referencias={referenciasSobABase(c.saida.texto, referencias)} contexto={contexto} novo={novo} />
        </div>
      )}
      {projeto && <CaminhoEmPartes tipo="projeto" rotulo="Projeto" partes={c.projeto.partes} texto={c.projeto.texto} sistema={c.projeto.sistema} ordem={2 + c.subpastas.length} novo={novo} semPasta={atracao && !daAtracao?.projeto && !ajustado('projeto') ? 'pasta de projeto' : undefined} editar={editar('projeto', daAtracao?.projeto ?? '')} ajustado={ajustado('projeto')} voltar={voltar('projeto')} />}
    </div>
  );
}
