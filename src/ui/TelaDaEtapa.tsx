/* A tela da etapa da claquete (Jean, 19/12): o Novo roteiro começa por ela (#/roteiros/novo), e o roteiro que veio dela
   volta para ela com a claquete preenchida (#/roteiros/<id>/claquete). No Novo, o Seguir abre a folha na hora e o
   servidor cria o roteiro por trás (`dados/roteiroNascendo.ts`); no que já existe, o Seguir deixa a claquete para a
   folha gravar (`guardarDaEtapa`). A etapa vem no pacote inicial e pede o módulo da folha ao montar: quem segue antes de
   ele chegar escreve num campo da própria etapa, e a folha abre sozinha com esse texto. Quem seguiu e saiu da página no
   meio volta à etapa com o texto à vista, e ela termina o Seguir sozinha. A linha do Novo que ficou sem seguir volta
   como estava (o rascunho, neste navegador). A troca para a folha passa por um véu (rodada 8:
   "seguir para a decupagem faz tudo sambar na tela… deveria ser uma transição clara e suave"). */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { armazenamento } from '../dados/armazenamento';
import { haRoteiroPorNascer, roteiroNascendo } from '../dados/nascimentos';
import { atualizarTextoDaEtapa, pegarTextoDaEtapa, porRetomar, soltarTexto, textosDaEtapa, type TextoDaEtapa } from '../dados/textoDaEtapa';
import { fraseDoQueNaoChegou } from '../dados/versaoNova';
import type { ClaqueteDaEtapa } from '../modelo/linhaDaClaquete';
import type { Pessoa } from '../modelo/tipos';
import { EtapaDaClaquete } from './EtapaDaClaquete';
import { claqueteDaMeta, claqueteLembrada, guardarDaEtapa, metaDoRoteiroNovo } from './claqueteDaEtapa';
import { BotaoDeVoltar } from './pecas';
import { abrirNaDecupagem } from './folha/workspaceGuardado';
import { largarOEnterSegurado } from './enterSegurado';
import { adiantarTela, baixarAEscrita, escritaBaixada } from './telasSobDemanda';

const RASCUNHO = 'promeiro.etapa.rascunho';
const lerRascunho = () => {
  try {
    return localStorage.getItem(RASCUNHO) ?? undefined;
  } catch {
    return undefined;
  }
};
const guardarRascunho = (linha: string) => {
  try {
    if (linha.trim()) localStorage.setItem(RASCUNHO, linha);
    else localStorage.removeItem(RASCUNHO);
  } catch {
    // sem armazenamento, a linha vale até sair da tela
  }
};

/** Quanto se espera o acento em composição fechar; o teclado do celular compõe a palavra inteira. */
const COMPOSICAO_MS = 2000;
/** Quanto se espera o servidor ao retomar, antes de devolver o campo à pessoa. */
const RETOMAR_MS = 8000;

const metaDaEtapa = (c: ClaqueteDaEtapa) => ({ titulo: c.titulo, redator: c.redator, deFora: metaDoRoteiroNovo(c) });

