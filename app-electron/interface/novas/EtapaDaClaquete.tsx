/* Peça nova do protótipo: a etapa da claquete, o começo de tudo (Jean, 19/12: "A linha livre deveria ser sua própria
   etapa no começo do tudo… tipo, pode sair digitando ou preencher esse formulário aqui em baixo (a claquete preta,
   quase como no mobile)"). Vem da linha livre do protótipo da #460 ("30 seg fantástico A12 chamada da interpol").
   Em cima, a linha: quem escreve sai digitando do jeito que vier, e o que ela reconhece (duração, classificação, praça,
   atração ou key, redator, data, a claquete inteira) fica marcado na própria linha e preenche a claquete na hora; o
   resto vira o complemento do título. Embaixo, a claquete preta do app, a mesma da folha: mexer nela ajusta a palavra
   reconhecida na linha. No app de mesa, as atrações vêm do servidor (/api/vocabulario, `../vocabulario`); o redator é
   quem entrou (o servidor põe o nome do cadastro), por isso a claquete daqui só o mostra. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as TeclaNoCampo } from 'react';
import { Claquete } from '../../../src/ui/pecas';
import { pecaNova } from '../base/pecaNova';
import { ATRACOES, REDATORES } from '../vocabulario';
import './dockDoEditor.css';

export interface ClaqueteNova {
  titulo: string;
  programa: string;
  redator: string;
  praca: string;
  selo: string;
  duracaoAlvoSeg: number | null;
}
type Campo = 'claquete' | 'duracao' | 'selo' | 'data' | 'praca' | 'atracao' | 'redator';
interface Achado {
  campo: Campo;
  de: number;
  ate: number;
  valor: string;
  /** o mesmo campo escrito de novo mais adiante: vale o último, este fica riscado */
  trocado?: boolean;
}

const NOME_DO_CAMPO: Record<Campo, string> = { claquete: 'Claquete', duracao: 'Duração', selo: 'Classificação', data: 'Data', praca: 'Praça', atracao: 'Atração', redator: 'Redator' };
const SELO_VERIF = 'Verifique a classificação indicativa';
const PRACAS = [
  { sigla: 'RJ', nomes: ['rj', 'rio'] },
  { sigla: 'SP', nomes: ['sp', 'sao paulo'] },
  { sigla: 'G5', nomes: ['g5', 'rede'] },
];

const sem = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const comoDuracao = (s: number) => (s < 60 ? `${s}''` : `${Math.floor(s / 60)}'${s % 60 ? `${String(s % 60).padStart(2, '0')}''` : ''}`);
const seloCurto = (selo: string) => (selo === SELO_VERIF ? 'verif' : selo === 'Sem selo' ? 'sem selo' : selo);

/* ---------- a leitura da linha ---------- */

