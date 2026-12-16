import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { claqueteDeHoje, escolherNoTitulo, etapaPeloTitulo, marcadaDaEtapa, sugestoesDoTitulo, ultimoDoTitulo, type ClaqueteExistente, type ContextoDoTitulo, type EtapaDoTitulo, type SugestaoDoTitulo } from '../modelo/claqueteDoTitulo';
import { acharPrograma, categoriaDaAtracao, hojeEmBrasilia, keysDaAtracao, programasConhecidos } from '../modelo/vocabularios';
import type { Editor } from '@tiptap/core';
import { armazenamento, lerDoServidor, pedir } from '../dados/armazenamento';
import type { Meta } from '../modelo/tipos';
import { textoCorrido } from '../modelo/resumoDoMandar';
import { Icone, type NomeIcone } from './icones';
import './escrita.css';

/* O título da folha é a claquete (#460): a lista do autocompletar embaixo do título, na ordem da claquete (atração →
   data, o "(" dos complementos, o que vem depois da data e o "-2"), com a cara do `MenuLigar`: a marcada pelas setas, o
   Tab e o Enter escolhem, o Esc fecha. As regras moram em modelo/claqueteDoTitulo.ts. */

/** As claquetes que já existem na base do PROMeiro, lidas uma vez por folha (sem o servidor, nenhuma). */
export function useClaquetesDoTitulo(ligado: boolean): readonly ClaqueteExistente[] {
  const [existentes, setExistentes] = useState<readonly ClaqueteExistente[]>([]);
  useEffect(() => {
    if (!ligado || armazenamento.tipo !== 'servidor') return;
    let vivo = true;
    pedir<{ claquetes: ClaqueteExistente[] }>('/api/claquetes-do-titulo')
      .then((r) => vivo && setExistentes(r.claquetes.map((c) => ({ ...c, atracao: c.atracao || acharPrograma(c.claquete)?.nome || '' }))))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [ligado]);
  return existentes;
}

/** As atrações do cadastro (as embutidas, sem ele), com as keys e a categoria; hoje em Brasília. */
export const contextoDoTitulo = (existentes: readonly ClaqueteExistente[]): ContextoDoTitulo => ({
  atracoes: programasConhecidos().map((p) => ({ nome: p.nome, keys: keysDaAtracao(p.nome), categoria: categoriaDaAtracao(p.nome) })),
  existentes,
  hoje: hojeEmBrasilia(),
});

/** O "a partir do último" da folha vazia: o último roteiro da mesma atração e do mesmo complemento do título e o usar,
    que copia o texto (com os tipos), a praça e a duração dele, com a data de hoje no título. A `origem` (a claquete e o
    texto como chegou) serve ao Mandar, que avisa quando o texto continua igual. */
export function useAPartirDoUltimo({ id, titulo, existentes, editor, mudarMeta, avisar }: { id: string; titulo: string; existentes: readonly ClaqueteExistente[]; editor: Editor | null; mudarMeta: (m: Partial<Meta>) => void; avisar: (t: string) => void }) {
  const [usando, setUsando] = useState(false);
  const [origem, setOrigem] = useState<{ claquete: string; texto: string } | null>(null);
  const ctx = contextoDoTitulo(existentes);
  const ultimo = ultimoDoTitulo(titulo, ctx, id);
  const usar = async () => {
    if (!ultimo?.roteiro || !editor) return;
    setUsando(true);
    const lido = await lerDoServidor(ultimo.roteiro);
    setUsando(false);
    if (lido.estado !== 'ok') return avisar(`Não consegui abrir ${ultimo.claquete}.`);
    const { doc, meta } = lido.roteiro;
    editor.chain().setContent(doc, true).focus('end').run();
    setOrigem({ claquete: ultimo.claquete, texto: textoCorrido(doc) });
    mudarMeta({ titulo: claqueteDeHoje(ultimo.claquete, ctx.hoje), praca: meta.praca, duracaoAlvoSeg: meta.duracaoAlvoSeg, duracaoModo: meta.duracaoModo, programa: meta.programa, tipoPrograma: meta.tipoPrograma });
    avisar(`O texto de ${ultimo.claquete} veio com a data de hoje. Confira antes de mandar.`);
  };
  return { claquete: ultimo?.claquete ?? null, usar: () => void usar(), usando, origem };
}

const ICONE: Record<SugestaoDoTitulo['tipo'], NomeIcone> = { atracao: 'atracao', claquete: 'filme', complemento: 'etiqueta', depois: 'etiqueta', data: 'calendario', 'outro-dia': 'calendario' };
const SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

/** A seta na lista: sem nada marcado, a de baixo marca a primeira e a de cima, a última. */
const andar = (a: number, n: number, desce: boolean) => (a < 0 ? (desce ? 0 : n - 1) : (Math.min(a, n - 1) + (desce ? 1 : n - 1)) % n);

/**
 * O autocompletar do título: o que o campo chama a cada tecla e a lista para pôr na tela. `mudarTitulo` grava o título
 * escolhido; o foco fica no campo.
 */
export function useClaqueteNoTitulo(campo: RefObject<HTMLTextAreaElement | null>, existentes: readonly ClaqueteExistente[], mudarTitulo: (t: string) => void) {
  const [aberta, setAberta] = useState(false);
  const [etapa, setEtapa] = useState<EtapaDoTitulo>(null);
  const [marcada, setMarcada] = useState(0);
  const [titulo, setTitulo] = useState('');
  const ctx = contextoDoTitulo(existentes);
  const lista = aberta ? sugestoesDoTitulo(titulo, etapa, ctx) : [];
  const i = Math.min(marcada, lista.length - 1);

  const fechar = useCallback(() => {
    setAberta(false);
    setEtapa(null);
  }, []);
  const escolher = (s: SugestaoDoTitulo) => {
    if (!s.titulo) return;
    const d = escolherNoTitulo(s, etapa, titulo, ctx);
    mudarTitulo(d.titulo);
    setTitulo(d.titulo);
    setEtapa(d.etapa);
    if (!d.etapa) return setAberta(false);
    setMarcada(marcadaDaEtapa(d.etapa, sugestoesDoTitulo(d.titulo, d.etapa, ctx)));
    // #460: o título fica com o foco e o teclado aberto, pronto para o "(" ou para a data. No iOS o teclado só fica com
    // o foco dentro do mesmo gesto do toque: aqui, sem esperar nada, e sem rolar a página
    if (document.activeElement !== campo.current) campo.current?.focus({ preventScroll: true });
    // o cursor no fim do que foi escrito, para seguir digitando (o "(" ou a data)
    requestAnimationFrame(() => {
      const t = campo.current;
      t?.setSelectionRange(t.value.length, t.value.length);
    });
  };

  /** A cada letra: a fase segue o que está escrito; com a data escrita e nada para propor, a lista fecha. */
  const aoDigitar = (v: string) => {
    const nova = etapaPeloTitulo(etapa, v, ctx);
    const opcoes = sugestoesDoTitulo(v, nova, ctx);
    setTitulo(v);
    setEtapa(nova);
    if (nova?.fase === 'depois' && !opcoes.length) return fechar();
    setAberta(true);
    setMarcada(marcadaDaEtapa(nova, opcoes));
  };

  /** A tecla no campo; true quando a lista ficou com ela. */
  const aoTecla = (e: KeyboardEvent<HTMLTextAreaElement>): boolean => {
    if (!lista.length) return false;
    const calendario = etapa?.fase === 'calendario';
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || (calendario && (e.key === 'ArrowLeft' || e.key === 'ArrowRight'))) {
      e.preventDefault();
      if (!calendario) return setMarcada((a) => andar(a, lista.length, e.key === 'ArrowDown')), true;
      const passo = { ArrowDown: 7, ArrowUp: -7, ArrowRight: 1, ArrowLeft: -1 }[e.key] ?? 0;
      let k = i + passo;
      while (lista[k] && lista[k].passou) k += Math.sign(passo);
      if (lista[k]) setMarcada(k);
      return true;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      fechar();
      return true;
    }
    if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey) {
      // a claquete escrita de cor (com a data) e a lista sem marcada: o Enter deixa como está
      if (i < 0 || (!etapa && /\d{1,2}\/\d{1,2}/.test(titulo))) return fechar(), false;
      e.preventDefault();
      escolher(lista[i]);
      return true;
    }
    return false;
  };

  const elemento = lista.length > 0 && <ListaDaClaquete campo={campo} lista={lista} marcada={i} etapa={etapa} titulo={titulo} marcar={setMarcada} escolher={escolher} />;
  return { aoDigitar, aoTecla, fechar, elemento };
}

