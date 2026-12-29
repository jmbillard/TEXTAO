/* A tela da etapa da claquete (Jean, 19/12): o Novo roteiro começa por ela (#/roteiros/novo), e o roteiro que veio dela
   volta para ela com a claquete preenchida (#/roteiros/<id>/claquete). No Novo, o Seguir abre a folha na hora e o
   servidor cria o roteiro por trás (`dados/roteiroNascendo.ts`); no que já existe, o Seguir deixa a claquete para a
   folha gravar (`guardarDaEtapa`). A etapa vem no pacote inicial e pede o módulo da folha ao montar: quem segue antes de
   ele chegar escreve num campo da própria etapa, e a folha abre sozinha com esse texto. A linha do Novo que ficou sem seguir volta como
   estava (o rascunho, neste navegador). A troca para a folha passa por um véu (rodada 8:
   "seguir para a decupagem faz tudo sambar na tela… deveria ser uma transição clara e suave"). */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { armazenamento } from '../dados/armazenamento';
import { haRoteiroPorNascer, roteiroNascendo } from '../dados/nascimentos';
import { atualizarTextoDaEtapa, textoSemRoteiro, textosDaEtapa, type TextoDaEtapa } from '../dados/textoDaEtapa';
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

export function TelaDaEtapa({
  id,
  topo,
  pessoa,
  voltar,
  rotuloDoVoltar,
  seguiu,
  avisar,
}: {
  /** o roteiro que já existe; sem ele, o Novo */
  id?: string;
  topo: ReactNode;
  pessoa?: Pessoa;
  voltar: () => void;
  rotuloDoVoltar: string;
  /** a etapa terminou: a folha do roteiro abre na mesma vez da tecla, por baixo do véu do app (`VeuDaTroca`) */
  seguiu: (id: string) => void;
  avisar: (t: string) => void;
}) {
  // o roteiro que já existe: a claquete lembrada pela folha (a mais nova), ou a do servidor
  const [inicial, setInicial] = useState<ClaqueteDaEtapa | null | undefined>(() => (id ? claqueteLembrada(id) ?? undefined : null));
  useEffect(() => {
    if (!id || inicial !== undefined) return;
    let vivo = true;
    void armazenamento.ler(id).then((l) => {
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
  }, [id, inicial, avisar, voltar]);
  // com um roteiro ainda por nascer, o rascunho é a linha dele: o Novo começa em branco
  const email = pessoa?.email ?? '';
  // o texto escrito aqui antes de a folha chegar: quem saiu ou recarregou o acha de volta
  const [deAntes] = useState(() => (id ? null : (textosDaEtapa(email).filter((t) => !t.sala).at(-1) ?? null)));
  const guardado = useRef<TextoDaEtapa | null>(deAntes);
  const [comeco, setComeco] = useState(() => ({ vez: 0, linha: (id || haRoteiroPorNascer() ? undefined : lerRascunho()) ?? deAntes?.linha }));
  const [escrevendo, setEscrevendo] = useState(!!deAntes);
  const [abertura, setAbertura] = useState<{ abrindo: boolean; falha?: string }>({ abrindo: false });
  const { abrindo, falha } = abertura;
  const texto = useRef<HTMLTextAreaElement>(null);
  const compondo = useRef(false);
  const abrirQuandoFechar = useRef<(() => void) | null>(null);
  const naTela = useRef(true);
  useEffect(() => {
    naTela.current = true;
    adiantarTela('escrita');
    return () => void (naTela.current = false);
  }, []);
  useLayoutEffect(() => {
    const campo = texto.current;
    campo?.setSelectionRange(campo.value.length, campo.value.length);
  }, [escrevendo]);
  useEffect(() => {
    if (id || guardado.current) return;
    let vivo = true;
    const recomecar = (linha?: string) => setComeco(({ vez }) => ({ vez: vez + 1, linha }));
    void textoSemRoteiro(email, ({ linha }) => {
      if (lerRascunho() !== linha) return;
      guardarRascunho('');
      if (naTela.current) recomecar();
    }).then((t) => {
      if (!vivo || !t || texto.current) return;
      guardado.current = t;
      if (!lerRascunho()) recomecar(t.linha);
      setEscrevendo(true);
    });
    return () => void (vivo = false);
  }, [id, email]);
  // no celular, o aviso cai abaixo da dobra
  const avisoDaFalha = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const acoes = avisoDaFalha.current?.parentElement;
    if (!falha || !acoes) return;
    // a vaga do campo pode ainda estar abrindo e empurrar o aviso
    const abrindoAVaga = acoes.parentElement!.getAnimations({ subtree: true }).map((a) => a.finished);
    void Promise.allSettled(abrindoAVaga).then(() => acoes.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  }, [falha]);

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
      const abrir = ({ comecarRoteiroNascendo }: NonNullable<ReturnType<typeof escritaBaixada>>) => {
        if (!naTela.current) return;
        const linha = lerRascunho();
        const campo = texto.current;
        const comeco = campo ? { texto: campo.value, cursor: campo.selectionEnd, guardado: atualizarTextoDaEtapa(email, guardado.current, campo.value, linha ?? '') } : undefined;
        const novo = comecarRoteiroNascendo(
          { titulo: c.titulo, redator: c.redator, deFora: metaDoRoteiroNovo(c), comeco },
          {
            pessoa,
            aoNascer: () => lerRascunho() === linha && guardarRascunho(''),
            aoFalhar: (e) => avisar(e.message || 'Não consegui começar o roteiro.'),
          },
        );
        // o roteiro novo abre no workspace Decupagem da Dock (como no app de mesa), só ele (#610)
        abrirNaDecupagem(novo);
        seguiu(novo);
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
    [id, inicial, pessoa, email, avisar, seguiu, abrindo],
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
            inicial={inicial ?? undefined}
            rascunho={comeco.linha}
            mudouALinha={id ? undefined : guardarRascunho}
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
                  onInput={(e) => void (guardado.current = atualizarTextoDaEtapa(email, guardado.current, e.currentTarget.value, lerRascunho() ?? ''))}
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
