import { colunasDoDia, contaDoEditor, ehDaPessoa, recadoDoDia, type LeituraDaPauta, type LinhaDaPauta } from '../modelo/pauta';
import { ForaNaPautaTela } from './ForaNaPauta';
import { BalaoDeInfo } from './BalaoDeInfo';
import { Avisos, DIAS_DA_SEMANA, IlhaDividida, ItemDaPauta, MESES, partes, relativoA, turnoEscrito, type AbrirClaquete } from './pecasDaPauta';
import { naEscala, type EscalaNaPauta } from '../modelo/escalaNaPauta';
import { CartaoDeAviso, Vazio } from './pecas';
import { Vagas } from './vagas';

/* A mesa do dia da Pauta da edição (#162, o mock-up aprovado): o recado do dia e, no alto, o "Minha pauta" de quem é
   editor (o turno, os avisos ⚑ e a contagem do dia), com o que sobrou sem editor e quem está fora ao lado. Quem não é
   editor vê só o que sobrou e quem está fora; o que sobrou, só a coordenação e os editores (#172). As folhas andam junto com a troca de dia ou de semana (`desliza`). */

/** "hoje, 27 de novembro", "28 de novembro". */
function diaDaFolha(hoje: string, dia: string) {
  const p = partes(dia);
  const rel = relativoA(hoje, dia);
  return `${rel ? `${rel}, ` : `${DIAS_DA_SEMANA[p.semana]}, `}${p.dia} de ${MESES[p.mes]}`;
}

/** O recado do dia (#125), da coordenação: o aviso sem editor. */
export function RecadoDoDia({ linhas, dia, hoje }: { linhas: readonly LinhaDaPauta[]; dia: string; hoje: string }) {
  const recado = recadoDoDia(linhas, dia);
  if (!recado.length) return null;
  const rel = relativoA(hoje, dia);
  const p = partes(dia);
  return (
    <CartaoDeAviso className="pauta-recado desliza" rotuloAria="Recado do dia" rotulo={<>Recado do dia · {rel || `${p.dia}/${p.mes + 1}`}</>}>
      {recado.map((r) => (
        <p key={r.id}>{r.texto}</p>
      ))}
      <span className="cartao-aviso-pe">da coordenação</span>
    </CartaoDeAviso>
  );
}

