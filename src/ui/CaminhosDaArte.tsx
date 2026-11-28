import { useEffect, useState, useSyncExternalStore } from 'react';
import { nomeNoFim, type CaminhosDaArte as Caminhos, type NosDoisSistemas } from '../modelo/caminhosDaArte';
import { baseDaEdicao, pastaDaEdicao } from '../modelo/basesDaEdicao';
import { categoriaDaAtracao } from '../modelo/vocabularios';
import { Icone } from './icones';
import { copiarTexto, ehMac } from './util';
import './caminhosDaArte.css';

/* Os caminhos da arte (#202): a pasta de saída (em destaque: é de onde a edição pega o render) e o projeto (o `.aep`)
   de uma Produção, cada um com o copiar, em Windows e Mac. A mesma peça na ficha da claquete da Pauta e no card aberto
   de Produções. Sem caminho, quem usa não põe a peça: nada aparece. */

type Sistema = 'win' | 'mac';
const NOME_DO_SISTEMA: Record<Sistema, string> = { win: 'Windows', mac: 'Mac' };
const outro = (s: Sistema): Sistema => (s === 'win' ? 'mac' : 'win');

/* O sistema escolhido vale para todos os caminhos à vista (as Produções da ficha, as duas telas) e fica lembrado neste
   navegador; sem escolha, o de quem vê. */
const LEMBRADO = 'promeiro.caminhos-da-arte.sistema';
function lembrado(): Sistema | null {
  try {
    const v = localStorage.getItem(LEMBRADO);
    return v === 'win' || v === 'mac' ? v : null;
  } catch {
    return null;
  }
}
let sistemaAgora: Sistema | null = null;
const ouvintes = new Set<() => void>();
const lerSistema = (): Sistema => (sistemaAgora ??= lembrado() ?? (ehMac ? 'mac' : 'win'));
function escolherSistema(s: Sistema) {
  sistemaAgora = s;
  try {
    localStorage.setItem(LEMBRADO, s);
  } catch {
    // sem o armazenamento do navegador, vale só até recarregar
  }
  for (const f of ouvintes) f();
}
const ouvir = (f: () => void) => (ouvintes.add(f), () => void ouvintes.delete(f));

/**
 * O botão de copiar um caminho: copia e troca o texto por "Copiado" (em laranja, nunca um ✓) por um instante; a falha
 * diz "Não consegui copiar". O mesmo dos caminhos dos Filmes e dos caminhos da arte.
 * @param aoCopiar o aviso de quem usa (o dos Filmes), depois de copiar ou de falhar
 */
export function BotaoDeCopiar({ texto, rotulo = 'Copiar caminho', descricao, primario = false, aoCopiar }: { texto: string; rotulo?: string; descricao?: string; primario?: boolean; aoCopiar?: (ok: boolean) => void }) {
  const [copiado, setCopiado] = useState<'sim' | 'nao' | null>(null);
  useEffect(() => {
    if (!copiado) return;
    const t = setTimeout(() => setCopiado(null), 1800);
    return () => clearTimeout(t);
  }, [copiado]);
  return (
    <button
      type="button"
      className={`botao copiar-caminho${primario ? ' primario' : ''}${copiado === 'sim' ? ' copiado' : ''}`}
      aria-label={descricao}
      onClick={() =>
        void copiarTexto(texto).then(
          () => (setCopiado('sim'), aoCopiar?.(true)),
          () => (setCopiado('nao'), aoCopiar?.(false)),
        )
      }
    >
      <Icone nome="copiar" tam={14} traco={1.8} />
      <span className="copiar-caminho-texto" key={copiado ?? 'parado'} aria-live="polite">
        {copiado === 'sim' ? 'Copiado' : copiado === 'nao' ? 'Não consegui copiar' : rotulo}
      </span>
    </button>
  );
}

/** Um caminho da arte: o rótulo, o caminho no sistema escolhido (ou, sem ele, no outro, com o aviso) e o copiar. */
function UmCaminho({ tipo, caminho, sistema, ordem }: { tipo: 'saida' | 'projeto'; caminho: NosDoisSistemas; sistema: Sistema; ordem: number }) {
  const noSistema = caminho[sistema] ? sistema : outro(sistema);
  const texto = caminho[noSistema];
  const saida = tipo === 'saida';
  const nome = saida ? '' : nomeNoFim(texto);
  const pasta = nome ? texto.slice(0, texto.length - nome.length) : texto;
  return (
    <div className={`cda-caminho cda-${tipo}`} data-caminho={tipo} data-sistema={noSistema} style={{ '--ordem': ordem } as React.CSSProperties}>
      <div className="cda-cabeca-do-caminho">
        <span className="cda-rotulo">
          <Icone nome={saida ? 'producao' : 'arquivo'} tam={14} traco={1.8} />
          {saida ? 'Pasta de saída' : 'Projeto'}
        </span>
        {saida && <span className="cda-dica">a edição pega o render aqui</span>}
        {noSistema !== sistema && <span className="cda-so">só no {NOME_DO_SISTEMA[noSistema]}</span>}
      </div>
      <code className="cda-texto" key={noSistema} title={texto}>
        {pasta}
        {nome && <b>{nome}</b>}
      </code>
      <BotaoDeCopiar texto={texto} rotulo="Copiar" primario={saida} descricao={`Copiar o caminho ${saida ? 'da pasta de saída' : 'do projeto'} (${NOME_DO_SISTEMA[noSistema]})`} />
    </div>
  );
}

