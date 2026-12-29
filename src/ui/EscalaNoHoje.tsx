import { useEffect, useState } from 'react';
import { lerEscalaDaEquipe } from '../dados/armazenamento';
import { DIAS_CURTOS } from '../modelo/escalaDaArte';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { diasDaEscalaDesde, segundasDosDias } from '../modelo/pauta';
import { horaCurta, horasNoCelular } from '../modelo/prazo';
import { proximosPlantoes, type DiaNaEscala, type EquipeDaEscala, type EscalaDaEquipe, type LinhaDaEscalaDaEquipe, type MinhaEscala } from '../modelo/minhaEscala';
import { CardAberto, FecharOCardAberto } from './CardAberto';
import { BuscaNaLupa } from './BuscaNaLupa';
import { SeletorComIcones } from './IconeDoSeletor';
import { SemanaDaEscala, type CelulaDaSemana, type LinhaDaSemana } from './SemanaDaEscala';
import { Bolinha } from './pecasDoCard';
import { Icone } from './icones';
import { NadaNaBusca, Vazio, VoceAMao } from './pecas';
import { Vagas } from './vagas';
import './semanaDaEscala.css';
import './producoes.css';

/* A escala no Hoje (#320; hoje-colunas: a Sua semana na data do título): os próximos plantões da pessoa (com os que ela
   supervisiona, #384), a equipe nos dias da Sua semana e a escala da equipe por cima do Hoje, no painel do card aberto
   (`CardAberto`): a semana pessoa × dia (a `SemanaDaEscala`, a mesma da escala da arte da Configuração), as setas, você
   em destaque, a busca da lupa do topo filtrando as pessoas (o mesmo texto, numa `BuscaNaLupa` no painel, que fica por
   cima da barra do topo) e, para quem é das duas equipes, as abas (o `SeletorComIcones`). */

const NOME_DA_EQUIPE: Record<EquipeDaEscala, { nome: string; de: string; icone: 'arte' | 'edicao' }> = {
  arte: { nome: 'Designers', de: 'da arte', icone: 'arte' },
  edicao: { nome: 'Editores', de: 'da edição', icone: 'edicao' },
};

/** "7h–16h", das horas do dia; '' sem elas. */
const horas = (d: Extract<DiaNaEscala, { estado: 'trabalha' }>) => (d.inicio && d.fim ? `${horaCurta(d.inicio)}–${horaCurta(d.fim)}` : '');
/** "qua 2", do dia AAAA-MM-DD. */
const diaCurto = (dia: string) => `${DIAS_CURTOS[new Date(`${dia}T12:00:00Z`).getUTCDay()]} ${Number(dia.slice(8))}`;
/** "sáb 5/12". */
const diaComOMes = (dia: string) => `${diaCurto(dia)}/${Number(dia.slice(5, 7))}`;

/** O que o dia diz: o turno (ou as horas) e, embaixo, cada uma na sua linha, as horas e a ilha; a folga; o motivo da
    ausência; nada. */
function escritoDoDia(d: DiaNaEscala): { titulo: string; sub: string; ilha?: string } {
  if (d.estado === 'trabalha') {
    const h = horas(d);
    return { titulo: d.turno || h || 'trabalha', sub: d.turno ? h : '', ilha: d.ilha };
  }
  if (d.estado === 'folga') return { titulo: 'folga', sub: '' };
  if (d.estado === 'ausente') return { titulo: d.motivo || 'ausente', sub: '' };
  return { titulo: '', sub: '' };
}
/** A etiqueta do dia: a troca de turno ou o plantão. */
const marcaDoDia = (d: DiaNaEscala) => (d.estado === 'trabalha' ? (d.plantao ? 'plantão' : d.marca) : '');

/** Os próximos plantões de uma escala minha (#384: com a marca da supervisão), nas 3 semanas que ela olha, na Sua
    semana. */
export function ProximosPlantoes({ m }: { m: Pick<MinhaEscala, 'dias' | 'plantoes'> & { supervisiona?: string[] } }) {
  return (
    <ul className="hoje-escala-plantoes">
      <Vagas itens={proximosPlantoes(m, m.supervisiona)} chave={(p) => p.dia} como="li" vazio={<Vazio pequeno>nenhum plantão nas 3 semanas</Vazio>}>
        {({ dia, d, supervisiona }) => (
          <span className="hoje-escala-plantao" data-dia={dia} data-supervisiona={supervisiona || undefined}>
            <b>{diaComOMes(dia)}</b>
            {d && <span>{[escritoDoDia(d).titulo, d.estado === 'trabalha' && d.turno ? horas(d) : ''].filter(Boolean).join(' · ')}</span>}
            {/* #384: o plantão em que a pessoa supervisiona */}
            {supervisiona && <span className="cfg-arte-marca">supervisão</span>}
          </span>
        )}
      </Vagas>
    </ul>
  );
}

/** As semanas da equipe já lidas, por equipe e segunda-feira; lê as que os sete dias a partir de `inicio` tocam. */
function useSemanasDaEquipe(equipe: EquipeDaEscala, inicio: string) {
  const [lidas, setLidas] = useState<Record<string, EscalaDaEquipe>>({});
  const [falha, setFalha] = useState('');
  const segundas = segundasDosDias(diasDaEscalaDesde(inicio)).join(',');
  useEffect(() => {
    let vivo = true;
    for (const segunda of segundas.split(',')) {
      const chave = `${equipe}|${segunda}`;
      if (lidas[chave]) continue;
      lerEscalaDaEquipe(equipe, segunda).then(
        (e) => vivo && (setLidas((m) => ({ ...m, [chave]: e })), setFalha('')),
        (e) => vivo && setFalha(e instanceof Error ? e.message : 'Não deu para ler a escala.'),
      );
    }
    return () => {
      vivo = false;
    };
  }, [equipe, segundas, lidas]);
  return { lidas, falha };
}

