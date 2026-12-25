import { useCallback, useEffect, useState } from 'react';
import {
  lerContagemDasProducoes,
  recarregarAsProducoes,
  type ContagemDasProducoes,
} from '../dados/armazenamento';
import { plural } from './pecasDaConfiguracao';

/* A carga das Produções na Configuração › Sistema (#375): a carga do Teable só serve para começar do zero. Com
   Produções guardadas, quem as mantém em dia é o aviso do Trello: o botão fica travado e a tela explica (o servidor
   recusa também, e o porquê dele aparece se chegar). Com o PROMeiro vazio, carrega e diz quantas entraram. */

export const POR_QUE_NAO_CARREGA =
  'Com Produções guardadas, a carga do Teable não roda: quem as mantém em dia é o aviso do Trello. Ela só serve para começar do zero, com o PROMeiro vazio.';

/** O resumo da seção: quantas há e se a carga roda. */
export const resumoDaCarga = (c: ContagemDasProducoes | null, falha: string) =>
  falha && !c
    ? 'não consegui ler'
    : !c
      ? 'lendo…'
      : !c.ligado
        ? 'sem a produção da arte'
        : c.total
          ? `${plural(c.total, 'Produção guardada', 'Produções guardadas')}`
          : 'vazio · pode carregar';

/** A contagem lida e a carga: a seção mostra o resumo, e o corpo dela, o resto. */
export function useCargaDasProducoes(
  ler: () => Promise<ContagemDasProducoes> = lerContagemDasProducoes,
  recarregar: () => Promise<{
    linhas: number;
    novas: number;
  }> = recarregarAsProducoes,
) {
  const [contagem, setContagem] = useState<ContagemDasProducoes | null>(null);
  const [falha, setFalha] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [feito, setFeito] = useState('');
  const atualizar = useCallback(
    () =>
      ler().then(setContagem, (e) =>
        setFalha(e instanceof Error ? e.message : String(e)),
      ),
    [ler],
  );
  useEffect(() => {
    void atualizar();
  }, [atualizar]);
  const carregar = async () => {
    setCarregando(true);
    setFalha('');
    setFeito('');
    try {
      const r = await recarregar();
      setFeito(
        `${plural(r.novas, 'Produção carregada', 'Produções carregadas')} de ${plural(r.linhas, 'linha', 'linhas')} da produção da arte.`,
      );
    } catch (e) {
      setFalha(e instanceof Error ? e.message : String(e));
    } finally {
      setCarregando(false);
      await atualizar();
    }
  };
  return { contagem, falha, carregando, feito, carregar };
}

type Carga = ReturnType<typeof useCargaDasProducoes>;

/** Se o corpo da seção tem o que mostrar: sem poder carregar (no celular), só o que impede a carga ou o erro. */
export const temCorpoDaCarga = (
  { contagem, falha }: Pick<Carga, 'contagem' | 'falha'>,
  podeMudar: boolean,
) =>
  podeMudar ||
  !!falha ||
  (!!contagem && (!contagem.ligado || contagem.total > 0));

export function CargaDasProducoes({
  carga: { contagem, falha, carregando, feito, carregar },
  podeMudar = true,
}: {
  carga: Carga;
  podeMudar?: boolean;
}) {
  const travado = !contagem?.podeRecarregar || carregando;
  return (
    <div className='cfg-carga'>
      {/* quantas há fica no resumo do topo da seção; aqui, só o que impede a carga */}
      {contagem && !contagem.ligado && (
        <p className='cfg-nota'>
          A produção da arte do Teable não está configurada: não há o que
          carregar.
        </p>
      )}
      {contagem?.ligado && contagem.total > 0 && (
        <p className='cfg-carga-porque' role='note'>
          {POR_QUE_NAO_CARREGA}
        </p>
      )}
      {feito && (
        <p className='cfg-nota' role='status'>
          {feito}
        </p>
      )}
      {falha && (
        <p className='cfg-falha' role='alert'>
          {falha}
        </p>
      )}
      {/* no celular, só consulta (como as outras seções do Sistema) */}
      {podeMudar && (
        <button
          type='button'
          className='botao'
          disabled={travado}
          onClick={() => void carregar()}
          title={
            contagem?.ligado && contagem.total ? POR_QUE_NAO_CARREGA : undefined
          }
        >
          {carregando ? 'Carregando…' : 'Carregar do Teable'}
        </button>
      )}
    </div>
  );
}
