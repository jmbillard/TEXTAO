/* A tela da etapa da claquete (Jean, 19/12): o Novo roteiro começa por ela (#/roteiros/novo), e o roteiro que veio dela
   volta para ela com a claquete preenchida (#/roteiros/<id>/claquete). No Novo, o Seguir cria o roteiro no servidor já
   com a claquete; no que já existe, o Seguir deixa a claquete para a folha gravar (`guardarDaEtapa`). A linha do Novo
   que ficou sem seguir volta como estava (o rascunho, neste navegador). A troca para a folha passa por um véu (rodada 8:
   "seguir para a decupagem faz tudo sambar na tela… deveria ser uma transição clara e suave"). */
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { armazenamento, comecarPelaClaquete } from '../dados/armazenamento';
import type { ClaqueteDaEtapa } from '../modelo/linhaDaClaquete';
import type { Pessoa } from '../modelo/tipos';
import { EtapaDaClaquete } from './EtapaDaClaquete';
import { claqueteDaMeta, claqueteLembrada, guardarDaEtapa } from './claqueteDaEtapa';
import { BotaoDeVoltar } from './pecas';
import { abrirNaDecupagem } from './folha/workspaceGuardado';
import { msDoToken } from './msDoToken';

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

/** Quanto o véu espera a folha se arrumar antes de sair; o cobrir e o sair são os do CSS (`--rapido` e `--dobra`). */
const ARRUMAR_MS = 900;

/** O véu da troca: cobre a tela, a troca acontece por baixo, e ele sai devagar. Quem pede menos movimento vê a troca direta. */
export function VeuDaTroca({ trocar, fim }: { trocar: () => void; fim: () => void }) {
  const [fase, setFase] = useState<'cobrindo' | 'coberto' | 'saindo'>('cobrindo');
  useEffect(() => {
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      trocar();
      fim();
      return;
    }
    const cobrir = msDoToken('--rapido');
    const t1 = setTimeout(() => (trocar(), setFase('coberto')), cobrir);
    const t2 = setTimeout(() => setFase('saindo'), cobrir + ARRUMAR_MS);
    const t3 = setTimeout(fim, cobrir + ARRUMAR_MS + msDoToken('--dobra'));
    return () => (clearTimeout(t1), clearTimeout(t2), clearTimeout(t3));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div className="etapa-veu" data-fase={fase} aria-hidden="true" />;
}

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
  /** a etapa terminou: a folha do roteiro abre (o app cobre a troca com o véu, `VeuDaTroca`) */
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
  const [seguindo, setSeguindo] = useState(false);
  const seguir = useCallback(
    async (c: ClaqueteDaEtapa) => {
      setSeguindo(true);
      try {
        if (id) {
          guardarDaEtapa(id, c);
          seguiu(id);
          return;
        }
        const novo = await comecarPelaClaquete(c.titulo, { programa: c.programa, praca: c.praca, selo: c.selo, duracaoAlvoSeg: c.duracaoAlvoSeg });
        // o servidor põe de redator quem começa: outro nome escolhido na etapa vai pela folha
        guardarDaEtapa(novo.id, c);
        guardarRascunho('');
        // o roteiro novo abre no workspace Decupagem da Dock (como no app de mesa), só ele (#610)
        abrirNaDecupagem(novo.id);
        seguiu(novo.id);
      } catch (e) {
        setSeguindo(false);
        avisar(e instanceof Error ? e.message : 'Não consegui começar o roteiro.');
      }
    },
    [id, avisar, seguiu],
  );
  return (
    <div className="pagina">
      {topo}
      <main className="tela-da-etapa">
        <BotaoDeVoltar rotulo={rotuloDoVoltar} voltar={voltar} className="etapa-voltar" />
        {inicial !== undefined && (
          <EtapaDaClaquete
            key={id ?? 'novo'}
            inicial={inicial ?? undefined}
            rascunho={id ? undefined : lerRascunho()}
            mudouALinha={id ? undefined : guardarRascunho}
            redator={id ? '' : (pessoa?.nome ?? '')}
            seguir={(c) => void seguir(c)}
            rotuloDoSeguir={id ? 'Seguir para o roteiro' : 'Seguir para a decupagem'}
            seguindo={seguindo}
          />
        )}
      </main>
    </div>
  );
}
