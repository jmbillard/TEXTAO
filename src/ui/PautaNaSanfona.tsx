import { colunasDoDia, ehDaPessoa, resumoDaProducao, type ColunaDoDia, type LeituraDaPauta, type LinhaDaPauta } from '../modelo/pauta';
import { andamentoDoTurno, artesDoDesigner, claquetesDaColuna, comoChamar, designDoDia, pracaDeTodas, quantasDistintas, type Ausente, type DesignerNoTurno, type TurnoDoDesign } from '../modelo/diaDaPauta';
import { comOsEscalados, turnosDoDia, type TurnoNaSanfona } from '../modelo/pautaNaSanfona';
import { naEscala } from '../modelo/escalaNaPauta';
import { horarioNoPadrao } from '../modelo/escala';
import { turnoEscrito } from '../modelo/entradasDaEdicao';
import { souAdministrador, souCoordenacao } from '../dados/armazenamento';
import { BalaoDeInfo } from './BalaoDeInfo';
import { CartaoComFios } from './CartaoComFios';
import { ClaqueteParaEscalar } from './ListaParaEscalar';
import { ContaDoDia, RecadoDoDia } from './MesaDaPauta';
import { Avisos, IlhaDividida, ItemDaPauta, nomeNaLinhaFina, RetratoDaPauta, useAdiantarAClaquete, type AbrirClaquete } from './pecasDaPauta';
import { BolinhaDeEstado, Vazio } from './pecas';
import { Bolinha, PessoaNoCard } from './pecasDoCard';
import { BlocoDaPessoa, ClaqueteFina, ColunaDaEquipe, PainelDeApoio } from './pecasDoDiaDaPauta';
import { useEditorQueRecebe, useRecebeNaPauta } from './ParaEscalarNaPauta';
import { plural } from './util';
import { Vagas } from './vagas';

/* O dia da Pauta na sanfona da semana:
   - aberto (e espiado): o recado do dia de ponta a ponta; embaixo, a Edição à esquerda e o Design à direita (sem largura
     para as duas, uma embaixo da outra), cada equipe com um cartão por turno e um bloco por pessoa. O Minha pauta do
     editor é o primeiro cartão da Edição; os ausentes ficam no fim da coluna da equipe deles;
   - fechado: a bolinha de cada editor e a etapa das claquetes dele. */

const etapaDe = (l: LinhaDaPauta) => resumoDaProducao(l.producoes)?.etapa ?? 'sem-card';

/** O que o dia precisa da semana lida. */
export type SemanaNoDia = Pick<LeituraDaPauta, 'voce' | 'fora' | 'escala' | 'design' | 'turnos'> & { linhas: readonly LinhaDaPauta[] };

interface DoDia {
  semana: SemanaNoDia;
  dia: string;
  hoje: string;
  agora: number;
  abrir: AbrirClaquete;
}
type NoDia = DoDia & { /** como cada pessoa do dia é chamada (`comoChamar`) */ nomes: ReadonlyMap<string, string> };

/* ---------- a edição ---------- */

/** @param turno o nome do turno, só no Minha pauta (nos outros, é o título do cartão)
    @param praca a que a cabeça do cartão já diz; null: cada claquete diz a dela */
