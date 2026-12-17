import { useState, type ReactNode } from 'react';
import { desfazerPassoDasPendencias, gravarNaAtracaoPelasPendencias } from '../dados/armazenamento';
import { NOME_DO_CAMPO, type AtracaoDasPendencias, type CampoDaAtracao } from '../modelo/faltasDasAtracoes';
import { Dobra } from './ArtesQueRecolhem';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';
import { FaltaDaCategoria, FaltaDasKeys, FaltaGravada, type Gravou } from './Falta';
import { Icone } from './icones';
import { ChipKey } from './pecasDosCadastros';
import { SeloDaPraca } from './SeloDaPraca';
import { Vagas } from './vagas';
import './atracaoComFalta.css';

/* Uma atração com falta, na aba Atrações das Pendências (#600): o cartão com o nome e, ao lado, a categoria (a que não
   tem categoria mostra só o nome), as faltas (a `Falta`: as keys e a categoria) e o valor gravado agora com "corrigir".
   A atração com mais de uma falta continua na lista depois de gravar uma, e só sai quando a última é resolvida. O nome
   abre o contexto, dentro do cartão: as keys de hoje, as claquetes que chegaram sem achar a atração e as Produções que a
   key liga; sem nada disso, o nome não abre. */

/** Uma gravação desta janela: o valor e o passo dos Resolvidos que a desfaz. */
export interface GravadoNaAtracao {
  campo: CampoDaAtracao;
  valor: string;
  passo: string;
}

const Keys = ({ keys }: { keys: readonly string[] }) => (
  <span className="pd-keys">
    {keys.map((k) => (
      <ChipKey key={k} k={{ id: k, key: k }} recem={false} />
    ))}
  </span>
);

/** O contexto para escrever a key: as keys de hoje, as claquetes que chegaram sem achar a atração e as Produções que a
    key liga. */
