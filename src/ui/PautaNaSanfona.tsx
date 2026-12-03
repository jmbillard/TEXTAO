import { colunasDoDia, ehDaPessoa, lerVersoesConhecidas, noArAgora, resumoDaProducao, type ColunaDoDia, type LeituraDaPauta, type LinhaDaPauta } from '../modelo/pauta';
import { comOsEscalados, designersDoDia, turnosDoDia } from '../modelo/pautaNaSanfona';
import { naEscala, type EscalaNaPauta } from '../modelo/escalaNaPauta';
import type { TurnoDaEscala } from '../modelo/escala';
import { BalaoDeInfo } from './BalaoDeInfo';
import { ListaDaPauta } from './MesaDaPauta';
import { Avisos, IlhaDividida, RetratoDaPauta, turnoEscrito, type AbrirClaquete } from './pecasDaPauta';
import { BolinhaDeEstado, Conta, Vazio, VoceAMao } from './pecas';
import { useEditorQueRecebe, useRecebeNaPauta } from './ParaEscalarNaPauta';

/* O dia da Pauta da edição na sanfona da semana (#378, o protótipo aprovado da rodada 7 do #353):
   - aberto: um cartão por turno (o nome em versalete, o horário e a Conta; um bloco por editor, com a pílula dele, e as
     claquetes), o cartão "Sobrou · sem editor" (só para a coordenação e os editores, #172), os "Ausentes" na última
     linha (glossário #374) e, ao lado, o painel "Designers do dia" (embaixo quando o dia aberto é estreito);
   - fechado: as bolinhas de cada editor, com o retrato. */

const plural = (n: number) => `${n} ${n === 1 ? 'claquete' : 'claquetes'}`;
const etapaDe = (l: LinhaDaPauta) => resumoDaProducao(l.producoes)?.etapa ?? 'sem-card';

interface DoDia {
  linhas: readonly LinhaDaPauta[];
  dia: string;
  voce: string | null | undefined;
  comSobra: boolean;
}

/** As colunas do dia (os editores e o que sobrou), sem os avisos do que sobrou (o recado do dia vai no alto). */
function editoresESobra({ linhas, dia, comSobra }: DoDia): { editores: ColunaDoDia[]; sobra: ColunaDoDia | null } {
  const todas = colunasDoDia(linhas.filter((l) => l.dia === dia));
  const sobra = todas.find((c) => !c.editor);
  return { editores: todas.filter((c) => c.editor), sobra: comSobra && sobra?.itens.length ? { ...sobra, avisos: [], infos: [] } : null };
}

/** A pílula do editor: o retrato (o seu em --ultra, com "você"; o anel de quem está no ar), o nome e os ⚑. */
function PilulaDoEditor({ c, eu, noAr }: { c: ColunaDoDia; eu: boolean; noAr: boolean }) {
  return (
    <span className={`pauta-pilula-editor${eu ? ' eu' : ''}${noAr ? ' no-ar' : ''}`}>
      <RetratoDaPauta nome={c.editor} noAr={noAr} />
      <span className="pauta-nome">{c.editor}</span>
      {eu && <VoceAMao />}
    </span>
  );
}

function BlocoDoEditor({ c, dia, voce, escala, abrir, horarioDoTurno, agora }: { c: ColunaDoDia; dia: string; voce: string | null | undefined; escala?: readonly EscalaNaPauta[]; abrir: AbrirClaquete; horarioDoTurno: string; agora: number }) {
  const eu = ehDaPessoa(c.editor, voce);
  const naIlha = naEscala(escala, dia, c.editor);
  // o horário do editor só quando é diferente do do turno (#227); a ilha do dia, da planilha
  const horario = turnoEscrito(c.turno);
  const meta = [horario && horario !== horarioDoTurno ? horario : '', naIlha?.ilha ?? ''].filter(Boolean);
  // o bloco recebe a claquete arrastada do "para escalar" (#424), só para quem monta a pauta
  const recebe = useEditorQueRecebe(dia, c.editor);
  return (
    <div className={`pauta-turno-editor${recebe.className ?? ''}`} data-editor={c.editor} data-solta={recebe['data-solta']}>
      <div className="pauta-turno-editor-topo">
        <PilulaDoEditor c={c} eu={eu} noAr={noArAgora(dia, c.turno, agora)} />
        {meta.length > 0 && <span className="pauta-turno-editor-meta">{meta.join(' · ')}</span>}
        {c.avisos.length > 0 && <Avisos avisos={c.avisos} rotulo={c.editor} />}
        {/* a info que não é de claquete fica na posição (#172) */}
        {c.infos.length > 0 && <BalaoDeInfo textos={c.infos} rotulo={c.editor} />}
      </div>
      <IlhaDividida escala={naIlha} />
      <ListaDaPauta key={dia} itens={c.itens} abrir={abrir} compacta vazio="fila vazia" />
    </div>
  );
}

