import { useEffect, useState } from 'react';
import { useTelaDeCelular } from './faixa';
import { lerEtiquetasDaEdicao, pode, salvarEtiquetasDaEdicao } from '../dados/armazenamento';
import { TONS, etiquetaComparavel, recusaDaListaDaEdicao, type EtiquetaDaEdicao } from '../modelo/etiquetas';
import { EtiquetaDoCard } from './Etiquetas';
import { SecaoDaConfiguracao, casaComABusca } from './pecasDaConfiguracao';
import { Icone } from './icones';
import { plural } from './util';
import { Vagas } from './vagas';
import { BotaoDeIncluir } from './pecas';

/* A lista das etiquetas da edição (#237), na Configuração › Edição: quem monta a pauta (a permissão "pauta")
   inclui, renomeia, tira e escolhe a cor de cada uma, de um dos dez tons da paleta. As automáticas (Aguardando
   arte e Alteração) ficam no alto da lista: muda o nome e a cor, não se tiram (a lixeira fica desativada). A
   pré-visualização é a mesma pílula do card. */

let novas = 0;

/** As automáticas primeiro, as outras na ordem da lista; cada uma com a posição dela no rascunho. */
const automaticasNoAlto = (lista: readonly EtiquetaDaEdicao[]) =>
  lista.map((e, i) => ({ e, i })).sort((a, b) => Number(!!b.e.automatica) - Number(!!a.e.automatica));

export function SecaoDasEtiquetasDaEdicao({ busca, avisar }: { busca: string; avisar: (t: string) => void }) {
  const [salva, setSalva] = useState<EtiquetaDaEdicao[] | null>(null);
  const [rascunho, setRascunho] = useState<EtiquetaDaEdicao[] | null>(null);
  const [falha, setFalha] = useState('');
  const [salvando, setSalvando] = useState(false);
  useEffect(() => {
    lerEtiquetasDaEdicao().then(
      (l) => (setSalva(l), setRascunho(l)),
      (e) => setFalha(e instanceof Error ? e.message : 'Não consegui ler as etiquetas.'),
    );
  }, []);
  // no celular, só leitura (a etiqueta e a cor), como os turnos
  const celular = useTelaDeCelular();
  const podeMudar = pode('pauta') && !celular;
  if (busca && !casaComABusca(busca, 'etiquetas da edição', ...(salva ?? []).map((e) => e.nome))) return null;
  const mudou = !!rascunho && JSON.stringify(rascunho) !== JSON.stringify(salva);
  const recusa = rascunho ? recusaDaListaDaEdicao(rascunho) : '';
  const trocar = (i: number, e: Partial<EtiquetaDaEdicao>) => setRascunho((r) => r && r.map((x, j) => (j === i ? { ...x, ...e } : x)));
  const salvar = () => {
    if (!rascunho || recusa) return;
    setSalvando(true);
    salvarEtiquetasDaEdicao(rascunho).then(
      (l) => {
        setSalva(l);
        setRascunho(l);
        setSalvando(false);
        avisar('As etiquetas da edição foram salvas.');
      },
      (e) => {
        setSalvando(false);
        avisar(e instanceof Error ? e.message : 'Não salvou as etiquetas.');
      },
    );
  };
  return (
    <SecaoDaConfiguracao
        id="cfg-etiquetas-edicao"
        secao="etiquetas-da-edicao"
        icone="etiqueta"
        titulo="Etiquetas da edição"
        ajuda="As etiquetas que quem edita põe em cada claquete da Pauta, no card aberto. Aguardando arte e Alteração são automáticas: aparecem e somem pela regra (as artes da Produção). Ficam no PROMeiro."
        cor={falha ? 'falta' : 'ok'}
        conta={salva ? { n: salva.length, rotulo: plural(salva.length, 'etiqueta', 'etiquetas') } : undefined}
        resumo={salva ? '' : falha ? 'não consegui ler' : 'lendo…'}
        mudaNoComputador
    >
        {falha && <p className="cfg-falha">{falha}</p>}
        <ul className="cfg-etiquetas">
          {/* a etiqueta nova abre a vaga e a tirada fecha (#261) */}
          <Vagas como="li" itens={automaticasNoAlto(rascunho ?? [])} chave={(x) => x.e.id}>
            {({ e, i }) => (
            <div className="cfg-etiqueta" data-etiqueta={e.id}>
              <EtiquetaDoCard e={{ nome: e.nome || '…', automatica: !!e.automatica, tom: e.cor }} />
              {podeMudar && (
                <>
                  <input className="cfg-etiqueta-nome" value={e.nome} maxLength={40} aria-label={`O nome da etiqueta ${e.nome}`} onChange={(ev) => trocar(i, { nome: ev.target.value })} />
                  <span className="cfg-etiqueta-tons" role="radiogroup" aria-label={`A cor de ${e.nome}`}>
                    {Array.from({ length: TONS }, (_, t) => (
                      <button key={t} type="button" role="radio" aria-checked={e.cor === t} aria-label={`Tom ${t + 1}`} className="cfg-etiqueta-tom" data-tom={t} onClick={() => trocar(i, { cor: t })} />
                    ))}
                  </span>
                  <button
                    type="button"
                    className="botao-icone pequeno cfg-etiqueta-tirar"
                    aria-label={`Tirar ${e.nome}`}
                    aria-disabled={e.automatica || undefined}
                    title={e.automatica ? `${e.nome} é automática: segue a regra e não se tira.` : undefined}
                    onClick={() => !e.automatica && setRascunho((r) => r && r.filter((_, j) => j !== i))}
                  >
                    <Icone nome="lixo" tam={14} traco={1.8} />
                  </button>
                </>
              )}
            </div>
            )}
          </Vagas>
        </ul>
        {podeMudar && rascunho && (
          <div className="cfg-mais cfg-etiquetas-acoes">
            <BotaoDeIncluir onClick={() => setRascunho((r) => r && [...r, { id: `etiqueta-${Date.now().toString(36)}-${++novas}`, nome: '', cor: r.length % TONS }])}>
              + Nova etiqueta
            </BotaoDeIncluir>
            {mudou && (
              <>
                {recusa && <span className="cfg-falha">{recusa}</span>}
                <button type="button" className="botao primario" disabled={!!recusa || salvando} onClick={salvar}>
                  {salvando ? 'Salvando…' : 'Salvar as etiquetas'}
                </button>
                <button type="button" className="botao-texto" onClick={() => setRascunho(salva)}>
                  Desfazer as mudanças
                </button>
              </>
            )}
          </div>
        )}
        {rascunho && rascunho.some((e) => !etiquetaComparavel(e.nome)) && <p className="cfg-nota">Dê um nome à etiqueta nova antes de salvar.</p>}
    </SecaoDaConfiguracao>
  );
}