function EditorDoTurno({ c, praca, turno, p }: { c: ColunaDoDia; praca: string | null; turno?: string; p: NoDia }) {
  const { semana, dia } = p;
  const naIlha = naEscala(semana.escala, dia, c.editor);
  const recebe = useEditorQueRecebe(dia, c.editor);
  const marcas = (c.avisos.length > 0 || c.infos.length > 0) && (
    <>
      {c.avisos.length > 0 && <Avisos avisos={c.avisos} rotulo={c.editor} />}
      {/* a info que não é de claquete fica na posição (#172) */}
      {c.infos.length > 0 && <BalaoDeInfo textos={c.infos} rotulo={c.editor} />}
    </>
  );
  return (
    <BlocoDaPessoa
      nome={c.editor}
      papel="Editor"
      eu={ehDaPessoa(c.editor, semana.voce.editor)}
      chamado={p.nomes.get(c.editor)}
      ilha={naIlha?.ilha}
      sub={turno === undefined ? [] : [turno.toLowerCase(), praca ?? '']}
      horario={horarioNoPadrao(turnoEscrito(c.turno))}
      andamento={andamentoDoTurno(dia, c.turno, p.agora)}
      marcas={marcas}
      {...recebe}
    >
      <IlhaDividida escala={naIlha} />
      <ul className="pauta-lista">
        <Vagas key={dia} como="li" itens={c.itens} chave={(l) => l.id} vazio={<Vazio className="pauta-fila-vazia">fila vazia</Vazio>}>
          {(l) => <ItemDaPauta linha={l} abrir={p.abrir} comPraca={!praca} />}
        </Vagas>
      </ul>
    </BlocoDaPessoa>
  );
}

function TurnoDosEditores({ t, p }: { t: TurnoNaSanfona; p: NoDia }) {
  const praca = pracaDeTodas(t.editores);
  return (
    <CartaoComFios nivel="h4" titulo={t.nome || 'Sem horário'} acao={praca} n={t.n || undefined} rotulo={plural(t.n, 'claquete', 'claquetes')}>
      {t.editores.map((c) => (
        <li key={c.editor}>
          <EditorDoTurno c={c} praca={praca} p={p} />
        </li>
      ))}
    </CartaoComFios>
  );
}

/** O Minha pauta: o bloco de quem olha, no alto da Edição, com a contagem do dia na cabeça. */
function MinhaPauta({ coluna, turno, p }: { coluna: ColunaDoDia | undefined; turno: string; p: NoDia }) {
  const voce = p.semana.voce.editor;
  if (!voce) return null;
  const fora = p.semana.fora?.some((f) => f.dia === p.dia && ehDaPessoa(f.editor, voce));
  const minha = fora ? undefined : coluna;
  return (
    <CartaoComFios nivel="h4" className="pauta-minha" titulo="Minha pauta" acao={minha && <span title="com a arte entregue"><ContaDoDia itens={minha.itens} sua /></span>}>
      <li>{minha ? <EditorDoTurno c={minha} turno={turno} praca={pracaDeTodas([minha])} p={p} /> : <Vazio className="pauta-minha-vazia">{fora ? 'você está ausente neste dia' : 'você não está na pauta deste dia'}</Vazio>}</li>
    </CartaoComFios>
  );
}

/* ---------- o design ---------- */

function ClaqueteDoDesigner({ l, designer, abrir }: { l: LinhaDaPauta; designer: string; abrir: AbrirClaquete }) {
  const artes = artesDoDesigner(l, designer);
  const adiantar = useAdiantarAClaquete(l);
  return <ClaqueteFina linha={l.id} estado={etapaDe(l)} nome={nomeNaLinhaFina(l)} nota={artes ? `${artes} ${artes === 1 ? 'arte' : 'artes'}` : undefined} abrir={(origem) => abrir(l, origem)} adiantar={adiantar} />;
}

function DesignerDoTurno({ d, p }: { d: DesignerNoTurno; p: NoDia }) {
  return (
    <BlocoDaPessoa
      nome={d.nome}
      papel="Designer"
      eu={ehDaPessoa(d.nome, p.semana.voce.designer)}
      chamado={p.nomes.get(d.nome)}
      horario={horarioNoPadrao(turnoEscrito(d.turno))}
      semHorario={d.semHorario}
      andamento={andamentoDoTurno(p.dia, d.turno, p.agora)}
    >
      <ul className="pauta-finas">
        <Vagas key={p.dia} como="li" itens={d.itens} chave={(l) => l.id} vazio={<Vazio className="pauta-fila-vazia">fila vazia</Vazio>}>
          {(l) => <ClaqueteDoDesigner l={l} designer={d.nome} abrir={p.abrir} />}
        </Vagas>
      </ul>
    </BlocoDaPessoa>
  );
}

