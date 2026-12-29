/* A etapa da claquete (Jean, 19/12): o começo de um roteiro. Em cima, a linha livre: quem escreve sai digitando do
   jeito que vier ("45s fant A12 RJ interpol"), e o que ela reconhece (`lerALinha`) fica numa pílula na própria linha e
   voa até o campo da claquete preta, que acende ao receber; o resto vira o complemento do título. Embaixo, a claquete
   preta do app, a mesma da folha: mexer nela ajusta a palavra reconhecida na linha. Do roteiro que já existe, a etapa
   volta com a linha escrita pela claquete dele (`linhaDaClaquete`), para editar. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as TeclaNoCampo, type ReactNode } from 'react';
import {
  NOME_DO_CAMPO,
  aceitarNaLinha,
  atracaoDaLinha,
  claqueteDaLinha,
  dataDaLinha,
  lerALinha,
  linhaDaClaquete,
  seloNaLinha,
  sugestoesDaLinha,
  vocabularioDoApp,
  type AchadoNaLinha,
  type CampoDaLinha,
  type ClaqueteDaEtapa,
  type VocabularioDaLinha,
} from '../modelo/linhaDaClaquete';
import { exibicaoPelaClaquete } from '../modelo/vocabularios';
import { diaQueExiste } from './claqueteDaEtapa';
import { Claquete } from './Claquete';
import { CampoQueQuebra } from './pecas';
import { msDoToken } from './msDoToken';
import { Vagas } from './vagas';
import './etapaDaClaquete.css';

/* ---------- a cápsula que voa ---------- */

/** O campo da claquete que cada termo preenche, pelo rótulo (a atração também faz a claquete, com a key). */
const DESTINOS: Record<CampoDaLinha, string[]> = { claquete: ['Claquete'], data: ['Exibição', 'Claquete'], atracao: ['Atração', 'Claquete'], redator: ['Redator'], praca: ['Praça'], duracao: ['Duração'], selo: ['Classificação'] };
const campoDaClaquete = (raiz: HTMLElement | null, rotulo: string) => [...(raiz?.querySelectorAll<HTMLElement>('.campo-c') ?? [])].find((c) => c.querySelector('small')?.textContent === rotulo);
const semMovimento = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function acender(alvo: HTMLElement) {
  alvo.classList.remove('etapa-campo-recebeu');
  void alvo.offsetWidth;
  alvo.classList.add('etapa-campo-recebeu');
  alvo.addEventListener('animationend', () => alvo.classList.remove('etapa-campo-recebeu'), { once: true });
}
/** A cópia da pílula sai de cima do termo na linha e vai, em linha reta, até o primeiro campo; no pouso, os campos acendem. */
function voar(marca: HTMLElement, alvos: HTMLElement[], pousar: () => void) {
  if (semMovimento() || typeof marca.animate !== 'function') return pousar();
  const de = marca.getBoundingClientRect();
  const valor = alvos[0].querySelector<HTMLElement>(':scope > :not(small)') ?? alvos[0];
  const para = valor.getBoundingClientRect();
  const capsula = document.createElement('span');
  capsula.className = 'etapa-capsula-voando';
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
      { transform: `translate(${dx}px, ${dy}px) scale(0.62)`, opacity: 0 },
    ],
    { duration: msDoToken('--dobra'), easing: getComputedStyle(document.documentElement).getPropertyValue('--suave').trim() || 'ease-out' },
  );
  voo.onfinish = voo.oncancel = () => {
    capsula.remove();
    pousar();
  };
}

/* ---------- a etapa ---------- */

/** Os campos da claquete que cada palavra da linha preenche (a atração e a claquete inteira fazem as duas). */
const DO_CAMPO: Record<CampoDaLinha, (keyof ClaqueteDaEtapa)[]> = { atracao: ['programa', 'titulo'], claquete: ['titulo', 'programa'], redator: ['redator'], praca: ['praca'], selo: ['selo'], duracao: ['duracaoAlvoSeg'], data: [] };
/** As palavras da linha que preenchem cada campo da claquete, para saber quando a linha mudou um deles. */
function palavrasDosCampos(achados: AchadoNaLinha[]): Record<string, string> {
  const r: Record<string, string> = {};
  for (const a of achados) if (!a.trocado) for (const k of DO_CAMPO[a.campo]) r[k] = `${r[k] ?? ''}${a.campo}:${a.valor};`;
  return r;
}

