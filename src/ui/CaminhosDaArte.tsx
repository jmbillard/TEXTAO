import { useEffect, useState } from 'react';
import { nomeNoFim, type CaminhosDaArte as Caminhos, type NosDoisSistemas } from '../modelo/caminhosDaArte';
import { baseDaEdicao, pastaDaEdicao } from '../modelo/basesDaEdicao';
import { categoriaDaAtracao } from '../modelo/vocabularios';
import { caminhosDoCard, type ParteDoCaminho, type PastasDaAtracao } from '../modelo/caminhosDoCard';
import { Icone } from './icones';
import { copiarTexto, ehMac } from './util';
import './caminhosDaArte.css';

/* Os caminhos da arte (#202): a pasta de saída (em destaque: é de onde a edição pega o render) e o projeto (o `.aep`)
   de uma Produção, cada um com o copiar, no sistema de quem vê (#233). A mesma peça na ficha da claquete da Pauta e no card aberto
   de Produções. Sem caminho, quem usa não põe a peça: nada aparece. */

type Sistema = 'win' | 'mac';
const NOME_DO_SISTEMA: Record<Sistema, string> = { win: 'Windows', mac: 'Mac' };
const outro = (s: Sistema): Sistema => (s === 'win' ? 'mac' : 'win');

/* O sistema dos caminhos é o de quem vê (#233: a troca Windows / Mac saiu): o Mac no Mac; sem saber, o Windows. Vale
   para todo caminho à vista (o card aberto, a ficha da atração, o roteiro aberto); a pasta que só existe no outro
   sistema aparece nele, com o "só no …". */
export const SISTEMA_DE_QUEM_VE: Sistema = ehMac ? 'mac' : 'win';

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

/**
 * As bases da edição (#220): a pasta por onde a edição manda as bases para o design, pela regra
 * `EDIT RJ / CATEGORIA / ATRAÇÃO / CLAQUETE` (a praça decide RJ ou SP; a claquete sem o código das versões), com o
 * copiar, no sistema de quem vê. O PROMeiro
 * não cria a pasta. Sem categoria (ou sem atração), a parte que falta aparece marcada e o copiar fica travado. A mesma
 * peça na ficha da claquete da Pauta, no card aberto de Produções e, com `exemplo`, na ficha da atração.
 * @param categoria sem ela, a do cadastro da atração (o vocabulário)
 * @param trocarPraca na ficha da atração: a troca EDIT RJ / EDIT SP do exemplo
 * @param exemplo a claquete é de exemplo (a ficha da atração): o rótulo diz
 */
export function BasesDaEdicao({ praca, atracao, claquete, categoria, trocarPraca, exemplo = false }: { praca: string; atracao: string; claquete: string; categoria?: string; trocarPraca?: (praca: 'RJ' | 'SP') => void; exemplo?: boolean }) {
  const sistema = SISTEMA_DE_QUEM_VE;
  const b = baseDaEdicao({ praca, atracao, claquete, categoria: categoria ?? categoriaDaAtracao(atracao) });
  const pasta = pastaDaEdicao(praca);
  const falta = b.partes.filter((p) => p.falta).map((p) => (p.texto === 'CATEGORIA?' ? 'a categoria da atração' : 'a atração'));
  return (
    <section className="bases-da-edicao" aria-label="Bases da edição">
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
        ) : null}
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
 * Os caminhos da arte de uma Produção, pelo registro do projeto do Padeiro, no sistema de quem vê.
 * @param titulo o que vem depois de "Caminhos da arte" (a praça, quando a claquete tem várias Produções)
 */
export function CaminhosDaArte({ caminhos, titulo }: { caminhos: Caminhos; titulo?: string }) {
  const sistema = SISTEMA_DE_QUEM_VE;
  const lista = [caminhos.saida && ({ tipo: 'saida', c: caminhos.saida } as const), caminhos.projeto && ({ tipo: 'projeto', c: caminhos.projeto } as const)].filter((x) => !!x);
  if (!lista.length) return null;
  return (
    <section className="caminhos-da-arte" aria-label={`Caminhos da arte${titulo ? ` · ${titulo}` : ''}`}>
      <div className="cda-cabeca">
        <span className="cda-titulo">
          Caminhos da arte
          {titulo && <small>{titulo}</small>}
        </span>
      </div>
      {lista.map(({ tipo, c }, i) => (
        <UmCaminho key={tipo} tipo={tipo} caminho={c} sistema={sistema} ordem={i} />
      ))}
    </section>
  );
}

/** Um dos três caminhos do card (#233): o rótulo e a dica, o caminho em partes (as barras do sistema em cinza, o fim
    em destaque, o pedaço que falta tracejado) e o copiar, só com o caminho inteiro. */