/** O pedaço que a pessoa digitou, em destaque na opção (sem acento). */
function comODigitado(nome: string, q: string) {
  const plano = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const k = plano(q.trim());
  const de = plano(nome).indexOf(k);
  if (!k || de < 0) return nome;
  return (
    <>
      {nome.slice(0, de)}
      <mark>{nome.slice(de, de + k.length)}</mark>
      {nome.slice(de + k.length)}
    </>
  );
}

/** A lista embaixo do título (por cima da página, sem mover nada); sem lugar embaixo, abre em cima. `emLinha` a deixa no
    lugar dela, no fluxo da página (a Vitrine). */
export function ListaDaClaquete({ campo, lista, marcada, etapa, titulo, marcar, escolher, emLinha = false }: { campo: RefObject<HTMLElement | null>; lista: readonly SugestaoDoTitulo[]; marcada: number; etapa: EtapaDoTitulo; titulo: string; marcar: (i: number) => void; escolher: (s: SugestaoDoTitulo) => void; emLinha?: boolean }) {
  const [lugar, setLugar] = useState<{ left: number; top: number; width: number; emCima: boolean; alto: number } | null>(null);
  const ul = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    if (emLinha) return;
    const medir = () => {
      const t = campo.current;
      if (!t) return;
      const r = t.getBoundingClientRect();
      // #460: no celular, o pé é o do que se vê (o teclado encolhe o visualViewport, não a janela): com ele aberto, a
      // lista abre em cima do título
      const vv = window.visualViewport;
      const pe = Math.min(vv ? vv.offsetTop + vv.height : innerHeight, ...[...document.querySelectorAll<HTMLElement>('.rodape-da-escrita, .barra-do-polegar')].map((e) => e.getBoundingClientRect().top).filter((y) => y > r.bottom));
      const baixo = pe - r.bottom - 12;
      const cima = r.top - 12;
      const emCima = baixo < 220 && cima > baixo;
      setLugar({ left: r.left + scrollX, top: emCima ? r.top + scrollY - 4 : r.bottom + scrollY + 4, width: Math.min(r.width, 440), emCima, alto: Math.max(120, Math.min(330, (emCima ? cima : baixo) - 20)) });
    };
    medir();
    addEventListener('resize', medir);
    addEventListener('scroll', medir, true);
    visualViewport?.addEventListener('resize', medir);
    visualViewport?.addEventListener('scroll', medir);
    return () => {
      removeEventListener('resize', medir);
      removeEventListener('scroll', medir, true);
      visualViewport?.removeEventListener('resize', medir);
      visualViewport?.removeEventListener('scroll', medir);
    };
  }, [campo, titulo, emLinha]);
  useEffect(() => {
    if (!emLinha) ul.current?.querySelector<HTMLElement>('li.marcado')?.scrollIntoView({ block: 'nearest' });
  }, [marcada, emLinha]);
  if (!lugar && !emLinha) return null;
  const calendario = etapa?.fase === 'calendario';
  // o que se compara com o digitado: sem etapa, o título inteiro; no complemento, o que vem depois da key
  const digitado = !etapa ? titulo : etapa.fase === 'complemento' ? titulo.slice(titulo.indexOf('(') + 1) : '';
  const caixa = (
    <div className={`escolha-nome-menu menu-ligar lista-da-claquete${calendario ? ' calendario' : ''}${lugar?.emCima ? ' em-cima' : ''}${emLinha ? ' em-linha' : ''}`} style={lugar ? { left: lugar.left, top: lugar.top, width: lugar.width, ['--alto-da-lista' as string]: `${lugar.alto}px` } : undefined} onMouseDown={(e) => e.preventDefault()}>
      {calendario && (
        <div className="lista-da-claquete-semana" aria-hidden="true">
          <b>{new Date(`${hojeEmBrasilia()}T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' })}</b>
          {SEMANA.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
      )}
      <ul ref={ul} role="listbox" aria-label="Sugestões para a claquete">
        {lista.map((s, k) =>
          calendario ? (
            <li key={k} role="option" aria-selected={k === marcada} aria-disabled={s.passou || undefined} className={`${k === marcada ? 'marcado' : ''}${s.nota === 'hoje' ? ' hoje' : ''}${s.passou ? ' passou' : ''}`} title={s.titulo || undefined} onMouseEnter={() => !s.passou && marcar(k)} onClick={() => escolher(s)}>
              {s.nome}
            </li>
          ) : (
            <li key={s.tipo + s.titulo + s.nome} role="option" aria-selected={k === marcada} className={k === marcada ? 'marcado' : ''} onMouseEnter={() => marcar(k)} onClick={() => escolher(s)}>
              <Icone nome={ICONE[s.tipo]} tam={14} />
              <span className="nome-da-opcao">{comODigitado(s.nome, digitado)}</span>
              {s.nota && <span className="nota">{s.nota}</span>}
              {k === marcada && <kbd className="tecla-da-opcao">Tab</kbd>}
            </li>
          ),
        )}
      </ul>
    </div>
  );
  return emLinha ? caixa : createPortal(caixa, document.body);
}