/** A troca Windows / Mac: o trilho do .segmento com a pastilha que desliza (vale para todos os caminhos à vista). */
function TrocaDoSistema({ sistema }: { sistema: Sistema }) {
  return (
    <div className="segmento cda-sistema" role="radiogroup" aria-label="O sistema dos caminhos" data-sistema={sistema}>
      <span className="cda-pastilha" aria-hidden="true" />
      {(['win', 'mac'] as const).map((s) => (
        <button key={s} type="button" role="radio" aria-checked={sistema === s} onClick={() => escolherSistema(s)}>
          {NOME_DO_SISTEMA[s]}
        </button>
      ))}
    </div>
  );
}

/**
 * As bases da edição (#220): a pasta por onde a edição manda as bases para o design, pela regra
 * `EDIT RJ / CATEGORIA / ATRAÇÃO / CLAQUETE` (a praça decide RJ ou SP), com o copiar, no sistema escolhido. O PROMeiro
 * não cria a pasta. Sem categoria (ou sem atração), a parte que falta aparece marcada e o copiar fica travado. A mesma
 * peça na ficha da claquete da Pauta, no card aberto de Produções e, com `exemplo`, na ficha da atração.
 * @param categoria sem ela, a do cadastro da atração (o vocabulário)
 * @param trocarPraca na ficha da atração: a troca EDIT RJ / EDIT SP do exemplo
 * @param exemplo a claquete é de exemplo (a ficha da atração): o rótulo diz
 */
export function BasesDaEdicao({ praca, atracao, claquete, categoria, trocarPraca, exemplo = false }: { praca: string; atracao: string; claquete: string; categoria?: string; trocarPraca?: (praca: 'RJ' | 'SP') => void; exemplo?: boolean }) {
  const sistema = useSyncExternalStore(ouvir, lerSistema, lerSistema);
  const b = baseDaEdicao({ praca, atracao, claquete, categoria: categoria ?? categoriaDaAtracao(atracao) });
  const pasta = pastaDaEdicao(praca);
  const falta = b.partes.filter((p) => p.falta).map((p) => (p.texto === 'CATEGORIA?' ? 'a categoria da atração' : 'a atração'));
  return (
    <section className="caminhos-da-arte bases-da-edicao" aria-label="Bases da edição">
      <div className="cda-cabeca">
        <span className="cda-titulo">Bases da edição</span>
        {trocarPraca ? (
          <div className="segmento cda-sistema bde-praca" role="radiogroup" aria-label="A pasta da edição" data-sistema={pasta === 'EDIT SP' ? 'mac' : 'win'}>
            <span className="cda-pastilha" aria-hidden="true" />
            {(['RJ', 'SP'] as const).map((p) => (
              <button key={p} type="button" role="radio" aria-checked={pastaDaEdicao(p) === pasta} onClick={() => trocarPraca(p)}>
                EDIT {p}
              </button>
            ))}
          </div>
        ) : (
          <TrocaDoSistema sistema={sistema} />
        )}
      </div>
      <div className="cda-caminho cda-base" data-caminho="base" data-completa={b.completa || undefined}>
        <div className="cda-cabeca-do-caminho">
          <span className="cda-rotulo">
            <Icone nome="edicao" tam={14} traco={1.8} />
            {exemplo ? 'exemplo' : pasta}
          </span>
          <span className="cda-dica">{exemplo ? 'a praça da claquete decide; o PROMeiro não cria a pasta' : 'a edição põe as bases aqui; o PROMeiro não cria a pasta'}</span>
        </div>
        <code className="cda-texto bde-texto" key={sistema} title={b.completa ? b[sistema] : `Falta ${falta.join(' e ')}`}>
          {b.partes.map((p, i) => (
            <span key={i}>
              {i > 0 && <span className="bde-barra"> / </span>}
              <span className={p.falta ? 'bde-falta' : p.claquete ? 'bde-claquete' : undefined}>{p.texto}</span>
            </span>
          ))}
        </code>
        {b.completa ? (
          <BotaoDeCopiar texto={b[sistema]} rotulo="Copiar" descricao={`Copiar o caminho das bases da edição (${NOME_DO_SISTEMA[sistema]})`} />
        ) : (
          <button type="button" className="botao copiar-caminho" disabled title={`Falta ${falta.join(' e ')}: sem ela, não dá para copiar`}>
            <Icone nome="copiar" tam={14} traco={1.8} />
            <span className="copiar-caminho-texto">Copiar</span>
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * Os caminhos da arte de uma Produção, com a troca Windows / Mac (começa no sistema de quem vê, e a escolha vale para
 * todos os caminhos à vista). A troca só aparece
 * quando algum caminho existe nos dois.
 * @param titulo o que vem depois de "Caminhos da arte" (a praça, quando a claquete tem várias Produções)
 */
export function CaminhosDaArte({ caminhos, titulo }: { caminhos: Caminhos; titulo?: string }) {
  const sistema = useSyncExternalStore(ouvir, lerSistema, lerSistema);
  const lista = [caminhos.saida && ({ tipo: 'saida', c: caminhos.saida } as const), caminhos.projeto && ({ tipo: 'projeto', c: caminhos.projeto } as const)].filter((x) => !!x);
  if (!lista.length) return null;
  const nosDois = lista.some(({ c }) => c.win && c.mac);
  return (
    <section className="caminhos-da-arte" aria-label={`Caminhos da arte${titulo ? ` · ${titulo}` : ''}`}>
      <div className="cda-cabeca">
        <span className="cda-titulo">
          Caminhos da arte
          {titulo && <small>{titulo}</small>}
        </span>
        {nosDois && <TrocaDoSistema sistema={sistema} />}
      </div>
      {lista.map(({ tipo, c }, i) => (
        <UmCaminho key={tipo} tipo={tipo} caminho={c} sistema={sistema} ordem={i} />
      ))}
    </section>
  );
}