function TurnoDosDesigners({ t, p }: { t: TurnoDoDesign; p: NoDia }) {
  const n = quantasDistintas(t.designers);
  return (
    <CartaoComFios nivel="h4" titulo={t.nome} n={n || undefined} rotulo={plural(n, 'claquete', 'claquetes')}>
      {t.designers.map((d) => (
        <li key={d.nome}>
          <DesignerDoTurno d={d} p={p} />
        </li>
      ))}
    </CartaoComFios>
  );
}

/* ---------- o dia ---------- */

function Ausentes({ papel, ausentes, nomes }: { papel: 'Editor' | 'Designer'; ausentes: readonly Ausente[]; nomes: NoDia['nomes'] }) {
  if (!ausentes.length) return null;
  return (
    <div className="pauta-ausentes">
      <b>Ausentes</b>
      <div className="pauta-ausentes-quem">
        {ausentes.map((f) => (
          <span key={f.nome} className="pauta-ausente">
            <PessoaNoCard p={{ nome: f.nome, email: '', papel: `${papel} · ausente${f.motivo ? ` · ${f.motivo}` : ''}` }} neutra chamado={nomes.get(f.nome)} />
            {f.motivo}
          </span>
        ))}
      </div>
    </div>
  );
}

/** O dia aberto (e o espiado) da Pauta na sanfona. `semana.linhas` já é só o que a pessoa vê (Pauta.tsx). */
export function DiaAbertoDaPauta({ passou, ...resto }: DoDia & { passou: boolean }) {
  const { semana, dia } = resto;
  const colunas = colunasDoDia(semana.linhas.filter((l) => l.dia === dia));
  const sobra = colunas.filter((c) => !c.editor).flatMap(claquetesDaColuna);
  // quem monta a pauta vê o que falta na lista de cima, de hoje em diante
  const noPainel = souCoordenacao() && dia >= resto.hoje ? [] : sobra;
  // quem monta a pauta (#424): os escalados sem nada aparecem vazios, para receber a claquete do "para escalar"
  const comVazios = useRecebeNaPauta();
  const comPauta = colunas.filter((c) => c.editor);
  const editores = comVazios ? comOsEscalados(comPauta, semana.escala, dia) : comPauta;
  const todos = turnosDoDia(editores, { dia, escala: semana.escala, turnos: semana.turnos, voce: null });
  // a sua pauta sai do turno: ela já está em cima, inteira
  const minha = editores.find((c) => ehDaPessoa(c.editor, semana.voce.editor));
  const turnos = todos.map((t) => ({ ...t, editores: t.editores.filter((c) => c !== minha), n: t.n - (minha && t.editores.includes(minha) ? claquetesDaColuna(minha).length : 0) })).filter((t) => t.editores.length);
  const motivos = souAdministrador();
  const ausentes = (semana.fora ?? []).filter((f) => f.dia === dia).map((f): Ausente => ({ nome: f.editor, motivo: motivos ? f.motivo : undefined }));
  const design = designDoDia([...editores.flatMap(claquetesDaColuna), ...sobra], (semana.design ?? []).filter((d) => d.dia === dia), { voce: semana.voce.designer, comVazios });
  const designers = design.turnos.flatMap((t) => t.designers);
  const p: NoDia = { ...resto, nomes: comoChamar([...editores.map((c) => c.editor), ...[...ausentes, ...design.ausentes].map((f) => f.nome), ...designers.map((d) => d.nome)]) };
  const temPauta = todos.length > 0 || sobra.length > 0;
  const temEdicao = temPauta || ausentes.length > 0;
  const temDesign = designers.length > 0 || design.ausentes.length > 0;
  const nDaEdicao = editores.reduce((n, c) => n + claquetesDaColuna(c).length, 0);
  const nDoDesign = quantasDistintas(designers);
  return (
    <div className="pauta-dia-aberto">
      <RecadoDoDia linhas={semana.linhas} dia={dia} hoje={p.hoje} />
      {!temEdicao && !temDesign ? (
        // o dia vazio que passou fica sem texto (#378)
        !passou && <p className="pauta-vazia">Nada na pauta deste dia.</p>
      ) : (
        <div className="pauta-equipes">
          <ColunaDaEquipe equipe="edicao" titulo="Edição" icone="edicao" n={nDaEdicao} rotulo={plural(nDaEdicao, 'claquete', 'claquetes')}>
            {!temEdicao && <Vazio className="pauta-equipe-vazia">{comVazios ? 'ninguém da edição neste dia' : 'nada para a edição neste dia'}</Vazio>}
            {temPauta && <MinhaPauta coluna={minha} turno={todos.find((t) => minha && t.editores.includes(minha))?.nome ?? ''} p={p} />}
            {turnos.map((t) => (
              <TurnoDosEditores key={t.nome} t={t} p={p} />
            ))}
            {noPainel.length > 0 && (
              <PainelDeApoio rotulo="Para escalar" n={noPainel.length} conta={plural(noPainel.length, 'claquete', 'claquetes')}>
                {noPainel.map((l) => (
                  <ClaqueteParaEscalar key={l.id} linha={l} abrir={p.abrir} />
                ))}
              </PainelDeApoio>
            )}
            <Ausentes papel="Editor" ausentes={ausentes} nomes={p.nomes} />
          </ColunaDaEquipe>
          <ColunaDaEquipe equipe="design" titulo="Design" icone="arte" n={nDoDesign} rotulo={plural(nDoDesign, 'claquete', 'claquetes')}>
            {!temDesign && <Vazio className="pauta-equipe-vazia">{comVazios ? 'ninguém do design neste dia' : 'nada para o design neste dia'}</Vazio>}
            {design.turnos.map((t) => (
              <TurnoDosDesigners key={t.nome} t={t} p={p} />
            ))}
            <Ausentes papel="Designer" ausentes={design.ausentes} nomes={p.nomes} />
          </ColunaDaEquipe>
        </div>
      )}
    </div>
  );
}

