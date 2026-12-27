import { useLayoutEffect, useRef, useState, type ChangeEvent, type FocusEvent, type KeyboardEvent } from 'react';
import { partesDoPadrao, type ContextoDosTokens } from '../modelo/tokensDoCaminho';
import { aplicarSugestao, sugestoesDoCaminho, type SugestoesDoCaminho } from '../modelo/sugestoesDoCaminho';
import { MarcaDoPalpite, type MarcaDoPalpiteProps } from './MarcaDoPalpite';
import { focoPelaTela } from './util';
import './campoDeCaminho.css';

/* O campo de caminho (#244): os tokens ({atracao}, {ano}…, os mesmos do Padeiro) aparecem como pílulas por cima do que
   se digita (um espelho do texto, sem mudar o campo), e o autocompletar abre embaixo: depois de \ ou /, as próximas
   pastas que o PROMeiro já conhece; depois de {, os tokens com o valor de exemplo da atração aberta. A lista é a do
   MenuLigar (a mesma aparência), pelas setas, pelo Enter e pelo Tab; o Esc fecha só a lista. O PROMeiro não lê o
   servidor de arquivos: as sugestões vêm das referências.
   Sair do campo ou o Enter (um por aperto: o Enter preso não tira o foco) chama o `gravar`; o foco que vai para o
   check de dentro do campo não é sair. Com `desistir`, o Esc com a lista fechada desiste: quem chama volta o texto, e
   o campo perde o foco sem gravar. Com `parado`, o campo fora do foco mostra outro texto (o fim do caminho), com o
   valor inteiro na dica.
   Com `emLinhas`, o caminho fica inteiro à vista: o campo quebra a linha como o texto que ele edita e cresce com o
   que se digita (as Pendências, onde o caminho se lê em várias linhas). O Enter continua gravando, nunca quebra.
   Com `palpite` (a `MarcaDoPalpite` das Pendências), o incerto põe o "?" logo depois do texto, sem entrar no valor (o
   caminho que falta completar); o firme põe o check de aceitar dentro do campo, na quina de cima à direita, como os
   ícones do caminho no card aberto, e o texto guarda o lugar dele.
   Com `primeiras`, as pastas desses caminhos vêm no alto da lista (a pasta com o nome da própria atração). Com
   `sugerirNoFoco`, o campo que ganha o foco põe o cursor no fim do texto e já abre a lista (o campo que vem com o
   começo do caminho preenchido); o foco que a tela passa sozinha (`focarPelaTela`, depois de gravar) não abre nada
   (#601). */

/** A altura do campo em linhas. O sufixo pode quebrar para uma linha que o texto sozinho não tem: com ele, a altura é a do
    espelho. */
function ajustarComOSufixo(e: HTMLElement, espelho: HTMLElement | null) {
  ajustarAltura(e);
  if (!espelho) return;
  const c = getComputedStyle(e);
  const precisa = espelho.offsetHeight + parseFloat(c.paddingTop) + parseFloat(c.paddingBottom) + e.offsetHeight - e.clientHeight;
  if (precisa > e.offsetHeight) e.style.height = `${precisa}px`;
}

/** O campo em linhas tem a altura do texto: nem barra de rolagem, nem linha cortada. */
function ajustarAltura(e: HTMLElement) {
  e.style.height = 'auto';
  e.style.height = `${e.scrollHeight + e.offsetHeight - e.clientHeight}px`;
}