/** A contagem do dia: "N de M" com a arte entregue, o número virando quando muda, e uma bolinha por claquete. */
export function ContaDoDia({ itens, rotulo = true, sua = false }: { itens: readonly LinhaDaPauta[]; rotulo?: boolean; sua?: boolean }) {
  const c = contaDoEditor(itens);
  return (
    <div className="pauta-conta" aria-live="polite" aria-label={`${c.feitas} de ${c.total} com a arte entregue`}>
      <div className="pauta-conta-num">
        <span className="pauta-conta-vira" key={c.feitas}>
          {/* na Minha pauta, o número da sua tarefa na cor de destaque (#264: sem o círculo, um por tela) */}
          {sua ? <b className="pauta-conta-sua">{c.feitas}</b> : c.feitas}
        </span>{' '}
        <em>de {c.total}</em>
      </div>
      {rotulo && <span className="pauta-conta-rot">com a arte entregue</span>}
      {c.total > 0 && (
        <div className="pauta-conta-bolinhas" aria-hidden="true">
          {c.bolinhas.map((sim, i) => (
            <i key={i} className={sim ? 'sim' : ''} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Uma lista de cards da pauta, com a cascata na entrada; vazia, a anotação à mão. A linha que chega na releitura (a
    coordenação mexeu) abre a vaga e a que sai fecha (#261); quem chama troca a `key` com o dia, para a troca de dia não
    contar como vagas. */
export function ListaDaPauta({ itens, abrir, vazio, compacta = false, comProducao = true }: { itens: readonly LinhaDaPauta[]; abrir: AbrirClaquete; vazio?: string; compacta?: boolean; comProducao?: boolean }) {
  if (!itens.length && !vazio) return null;
  const ordem = new Map(itens.map((l, i) => [l.id, i]));
  return (
    <ul className={`pauta-lista${compacta ? ' compacta' : ''}`}>
      <Vagas como="li" itens={itens} chave={(l) => l.id} vazio={vazio ? <Vazio className="pauta-nada">{vazio}</Vazio> : undefined}>
        {(l) => <ItemDaPauta linha={l} abrir={abrir} compacta={compacta} comProducao={comProducao} i={ordem.get(l.id) ?? 0} />}
      </Vagas>
    </ul>
  );
}

/**
 * A mesa do dia.
 * @param linhas as linhas da pauta do dia (as de outros dias ficam de fora)
 * @param voce o editor ligado ao e-mail da pessoa (null: ela não é editora)
 */
export function MesaDaPauta({ linhas, dia, hoje, voce, fora, escala, abrir, comSobra = true }: { linhas: readonly LinhaDaPauta[]; dia: string; hoje: string; voce: string | null | undefined; fora: LeituraDaPauta['fora']; escala?: readonly EscalaNaPauta[]; abrir: AbrirClaquete; comSobra?: boolean }) {
  const doDia = linhas.filter((l) => l.dia === dia);
  const colunas = colunasDoDia(doDia);
  const sobrou = colunas.find((c) => !c.editor)?.itens ?? [];
  const lateral = (
    <div className={`pauta-lateral${comSobra ? '' : ' so-fora'}`}>
      {/* o que sobrou, só para a coordenação e os editores (#172, veOQueSobrou) */}
      {comSobra && (
        <section className="pauta-folha pauta-sobrou desliza" aria-label="Sobrou, sem editor">
          <div className="pauta-folha-topo">
            <span className="rotulo">
              Sobrou · sem editor <span className="pauta-qtd">{sobrou.length}</span>
            </span>
          </div>
          <ListaDaPauta key={dia} itens={sobrou} abrir={abrir} vazio="nada sobrando" />
        </section>
      )}
      <ForaNaPautaTela fora={fora} dia={dia} />
    </div>
  );
  if (!voce) return <div className="pauta-mesa so-lateral">{lateral}</div>;
  const minha = colunas.find((c) => ehDaPessoa(c.editor, voce));
  const estaFora = (fora ?? []).some((f) => f.dia === dia && ehDaPessoa(f.editor, voce));
  // a ilha e o turno do dia (da planilha), como no mock-up: "06:00–15:00 · AVID 30 · manhã"
  const naIlha = minha ? naEscala(escala, dia, minha.editor) : null;
  return (
    <div className="pauta-mesa">
      <section className="pauta-folha pauta-minha desliza" aria-label="Minha pauta">
        <div className="pauta-minha-topo">
          <div className="pauta-minha-quem">
            <span className="rotulo">Minha pauta · {diaDaFolha(hoje, dia)}</span>
            <h2>{minha?.editor ?? voce}</h2>
            <div className="pauta-minha-meta">
              {estaFora ? <span>fora</span> : !minha ? <span>sem pauta neste dia</span> : <span>{turnoEscrito(minha.turno) || 'sem horário'}</span>}
              {!estaFora && naIlha?.ilha && <span className="pauta-meta-parte">{naIlha.ilha}</span>}
              {!estaFora && naIlha?.turno && <span className="pauta-meta-parte">{naIlha.turno.toLowerCase()}</span>}
              {minha && minha.avisos.length > 0 && <Avisos avisos={minha.avisos} rotulo={`você, ${diaDaFolha(hoje, dia)}`} />}
              {/* a info que não é de claquete fica na posição (#172) */}
              {minha && minha.infos.length > 0 && <BalaoDeInfo textos={minha.infos} rotulo={`você, ${diaDaFolha(hoje, dia)}`} />}
            </div>
            {!estaFora && <IlhaDividida escala={naIlha} />}
          </div>
          {minha && <ContaDoDia itens={minha.itens} sua />}
        </div>
        {estaFora ? <Vazio className="pauta-nada">você está fora neste dia</Vazio> : minha ? <ListaDaPauta key={dia} itens={minha.itens} abrir={abrir} vazio="nada na sua fila" /> : <Vazio className="pauta-nada">você não está na pauta deste dia</Vazio>}
      </section>
      {lateral}
    </div>
  );
}