/** O dia fechado: a bolinha de cada editor (você primeiro) e, ao lado, a etapa das claquetes dele; por último, a vaga do
    que está para escalar. O dia sem nada a contar é da sanfona. */
export function DiaFechadoDaPauta({ linhas, dia, voce }: { linhas: readonly LinhaDaPauta[]; dia: string; voce: string | null | undefined }) {
  const colunas = colunasDoDia(linhas.filter((l) => l.dia === dia)).filter((c) => claquetesDaColuna(c).length > 0);
  const ordem = [...colunas].sort((a, b) => Number(!a.editor) - Number(!b.editor) || Number(ehDaPessoa(b.editor, voce)) - Number(ehDaPessoa(a.editor, voce)));
  if (!ordem.length) return null;
  return (
    <div className="pauta-fechado-editores">
      {ordem.map((c) => {
        const eu = ehDaPessoa(c.editor, voce);
        return (
          <span key={c.editor || '(sem editor)'} className={`pauta-fechado-editor${eu ? ' eu' : ''}`}>
            {c.editor ? (
              <Bolinha p={{ nome: c.editor, email: '', papel: 'Editor' }} neutra dica={eu ? `${c.editor} (você)` : c.editor} />
            ) : (
              <span className="pauta-vaga" role="img" aria-label="para escalar" title="para escalar">
                <RetratoDaPauta nome="" />
              </span>
            )}
            <span className="pauta-fechado-bolinhas">
              {claquetesDaColuna(c).map((l) => (
                <BolinhaDeEstado key={l.id} estado={etapaDe(l)} />
              ))}
            </span>
          </span>
        );
      })}
    </div>
  );
}