/** A equipe nos dias da Sua semana (hoje-colunas): as semanas da escala da equipe que eles cruzam, lidas uma vez,
    juntas por pessoa. Sem equipe, ou até chegar, ninguém. */
export function useEquipeNosDias(equipe: EquipeDaEscala | null, dias: readonly string[]): LinhaDaEscalaDaEquipe[] {
  const [linhas, setLinhas] = useState<LinhaDaEscalaDaEquipe[]>([]);
  const segundas = segundasDosDias(dias).join(',');
  useEffect(() => {
    if (!equipe || !segundas) return;
    let vivo = true;
    Promise.all(segundas.split(',').map((segunda) => lerEscalaDaEquipe(equipe, segunda))).then(
      (semanas) => {
        if (!vivo) return;
        const porNome = new Map<string, LinhaDaEscalaDaEquipe>();
        for (const l of semanas.flatMap((e) => e.linhas)) {
          const antes = porNome.get(l.nome);
          porNome.set(l.nome, antes ? { ...antes, dias: [...antes.dias, ...l.dias] } : l);
        }
        setLinhas([...porNome.values()]);
      },
      () => {},
    );
    return () => {
      vivo = false;
    };
  }, [equipe, segundas]);
  return equipe ? linhas : [];
}

/** A célula da semana da equipe: o estado (a exceção, quem está ausente), o que escreve, o rótulo para o leitor de tela
    e o destaque do plantão e da folga (a Sua semana). */
export function celulaDoDia(nome: string, d: DiaNaEscala): CelulaDaSemana & { titulo: string } {
  const { titulo, sub, ilha } = escritoDoDia(d);
  const h = d.estado === 'trabalha' ? horas(d) : '';
  const marca = marcaDoDia(d);
  const estado = d.estado === 'trabalha' ? (marca ? 'excecao' : 'trabalha') : d.estado === 'ausente' ? 'ausente' : 'livre';
  const destaque = d.estado === 'trabalha' && d.plantao ? 'plantao' : d.estado === 'folga' ? 'folga' : undefined;
  return { dia: d.dia, estado, titulo, sub, ilha, marca, destaque, noCelular: h && horasNoCelular(h), rotulo: `${nome}, ${diaCurto(d.dia)}: ${[titulo || 'sem escala', sub, ilha, marca].filter(Boolean).join(', ')}` };
}

/**
 * A escala da equipe por cima do Hoje, no painel do card aberto: as abas das equipes (quem é das duas), a busca, a
 * semana pessoa × dia com as setas e você em destaque.
 */
export function EscalaDaEquipeAberta({ origem, equipes, inicial, hoje, busca, mudarBusca, fechar }: { origem: HTMLElement | null; equipes: readonly EquipeDaEscala[]; inicial: EquipeDaEscala; hoje: string; busca: string; mudarBusca: (v: string) => void; fechar: () => void }) {
  const [equipe, setEquipe] = useState(inicial);
  const [inicio, setInicio] = useState(hoje);
  const { lidas, falha } = useSemanasDaEquipe(equipe, inicio);
  const termo = nomeComparavel(busca);
  const linhasDe = (mostrada: string): LinhaDaSemana[] | null => {
    const e = lidas[`${equipe}|${mostrada}`];
    if (!e) return null;
    return e.linhas
      .filter((l) => !termo || nomeComparavel(l.nome).includes(termo))
      .map((l) => ({
        chave: l.nome,
        voce: l.voce,
        atributos: { 'data-pessoa': l.nome },
        quem: (
          <>
            <Bolinha p={{ nome: l.nome, email: '', papel: '' }} dica={l.nome} />
            <span className="cfg-arte-quem-nome">
              {l.nome}
              {l.voce && <span className="espaco-do-voce"> </span>}
              {l.voce && <VoceAMao />}
            </span>
          </>
        ),
        celulas: l.dias.map((d) => celulaDoDia(l.nome, d)),
      }));
  };
  return (
    <CardAberto origem={origem} titulo="hoje-escala-titulo" fechar={fechar} largura={980}>
      <div className="hoje-escala-aberta" data-equipe={equipe}>
        <header className="hoje-escala-aberta-cabeca">
          <h2 id="hoje-escala-titulo">Escala da equipe</h2>
          {equipes.length > 1 && (
            <SeletorComIcones
              rotulo="Equipe"
              dado="equipe"
              escolhida={equipe}
              escolher={setEquipe}
              opcoes={equipes.map((id) => ({ id, nome: NOME_DA_EQUIPE[id].nome, icone: <Icone nome={NOME_DA_EQUIPE[id].icone} tam={15} traco={2} /> }))}
            />
          )}
          <BuscaNaLupa className="hoje-escala-busca" valor={busca} mudar={mudarBusca} ativa dica="Buscar pessoa" rotulo="Buscar na escala" />
          <FecharOCardAberto />
        </header>
        {falha && <p className="hoje-falha">{falha}</p>}
        <SemanaDaEscala
          key={equipe}
          inicio={inicio}
          hoje={hoje}
          irPara={setInicio}
          semTitulo
          linhasDe={linhasDe}
          rotulo={`A escala ${NOME_DA_EQUIPE[equipe].de} na semana`}
          quem={NOME_DA_EQUIPE[equipe].nome}
          className="hoje-escala-grade"
          vazio={termo ? <NadaNaBusca termo={busca} onde="na escala" /> : <Vazio pequeno>ninguém na escala</Vazio>}
        />
      </div>
    </CardAberto>
  );
}