function ContextoDaAtracao({ atracao: a }: { atracao: AtracaoDasPendencias }) {
  return (
    <div className="pd-contexto">
      {a.keys.length > 0 && (
        <div className="pd-bloco">
          <h4>Keys de hoje</h4>
          <Keys keys={a.keys} />
        </div>
      )}
      {a.claquetes.length > 0 && (
        <div className="pd-bloco">
          <h4>Chegaram sem achar a atração</h4>
          <ul className="pd-lista-simples">
            {a.claquetes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}
      {a.ligaveis.length > 0 && (
        <div className="pd-bloco">
          <h4>{a.ligaveis.length === 1 ? 'A key liga a Produção que espera por ela' : `A key liga ${a.ligaveis.length} Produções que esperam por ela`}</h4>
          <ul className="pd-lista-simples">
            {a.ligaveis.map((p) => (
              <li key={p.id}>
                {p.claquete} <SeloDaPraca praca={p.praca} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/**
 * O cartão da atração com falta. `gravar` vai ao servidor; `corrigir` desfaz uma gravação desta janela. `inicial` (o
 * "corrigir") começa o campo das keys com o que tinha sido gravado.
 */
export function AtracaoComFalta({ atracao: a, categorias, gravados = [], inicial, gravar, corrigir, corrigindo = false }: { atracao: AtracaoDasPendencias; categorias: readonly string[]; gravados?: readonly GravadoNaAtracao[]; inicial?: string; gravar: (campo: CampoDaAtracao, valor: string | string[], mesmoAssim: boolean) => Promise<Gravou>; corrigir: (g: GravadoNaAtracao) => void; corrigindo?: boolean }) {
  const [aberta, setAberta] = useState(false);
  const temContexto = a.keys.length > 0 || a.claquetes.length > 0 || a.ligaveis.length > 0;
  const faltam = a.faltas.map((f) => f.campo);
  const feitos = gravados.filter((g) => !faltam.includes(g.campo));
  const nome = (
    <>
      <b>{a.nome}</b>
      {a.categoria && <span className="pd-categoria">{a.categoria}</span>}
    </>
  );
  return (
    <div className="pd-linha" data-linha={a.id}>
      {temContexto ? (
        <button type="button" className="pd-linha-nome" aria-expanded={aberta} onClick={() => setAberta((x) => !x)}>
          {nome}
          <Icone nome="baixo" tam={13} />
        </button>
      ) : (
        <span className="pd-linha-nome pd-so-nome">{nome}</span>
      )}
      <div className="pd-faltas">
        <Vagas itens={[...feitos.map((g) => ({ id: `gravado:${g.campo}`, g })), ...a.faltas.map((f) => ({ id: `falta:${f.campo}`, f }))]} chave={(x) => x.id}>
          {(x): ReactNode =>
            'g' in x ? (
              <FaltaGravada rotulo={NOME_DO_CAMPO[x.g.campo]} campo={x.g.campo} ocupado={corrigindo} corrigir={() => corrigir(x.g)}>
                {x.g.campo === 'keys' ? <Keys keys={x.g.valor.split(', ')} /> : <span className="pd-valor">{x.g.valor}</span>}
              </FaltaGravada>
            ) : x.f.campo === 'keys' ? (
              <FaltaDasKeys de={a.nome} palpite={x.f.palpite} inicial={inicial} gravar={(keys, mesmoAssim) => gravar('keys', keys, mesmoAssim)} />
            ) : (
              <FaltaDaCategoria de={a.nome} palpite={x.f.palpite} categorias={categorias} gravar={(c) => gravar('categoria', c, false)} />
            )
          }
        </Vagas>
      </div>
      {temContexto && (
        <Dobra dobrada={!aberta} className="pd-dobra">
          {aberta && <ContextoDaAtracao atracao={a} />}
        </Dobra>
      )}
    </div>
  );
}

/**
 * As gravações da aba Atrações: grava pelo servidor, guarda o que foi gravado nesta janela (o "corrigir") e abre a
 * caixinha do Desfazer. `reler` relê as Pendências; `depois(atracao)` passa o foco adiante.
 */
export function useGravarNasAtracoes({ reler, depois, avisar }: { reler: () => Promise<unknown>; depois: (a: AtracaoDasPendencias) => void; avisar: (texto: string) => void }) {
  const [gravados, setGravados] = useState<Record<string, GravadoNaAtracao[]>>({});
  const [iniciais, setIniciais] = useState<Record<string, string>>({});
  const [corrigindo, setCorrigindo] = useState<ReadonlySet<string>>(new Set());
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  const tirar = (id: string, passo: string) => setGravados(({ [id]: lista = [], ...outros }) => ({ ...outros, [id]: lista.filter((g) => g.passo !== passo) }));

  const desfazer = async (a: AtracaoDasPendencias, g: GravadoNaAtracao) => {
    try {
      await desfazerPassoDasPendencias(g.passo);
      tirar(a.id, g.passo);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'O servidor não desfez.');
    }
    await reler();
  };

  const gravar = async (a: AtracaoDasPendencias, campo: CampoDaAtracao, valor: string | string[], mesmoAssim: boolean): Promise<Gravou> => {
    let r: Awaited<ReturnType<typeof gravarNaAtracaoPelasPendencias>>;
    try {
      r = await gravarNaAtracaoPelasPendencias(a.id, campo, valor, mesmoAssim);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'O servidor não gravou.');
      return;
    }
    if ('conferir' in r) return { conferir: r.conferir };
    const g: GravadoNaAtracao = { campo, valor: Array.isArray(valor) ? valor.join(', ') : valor, passo: r.passo };
    setGravados((t) => ({ ...t, [a.id]: [...(t[a.id] ?? []).filter((x) => x.campo !== campo), g] }));
    setIniciais(({ [a.id]: _, ...outros }) => outros);
    const id = Date.now();
    const fechar = () => setCaixinha((c) => (c?.id === id ? null : c));
    setCaixinha({
      id,
      texto: (
        <>
          <b>{a.nome}</b>: {NOME_DO_CAMPO[campo]} {g.valor}
        </>
      ),
      desfazer: () => {
        setCaixinha((c) => (c?.id === id ? { ...c, ocupado: true } : c));
        void desfazer(a, g).finally(fechar);
      },
      fechar,
    });
    await reler();
    depois(a);
  };

  /** O "corrigir": desfaz a gravação, e o campo volta com o que tinha sido gravado. */
  const corrigir = async (a: AtracaoDasPendencias, g: GravadoNaAtracao) => {
    setCorrigindo((s) => new Set([...s, a.id]));
    if (g.campo === 'keys') setIniciais((i) => ({ ...i, [a.id]: g.valor }));
    setCaixinha(null);
    await desfazer(a, g);
    setCorrigindo((s) => new Set([...s].filter((x) => x !== a.id)));
  };

  return { gravados, iniciais, corrigindo, gravar, corrigir, caixinha: <CaixinhaDoDesfazer caixinha={caixinha} /> };
}
