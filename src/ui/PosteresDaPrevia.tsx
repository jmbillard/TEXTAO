import { useEffect, useState } from 'react';
import { conferirPosteresDoPacote, gravarPosteresDoPacote } from '../dados/armazenamento';
import { abrirPacote, emBase64, emLotes, filtrarPosteres, type PosterDoPacote } from '../filmes/pacoteDePosteres';
import { BuscaNaLupa } from './BuscaNaLupa';
import { BolinhaDeEstado, useSeletorDeArquivos } from './pecas';
import './posteresDaPrevia.css';

/* Os pôsteres das prévias na Configuração (a seção Filmes): o administrador escolhe o pacote (.zip), confere a prévia
   (quantos, quais já têm pôster no PROMeiro e vão ser trocados, o que ficou de fora) e grava. O PROMeiro guarda cada
   um como a cópia do pôster do filme, e os Filmes passam a ler dela; o Teable não recebe nada daqui. */

type Etapa =
  | { tipo: 'parado' }
  | { tipo: 'abrindo' }
  | { tipo: 'previa'; posteres: PosterDoPacote[]; avisos: string[]; jaTem: Set<string> }
  | { tipo: 'gravando'; feitos: number; total: number }
  | { tipo: 'pronto'; gravados: number; recusados: { rec: string; motivo: string }[] };

const plural = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