export interface PropsDaEtapa {
  /** a claquete do roteiro que já existe: a linha volta escrita com ela */
  inicial?: Partial<ClaqueteDaEtapa>;
  /** a linha que ficou na etapa (quem saiu antes de seguir): volta como estava */
  rascunho?: string;
  /** a linha mudou (para guardar o rascunho) */
  mudouALinha?: (linha: string) => void;
  /** quem entrou: o redator do roteiro novo */
  redator?: string;
  /** @param peloTeclado a tecla que seguiu ainda pode estar apertada */
  seguir: (c: ClaqueteDaEtapa, peloTeclado: boolean) => void;
  /** o texto do botão de seguir (diz para onde vai) */
  rotuloDoSeguir: string;
  /** os nomes (o cadastro do app, sem este) */
  vocabulario?: VocabularioDaLinha;
  /** o que vai à esquerda do botão de seguir */
  acoes?: ReactNode;
  /** a folha está a caminho: a claquete para, e o botão diz que está abrindo */
  abrindo?: boolean;
  /** onde se escreve enquanto a folha não chega, embaixo da claquete */
  espera?: ReactNode;
}

export function EtapaDaClaquete({ inicial, rascunho, mudouALinha, redator = '', seguir, rotuloDoSeguir, vocabulario, acoes, abrindo = false, espera }: PropsDaEtapa) {
  const v = useMemo(() => vocabulario ?? vocabularioDoApp(), [vocabulario]);
  const [linha, setLinha] = useState(() => rascunho ?? (inicial ? linhaDaClaquete(inicial, v) : ''));
  // o que se escolheu na claquete sem palavra na linha: o redator começa como quem entrou; do roteiro que já existe, o
  // que a linha escrita não lê de volta (um redator fora do cadastro, por exemplo) fica aqui
  const [aMao, setAMao] = useState<Partial<ClaqueteDaEtapa>>(() => {
    const lidos = new Set(Object.keys(palavrasDosCampos(lerALinha(linha, v).achados)));
    const base = { ...(redator ? { redator } : {}), ...inicial };
    return Object.fromEntries(Object.entries(base).filter(([k, val]) => val !== '' && val != null && !lidos.has(k)));
  });
  useEffect(() => mudouALinha?.(linha), [linha, mudouALinha]);
  const raiz = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const [marcado, setMarcado] = useState(0);
  const [comFoco, setComFoco] = useState(true);
  const { achados, complemento } = useMemo(() => lerALinha(linha, v), [linha, v]);
  const valor = (c: CampoDaLinha) => achados.find((a) => a.campo === c && !a.trocado)?.valor;
  // #610: o escolhido à mão vale até a linha mudar a palavra daquele campo (antes, a claquete e a atração escolhidas
  // voltavam na hora para as da linha)
  const programa = aMao.programa ?? atracaoDaLinha(achados, v) ?? '';
  // a claquete do roteiro que volta fica como estava escrita (a linha lê em caixa alta)
  const lida = claqueteDaLinha(achados, complemento, programa, v);
  // a data escrita na exibição: troca a da linha (também a do fim da claquete inteira, #610), ou entra no fim dela
  const data = dataDaLinha(linha, achados);
  // a linha de partida já trazia uma data (ela vinha escrita na claquete): apagada da linha, fica apagada
  const [tinhaDataNaLinha] = useState(() => !!dataDaLinha(linha, lerALinha(linha, v).achados));
  // #615: a data da linha chega à claquete como o dia da exibição; sem ela, fica a do roteiro que volta
  const dataExibicao = (data && diaQueExiste(exibicaoPelaClaquete(data.valor, inicial?.dataExibicao ?? ''))) || (tinhaDataNaLinha ? '' : (inicial?.dataExibicao ?? ''));
  const claquete: ClaqueteDaEtapa = {
    titulo: aMao.titulo ?? (inicial?.titulo && inicial.titulo.toUpperCase() === lida.toUpperCase() ? inicial.titulo : lida),
    programa,
    redator: aMao.redator ?? valor('redator') ?? '',
    praca: aMao.praca ?? valor('praca') ?? '',
    selo: aMao.selo ?? valor('selo') ?? '',
    duracaoAlvoSeg: aMao.duracaoAlvoSeg !== undefined ? aMao.duracaoAlvoSeg : valor('duracao') ? +valor('duracao')! : null,
    dataExibicao,
  };
  // a palavra da linha que muda tira a escolha feita na claquete para o mesmo campo
  const palavras = useRef(palavrasDosCampos(achados));
  useEffect(() => {
    const agora = palavrasDosCampos(achados);
    const antes = palavras.current;
    palavras.current = agora;
    const mudou = (k: string) => (antes[k] ?? '') !== (agora[k] ?? '');
    setAMao((m) => (Object.keys(m).some(mudou) ? Object.fromEntries(Object.entries(m).filter(([k]) => !mudou(k))) : m));
  }, [achados]);
  useEffect(() => {
    const c = campo.current;
    if (!c) return;
    c.focus();
    c.setSelectionRange(c.value.length, c.value.length);
  }, []);

  const sugestoes = useMemo(() => sugestoesDaLinha(linha, achados, v), [linha, achados, v]);
  useEffect(() => setMarcado(0), [sugestoes.length]);
  const aceitar = (i: number) => {
    const s = sugestoes[i];
    if (!s) return;
    setLinha(aceitarNaLinha(linha, s));
    requestAnimationFrame(() => campo.current?.focus());
  };
  const pedirSeguir = (peloTeclado: boolean) => seguir(claquete, peloTeclado);
  const tecla = (e: TeclaNoCampo<HTMLTextAreaElement>) => {
    // o Enter segurado no "Novo roteiro" chega aqui repetindo: só o Enter novo segue
    if (e.key === 'Enter' && e.repeat) return;
    if (sugestoes.length && comFoco) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setMarcado((m) => (m + (e.key === 'ArrowDown' ? 1 : -1) + sugestoes.length) % sugestoes.length);
        return;
      }
      // o Tab (e o Enter) confirma a opção marcada, que começa na primeira (Jean, 19/12)
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.metaKey && !e.ctrlKey)) {
        e.preventDefault();
        aceitar(marcado);
        return;
      }
    }
    // P15 (teste de uso, 19/12/2026): o Enter na linha faz o mesmo que o Seguir (antes, só o Ctrl+Enter)
    if (e.key === 'Enter') {
      if (!e.shiftKey) pedirSeguir(true);
    }
  };
  // a claquete ajusta a palavra da linha: troca o pedaço reconhecido pelo valor novo, ou guarda a escolha à parte
  const ajustar = (c: CampoDaLinha, k: keyof ClaqueteDaEtapa, val: string | number | null, naLinha: string) => {
    const a = achados.find((x) => x.campo === c && !x.trocado);
    if (a && naLinha) setLinha(linha.slice(0, a.de) + naLinha + linha.slice(a.ate));
    else if (a && !naLinha) setLinha((linha.slice(0, a.de) + linha.slice(a.ate)).replace(/\s{2,}/g, ' ').trim());
    else setAMao((m) => ({ ...m, [k]: val }));
  };
  const mudarAData = (dm: string) => {
    if (data) setLinha((linha.slice(0, data.de) + dm + linha.slice(data.ate)).replace(/\s{2,}/g, ' ').trim());
    else if (dm) setLinha(`${linha.trimEnd()} ${dm}`.trim());
  };

  // a cápsula que voa (Jean, 19/12: "as palavras e termos reconhecidos precisam encapsuladas e animadas até o campo que
  // elas preenchem"): cada termo, quando a palavra acaba (o espaço depois, ou a linha parada), voa até o campo, que
  // acende ao receber. Cada termo voa uma vez; trocado e lido de novo, voa outra vez. A linha que já chega escrita (o
  // rascunho, o roteiro que já existe) não voa: os campos já estão no lugar
  const [parada, setParada] = useState(linha);
  useEffect(() => {
    const t = setTimeout(() => setParada(linha), 600);
    return () => clearTimeout(t);
  }, [linha]);
  const voaram = useRef(new Set(achados.filter((a) => !a.trocado).map((a) => `${a.campo}:${a.valor}`)));
  const pousando = useRef(new Set<string>());
  // o campo só mostra o valor quando a cápsula pousa
  useLayoutEffect(() => {
    const esperando = new Set(achados.filter((a) => !a.trocado && (!voaram.current.has(`${a.campo}:${a.valor}`) || pousando.current.has(`${a.campo}:${a.valor}`))).flatMap((a) => DESTINOS[a.campo]));
    for (const rotulo of new Set(Object.values(DESTINOS).flat())) campoDaClaquete(raiz.current, rotulo)?.classList.toggle('etapa-campo-esperando', esperando.has(rotulo));
  });
  useEffect(() => {
    const prontos = achados.filter((a) => !a.trocado && (a.ate < linha.length || parada === linha));
    const agora = new Set(prontos.map((a) => `${a.campo}:${a.valor}`));
    for (const k of [...voaram.current]) if (!agora.has(k) && !achados.some((a) => `${a.campo}:${a.valor}` === k)) voaram.current.delete(k);
    prontos
      .filter((a) => !voaram.current.has(`${a.campo}:${a.valor}`))
      .forEach((a, k) => {
        const chave = `${a.campo}:${a.valor}`;
        voaram.current.add(chave);
        pousando.current.add(chave);
        const marca = raiz.current?.querySelector<HTMLElement>(`.etapa-linha-achado[data-de="${a.de}"]`);
        const alvos = DESTINOS[a.campo].map((rotulo) => campoDaClaquete(raiz.current, rotulo)).filter((x): x is HTMLElement => !!x);
        const pousar = () => {
          pousando.current.delete(chave);
          for (const alvo of alvos) alvo.classList.remove('etapa-campo-esperando');
          alvos.forEach(acender);
        };
        if (marca && alvos[0]) setTimeout(() => voar(marca, alvos, pousar), k * 90);
        else pousar();
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [achados, parada]);

  // o espelho: o mesmo texto, transparente, com a pílula de cada pedaço reconhecido
  const pedacos: ReactNode[] = [];
  let i = 0;
  for (const a of achados) {
    if (a.de > i) pedacos.push(linha.slice(i, a.de));
    pedacos.push(
      <mark key={a.de} className="etapa-linha-achado" data-campo={a.campo} data-de={a.de} data-trocado={a.trocado || undefined}>
        {linha.slice(a.de, a.ate)}
      </mark>,
    );
    i = a.ate;
  }
  pedacos.push(linha.slice(i));
  const exemplo = '45s fant A12 RJ… escreva do jeito que vier';

  const dados = { claquete: claquete.titulo, redator: claquete.redator, dataExibicao: '', programa: claquete.programa, praca: claquete.praca, selo: claquete.selo, duracaoAlvoSeg: claquete.duracaoAlvoSeg };
  const abertas = sugestoes.length > 0 && comFoco;
  return (
    <div className="etapa-da-claquete" ref={raiz}>
      <div className="etapa-linha" inert={abrindo} title={linha || comFoco ? undefined : 'Escreva do jeito que vier: a duração, a classificação, a praça, a atração ou a key, o redator e a data preenchem a claquete; o resto vira o complemento do título'}>
        <CampoQueQuebra
          ref={campo}
          className="etapa-linha-campo"
          espelho={linha ? pedacos : <span className="etapa-linha-exemplo">{exemplo}</span>}
          value={linha}
          onChange={setLinha}
          onKeyDown={tecla}
          enterKeyHint="go"
          onFocus={() => setComFoco(true)}
          onBlur={() => setTimeout(() => setComFoco(false), 150)}
          placeholder={exemplo}
          aria-label="A linha livre da claquete"
          role="combobox"
          aria-expanded={abertas}
          aria-controls="etapa-sugestoes"
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
        />
        {abertas && (
          <ul id="etapa-sugestoes" className="etapa-sugestoes" role="listbox" aria-label="O que a última palavra pode ser">
            {sugestoes.map((s, k) => (
              <li key={s.campo + s.valor} role="option" aria-selected={k === marcado} className="etapa-sugestao" onMouseDown={(e) => (e.preventDefault(), aceitar(k))} onMouseEnter={() => setMarcado(k)}>
                <span className="etapa-sugestao-campo">{NOME_DO_CAMPO[s.campo]}</span>
                <span className="etapa-sugestao-valor">{s.valor}</span>
                {k === marcado && <kbd>Tab</kbd>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="etapa-claquete" inert={abrindo}>
        <Claquete
          dados={dados}
          escrita={{
            variante: 'etapa',
            duracaoPalpite: false,
            mudarDuracao: (seg) => ajustar('duracao', 'duracaoAlvoSeg', seg, `${seg}s`),
            escolherPraca: (sigla) => ajustar('praca', 'praca', sigla, sigla),
            mudarSelo: (selo) => ajustar('selo', 'selo', selo, seloNaLinha(selo)),
            mudarAtracao: (nome) => ajustar('atracao', 'programa', nome, nome),
            mudarRedator: (nome) => ajustar('redator', 'redator', nome, nome),
            mudarClaquete: (texto) => ajustar('claquete', 'titulo', texto, texto),
            // P16 (teste de uso, 19/12/2026): a exibição à vista na etapa, pela data da linha (a mesma da claquete)
            exibicao: { valor: data?.valor ?? '', mudar: (dm) => mudarAData(dm.trim()) },
          }}
        />
      </div>
      <Vagas itens={espera ? [espera] : []} chave={() => 'espera'}>
        {(e) => e}
      </Vagas>
      <div className="etapa-acoes">
        {acoes}
        <button type="button" className="botao primario" title={abrindo ? undefined : `${rotuloDoSeguir} (Enter na linha)`} aria-busy={abrindo || undefined} onClick={(e) => pedirSeguir(e.detail === 0)}>
          {abrindo ? 'Abrindo…' : rotuloDoSeguir}
        </button>
      </div>
    </div>
  );
}

