import { useCallback, useEffect, useState } from 'react';
import type { UltimoEnvio } from '../dados/armazenamento';
import { SeletorComIcones } from './IconeDoSeletor';
import { Icone } from './icones';
import { atalho, quandoFoiAprovado, trocarComTransicao } from './util';

/* A leitura na folha de escrita (saiu da `TelaDeEscrita`, #460): a Folha (#193, #231), que esconde tudo menos a folha,
   com a barra de sair dela; e o aviso de quem lê, o "só lendo" e o último envio aberto pela Pauta (#197). */

/** A Folha: entra e sai numa transição da página (a folha muda de cara no lugar), também pelo Ctrl+Shift+L (⌘⇧L no Mac,
    com o cursor no texto). Com o movimento reduzido, direto. */
export function useExibicaoFolha(inicial = false) {
  const [naFolha, setNaFolha] = useState(inicial);
  const alternar = useCallback(() => trocarNoLugar(() => setNaFolha((v) => !v)), []);
  const sair = useCallback(() => trocarNoLugar(() => setNaFolha(false)), []);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.code === 'KeyL') {
        e.preventDefault();
        alternar();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [alternar]);
  return { naFolha, alternar, sair };
}

/** Entrar e sair da Folha sem a página pular (19/12/2026: "sair do modo folha faz a folha toda pular"): o trecho que
    estava no alto da tela continua na mesma altura depois da troca, que muda a largura e a altura de tudo. */
function trocarNoLugar(trocar: () => void) {
  const trechos = [...document.querySelectorAll<HTMLElement>('.texto-escrita > p')];
  const ancora = trechos.find((p) => p.getBoundingClientRect().bottom > 0) ?? null;
  const antes = ancora?.getBoundingClientRect().top ?? 0;
  trocarComTransicao(trocar, () => {
    if (!ancora?.isConnected) return;
    const desvio = ancora.getBoundingClientRect().top - antes;
    if (Math.abs(desvio) >= 1) window.scrollBy({ top: desvio, behavior: 'instant' as ScrollBehavior });
  });
}

/** As duas escritas que a Folha mostra (#460, nota do usuário no J3): o texto corrido ou as colunas. */
const ESCRITAS_DA_FOLHA = [
  { id: 'texto', nome: 'Texto corrido', icone: 'corrido', dica: 'A Folha em texto corrido' },
  { id: 'colunas', nome: 'Colunas', icone: 'colunas', dica: 'A Folha em colunas: vídeo e áudio' },
] as const;

/** Na Folha, só a folha: o topo, a barra, as artes e o rodapé saem; ficam a escolha entre o texto corrido e as colunas
    e o caminho de volta, o "Sair da Folha", botão principal (o atalho só aparece com o teclado). O .docx mora no "···". */
export function SairDaFolha({ visao, trocarVisao, sair }: { visao: 'texto' | 'colunas'; trocarVisao: (v: 'texto' | 'colunas') => void; sair: () => void }) {
  return (
    <div className="sair-da-folha" role="toolbar" aria-label="Folha">
      <SeletorComIcones
        className="sair-da-folha-escrita"
        rotulo="A Folha em"
        dado="escrita"
        opcoes={ESCRITAS_DA_FOLHA.map((o) => ({ id: o.id, nome: o.nome, icone: <Icone nome={o.icone} tam={14} traco={2} />, dica: o.dica }))}
        escolhida={visao}
        escolher={trocarVisao}
      />
      <button type="button" className="botao primario" onClick={sair}>
        Sair da Folha <kbd className="so-no-teclado">{atalho('Mod-Shift-l')}</kbd>
      </button>
    </div>
  );
}

/** O aviso de quem lê: com o `envio`, a edição, que lê o último aprovado (#197, #460), e o texto novo que ainda espera a
    aprovação; sem ele, quem só lê o roteiro e quem escreve nele (`autor`). */
export function AvisoDeLeitura({ envio, autor }: { envio?: UltimoEnvio; autor?: string }) {
  if (envio)
    return (
      <p className="escrita-so-lendo escrita-do-envio" role="status">
        <Icone nome="olho" tam={15} traco={2} />
        <span>
          Você está lendo <b>o último aprovado</b>, {quandoFoiAprovado(envio.envio.em)}: a versão que vale para a edição.
          {envio.emAprovacao && (
            <>
              {' '}
              <b>Há um texto novo em aprovação</b>: ele chega aqui quando for aprovado.
            </>
          )}
        </span>
      </p>
    );
  return (
    <p className="escrita-so-lendo" role="status">
      <Icone nome="olho" tam={15} traco={2} />
      <span>
        Você está <b>só lendo</b>: quem escreve é {autor || 'o redator'} e quem {autor ? 'ele ou ela' : 'ele'} convidar. Selecione um trecho para comentar.
      </span>
    </p>
  );
}