export function TelaDaEtapa({
  id,
  textoDe,
  outro,
  abrirOTexto,
  topo,
  pessoa,
  voltar,
  rotuloDoVoltar,
  seguiu,
  avisar,
}: {
  /** o roteiro que já existe; sem ele, o Novo */
  id?: string;
  /** no Novo, o texto guardado que se veio buscar, pelo id dele (`textoDaEtapa.ts`) */
  textoDe?: string;
  /** a pessoa pediu um Novo: o que ficou no meio se completa por trás, sem tomar a tela */
  outro?: boolean;
  /** a pessoa seguiu com o texto deste roteiro e saiu no meio: a etapa do Novo retoma */
  abrirOTexto: (id: string) => void;
  topo: ReactNode;
  pessoa?: Pessoa;
  voltar: () => void;
  rotuloDoVoltar: string;
  /** a etapa terminou: a folha do roteiro abre na mesma vez da tecla, por baixo do véu do app (`VeuDaTroca`) */
  seguiu: (id: string) => void;
  avisar: (t: string) => void;
}) {
  const email = pessoa?.email ?? '';
  // o roteiro que já existe: a claquete lembrada pela folha (a mais nova), ou a do servidor
  const [inicial, setInicial] = useState<ClaqueteDaEtapa | null | undefined>(() => (id ? claqueteLembrada(id) ?? undefined : null));
  useEffect(() => {
    if (!id || inicial !== undefined) return;
    let vivo = true;
    void porRetomar(email, id).then(async (retomar) => {
      if (retomar) return void (vivo && abrirOTexto(id));
      const l = await armazenamento.ler(id);
      if (!vivo) return;
      if (l.estado === 'ok') setInicial(claqueteDaMeta(l.roteiro.meta));
      else {
        avisar('Não consegui abrir a claquete deste roteiro.');
        voltar();
      }
    });
    return () => {
      vivo = false;
    };
  }, [id, inicial, email, abrirOTexto, avisar, voltar]);
  // o texto escrito aqui antes de a folha chegar: quem saiu ou recarregou o acha de volta. Até saber se ele está com
  // outra aba, a etapa espera
  const [procurar] = useState(() => !id && textosDaEtapa(email).length > 0);
  const guardado = useRef<TextoDaEtapa | null>(null);
  // com um roteiro ainda por nascer, nesta página ou guardado, o rascunho é a linha dele: o Novo começa em branco
  const [comeco, setComeco] = useState<{ vez: number; linha?: string; claquete?: ClaqueteDaEtapa }>(() => ({ vez: 0, linha: id || haRoteiroPorNascer() || textosDaEtapa(email).some((t) => t.sala && t.linha === lerRascunho()) ? undefined : lerRascunho() }));
  const [escrevendo, setEscrevendo] = useState(false);
  const [abertura, setAbertura] = useState<{ abrindo: boolean; retomando?: boolean; falha?: string }>({ abrindo: procurar });
  const { abrindo, retomando, falha } = abertura;
  const texto = useRef<HTMLTextAreaElement>(null);
  const compondo = useRef(false);
  const abrirQuandoFechar = useRef<(() => void) | null>(null);
  const naTela = useRef(true);
  useEffect(() => {
    naTela.current = true;
    adiantarTela('escrita');
    return () => {
      naTela.current = false;
      const t = guardado.current;
      if (t && !roteiroNascendo(t.id)) soltarTexto(t.id);
    };
  }, []);
  useLayoutEffect(() => {
    const campo = texto.current;
    campo?.setSelectionRange(campo.value.length, campo.value.length);
  }, [escrevendo, comeco]);
  // no celular, o aviso cai abaixo da dobra
  const avisoDaFalha = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const acoes = avisoDaFalha.current?.parentElement;
    if (!falha || !acoes) return;
    // a vaga do campo pode ainda estar abrindo e empurrar o aviso
    const abrindoAVaga = acoes.parentElement!.getAnimations({ subtree: true }).map((a) => a.finished);
    void Promise.allSettled(abrindoAVaga).then(() => acoes.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  }, [falha]);

  const quem = useCallback(
    (linha: string) => ({
      pessoa,
      aoNascer: () => lerRascunho() === linha && guardarRascunho(''),
      aoFalhar: (e: Error) => avisar(e.message || 'Não consegui começar o roteiro.'),
    }),
    [pessoa, avisar],
  );
  const abrirAFolha = useCallback(
    (novo: string) => {
      // o roteiro novo abre no workspace Decupagem da Dock (como no app de mesa), só ele (#610)
      abrirNaDecupagem(novo);
      seguiu(novo);
    },
    [seguiu],
  );
  const abrirNova = useCallback(
    (c: ClaqueteDaEtapa) => {
      const abrir = ({ comecarRoteiroNascendo }: NonNullable<ReturnType<typeof escritaBaixada>>) => {
        if (!naTela.current) return;
        const linha = guardado.current?.linha ?? lerRascunho() ?? '';
        const campo = texto.current;
        const agora = campo && atualizarTextoDaEtapa(email, guardado.current, campo.value, linha);
        const comeco = campo ? { texto: campo.value, cursor: campo.selectionEnd, guardado: agora && { ...agora, claquete: c } } : undefined;
        abrirAFolha(comecarRoteiroNascendo({ ...metaDaEtapa(c), comeco }, quem(linha)));
      };
      const escrita = escritaBaixada();
      if (escrita) return abrir(escrita);
      flushSync(() => {
        setEscrevendo(true);
        setAbertura({ abrindo: true });
      });
      texto.current?.focus();
      baixarAEscrita().then(
        (m) => {
          if (!compondo.current) return abrir(m);
          const prazo = setTimeout(() => abrirQuandoFechar.current?.(), COMPOSICAO_MS);
          abrirQuandoFechar.current = () => {
            abrirQuandoFechar.current = null;
            clearTimeout(prazo);
            abrir(m);
          };
        },
        async (e) => setAbertura({ abrindo: false, falha: (await fraseDoQueNaoChegou(e)) ?? 'Não consegui abrir a folha.' }),
      );
    },
    [email, abrirAFolha, quem],
  );
  /** Termina o Seguir que ficou no meio: só depois de saber do servidor se o roteiro existe, para não criar outro nem mexer
      no que um colega já escreveu. */
  const retomar = useCallback(
    async (t: TextoDaEtapa, c?: ClaqueteDaEtapa) => {
      setAbertura({ abrindo: true, retomando: true });
      let prazo: ReturnType<typeof setTimeout> | undefined;
      const demorou = new Promise<'demorou'>((ok) => (prazo = setTimeout(ok, RETOMAR_MS, 'demorou')));
      const falhou = (frase: string) => naTela.current && setAbertura({ abrindo: false, falha: frase });
      try {
        const chegou = await Promise.race([Promise.all([baixarAEscrita(), armazenamento.ler(t.id)]), demorou]);
        if (!naTela.current) return;
        if (chegou === 'demorou') return void falhou('O servidor está demorando a responder.');
        const [{ retomarRoteiro }, leitura] = chegou;
        const r = retomarRoteiro(t, leitura, c && { agora: metaDaEtapa(c), antes: t.claquete && metaDaEtapa(t.claquete) }, quem(t.linha));
        if ('erro' in r) return void falhou(r.erro);
        if ('abrir' in r) {
          if (lerRascunho() === t.linha) guardarRascunho('');
          largarOEnterSegurado();
          return abrirAFolha(r.abrir);
        }
        guardado.current = r.texto;
        setAbertura({ abrindo: false });
        if (r.aviso) avisar(r.aviso);
        else if (c) abrirNova(c);
      } catch (e) {
        falhou((await fraseDoQueNaoChegou(e)) ?? 'Não consegui abrir a folha.');
      } finally {
        clearTimeout(prazo);
      }
    },
    [quem, abrirAFolha, abrirNova, avisar],
  );
  const procurou = useRef(false);
  useEffect(() => {
    if (!procurar || procurou.current) return;
    procurou.current = true;
    void pegarTextoDaEtapa(email, { de: textoDe, outro }).then((t) => {
      if (!naTela.current) return void (t && soltarTexto(t.id));
      guardado.current = t;
      setAbertura({ abrindo: false });
      setEscrevendo(!!t);
      // a etapa monta de novo: com a linha e a claquete do texto, ou só para o foco voltar à linha
      setComeco(({ vez, linha }) => ({ vez: vez + 1, linha: t ? t.linha : linha, claquete: t?.claquete }));
      if (t?.sala && !t.falta) void retomar(t);
      void baixarAEscrita().then(
        (m) => m.completarRoteiros(pessoa, () => avisar('O texto que você deixou no Novo roteiro virou um roteiro. Ele está em Roteiros.')),
        () => {},
      );
    });
  }, [procurar, email, textoDe, outro, pessoa, retomar, avisar]);

  const seguir = useCallback(
    (c: ClaqueteDaEtapa, peloTeclado: boolean) => {
      if (abrindo) return;
      if (peloTeclado) largarOEnterSegurado();
      if (id) {
        guardarDaEtapa(id, c, inicial);
        // o roteiro que o servidor ainda não criou: o Seguir tenta de novo
        roteiroNascendo(id)?.tentarJa();
        return seguiu(id);
      }
      const t = guardado.current;
      if (t?.sala) void retomar(t, c);
      else abrirNova(c);
    },
    [id, inicial, seguiu, abrindo, retomar, abrirNova],
  );
  const mudouALinha = useCallback(
    (linha: string) => {
      const t = guardado.current;
      // a linha de um roteiro que ficou no meio é dele, e não o rascunho do próximo
      if (!t?.sala) guardarRascunho(linha);
      if (t) guardado.current = atualizarTextoDaEtapa(email, t, t.texto, linha);
    },
    [email],
  );
  return (
    <div className="pagina">
      {topo}
      {/* com a folha a caminho, o segundo toque de um clique duplo não tira o foco do texto */}
      <main className="tela-da-etapa" onMouseDown={abrindo ? (e) => e.target !== texto.current && e.preventDefault() : undefined}>
        <BotaoDeVoltar rotulo={rotuloDoVoltar} voltar={voltar} className="etapa-voltar" />
        {inicial !== undefined && (
          <EtapaDaClaquete
            key={id ?? `novo-${comeco.vez}`}
            inicial={inicial ?? comeco.claquete}
            rascunho={comeco.linha}
            mudouALinha={id ? undefined : mudouALinha}
            redator={id ? '' : (pessoa?.nome ?? '')}
            seguir={seguir}
            rotuloDoSeguir={id ? 'Seguir para o roteiro' : falha ? 'Tentar de novo' : 'Seguir para a decupagem'}
            abrindo={abrindo}
            acoes={falha && <p ref={avisoDaFalha} className="etapa-falha" role="alert">{falha}</p>}
            espera={
              escrevendo && (
                <textarea
                  ref={texto}
                  className="etapa-texto"
                  rows={4}
                  aria-label="O texto do roteiro"
                  defaultValue={guardado.current?.texto}
                  readOnly={retomando}
                  onInput={(e) => void (guardado.current = atualizarTextoDaEtapa(email, guardado.current, e.currentTarget.value, guardado.current?.linha ?? lerRascunho() ?? ''))}
                  onCompositionStart={() => void (compondo.current = true)}
                  onCompositionEnd={() => {
                    compondo.current = false;
                    abrirQuandoFechar.current?.();
                  }}
                />
              )
            }
          />
        )}
      </main>
    </div>
  );
}