/** O painel "Designers do dia": cada designer com o retrato, o nome, a Conta e as claquetes dele em linha fina. */
function DesignersDoDia({ itens }: { itens: readonly LinhaDaPauta[] }) {
  const designers = designersDoDia(itens);
  return (
    <aside className="pauta-designers" aria-label="Designers do dia">
      <span className="rotulo">Designers do dia</span>
      {designers.length ? (
        <ul className="pauta-designers-lista">
          {designers.map((d) => (
            <li key={d.designer || '(sem designer)'} className={`pauta-designer${d.designer ? '' : ' sem'}`} data-designer={d.designer}>
              <div className="pauta-designer-topo">
                <RetratoDaPauta nome={d.designer} />
                <span className="pauta-designer-nome">{d.designer || 'sem designer'}</span>
                <Conta n={d.itens.length} rotulo={plural(d.itens.length)} />
              </div>
              <ul className="pauta-finas">
                {d.itens.map((l) => (
                  <li key={l.id}>
                    <BolinhaDeEstado estado={etapaDe(l)} />
                    <span>{lerVersoesConhecidas(l.texto, l.dia).semVersao}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      ) : (
        <Vazio pequeno className="pauta-nada">ninguém ainda</Vazio>
      )}
    </aside>
  );
}

/** O dia aberto (e o espiado) da Pauta na sanfona. */
export function DiaAbertoDaPauta(p: DoDia & { passou: boolean; escala?: readonly EscalaNaPauta[]; turnos?: readonly TurnoDaEscala[]; fora: LeituraDaPauta['fora']; abrir: AbrirClaquete; agora: number }) {
  const { editores: comPauta, sobra } = editoresESobra(p);
  // quem monta a pauta (#424): os escalados sem nada aparecem vazios, para receber a claquete do "para escalar"
  const editores = useRecebeNaPauta() ? comOsEscalados(comPauta, p.escala, p.dia) : comPauta;
  const turnos = turnosDoDia(editores, { dia: p.dia, escala: p.escala, turnos: p.turnos, voce: p.voce });
  const ausentes = (p.fora ?? []).filter((f) => f.dia === p.dia);
  // as claquetes da Conta do dia (o que sobrou só para quem o vê; sem as só no rascunho, #424), na ordem em que o dia se
  // lê: os turnos e o que sobrou
  const claquetes = [...turnos.flatMap((t) => t.editores), ...(sobra ? [sobra] : [])].flatMap((c) => c.itens.filter((l) => l.tipo === 'claquete' && !l.noRascunho));
  const temPauta = turnos.length > 0 || !!sobra;
  return (
    <div className="pauta-dia-aberto">
      <div className="pauta-turnos">
        {/* o dia vazio que passou fica sem texto (#378); hoje e os que vêm dizem que não há nada */}
        {!temPauta && !p.passou && <p className="pauta-vazia">Nada na pauta deste dia.</p>}
        {turnos.map((t) => (
          <section key={`${t.nome}|${t.horario}`} className="pauta-cartao-turno" aria-label={t.nome || t.horario}>
            <header className="pauta-cartao-turno-topo">
              {t.nome && <span className="rotulo">{t.nome}</span>}
              <span className="pauta-turno-hora">{t.horario}</span>
              <Conta n={t.n} rotulo={plural(t.n)} />
            </header>
            {t.editores.map((c) => (
              <BlocoDoEditor key={c.editor} c={c} dia={p.dia} voce={p.voce} escala={p.escala} abrir={p.abrir} horarioDoTurno={t.horario} agora={p.agora} />
            ))}
          </section>
        ))}
        {sobra && (
          <section className="pauta-cartao-turno sobra" aria-label="Sobrou, sem editor">
            <header className="pauta-cartao-turno-topo">
              <span className="rotulo">Sobrou · sem editor</span>
              <span className="pauta-turno-hora">quem puder</span>
              <Conta n={sobra.itens.length} rotulo={plural(sobra.itens.length)} />
            </header>
            <ListaDaPauta key={p.dia} itens={sobra.itens} abrir={p.abrir} compacta />
          </section>
        )}
        {/* "Ausentes" (glossário #374): a última linha, discreta; o motivo, só para a coordenação e os administradores */}
        {ausentes.length > 0 && (
          <p className="pauta-ausentes">
            <span className="rotulo">Ausentes</span>
            <span className="pauta-ausentes-nomes">{ausentes.map((f) => `${f.editor}${f.motivo ? ` (${f.motivo}${f.observacao ? ` · ${f.observacao}` : ''})` : ''}`).join(' · ')}</span>
          </p>
        )}
      </div>
      {temPauta && <DesignersDoDia itens={claquetes} />}
    </div>
  );
}

/** O dia fechado com claquetes: as bolinhas de cada editor (você primeiro), com o retrato; o que sobrou com o "–". */
export function DiaFechadoDaPauta(p: DoDia) {
  const { editores, sobra } = editoresESobra(p);
  const grupos = [...editores.filter((c) => ehDaPessoa(c.editor, p.voce)), ...editores.filter((c) => !ehDaPessoa(c.editor, p.voce)), ...(sobra ? [sobra] : [])].filter((c) => c.itens.some((l) => l.tipo === 'claquete'));
  // o dia sem nada a contar é da sanfona (o vazio só em hoje e nos dias que vêm)
  if (!grupos.length) return null;
  return (
    <div className="pauta-fechado-editores">
      {grupos.map((c) => (
        <span key={c.editor || '(sem editor)'} className={`pauta-fechado-editor${ehDaPessoa(c.editor, p.voce) ? ' eu' : ''}`} title={c.editor || 'sem editor'}>
          <RetratoDaPauta nome={c.editor} />
          <span className="pauta-fechado-bolinhas">
            {c.itens
              .filter((l) => l.tipo === 'claquete')
              .map((l) => (
                <BolinhaDeEstado key={l.id} estado={etapaDe(l)} />
              ))}
          </span>
        </span>
      ))}
    </div>
  );
}