function CaminhoEmPartes({ tipo, rotulo, partes, texto, sistema, ordem, novo, semPasta }: { tipo: 'base' | 'saida' | 'projeto'; rotulo: string; partes: ParteDoCaminho[]; texto: string; sistema: Sistema; ordem: number; novo: boolean; /** a atração ligada não tem esta pasta no cadastro: o aviso no lugar do caminho (#241) */ semPasta?: string }) {
  const sep = sistema === 'mac' ? '/' : '\\';
  return (
    <div className={`cda-caminho cda-${tipo} cdc-caminho${novo ? ' novo' : ''}`} data-caminho={tipo} data-sistema={sistema} data-completo={!!texto || undefined} style={{ '--ordem': ordem } as React.CSSProperties}>
      <div className="cda-cabeca-do-caminho">
        <span className="cda-rotulo">{rotulo}</span>
        {sistema !== SISTEMA_DE_QUEM_VE && <span className="cda-so">só no {NOME_DO_SISTEMA[sistema]}</span>}
      </div>
      {semPasta ? (
        <p className="cdc-sem-pasta">
          a atração não tem {semPasta} · <a href="#/configuracao/atracoes">completar na Configuração</a>
        </p>
      ) : (
        <code className="cda-texto cdc-texto" title={texto || undefined}>
          {partes.map((p, i) => (
            <span key={`${i}-${p.texto}`} className="cdc-parte" style={{ '--o': i * 2 } as React.CSSProperties}>
              {/* a linha quebra nos separadores (#241): o caminho longo nunca passa da borda do cartão */}
              {i > 0 && <wbr />}
              {i > 0 && (
                <span className="cdc-sep" aria-hidden="true">
                  {sep}
                </span>
              )}
              <span className={p.falta ? 'cdc-falta' : p.fim ? 'cdc-fim' : undefined}>{p.texto}</span>
            </span>
          ))}
        </code>
      )}
      {texto && <BotaoDeCopiar texto={texto} rotulo="Copiar" primario={tipo === 'saida'} descricao={`Copiar o caminho ${tipo === 'saida' ? 'da saída da arte' : tipo === 'projeto' ? 'do projeto' : 'das bases da edição'} (${NOME_DO_SISTEMA[sistema]})`} />}
    </div>
  );
}

/**
 * Os três caminhos do card aberto universal (#233), no sistema de quem vê: as bases da edição (a regra do #220, sem o
 * código das versões), a saída da arte (em destaque) e o projeto (o `.aep`; sem `projeto`, para o editor, que não tem
 * acesso à pasta). Só o rótulo, o caminho e o copiar (#241: sem o texto de ajuda). A saída e o projeto vêm, por enquanto,
 * só das pastas da atração no cadastro; sem atração, o pedaço que falta aparece tracejado; com a atração ligada e sem a
 * pasta no cadastro, o aviso "a atração não tem pasta de saída · completar na Configuração". O caminho longo quebra nos
 * separadores, dentro do cartão. Com `novo` (a atração acabou de ser ligada), as partes entram uma depois da outra.
 */
export function CaminhosDoCard({ praca, atracao, categoria, claquete, pastas, raizes, novo = false, projeto = true }: { praca: string; atracao: string; categoria?: string; claquete: string; pastas: PastasDaAtracao | null; raizes: PastasDaAtracao; novo?: boolean; projeto?: boolean }) {
  const sistema = SISTEMA_DE_QUEM_VE;
  const b = baseDaEdicao({ praca, atracao, claquete, categoria: categoria ?? categoriaDaAtracao(atracao) });
  const c = caminhosDoCard({ claquete, pastas: atracao ? pastas : null, raizes, sistema, contexto: { atracao, tipo: categoria ?? categoriaDaAtracao(atracao), praca } });
  const partesDaBase: ParteDoCaminho[] = b.partes.map((p) => (p.falta ? { texto: p.texto === 'CATEGORIA?' ? 'categoria' : 'atração', falta: true } : p.claquete ? { texto: p.texto, fim: true } : { texto: p.texto }));
  return (
    <div className="caminhos-do-card" aria-label="Caminhos">
      <CaminhoEmPartes tipo="base" rotulo={`Bases · ${pastaDaEdicao(praca)}`} partes={partesDaBase} texto={b.completa ? b[sistema] : ''} sistema={sistema} ordem={0} novo={novo} />
      <CaminhoEmPartes tipo="saida" rotulo="Saída da arte" partes={c.saida.partes} texto={c.saida.texto} sistema={c.saida.sistema} ordem={1} novo={novo} semPasta={atracao && !pastas?.saida ? 'pasta de saída' : undefined} />
      {projeto && <CaminhoEmPartes tipo="projeto" rotulo="Projeto" partes={c.projeto.partes} texto={c.projeto.texto} sistema={c.projeto.sistema} ordem={2} novo={novo} semPasta={atracao && !pastas?.projeto ? 'pasta de projeto' : undefined} />}
    </div>
  );
}