export function PosteresDaPrevia({ podeMudar }: { podeMudar: boolean }) {
  const [etapa, setEtapa] = useState<Etapa>({ tipo: 'parado' });
  const [falha, setFalha] = useState('');
  const [busca, setBusca] = useState('');

  const abrir = async (arquivos: File[]) => {
    setFalha('');
    setBusca('');
    setEtapa({ tipo: 'abrindo' });
    try {
      const { posteres, avisos } = await abrirPacote(arquivos[0]);
      if (!posteres.length) throw new Error('O pacote não tem nenhum pôster com o registro do filme.');
      const { jaTem } = await conferirPosteresDoPacote(posteres.map((p) => p.rec));
      setEtapa({ tipo: 'previa', posteres, avisos, jaTem: new Set(jaTem) });
    } catch (e) {
      setFalha(e instanceof Error ? e.message : String(e));
      setEtapa({ tipo: 'parado' });
    }
  };
  const seletor = useSeletorDeArquivos((a) => void abrir(a), true, '.zip,application/zip');

  const gravar = async (posteres: PosterDoPacote[]) => {
    setFalha('');
    let gravados = 0;
    const recusados: { rec: string; motivo: string }[] = [];
    setEtapa({ tipo: 'gravando', feitos: 0, total: posteres.length });
    try {
      for (const lote of emLotes(posteres)) {
        const r = await gravarPosteresDoPacote(lote.map((p) => ({ rec: p.rec, mime: p.mime, dados: emBase64(p.dados) })));
        gravados += r.gravados.length;
        recusados.push(...r.recusados);
        setEtapa({ tipo: 'gravando', feitos: gravados + recusados.length, total: posteres.length });
      }
      setEtapa({ tipo: 'pronto', gravados, recusados });
    } catch (e) {
      // o que já foi gravado fica; subir o mesmo pacote de novo grava tudo outra vez, sem repetir
      setFalha(`${e instanceof Error ? e.message : String(e)} ${gravados ? `${plural(gravados, 'pôster ficou gravado', 'pôsteres ficaram gravados')}; ` : ''}suba o pacote de novo para continuar.`);
      setEtapa({ tipo: 'pronto', gravados, recusados });
    }
  };

  return (
    <div className="cfg-posteres" data-etapa={etapa.tipo}>
      <div className="cfg-posteres-topo">
        <span>
          <strong>Pôsteres das prévias</strong>
          <span className="cfg-nota">O pacote (.zip) com o pôster de cada filme. O PROMeiro guarda cada um, no lugar do que já tinha, e os Filmes passam a mostrar daqui.</span>
        </span>
        {(etapa.tipo === 'parado' || etapa.tipo === 'pronto') && (
          <button type="button" className="botao" disabled={!podeMudar} onClick={seletor.abrir}>
            Subir pacote de pôsteres
          </button>
        )}
        {seletor.elemento}
      </div>
      {falha && <p className="cfg-falha" role="alert">{falha}</p>}
      {etapa.tipo === 'abrindo' && <p className="cfg-lendo">Abrindo o pacote…</p>}
      {etapa.tipo === 'previa' && <PreviaDoPacote {...etapa} busca={busca} setBusca={setBusca} gravar={() => void gravar(etapa.posteres)} cancelar={() => setEtapa({ tipo: 'parado' })} />}
      {etapa.tipo === 'gravando' && (
        <p className="cfg-teams-estado" role="status">
          <BolinhaDeEstado estado="produzindo" /> Gravando {etapa.feitos.toLocaleString('pt-BR')} de {plural(etapa.total, 'pôster', 'pôsteres')}…
        </p>
      )}
      {etapa.tipo === 'pronto' && (
        <>
          <p className="cfg-teams-estado" role="status">
            <BolinhaDeEstado estado={etapa.recusados.length ? 'falta' : 'ok'} /> {plural(etapa.gravados, 'pôster gravado', 'pôsteres gravados')} no PROMeiro
            {etapa.recusados.length ? ` · ${plural(etapa.recusados.length, 'recusado', 'recusados')}` : ''}.
          </p>
          {etapa.recusados.length > 0 && (
            <ul className="cfg-posteres-avisos">
              {etapa.recusados.map((r) => (
                <li key={r.rec}>
                  <code>{r.rec}</code>: {r.motivo}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function PreviaDoPacote({ posteres, avisos, jaTem, busca, setBusca, gravar, cancelar }: { posteres: PosterDoPacote[]; avisos: string[]; jaTem: Set<string>; busca: string; setBusca: (v: string) => void; gravar: () => void; cancelar: () => void }) {
  // as miniaturas: um endereço por imagem do pacote, liberado quando a prévia some
  // (criados no efeito: o modo estrito monta, desmonta e monta de novo, e o endereço liberado não volta)
  const [enderecos, setEnderecos] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    const m = new Map(posteres.map((p) => [p.rec, URL.createObjectURL(new Blob([p.dados as BlobPart], { type: p.mime }))]));
    setEnderecos(m);
    return () => m.forEach((u) => URL.revokeObjectURL(u));
  }, [posteres]);
  const vistos = filtrarPosteres(posteres, busca);
  const trocados = posteres.filter((p) => jaTem.has(p.rec)).length;
  return (
    <div className="cfg-posteres-previa">
      <div className="cfg-posteres-resumo">
        <p className="cfg-teams-estado" role="status">
          {plural(posteres.length, 'pôster', 'pôsteres')} no pacote · {trocados ? `${plural(trocados, 'filme já tem', 'filmes já têm')} pôster no PROMeiro, que ${trocados === 1 ? 'vai ser trocado' : 'vão ser trocados'}` : 'nenhum filme tem pôster no PROMeiro ainda'}
          {avisos.length ? ` · ${plural(avisos.length, 'linha ficou', 'linhas ficaram')} de fora` : ''}
        </p>
        <BuscaNaLupa valor={busca} mudar={setBusca} ativa dica="Buscar filme no pacote" rotulo="Buscar filme no pacote" />
      </div>
      {avisos.length > 0 && (
        <details className="cfg-posteres-fora">
          <summary>O que ficou de fora</summary>
          <ul className="cfg-posteres-avisos">
            {avisos.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </details>
      )}
      <ul className="cfg-posteres-grade" aria-label="Pôsteres do pacote">
        {vistos.map((p) => (
          <li key={p.rec} className={jaTem.has(p.rec) ? 'cfg-posteres-troca' : ''} title={p.previa ? `${p.titulo} · ${p.previa}` : p.titulo}>
            <img src={enderecos.get(p.rec)} alt="" />
            <span className="cfg-posteres-nome">{p.titulo}</span>
            <span className="cfg-posteres-ano">
              {p.ano ?? 's/ ano'}
              {jaTem.has(p.rec) ? ' · troca' : ''}
            </span>
          </li>
        ))}
      </ul>
      {!vistos.length && <p className="cfg-nota">Nenhum filme do pacote com essa busca.</p>}
      <div className="cfg-posteres-acoes">
        <button type="button" className="botao primario" onClick={gravar}>
          Gravar {plural(posteres.length, 'pôster', 'pôsteres')}
        </button>
        <button type="button" className="botao-texto" onClick={cancelar}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
