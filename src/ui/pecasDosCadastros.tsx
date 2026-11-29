import { useEffect, useRef, useState } from 'react';
import { acentuar } from '../modelo/acento';
import { zerarAcervo, type AcervoDaAtracao, type AtracaoCadastro, type KeyCadastro, type KeySemCadastro } from '../dados/armazenamento';
import { semAcento } from '../modelo/vocabularios';
import { semPracaNoComeco, semPracaNoFim } from '../modelo/pracas';
import { Icone } from './icones';
import { plural } from './util';
import { linhaDoTotal } from './regrasDaComemoracao';

/* As peças dos cadastros das atrações (#220: vieram da tela Cadastros, que saiu): a key como a pauta escreve, o nome
   da atração pela claquete, a busca de ligar (MenuLigar), a linha do Sem cadastro, as keys (o chip, o "+ key"), o
   acervo e o novo pacote. A página Atrações da Configuração e o "Ligar a…" da fila usam as mesmas. */

export const comoKey = (s: string) =>
  semAcento(s)
    .toUpperCase()
    .replace(/&/g, 'E')
    .replace(/[^A-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const MINUSCULAS = new Set(['da', 'de', 'do', 'das', 'dos', 'na', 'no', 'nas', 'nos', 'e', 'a', 'o', 'em', 'com']);
/** Claquete que veio do nome do arquivo está toda em maiúsculas: o nome da atração sai em caixa de título. */
const caixaDeTitulo = (s: string) =>
  s === s.toUpperCase()
    ? s.toLowerCase().replace(/\p{L}+/gu, (p, i: number) => (i > 0 && MINUSCULAS.has(p) ? p : p[0].toUpperCase() + p.slice(1)))
    : s;

/** "Festa na Praça 19/11 Rede" → "Festa na Praça": o que vem antes da data. */
export const atracaoDaClaquete = (claquete: string) =>
  caixaDeTitulo(
    semPracaNoFim(semPracaNoComeco(claquete.trimStart()).split(/\s*\(|\s+\d{1,2}\s*\/\s*\d{1,2}|\s+\d{1,2}[_ ]\d{1,2}\b/)[0]).trim(),
  );

/** A atração sugerida pela claquete (#266), para ligar com um clique no card: a que tem o nome da claquete (o que vem
    antes da data) ou, sem ela, a mais longa que começa a claquete (palavra inteira), sem caixa nem acento; '' sem
    nenhuma parecida. */
export function atracaoSugerida(claquete: string, atracoes: readonly string[]): string {
  const chave = (s: string) => semAcento(s).toLowerCase().replace(/\s+/g, ' ').trim();
  const nome = chave(atracaoDaClaquete(claquete));
  if (!nome) return '';
  const igual = atracoes.find((a) => chave(a) === nome);
  if (igual) return igual;
  const comeco = atracoes.filter((a) => chave(a) && `${nome} `.startsWith(`${chave(a)} `));
  return comeco.sort((x, y) => chave(y).length - chave(x).length)[0] ?? '';
}

/** A atração nova que o "+ Nova atração" do balão manda para os cadastros: o nome inicial e a key a ligar. */
export interface AtracaoNova {
  nome: string;
  key: string;
}

/** "+ Nova atração" no "Ligar a…": o nome que a atração nova já traz. Com texto na busca, o texto; com a busca
    vazia, a key como aparece na claquete (uma claquete que dá a mesma key, com acento) ou em caixa de título, com
    os acentos que dá para pôr (a grafia das claquetes e das atrações cadastradas, ou o dicionário: acentuar). */
export function nomeDaAtracaoNova(busca: string, key: string, claquetes: string[] = [], cadastradas: string[] = []) {
  if (busca.trim()) return busca.trim();
  const k = comoKey(key);
  const daClaquete = claquetes.map(atracaoDaClaquete).find((n) => n && comoKey(n) === k);
  return acentuar(daClaquete ?? caixaDeTitulo(k), [...claquetes, ...cadastradas]);
}

/** Sem cadastro: a linha que a folha de rascunho cobre, a da primeira key da lista que está no rascunho (-1: nenhuma,
    e a folha entra no alto da lista). */
export function linhaDoRascunho(keysDaLista: string[], keysDoRascunho: string[]) {
  const doRascunho = new Set(keysDoRascunho.map(comoKey));
  return keysDaLista.findIndex((k) => doRascunho.has(comoKey(k)));
}

/** Prévia do caminho: as fórmulas do Teable com os campos trocados pelo que está digitado. */
export function previaDoCaminho(formula: string, valores: Record<string, string>) {
  if (!formula) return '';
  return formula
    .split('&')
    .map((p) => p.trim())
    .map((p) => {
      const aspas = /^"(.*)"$/s.exec(p);
      if (aspas) return aspas[1].replace(/\\\\/g, '\\');
      const campo = /^\{(.+)\}$/.exec(p);
      if (campo) return valores[campo[1]] || '…';
      return '…';
    })
    .join('');
}

/**
 * A busca para ligar um nome de uma lista (a atração do cadastro; #178, a campanha do card aberto): o campo, o "+ Nova"
 * preso embaixo dele e a lista filtrada sem caixa e acento, pelas setas e pelo Enter.
 * @param dica o que o campo pede (padrão: "Buscar atração"); rotuloDaNova, o botão de criar (padrão: "+ Nova atração")
 */
export function MenuLigar({ atracoes, ligar, nova, fechar, dentro = false, dica = 'Buscar atração', rotuloDaNova = '+ Nova atração' }: { atracoes: string[]; ligar: (nome: string) => void; nova?: (busca: string) => void; fechar: () => void; dentro?: boolean; dica?: string; rotuloDaNova?: string }) {
  const [busca, setBusca] = useState('');
  const [marcado, setMarcado] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);
  const t = semAcento(busca.trim());
  const achadas = atracoes.filter((a) => !t || semAcento(a).includes(t));
  // -1 é o "+ Nova atração", preso embaixo da busca; sem nenhuma achada, ele já vem marcado
  const NOVA = -1;
  useEffect(() => {
    if (dentro) return; // dentro de um balão, quem fecha com o clique fora é o balão
    const fora = (e: MouseEvent) => !caixa.current?.contains(e.target as Node) && fechar();
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [fechar, dentro]);
  useEffect(() => setMarcado(achadas.length || !nova ? 0 : NOVA), [busca]); // eslint-disable-line react-hooks/exhaustive-deps
  const lista = useRef<HTMLUListElement>(null);
  useEffect(() => {
    lista.current?.querySelector('.marcado')?.scrollIntoView({ block: 'nearest' });
  }, [marcado]);
  const escolher = (k: number) => (k >= 0 && k < achadas.length ? ligar(achadas[k]) : nova?.(busca));
  return (
    <div className="escolha-nome-menu menu-ligar" ref={caixa}>
      <input
        autoFocus
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder={dica}
        aria-label={dica}
        onKeyDown={(e) => {
          if (e.key === 'Escape') fechar();
          else if (e.key === 'ArrowDown') (e.preventDefault(), setMarcado((m) => Math.min(achadas.length - 1, m + 1)));
          else if (e.key === 'ArrowUp') (e.preventDefault(), setMarcado((m) => Math.max(nova ? NOVA : 0, m - 1)));
          else if (e.key === 'Enter') (e.preventDefault(), escolher(marcado));
        }}
      />
      {nova && (
        <button type="button" className={`nova-ligar ${marcado === NOVA ? 'marcado' : ''}`} onMouseEnter={() => setMarcado(NOVA)} onMouseDown={(e) => e.preventDefault()} onClick={() => nova(busca)}>
          {rotuloDaNova}
        </button>
      )}
      <ul role="listbox" ref={lista}>
        {achadas.map((a, k) => (
          <li key={a} role="option" aria-selected={k === marcado} className={k === marcado ? 'marcado' : ''} onMouseEnter={() => setMarcado(k)} onMouseDown={(e) => e.preventDefault()} onClick={() => escolher(k)}>
            {a}
          </li>
        ))}
        {!achadas.length && <li className="vazio-ligar">Nenhuma com “{busca}”</li>}
      </ul>
    </div>
  );
}

/** "As 142 claquetes dos últimos 90 dias têm atração.", com o número em destaque. */
export function LinhaDoTotal({ total }: { total: number }) {
  const l = linhaDoTotal(total);
  return (
    <>
      {l.antes}
      <b>{l.numero}</b>
      {l.depois}
    </>
  );
}

/** Hoje, curto, como na claquete ("25/11"). */
export const hojeCurto = () => {
  const d = new Date();
  return `${d.getDate()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** Uma key sem atração (#232): a key e "N roteiros" (um clique abre o card no contexto, com onde ela aparece), as
    claquetes de exemplo, a atração parecida, o "Ligar…" (o mesmo card) e o ignorar. */
export function LinhaSemCadastro({ k, abrir, ligar, ignorar }: { k: KeySemCadastro; abrir: (origem: HTMLElement) => void; ligar: (nome: string) => void; ignorar: () => void }) {
  return (
    <div className="item-cad sem-cad" data-key={k.key}>
      <div className="nome">
        <button type="button" className="key grande abrir-key" title={`Onde ${k.key} aparece, e ligar`} onClick={(e) => abrir(e.currentTarget)}>
          {k.key}
        </button>
        <span className="qtd">{plural(k.roteiros, 'roteiro', 'roteiros')}</span>
      </div>
      <div className="lado-cad">
        {k.sugestao && (
          <button type="button" className="ligar-sug" title={`Pôr a key ${k.key} em ${k.sugestao}`} onClick={() => ligar(k.sugestao)}>
            {k.sugestao}?
          </button>
        )}
        <button type="button" className="botao ligar-key" aria-label={`Ligar ${k.key} a uma atração`} onClick={(e) => abrir(e.currentTarget)}>
          Ligar…
        </button>
      </div>
      <div className="exemplos">{k.exemplos.map((e) => <span key={e}>{e}</span>)}</div>
      <button type="button" className="ignorar-key" title="Ignorar: não é atração" aria-label={`Ignorar ${k.key}`} onClick={ignorar}>
        <Icone nome="fechar" tam={11} traco={2.4} />
      </button>
    </div>
  );
}

export function Chips({ itens, mudar, rotulo, placeholder }: { itens: string[]; mudar: (k: string[]) => void; rotulo: string; placeholder: string }) {
  const [texto, setTexto] = useState('');
  const confirmar = () => {
    const k = comoKey(texto);
    if (k && !itens.includes(k)) mudar([...itens, k]);
    setTexto('');
  };
  return (
    <div className="entrada-cad chips" onClick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.focus()}>
      {itens.map((k) => (
        <span key={k} className="key">
          {k}
          <button type="button" aria-label={`Tirar ${k}`} onClick={() => mudar(itens.filter((x) => x !== k))}>
            <Icone nome="fechar" tam={10} traco={2.6} />
          </button>
        </span>
      ))}
      <input
        aria-label={rotulo}
        value={texto}
        placeholder={itens.length ? '' : placeholder}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            confirmar();
          } else if (e.key === 'Backspace' && !texto && itens.length) mudar(itens.slice(0, -1));
        }}
        onBlur={confirmar}
      />
    </div>
  );
}

/** "+ key" que vira um campo ali mesmo, na linha. */
export function NovaKey({ salvar }: { salvar: (k: string) => Promise<boolean> }) {
  const [aberta, setAberta] = useState(false);
  const [texto, setTexto] = useState('');
  const [salvando, setSalvando] = useState(false);
  const enviando = useRef(false);
  if (!aberta)
    return (
      <button type="button" className="key nova" onClick={() => setAberta(true)}>
        <Icone nome="mais" tam={11} traco={2.4} /> key
      </button>
    );
  const enviar = async () => {
    if (enviando.current) return;
    const k = comoKey(texto);
    if (!k) return setAberta(false);
    enviando.current = true;
    setSalvando(true);
    if (await salvar(k)) {
      setTexto('');
      setAberta(false);
    }
    setSalvando(false);
    enviando.current = false;
  };
  return (
    <input
      className="key editando"
      autoFocus
      disabled={salvando}
      value={texto}
      aria-label="Key nova"
      placeholder="NOVA KEY"
      onChange={(e) => setTexto(e.target.value.toUpperCase())}
      onKeyDown={(e) => {
        if (e.key === 'Enter') void enviar();
        if (e.key === 'Escape') setAberta(false);
      }}
      onBlur={() => (texto.trim() ? void enviar() : setAberta(false))}
      size={Math.max(8, texto.length + 1)}
    />
  );
}

export function ChipKey({ k, recem, remover }: { k: KeyCadastro; recem: boolean; remover?: () => void }) {
  return (
    <span className={`key ${recem ? 'recem' : ''}`}>
      {k.key}
      {remover && (
        <button type="button" className="tirar-key" aria-label={`Remover a key ${k.key}`} title="Remover a key" onClick={remover}>
          <Icone nome="fechar" tam={10} traco={2.6} />
        </button>
      )}
    </span>
  );
}

/** Lixeira: some na hora e a caixinha preta embaixo oferece desfazer (só administradores). */
export function Remover({ pode, nome, remover }: { pode: boolean; nome: string; remover: () => void }) {
  if (!pode)
    return (
      <span className="lixo-cad travado" title="Só administradores removem">
        <Icone nome="lixo" />
      </span>
    );
  return (
    <button type="button" className="lixo-cad" aria-label={`Remover ${nome}`} title="Remover (o nome continua no Trello, nos cards antigos)" onClick={remover}>
      <Icone nome="lixo" />
    </button>
  );
}

/** Pacote gráfico novo: as artes da atração no acervo deixam de valer (só administradores). */
export function NovoPacote({ nome, avisar, depois }: { nome: string; avisar: (t: string) => void; depois: () => void }) {
  const [conferindo, setConferindo] = useState(false);
  const [indo, setIndo] = useState(false);
  if (conferindo)
    return (
      <span className="remover-conferir">
        Pacote gráfico novo? As artes de {nome} deixam de valer.
        <button type="button" className="botao-texto" onClick={() => setConferindo(false)}>Não</button>
        <button
          type="button"
          className="botao-texto perigo"
          disabled={indo}
          onClick={async () => {
            setIndo(true);
            try {
              const r = await zerarAcervo(nome);
              avisar(r.zeradas ? `${nome}: ${plural(r.zeradas, 'arte deixou', 'artes deixaram')} de valer. As próximas entram como novas.` : `${nome} não tinha artes no acervo.`);
              depois();
            } catch (e) {
              avisar(e instanceof Error ? e.message : 'Não consegui trocar o pacote.');
            }
            setIndo(false);
            setConferindo(false);
          }}
        >
          Trocar
        </button>
      </span>
    );
  return (
    <button type="button" className="botao-texto pacote-cad" title="Pacote gráfico novo: as artes da atração no acervo deixam de valer" onClick={() => setConferindo(true)}>
      novo pacote
    </button>
  );
}

/** O acervo da atração, como aparece na tela (próprio é o padrão). */
export const ACERVOS: { valor: AcervoDaAtracao; rotulo: string; dica: string }[] = [
  { valor: 'proprio', rotulo: 'próprio', dica: 'As artes prontas são da atração.' },
  { valor: 'filme', rotulo: 'do filme', dica: 'Sessão de filme: as artes prontas são do filme do dia.' },
  { valor: 'sem', rotulo: 'sem acervo', dica: 'Sem acervo: nenhuma arte fica guardada.' },
];
export const rotuloDoAcervo = (a: AcervoDaAtracao) => ACERVOS.find((x) => x.valor === a)?.rotulo ?? 'próprio';

/** A escolha do acervo: as três opções, uma sempre marcada. */
export function EscolhaDoAcervo({ valor, mudar, desligado = false }: { valor: AcervoDaAtracao; mudar: (a: AcervoDaAtracao) => void; desligado?: boolean }) {
  return (
    <div className="cats" role="radiogroup" aria-label="Acervo">
      {ACERVOS.map((a) => (
        <button key={a.valor} type="button" role="radio" aria-checked={valor === a.valor} title={a.dica} disabled={desligado} onClick={() => mudar(a.valor)}>
          {a.rotulo}
        </button>
      ))}
    </div>
  );
}

/** O acervo de uma atração da lista: a marca (do filme, sem acervo; o próprio só aparece ao passar o mouse), que abre
    as três opções para trocar. */
export function AcervoNaLista({ atracao, trocar }: { atracao: AtracaoCadastro; trocar: (a: AcervoDaAtracao) => Promise<void> }) {
  const [aberto, setAberto] = useState(false);
  const [indo, setIndo] = useState(false);
  if (aberto)
    return (
      <span className="acervo-trocar" onKeyDown={(e) => e.key === 'Escape' && setAberto(false)}>
        <EscolhaDoAcervo
          valor={atracao.acervo}
          desligado={indo}
          mudar={async (a) => {
            if (a !== atracao.acervo) {
              setIndo(true);
              await trocar(a);
              setIndo(false);
            }
            setAberto(false);
          }}
        />
      </span>
    );
  return (
    <button type="button" className={`acervo-cad ${atracao.acervo}`} title="O acervo da atração: clique para trocar" onClick={() => setAberto(true)}>
      {atracao.acervo === 'proprio' ? 'acervo próprio' : rotuloDoAcervo(atracao.acervo)}
    </button>
  );
}