export function CampoDeCaminho({
  valor,
  mudar,
  gravar,
  referencias,
  contexto,
  rotulo,
  className = '',
  emLinhas = false,
  palpite,
  primeiras,
  sugerirNoFoco = false,
  desistir,
  parado,
  sufixo,
  convite,
}: {
  valor: string;
  mudar: (v: string) => void;
  /** ao sair do campo ou no Enter (com a lista fechada) */
  gravar?: () => void;
  referencias: readonly string[];
  contexto?: ContextoDosTokens;
  rotulo: string;
  className?: string;
  /** o caminho inteiro à vista, em várias linhas, no lugar da linha única que rola para o lado */
  emLinhas?: boolean;
  /** a marca do palpite: o "?" depois do texto (incerto) ou o check dentro do campo (firme) */
  palpite?: MarcaDoPalpiteProps;
  /** caminhos cujas pastas vêm no alto da lista, antes das conhecidas */
  primeiras?: readonly string[];
  /** a lista abre quando o campo ganha o foco, com o cursor no fim do texto */
  sugerirNoFoco?: boolean;
  /** o Esc com a lista fechada: quem chama volta o texto; o campo sai sem gravar */
  desistir?: () => void;
  /** o texto do campo fora do foco (o valor inteiro fica na dica) */
  parado?: (valor: string) => string;
  /** o texto fraquinho logo depois do que se escreve (o nome do arquivo no fim da pasta, 19/12/2026); não entra no valor */
  sufixo?: string;
  /** o que o campo vazio diz (o caminho que falta) */
  convite?: string;
}) {
  const entrada = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const espelho = useRef<HTMLSpanElement>(null);
  const [sugestoes, setSugestoes] = useState<SugestoesDoCaminho | null>(null);
  const [marcada, setMarcada] = useState(0);
  const cursorDepois = useRef<number | null>(null);
  const [focado, setFocado] = useState(false);
  /** o Esc do `desistir`: o sair do campo que vem com ele não grava */
  const desistiu = useRef(false);

  // o espelho anda junto com o texto quando o campo rola para o lado; o cursor vai para o fim da escolha
  useLayoutEffect(() => {
    const e = entrada.current;
    if (!e) return;
    if (cursorDepois.current !== null) {
      e.setSelectionRange(cursorDepois.current, cursorDepois.current);
      cursorDepois.current = null;
    }
    if (espelho.current) espelho.current.style.transform = `translateX(${-e.scrollLeft}px)`;
    if (emLinhas) ajustarComOSufixo(e, sufixo ? espelho.current : null);
  });
  // a largura que muda (a tela que gira, o painel que abre) muda a quebra: a altura acompanha
  useLayoutEffect(() => {
    const e = entrada.current;
    if (!emLinhas || !e) return;
    let largura = e.offsetWidth;
    const o = new ResizeObserver(() => {
      if (e.offsetWidth === largura) return;
      largura = e.offsetWidth;
      ajustarComOSufixo(e, sufixo ? espelho.current : null);
    });
    o.observe(e);
    return () => o.disconnect();
  }, [emLinhas, sufixo]);
  const rolou = () => {
    if (espelho.current && entrada.current) espelho.current.style.transform = `translateX(${-entrada.current.scrollLeft}px)`;
  };

  const sugerir = (texto: string, cursor: number) => {
    setSugestoes(sugestoesDoCaminho({ texto, cursor, referencias, contexto, primeiras }));
    setMarcada(0);
  };
  const escolher = (k: number) => {
    const e = entrada.current;
    if (!sugestoes || !e) return;
    const feito = aplicarSugestao(valor, e.selectionStart ?? valor.length, sugestoes, sugestoes.opcoes[k]);
    cursorDepois.current = feito.cursor;
    mudar(feito.texto);
    // a pasta escolhida já mostra as que vêm depois só quando se digita a barra; o token fecha a lista. O começo do
    // caminho (#294) entra com a barra no fim: as pastas seguintes já se oferecem
    if (/[\\/]$/.test(feito.texto.slice(0, feito.cursor))) sugerir(feito.texto, feito.cursor);
    else setSugestoes(null);
  };

  const lista = sugestoes?.opcoes ?? [];
  const idDaLista = `caminho-${rotulo.replace(/\W+/g, '-')}`;
  const daEntrada = {
    ref: (e: HTMLInputElement | HTMLTextAreaElement | null) => {
      entrada.current = e;
    },
    className: 'entrada-cad campo-caminho-entrada',
    value: parado && !focado ? parado(valor) : valor,
    placeholder: convite,
    'aria-label': rotulo,
    role: 'combobox',
    'aria-expanded': !!lista.length,
    'aria-controls': idDaLista,
    'aria-autocomplete': 'list' as const,
    'aria-activedescendant': lista.length ? `${idDaLista}-${marcada}` : undefined,
    spellCheck: false,
    autoComplete: 'off',
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      mudar(e.target.value);
      sugerir(e.target.value, e.target.selectionStart ?? e.target.value.length);
    },
    onScroll: rolou,
    onSelect: rolou,
    ...(sugerirNoFoco && {
      onFocus: (e: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const el = e.currentTarget;
        const daPessoa = !focoPelaTela(el);
        // o clique põe o cursor depois do foco: o fim do texto e a lista esperam por ele
        setTimeout(() => {
          if (document.activeElement !== el) return;
          el.setSelectionRange(el.value.length, el.value.length);
          if (daPessoa) sugerir(el.value, el.value.length);
        });
      },
    }),
    onBlur: () => setSugestoes(null),
    onKeyDown: (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (lista.length) {
        if (e.key === 'ArrowDown') return (e.preventDefault(), setMarcada((m) => (m + 1) % lista.length));
        if (e.key === 'ArrowUp') return (e.preventDefault(), setMarcada((m) => (m - 1 + lista.length) % lista.length));
        if (e.key === 'Enter' || e.key === 'Tab') return (e.preventDefault(), escolher(marcada));
        // o Esc fecha só a lista (o card aberto continua)
        if (e.key === 'Escape') return (e.preventDefault(), e.stopPropagation(), setSugestoes(null));
      }
      if (e.key === 'Escape' && desistir) {
        desistiu.current = true;
        desistir();
        return e.currentTarget.blur();
      }
      if (e.key !== 'Enter') return;
      // em linhas, o Enter grava como na linha única: não entra quebra no caminho
      if (emLinhas) e.preventDefault();
      if (!e.repeat) e.currentTarget.blur();
    },
  };
  /** O foco que sai do campo inteiro (o check de dentro conta como campo): grava, a não ser depois do `desistir`. */
  const sair = (e: FocusEvent<HTMLSpanElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setFocado(false);
    if (desistiu.current) return void (desistiu.current = false);
    gravar?.();
  };
  const dentro = palpite && !('aviso' in palpite);
  return (
    <span className={`campo-caminho${emLinhas ? ' em-linhas' : ''}${dentro ? ' com-botao' : ''} ${className}`.trim()} title={parado && !focado ? valor || undefined : undefined} onFocus={() => setFocado(true)} onBlur={sair}>
      {emLinhas ? <textarea rows={1} {...daEntrada} /> : <input {...daEntrada} />}
      {dentro && (
        <span className="campo-caminho-dentro">
          <MarcaDoPalpite {...palpite} />
        </span>
      )}
      <span className="campo-caminho-espelho" aria-hidden="true">
        <span ref={espelho}>
          {partesDoPadrao(daEntrada.value).map((p, i) =>
            p.token ? (
              <span key={i} className={`pilula-token${p.desconhecido ? ' desconhecido' : ''}`}>
                {p.texto}
              </span>
            ) : (
              <span key={i}>{p.texto}</span>
            ),
          )}
          {sufixo && <span className="campo-caminho-sufixo">{sufixo}</span>}
          {palpite && 'aviso' in palpite && (
            <span className="campo-caminho-depois">
              <MarcaDoPalpite {...palpite} />
            </span>
          )}
        </span>
      </span>
      {lista.length > 0 && (
        <ul className="escolha-nome-menu menu-ligar campo-caminho-lista" id={idDaLista} role="listbox" aria-label={sugestoes?.tipo === 'tokens' ? 'Tokens' : 'Pastas'} data-tipo={sugestoes?.tipo}>
          {lista.map((o, k) => (
            <li key={o.valor} id={`${idDaLista}-${k}`} role="option" aria-selected={k === marcada} className={k === marcada ? 'marcado' : ''} onMouseEnter={() => setMarcada(k)} onMouseDown={(e) => e.preventDefault()} onClick={() => escolher(k)}>
              <span className={o.tipo === 'token' ? 'pilula-token' : undefined}>{o.rotulo}</span>
              {o.nota && <span className="nota">{o.nota}</span>}
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}

/** O caminho em pílulas, só para ler (a regra das bases na ficha da atração). */
export function CaminhoEmPilulas({ padrao }: { padrao: string }) {
  return (
    <code className="caminho-em-pilulas">
      {partesDoPadrao(padrao).map((p, i) =>
        p.token ? (
          <span key={i} className={`pilula-token${p.desconhecido ? ' desconhecido' : ''}`}>
            {p.texto}
          </span>
        ) : (
          <span key={i}>{p.texto}</span>
        ),
      )}
    </code>
  );
}