const DURACOES: [RegExp, (m: RegExpMatchArray) => number][] = [
  [/(?<![\p{L}\d])(\d{1,2})\s*min(?:utos?)?\.?\s*e\s*meio(?![\p{L}])/iu, (m) => +m[1] * 60 + 30],
  [/(?<![\p{L}])meio\s*min(?:uto)?(?![\p{L}])/iu, () => 30],
  [/(?<![\p{L}\d])(\d{1,2})\s*(?:min(?:utos?)?\.?|m|'|’)\s*(?:e\s*)?(\d{1,2})\s*(?:s|seg(?:undos?)?|''|"|”)?(?![\p{L}\d'’"”])/iu, (m) => +m[1] * 60 + +m[2]],
  [/(?<![\p{L}\d])(\d{1,3})\s*(?:s|seg(?:s|undos?)?|sec|''|"|”|’’)(?![\p{L}\d])/iu, (m) => +m[1]],
  [/(?<![\p{L}\d])(\d{1,2})\s*min(?:utos?)?\.?(?![\p{L}])/iu, (m) => +m[1] * 60],
  [/(?<![\p{L}\d'’])(\d)\s*(?:'|’)(?!['’\d])/u, (m) => +m[1] * 60],
];
const RE_SELO = /(?<![\p{L}\d])(?:a\s?(10|12|14|16|18)|(livre)|(sem\s+selo)|(verif\p{L}*))(?![\p{L}\d])/iu;
const RE_DATA = /(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])|(?<![\p{L}])(hoje|amanh[aã])(?![\p{L}])/iu;
const RE_CLAQUETE = /(?<![\p{L}\d])[\p{L}\d]{2,}(?:\s[\p{L}\d]+)?\([^()]*\)(?:\s?\d{1,2}\/\d{1,2})?/u;

const hojeMais = (dias: number) => {
  const d = new Date(Date.now() + dias * 86_400_000);
  return `${d.getDate()}/${d.getMonth() + 1}`;
};

/** As palavras que sobram (com a posição), em ordem. */
function palavrasLivres(texto: string, usados: Achado[]) {
  const livre = (de: number, ate: number) => !usados.some((u) => de < u.ate && ate > u.de);
  return [...texto.matchAll(/\S+/g)].map((m) => ({ t: m[0], de: m.index!, ate: m.index! + m[0].length })).filter((p) => livre(p.de, p.ate));
}

/** Os nomes (atração ou redator) que o pedaço digitado pode ser: o igual, a key igual, ou o começo do nome. */
function candidatos(pedaco: string, campo: 'atracao' | 'redator'): string[] {
  const t = sem(pedaco).trim();
  if (t.length < 3) return [];
  if (campo === 'atracao') {
    const pelaKey = ATRACOES.filter((a) => a.chaves.some((k) => sem(k) === t));
    if (pelaKey.length) return pelaKey.map((a) => a.nome);
    const igual = ATRACOES.filter((a) => sem(a.nome) === t);
    if (igual.length) return igual.map((a) => a.nome);
    return ATRACOES.filter((a) => sem(a.nome).startsWith(t) || sem(a.nome).split(/\s+/).some((w) => w.length > 3 && w.startsWith(t) && t.length >= 4)).map((a) => a.nome);
  }
  const igual = REDATORES.filter((r) => sem(r) === t);
  if (igual.length) return igual;
  return REDATORES.filter((r) => sem(r).startsWith(t) || (t.length >= 4 && sem(r).split(/\s+/).some((w) => w.startsWith(t))));
}

/** Lê a linha: o que cada pedaço reconhecido é, e o que sobra (o complemento). */
function lerALinha(texto: string): { achados: Achado[]; complemento: string } {
  const achados: Achado[] = [];
  const livre = (de: number, ate: number) => !achados.some((u) => de < u.ate && ate > u.de);
  // o campo escrito mais de uma vez: vale o último (quem corrige escreve de novo), os outros ficam riscados
  const porRegex = (re: RegExp, campo: Campo, valor: (m: RegExpMatchArray) => string | null) => {
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    const deste: Achado[] = [];
    for (const m of texto.matchAll(g)) {
      const de = m.index!, ate = de + m[0].length;
      const v = valor(m);
      if (v !== null && livre(de, ate) && !deste.some((d) => de < d.ate && ate > d.de)) deste.push({ campo, de, ate, valor: v });
    }
    deste.forEach((d, k) => achados.push(k < deste.length - 1 ? { ...d, trocado: true } : d));
  };
  porRegex(RE_CLAQUETE, 'claquete', (m) => m[0].toUpperCase().replace(/\s+(?=\d)/, ''));
  for (const [re, seg] of DURACOES) {
    porRegex(re, 'duracao', (m) => {
      const s = seg(m);
      return s > 0 && s <= 600 ? String(s) : null;
    });
  }
  porRegex(RE_SELO, 'selo', (m) => (m[1] ? `A${m[1]}` : m[2] ? 'Livre' : m[3] ? 'Sem selo' : SELO_VERIF));
  porRegex(RE_DATA, 'data', (m) => (m[1] ? `${+m[1]}/${+m[2]}` : /hoje/i.test(m[3]) ? hojeMais(0) : hojeMais(1)));
  // a praça: a sigla ou o nome, palavra inteira
  const pracas = palavrasLivres(texto, achados).flatMap((p) => {
    const pr = PRACAS.find((x) => x.nomes.includes(sem(p.t)));
    return pr ? [{ campo: 'praca' as const, de: p.de, ate: p.ate, valor: pr.sigla }] : [];
  });
  pracas.forEach((d, k) => achados.push(k < pracas.length - 1 ? { ...d, trocado: true } : d));
  // a atração e o redator: de três palavras seguidas até uma, o nome que só um bate
  for (const campo of ['atracao', 'redator'] as const) {
    if (campo === 'atracao' && achados.some((a) => a.campo === 'claquete')) continue;
    const ps = palavrasLivres(texto, achados);
    let feito = false;
    for (let n = 3; n >= 1 && !feito; n--)
      for (let i = 0; i + n <= ps.length && !feito; i++) {
        const grupo = ps.slice(i, i + n);
        // as palavras precisam estar juntas na linha
        if (grupo.some((g, k) => k && texto.slice(grupo[k - 1].ate, g.de).trim())) continue;
        const pedaco = texto.slice(grupo[0].de, grupo[n - 1].ate);
        const c = candidatos(pedaco, campo);
        if (c.length === 1) {
          achados.push({ campo, de: grupo[0].de, ate: grupo[n - 1].ate, valor: c[0] });
          feito = true;
        }
      }
  }
  achados.sort((a, b) => a.de - b.de);
  // das durações, vale a última escrita (as regras rodam uma a uma, então a ordem é a da linha)
  const duracoes = achados.filter((a) => a.campo === 'duracao' && !a.trocado);
  duracoes.slice(0, -1).forEach((a) => (a.trocado = true));
  const complemento = palavrasLivres(texto, achados)
    .map((p) => p.t)
    .join(' ')
    .replace(/^[\s,;·-]+|[\s,;·-]+$/g, '');
  return { achados, complemento };
}

/** A claquete que a linha monta: a inteira que se escreveu, ou KEY(COMPLEMENTO)D/M com a key da atração. */
function claqueteDaLinha(achados: Achado[], complemento: string, programa: string): string {
  const inteira = achados.find((a) => a.campo === 'claquete' && !a.trocado)?.valor;
  if (inteira) return inteira;
  const key = ATRACOES.find((a) => a.nome === programa)?.chaves[0]?.toUpperCase() ?? '';
  if (!key) return '';
  const data = achados.find((a) => a.campo === 'data' && !a.trocado)?.valor ?? '';
  const comp = complemento.trim().toUpperCase();
  return comp ? `${key}(${comp})${data}` : data ? `${key} ${data}` : key;
}

/* ---------- a cápsula que voa ---------- */

/** O campo da claquete que cada termo preenche, pelo rótulo (a atração também faz a claquete, com a key). */
const DESTINOS: Record<Campo, string[]> = { claquete: ['Claquete'], data: ['Claquete'], atracao: ['Atração', 'Claquete'], redator: ['Redator'], praca: ['Praça'], duracao: ['Duração'], selo: ['Classificação'] };
const campoDaClaquete = (rotulo: string) => [...document.querySelectorAll<HTMLElement>('.pr-etapa-claquete .campo-c')].find((c) => c.querySelector('small')?.textContent === rotulo);
const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** O campo acende ao receber. */
function acender(alvo: HTMLElement) {
  alvo.classList.remove('pr-campo-recebeu');
  void alvo.offsetWidth;
  alvo.classList.add('pr-campo-recebeu');
  setTimeout(() => alvo.classList.remove('pr-campo-recebeu'), 700);
}
/** A cópia da cápsula sai de cima do termo na linha e voa até o primeiro campo; no pouso, os campos acendem. */
function voar(marca: HTMLElement, alvos: HTMLElement[], pousar: () => void) {
  if (semMovimento()) return pousar();
  const de = marca.getBoundingClientRect();
  const valor = alvos[0].querySelector<HTMLElement>(':scope > :not(small)') ?? alvos[0];
  const para = valor.getBoundingClientRect();
  const capsula = document.createElement('span');
  capsula.className = 'pr-capsula-voando';
  capsula.dataset.campo = marca.dataset.campo ?? '';
  capsula.textContent = marca.textContent;
  capsula.style.left = `${de.left}px`;
  capsula.style.top = `${de.top}px`;
  capsula.style.height = `${de.height}px`;
  document.body.append(capsula);
  const dx = para.left - de.left;
  const dy = para.top + para.height / 2 - (de.top + de.height / 2);
  const voo = capsula.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.45 - 18}px) scale(0.85)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.62)`, opacity: 0 },
    ],
    { duration: 520, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' },
  );
  setTimeout(pousar, 380);
  voo.onfinish = () => capsula.remove();
  voo.oncancel = () => capsula.remove();
}

/* ---------- a etapa ---------- */

function Etapa({ seguir, exemplo, emAndamento, redator = '', seguindo = false }: { seguir: (c: ClaqueteNova) => void; exemplo?: () => void; /** o roteiro novo que já existe (o protótipo tem uma vaga só): o título dele e o abrir */ emAndamento?: { titulo: string; abrir: () => void }; /** quem entrou: o redator do roteiro novo */ redator?: string; /** o roteiro está sendo criado no servidor */ seguindo?: boolean }) {
  // começar outro roteiro apaga o em andamento: o Seguir pergunta antes (Jean, 19/12)
  const [confirmando, setConfirmando] = useState(false);
  const pedirSeguir = (c: ClaqueteNova) => (emAndamento && !confirmando ? setConfirmando(true) : seguir(c));
  const [linha, setLinha] = useState('');
  // o que se escolheu na claquete sem palavra na linha (a linha que ganha a palavra depois tira a escolha)
  // o redator começa como quem usa o app (a pílula do topo, Jean 19/12: "redator e user em cima precisam ser iguais")
  const [aMao, setAMao] = useState<Partial<ClaqueteNova>>(() => (redator ? { redator } : {}));
  const campo = useRef<HTMLInputElement>(null);
  const espelho = useRef<HTMLDivElement>(null);
  const [marcado, setMarcado] = useState(0);
  const [comFoco, setComFoco] = useState(true);
  const { achados, complemento } = useMemo(() => lerALinha(linha), [linha]);
  const valor = (c: Campo) => achados.find((a) => a.campo === c && !a.trocado)?.valor;
  const programa = valor('atracao') ?? (valor('claquete') ? ATRACOES.find((a) => a.chaves.some((k) => sem(valor('claquete')!).startsWith(sem(k) + '(') || sem(valor('claquete')!).startsWith(sem(k) + ' ')))?.nome : undefined) ?? aMao.programa ?? '';
  const claquete: ClaqueteNova = {
    titulo: aMao.titulo ?? claqueteDaLinha(achados, complemento, programa),
    programa,
    redator: valor('redator') ?? aMao.redator ?? '',
    praca: valor('praca') ?? aMao.praca ?? '',
    selo: valor('selo') ?? aMao.selo ?? '',
    duracaoAlvoSeg: valor('duracao') ? +valor('duracao')! : (aMao.duracaoAlvoSeg ?? null),
  };
  // a palavra nova na linha tira a escolha feita na claquete para o mesmo campo
  useEffect(() => {
    const doCampo: Partial<Record<Campo, keyof ClaqueteNova>> = { atracao: 'programa', redator: 'redator', praca: 'praca', selo: 'selo', duracao: 'duracaoAlvoSeg', claquete: 'titulo' };
    const tirar = achados.filter((a) => !a.trocado).map((a) => doCampo[a.campo]).filter((k): k is keyof ClaqueteNova => !!k && k in aMao);
    if (tirar.length) setAMao((m) => Object.fromEntries(Object.entries(m).filter(([k]) => !tirar.includes(k as keyof ClaqueteNova))));
  }, [achados, aMao]);
  useEffect(() => campo.current?.focus(), []);

  // o que a última palavra pode ser, enquanto se digita (a atração ou o redator que mais de um nome bate)
  const sugestoes = useMemo(() => {
    const m = /(\S+(?:\s+\S+){0,2})$/.exec(linha);
    if (!m || /\s$/.test(linha)) return [];
    const ultima = /\S+$/.exec(linha)![0];
    const jaAchada = achados.some((a) => a.ate === linha.length);
    const out: { campo: Campo; valor: string; de: number }[] = [];
    for (const c of ['atracao', 'redator'] as const) {
      if (jaAchada) break;
      for (const nome of candidatos(ultima, c).slice(0, 4)) out.push({ campo: c, valor: nome, de: linha.length - ultima.length });
    }
    if (!jaAchada && /^a1?$/i.test(ultima)) for (const s of ['A10', 'A12', 'A14', 'A16', 'A18']) out.push({ campo: 'selo', valor: s, de: linha.length - ultima.length });
    return out.slice(0, 6);
  }, [linha, achados]);
  useEffect(() => setMarcado(0), [sugestoes.length]);
  const aceitar = (i: number) => {
    const s = sugestoes[i];
    if (!s) return;
    setLinha(linha.slice(0, s.de) + s.valor + ' ');
    requestAnimationFrame(() => campo.current?.focus());
  };
  const tecla = (e: TeclaNoCampo<HTMLInputElement>) => {
    if (sugestoes.length && comFoco) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setMarcado((m) => (m + (e.key === 'ArrowDown' ? 1 : -1) + sugestoes.length) % sugestoes.length);
        return;
      }
      if (e.key === 'Tab' || e.key === 'Enter') {
        e.preventDefault();
        aceitar(marcado);
        return;
      }
    }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) pedirSeguir(claquete);
  };
  // a claquete ajusta a palavra da linha: troca o pedaço reconhecido pelo valor novo, ou guarda a escolha à parte
  const ajustar = (c: Campo, k: keyof ClaqueteNova, v: string | number | null, naLinha: string) => {
    const a = achados.find((x) => x.campo === c && !x.trocado);
    if (a && naLinha) setLinha(linha.slice(0, a.de) + naLinha + linha.slice(a.ate));
    else if (a && !naLinha) setLinha((linha.slice(0, a.de) + linha.slice(a.ate)).replace(/\s{2,}/g, ' ').trim());
    else setAMao((m) => ({ ...m, [k]: v }));
  };
  const rolar = () => {
    if (espelho.current && campo.current) espelho.current.scrollLeft = campo.current.scrollLeft;
  };
  useEffect(rolar);

  // a cápsula que voa (Jean, 19/12: "as palavras e termos reconhecidos precisam encapsuladas e animadas até o campo que
  // elas preenchem"): cada termo lido, quando a palavra acaba (o espaço depois, ou a linha parada), sai da linha e voa
  // até o campo da claquete, que acende ao receber. Cada termo voa uma vez; trocado e lido de novo, voa outra vez
  const [parada, setParada] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setParada(linha), 600);
    return () => clearTimeout(t);
  }, [linha]);
  const voaram = useRef(new Set<string>());
  const pousando = useRef(new Set<string>());
  // o campo só mostra o valor quando a cápsula pousa: até lá (o termo lido e ainda não voado, ou voando), fica esperando
  useLayoutEffect(() => {
    const esperando = new Set(achados.filter((a) => !a.trocado && (!voaram.current.has(`${a.campo}:${a.valor}`) || pousando.current.has(`${a.campo}:${a.valor}`))).flatMap((a) => DESTINOS[a.campo]));
    for (const rotulo of Object.values(DESTINOS).flat()) campoDaClaquete(rotulo)?.classList.toggle('pr-campo-esperando', esperando.has(rotulo));
  });
  useEffect(() => {
    const prontos = achados.filter((a) => !a.trocado && (a.ate < linha.length || parada === linha));
    const agora = new Set(prontos.map((a) => `${a.campo}:${a.valor}`));
    for (const k of [...voaram.current]) if (!agora.has(k)) voaram.current.delete(k);
    const novos = prontos.filter((a) => !voaram.current.has(`${a.campo}:${a.valor}`));
    novos.forEach((a, k) => {
      const chave = `${a.campo}:${a.valor}`;
      voaram.current.add(chave);
      pousando.current.add(chave);
      const marca = espelho.current?.querySelector<HTMLElement>(`mark[data-de="${a.de}"]`);
      const alvos = DESTINOS[a.campo].map((rotulo) => campoDaClaquete(rotulo)).filter((x): x is HTMLElement => !!x);
      const pousar = () => {
        pousando.current.delete(chave);
        for (const alvo of alvos) alvo.classList.remove('pr-campo-esperando');
        alvos.forEach(acender);
      };
      if (marca && alvos[0]) setTimeout(() => voar(marca, alvos, pousar), k * 90);
      else pousar();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [achados, parada]);

  // o espelho: o mesmo texto, transparente, com o fundo de cada pedaço reconhecido
  const pedacos: React.ReactNode[] = [];
  let i = 0;
  for (const a of achados) {
    if (a.de > i) pedacos.push(linha.slice(i, a.de));
    pedacos.push(
      <mark key={a.de} className="pr-linha-achado" data-campo={a.campo} data-de={a.de} data-trocado={a.trocado || undefined}>
        {linha.slice(a.de, a.ate)}
      </mark>,
    );
    i = a.ate;
  }
  pedacos.push(linha.slice(i));

  const dados = { claquete: claquete.titulo, redator: claquete.redator, dataExibicao: '', programa: claquete.programa, praca: claquete.praca, selo: claquete.selo, duracaoAlvoSeg: claquete.duracaoAlvoSeg };
  return (
    <div className="pr-etapa">
      {/* a explicação fica na Dica da linha vazia; o que a linha leu, a cápsula mostra voando até o campo (Jean, 19/12) */}
      <div className="pr-linha-livre" title={linha ? undefined : 'Escreva do jeito que vier: a duração, a classificação, a praça, a atração ou a key, o redator e a data preenchem a claquete; o resto vira o complemento do título'}>
        <div ref={espelho} className="pr-linha-espelho" aria-hidden="true">
          {pedacos}
          {'\u200b'}
        </div>
        <input
          ref={campo}
          className="pr-linha-campo"
          value={linha}
          onChange={(e) => setLinha(e.target.value)}
          onKeyDown={tecla}
          onScroll={rolar}
          onFocus={() => setComFoco(true)}
          onBlur={() => setTimeout(() => setComFoco(false), 150)}
          placeholder="45s fant A12 RJ… escreva do jeito que vier"
          aria-label="A linha livre da claquete"
          role="combobox"
          aria-expanded={sugestoes.length > 0 && comFoco}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
        />
        {sugestoes.length > 0 && comFoco && (
          <ul className="pr-linha-sugestoes" role="listbox" aria-label="O que a última palavra pode ser">
            {sugestoes.map((s, k) => (
              <li key={s.campo + s.valor} role="option" aria-selected={k === marcado} className="pr-linha-sugestao" onMouseDown={(e) => (e.preventDefault(), aceitar(k))} onMouseEnter={() => setMarcado(k)}>
                <span className="pr-linha-sugestao-campo">{NOME_DO_CAMPO[s.campo]}</span>
                <span className="pr-linha-sugestao-valor">{s.valor}</span>
                {k === marcado && <kbd>Tab</kbd>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="pr-etapa-claquete">
        <Claquete
          dados={dados}
          escrita={{
            recolhida: false,
            alternar: () => undefined,
            duracaoPalpite: false,
            mudarDuracao: (seg) => ajustar('duracao', 'duracaoAlvoSeg', seg, comoDuracao(seg)),
            escolherPraca: (sigla) => ajustar('praca', 'praca', sigla, sigla),
            mudarSelo: (selo) => ajustar('selo', 'selo', selo, seloCurto(selo)),
            mudarAtracao: (nome) => ajustar('atracao', 'programa', nome, nome),
            mudarClaquete: (texto) => ajustar('claquete', 'titulo', texto, texto),
          }}
        />
      </div>
      {confirmando && emAndamento ? (
        <div className="pr-etapa-acoes pr-etapa-confirmar" role="alert">
          <p className="pr-etapa-aviso">Começar outro roteiro apaga {emAndamento.titulo || 'o roteiro em andamento'}.</p>
          <button type="button" className="botao-texto" onClick={() => setConfirmando(false)}>
            Cancelar
          </button>
          <button type="button" className="botao-texto" onClick={emAndamento.abrir}>
            Abrir o em andamento
          </button>
          <button type="button" className="botao perigo-cheio" onClick={() => seguir(claquete)}>
            Apagar e começar outro
          </button>
        </div>
      ) : (
        <div className="pr-etapa-acoes">
          {exemplo && (
            <button type="button" className="botao-texto" onClick={exemplo}>
              Abrir o roteiro de exemplo
            </button>
          )}
          {emAndamento && (
            <button type="button" className="botao-texto" title={emAndamento.titulo ? `Abrir ${emAndamento.titulo}` : undefined} onClick={emAndamento.abrir}>
              Abrir o roteiro em andamento
            </button>
          )}
          <button type="button" className="botao primario" title="Seguir para a decupagem (Ctrl+Enter na linha)" disabled={seguindo} onClick={() => pedirSeguir(claquete)}>
            {seguindo ? 'Começando…' : 'Seguir para a decupagem'}
          </button>
        </div>
      )}
    </div>
  );
}

/** A etapa da claquete: o main.tsx a mostra no começo, antes da folha, e guarda o que ela preencheu no roteiro novo. */
export const EtapaDaClaquete = pecaNova('EtapaDaClaquete', Etapa);
