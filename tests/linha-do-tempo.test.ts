import { describe, expect, it } from 'vitest';
import { frasesDaLinhaDoTempo, linhaDoTempoDaRevisao, linhaDoTempoDoCard, type EventoDaLinha, type ProducaoDaLinha } from '../src/modelo/linhaDoTempo';

/* A Linha do tempo (#89): os eventos da Produção em frases curtas do dia a dia, em ordem. As horas são as do relógio
   local (como a agenda mostra), por isso os instantes saem de datas locais. */

// a hora de São Paulo (UTC-3), seja qual for o fuso da máquina
const em = (dia: number, h: number, m = 0, mes = 11) => new Date(Date.UTC(2026, mes - 1, dia, h + 3, m)).toISOString();
const producao = (p: Partial<ProducaoDaLinha> = {}): ProducaoDaLinha => ({ etapa: 'produzindo', entradaEm: null, entregaEm: null, artes: [], artesQuantidade: null, arquivada: false, ...p });
const ev = (tipo: EventoDaLinha['tipo'], quando: string, e: Partial<EventoDaLinha> = {}): EventoDaLinha => ({ tipo, antes: null, depois: null, quem: null, quando, ...e });

describe('a linha do tempo da Produção', () => {
  it('entrou, quem pegou, as artes e a entrega, com o dia só quando muda', () => {
    const eventos = [
      ev('criada', em(26, 9, 40), { depois: 'entrada' }),
      ev('designer-entrou', em(26, 10, 2), { depois: 'Rafael' }),
      ev('etapa', em(26, 10, 3), { antes: 'entrada', depois: 'produzindo' }),
      ev('arte-marcada', em(26, 12, 0), { depois: 'HOJE' }),
      ev('arte-marcada', em(26, 13, 0), { depois: 'AMANHÃ' }),
      ev('arte-marcada', em(26, 14, 0), { depois: 'SÁBADO' }),
      ev('etapa', em(26, 15, 20), { antes: 'produzindo', depois: 'entregue' }),
    ];
    expect(frasesDaLinhaDoTempo(producao({ artesQuantidade: 5 }), eventos)).toEqual(['entrou 26/11 9h40', 'Rafael pegou 10h02', 'em produção 10h03', '3 de 5 artes', 'entregue 15h20']);
  });

  it('a arte desmarcada desconta, e a mesma arte marcada duas vezes conta uma', () => {
    const eventos = [
      ev('arte-marcada', em(26, 12), { depois: 'HOJE' }),
      ev('arte-marcada', em(26, 12, 5), { depois: 'AMANHÃ' }),
      ev('arte-desmarcada', em(26, 12, 6), { antes: 'AMANHÃ' }),
      ev('arte-marcada', em(26, 12, 7), { depois: 'HOJE' }),
    ];
    expect(frasesDaLinhaDoTempo(producao({ artes: ['HOJE', 'AMANHÃ'] }), eventos)).toEqual(['1 de 2 artes']);
  });

  it('as marcações separadas por outro evento viram dois grupos, cada um com a conta até ali; sem o total, só a conta', () => {
    const eventos = [
      ev('arte-marcada', em(26, 12), { depois: 'A' }),
      ev('designer-saiu', em(26, 13), { antes: 'Rafael' }),
      ev('arte-marcada', em(26, 14), { depois: 'B' }),
      ev('arte-marcada', em(26, 14, 5), { depois: 'C' }),
    ];
    expect(frasesDaLinhaDoTempo(producao(), eventos)).toEqual(['1 arte marcada', 'Rafael saiu 26/11 13h', '3 artes marcadas']);
  });

  it('o dia aparece de novo quando a próxima frase é de outro dia', () => {
    const eventos = [ev('criada', em(25, 18, 30)), ev('designer-entrou', em(26, 9, 5), { depois: 'Bia' }), ev('arquivada', em(30, 8), { antes: 'entregue', depois: 'arquivada' }), ev('desarquivada', em(1, 9, 0, 12), { antes: 'arquivada', depois: 'entregue' })];
    expect(frasesDaLinhaDoTempo(producao(), eventos)).toEqual(['entrou 25/11 18h30', 'Bia pegou 26/11 9h05', 'arquivada 30/11 8h', 'desarquivada 1/12 9h']);
  });

  it('as voltas de etapa e os campos mudados, em português do dia a dia', () => {
    const eventos = [
      ev('etapa', em(26, 9), { antes: 'entregue', depois: 'produzindo' }),
      ev('etapa', em(26, 9, 10), { antes: 'produzindo', depois: 'entrada' }),
      ev('campo', em(26, 9, 20), { campo: 'prioridade', antes: null, depois: 'ALTA' }),
      ev('campo', em(26, 9, 30), { campo: 'complexidade', antes: 'Baixa', depois: 'Média' }),
      ev('campo', em(26, 9, 40), { campo: 'praca', antes: 'RJ', depois: 'SP' }),
      ev('campo', em(26, 9, 50), { campo: 'entrega', antes: null, depois: em(27, 18) }),
      ev('campo', em(26, 10), { campo: 'prioridade', antes: 'ALTA', depois: null }),
      ev('campo', em(26, 10, 5), { campo: 'entrega', antes: em(27, 18), depois: null }),
    ];
    expect(frasesDaLinhaDoTempo(producao(), eventos)).toEqual([
      'voltou para a produção 26/11 9h',
      'voltou para a entrada 9h10',
      'prioridade alta 9h20',
      'complexidade média 9h30',
      'praça SP 9h40',
      'prazo 27/11 18h',
      'sem prioridade 10h',
      'sem prazo',
    ]);
  });

  it('em ordem de quando aconteceu, mesmo que o aviso tenha chegado atrasado', () => {
    const eventos = [ev('etapa', em(26, 15, 20), { antes: 'produzindo', depois: 'entregue' }), ev('designer-entrou', em(26, 10, 2), { depois: 'Rafael' })];
    expect(frasesDaLinhaDoTempo(producao(), eventos)).toEqual(['Rafael pegou 26/11 10h02', 'entregue 15h20']);
  });

  it('o aviso do Padeiro numa Produção entregue: quem abriu o projeto (#139)', () => {
    const eventos = [ev('etapa', em(26, 15, 20), { antes: 'produzindo', depois: 'entregue' }), ev('abriu-o-projeto', em(27, 9, 10), { depois: 'Rafael' })];
    expect(frasesDaLinhaDoTempo(producao({ etapa: 'entregue' }), eventos)).toEqual(['entregue 26/11 15h20', 'Rafael abriu o projeto 27/11 9h10']);
  });

  it('a Produção que já estava lá antes dos eventos começa por "na produção desde"', () => {
    const eventos = [ev('designer-entrou', em(26, 10, 2), { depois: 'Rafael' })];
    expect(frasesDaLinhaDoTempo(producao({ entradaEm: em(20, 11) }), eventos)).toEqual(['na produção desde 20/11', 'Rafael pegou 26/11 10h02']);
  });

  it('sem eventos, só o estado atual: desde quando está na produção e, se saiu, a entrega; sem nada, nada', () => {
    expect(frasesDaLinhaDoTempo(producao({ entradaEm: em(20, 11) }), [])).toEqual(['na produção desde 20/11']);
    expect(frasesDaLinhaDoTempo(producao({ etapa: 'entregue', entradaEm: em(20, 11), entregaEm: em(21, 15, 20) }), [])).toEqual(['na produção desde 20/11', 'entregue 21/11 15h20']);
    expect(frasesDaLinhaDoTempo(producao(), [])).toEqual([]);
  });
});

describe('a linha do tempo do card aberto (#160)', () => {
  const ev = (tipo: EventoDaLinha['tipo'], quando: string, extra: Partial<EventoDaLinha> = {}): EventoDaLinha => ({ tipo, antes: null, depois: null, quem: null, quando, ...extra });
  it('um evento por linha, do mais novo para o mais velho, com quem fez na frente', () => {
    const itens = linhaDoTempoDoCard([
      ev('criada', '2026-11-26T12:00:00Z', { depois: 'entrada' }),
      ev('designer-entrou', '2026-11-26T13:00:00Z', { depois: 'Ana Souza', quem: 'Ana Souza', origem: 'PROMeiro' }),
      ev('designer-entrou', '2026-11-26T13:05:00Z', { depois: 'Caio Prates', quem: 'Ana Souza', origem: 'PROMeiro' }),
      ev('campo', '2026-11-26T14:00:00Z', { campo: 'atracao', depois: 'Novela das Nove', quem: 'Ana Souza', origem: 'PROMeiro' }),
      ev('campo', '2026-11-26T14:10:00Z', { campo: 'prazo', antes: '2026-12-01', depois: '2026-12-04', quem: 'Ana Souza', origem: 'PROMeiro' }),
      ev('designer-saiu', '2026-11-26T15:00:00Z', { antes: 'Caio Prates' }),
    ]);
    expect(itens.map((i) => i.texto)).toEqual(['Caio Prates saiu', 'Ana Souza mudou o prazo para sex 4/12', 'Ana Souza ligou a atração Novela das Nove', 'Ana Souza atribuiu Caio Prates', 'Ana Souza pegou', 'entrou na Entrada']);
    expect(itens.map((i) => i.doPROMeiro)).toEqual([false, true, true, true, true, false]);
  });
  it('juntar cards (#495): o card de destino diz qual card recebeu; o que saiu, a qual foi juntado', () => {
    const itens = linhaDoTempoDoCard([
      ev('cards-juntados', '2026-11-26T14:00:00Z', { campo: 'recebeu', depois: 'NOVELA 20-12 SP', quem: 'Ana Souza', origem: 'PROMeiro' }),
      ev('cards-juntados', '2026-11-26T14:00:00Z', { campo: 'saiu', depois: 'Novela 20/12 SP', quem: 'Ana Souza', origem: 'PROMeiro' }),
    ]);
    expect(itens.map((i) => i.texto)).toEqual(['Ana Souza juntou este card a Novela 20/12 SP', 'Ana Souza juntou o card NOVELA 20-12 SP a este']);
  });
  it('o filme da sessão escolhido no card (#441): o título, e tirar', () => {
    const itens = linhaDoTempoDoCard([
      ev('campo', '2026-11-26T14:00:00Z', { campo: 'filme', depois: JSON.stringify({ id: 'recFilmeFalso', titulo: 'SHREK (2001)' }), quem: 'Ana Souza', origem: 'PROMeiro' }),
      ev('campo', '2026-11-26T14:05:00Z', { campo: 'filme', antes: JSON.stringify({ id: 'recFilmeFalso', titulo: 'SHREK (2001)' }), depois: JSON.stringify({ id: null, titulo: 'O Filme Novo' }), quem: 'Ana Souza', origem: 'PROMeiro' }),
      ev('campo', '2026-11-26T14:10:00Z', { campo: 'filme', antes: JSON.stringify({ id: null, titulo: 'O Filme Novo' }), depois: null, quem: 'Ana Souza', origem: 'PROMeiro' }),
    ]);
    expect(itens.map((i) => i.texto)).toEqual(['Ana Souza tirou o filme', 'Ana Souza escolheu o filme O Filme Novo', 'Ana Souza escolheu o filme SHREK (2001)']);
  });
  it('o prazo da Produção (#222): definir, mudar (com a hora de São Paulo) e tirar', () => {
    const itens = linhaDoTempoDoCard([
      ev('campo', '2026-11-26T14:00:00Z', { campo: 'prazo', antes: null, depois: '2026-11-30T18:00:00.000Z', quem: 'Pri Lima', origem: 'PROMeiro' }),
      ev('campo', '2026-11-26T14:10:00Z', { campo: 'prazo', antes: '2026-11-30T18:00:00.000Z', depois: '2026-12-01T13:30:00.000Z', quem: 'Pri Lima', origem: 'PROMeiro' }),
      ev('campo', '2026-11-26T14:20:00Z', { campo: 'prazo', antes: '2026-12-01T13:30:00.000Z', depois: null, quem: 'Pri Lima', origem: 'PROMeiro' }),
    ]);
    expect(itens.map((i) => i.texto)).toEqual(['Pri Lima tirou o prazo', 'Pri Lima mudou o prazo para ter 1/12 10h30', 'Pri Lima definiu o prazo: seg 30/11 15h']);
  });
  it('os itens da mesma arte de uma vez viram uma linha; apagar, devolver, incluir e o fogo', () => {
    const q = '2026-11-26T16:00:00Z';
    const itens = linhaDoTempoDoCard([
      ev('arte-marcada', q, { depois: 'HOJE (RDP)', quem: 'Ana' }),
      ev('arte-marcada', q, { depois: 'HOJE (CRT)', quem: 'Ana' }),
      ev('arte-apagada', '2026-11-26T16:01:00Z', { antes: 'AMANHÃ', quem: 'Ana' }),
      ev('arte-incluida', '2026-11-26T16:02:00Z', { depois: 'AMANHÃ', quem: 'Ana', desfez: true }),
      ev('arte-incluida', '2026-11-26T16:03:00Z', { depois: 'VINHETA', quem: 'Ana' }),
      ev('fogo', '2026-11-26T16:04:00Z', { campo: 'HOJE', antes: '1', depois: '3', quem: 'Ana' }),
    ]);
    expect(itens.map((i) => i.texto).reverse()).toEqual(['Ana marcou HOJE (RDP), HOJE (CRT)', 'Ana apagou AMANHÃ', 'Ana devolveu AMANHÃ ao checklist', 'Ana incluiu VINHETA', 'Ana mudou o fogo de HOJE para alta']);
  });
  it('o uso de IA da arte (#548): o nível novo, na escala do controle; o sem IA tira', () => {
    const itens = linhaDoTempoDoCard([
      ev('ia', '2026-11-26T16:04:00Z', { campo: 'HOJE', antes: '0', depois: '3', quem: 'Ana' }),
      ev('ia', '2026-11-26T16:05:00Z', { campo: 'AMANHÃ', antes: '4', depois: '0', quem: 'Ana' }),
    ]);
    expect(itens.map((i) => i.texto).reverse()).toEqual(['Ana mudou o uso de IA de HOJE para nível 3 de 4', 'Ana tirou o uso de IA de AMANHÃ']);
  });
  it('o que o aviso do Trello traz (#322): o card apagado lá, o nome mudado, a etiqueta posta e tirada', () => {
    const itens = linhaDoTempoDoCard([
      ev('campo', '2026-11-26T14:00:00Z', { campo: 'claquete', antes: 'Show 20/11 SP', depois: 'Show 21/11 SP', quem: 'Designer Um' }),
      ev('etiqueta', '2026-11-26T14:10:00Z', { campo: 'FILMES', depois: 'posta', quem: 'Designer Um' }),
      ev('etiqueta', '2026-11-26T14:20:00Z', { campo: 'FILMES', antes: 'posta', quem: 'Designer Um' }),
      ev('fora-do-trello', '2026-11-26T14:30:00Z', { depois: 'apagado', quem: 'Designer Um' }),
      ev('fora-do-trello', '2026-11-26T14:40:00Z', { depois: 'movido', quem: 'Designer Um' }),
    ]);
    expect(itens.map((i) => i.texto).reverse()).toEqual(['Designer Um renomeou o card para Show 21/11 SP', 'Designer Um pôs a etiqueta FILMES', 'Designer Um tirou a etiqueta FILMES', 'Designer Um apagou o card no Trello', 'Designer Um moveu o card para outro quadro']);
  });
  it('o estado da edição da claquete (#233): editando, editada e de volta à Pauta, com o dia da posição', () => {
    const itens = linhaDoTempoDoCard([
      ev('editada', '2026-11-27T19:00:00Z', { campo: '2026-11-27', antes: 'entrada', depois: 'editando', quem: 'Bruno Valença', origem: 'PROMeiro' }),
      ev('editada', '2026-11-27T20:00:00Z', { campo: '2026-11-27', antes: 'editando', depois: 'editada', quem: 'Bruno Valença', origem: 'PROMeiro' }),
      ev('editada', '2026-11-27T20:05:00Z', { campo: '2026-11-27', antes: 'editada', depois: 'entrada', quem: 'Bruno Valença', origem: 'PROMeiro' }),
    ]);
    expect(itens.map((i) => i.texto)).toEqual(['Bruno Valença voltou a edição para a Pauta (a da Pauta de sex 27/11)', 'Bruno Valença marcou como editada (a da Pauta de sex 27/11)', 'Bruno Valença começou a editar (a da Pauta de sex 27/11)']);
  });
  it('a versão montada na Pauta (#407): um item por letra, e o desfazer', () => {
    const itens = linhaDoTempoDoCard([
      ev('versao-montada', '2026-11-27T19:00:00Z', { campo: 'N', depois: 'montada', quem: 'Bruno Valença', origem: 'PROMeiro' }),
      ev('versao-montada', '2026-11-27T19:10:00Z', { campo: 'H', depois: 'montada', quem: 'Bruno Valença', origem: 'PROMeiro' }),
      ev('versao-montada', '2026-11-27T19:11:00Z', { campo: 'H', antes: 'montada', quem: 'Bruno Valença', origem: 'PROMeiro', desfez: true }),
      ev('versao-montada', '2026-11-27T19:20:00Z', { campo: 'N', antes: 'montada', quem: 'Bruno Valença', origem: 'PROMeiro' }),
      ev('versao-montada', '2026-11-27T19:21:00Z', { campo: 'N', depois: 'montada', quem: 'Bruno Valença', origem: 'PROMeiro', desfez: true }),
    ]);
    expect(itens.map((i) => i.texto).reverse()).toEqual([
      'Bruno Valença montou a versão N',
      'Bruno Valença montou a versão H',
      'Bruno Valença desfez a versão H montada',
      'Bruno Valença desmarcou a versão N montada',
      'Bruno Valença devolveu a versão N como montada',
    ]);
  });
});

describe('a mudança de arte na linha do tempo (#338): quem, de onde e o antes e o depois', () => {
  const ev = (tipo: EventoDaLinha['tipo'], quando: string, extra: Partial<EventoDaLinha> = {}): EventoDaLinha => ({ tipo, antes: null, depois: null, quem: null, quando, ...extra });
  it('do roteiro, da lista e do Trello; o tipo, quando quem mudou diz; a mexida no card que o roteiro mudou (#487)', () => {
    const itens = linhaDoTempoDoCard([
      ev('arte-renomeada', '2026-12-01T10:00:00Z', { antes: 'AO VIVO HOJE XYZ', depois: 'AO VIVO HOJE XYZ (BBB)', quem: 'Trello', origem: 'Trello', deOnde: 'trello' }),
      ev('arte-renomeada', '2026-12-01T11:00:00Z', { antes: 'AO VIVO HOJE XYZ (BBB)', depois: 'AO VIVO HOJE', quem: 'Ana Souza', origem: 'PROMeiro', deOnde: 'roteiro' }),
      ev('arte-incluida', '2026-12-01T11:00:00Z', { depois: 'PAREDAO', quem: 'Ana Souza', origem: 'PROMeiro', deOnde: 'roteiro' }),
      ev('arte-renomeada', '2026-12-01T12:00:00Z', { antes: 'AO VIVO HOJE', depois: 'AO VIVO AGORA', quem: 'Caio Prates', origem: 'PROMeiro', deOnde: 'lista', tipoDaMudanca: 'alteracao' }),
      ev('arte-renomeada', '2026-12-01T12:10:00Z', { antes: 'AO VIVO AGORA', depois: 'AO VIVO, AGORA', quem: 'Caio Prates', origem: 'PROMeiro', deOnde: 'lista', tipoDaMudanca: 'acerto' }),
      ev('arte-mantida', '2026-12-01T13:00:00Z', { antes: 'AO VIVO', depois: 'AO VIVO, AGORA', quem: 'Ana Souza', origem: 'PROMeiro', deOnde: 'roteiro' }),
    ]);
    expect(itens.map((i) => i.texto)).toEqual([
      'o roteiro mudou esta arte para AO VIVO; no card, AO VIVO, AGORA',
      'Caio Prates acertou o texto da arte na lista: AO VIVO AGORA → AO VIVO, AGORA',
      'Caio Prates alterou a arte na lista: AO VIVO HOJE → AO VIVO AGORA',
      'Ana Souza incluiu PAREDAO no roteiro',
      'Ana Souza mudou a arte no roteiro: AO VIVO HOJE XYZ (BBB) → AO VIVO HOJE',
      'mudou a arte no Trello: AO VIVO HOJE XYZ → AO VIVO HOJE XYZ (BBB)',
    ]);
  });

  it('o evento de antes, do texto sem nome ("O texto do roteiro"), diz só de onde', () => {
    const itens = linhaDoTempoDoCard([ev('arte-renomeada', '2026-11-29T10:00:00Z', { antes: 'ON SECADA', depois: 'JON SECADA', quem: 'O texto do roteiro', origem: 'PROMeiro' })]);
    expect(itens.map((i) => i.texto)).toEqual(['mudou a arte no roteiro: ON SECADA → JON SECADA']);
  });

  it('#347: a pessoa da ação do Trello, e a arte apontada no card com o desfazer', () => {
    const itens = linhaDoTempoDoCard([
      ev('arte-renomeada', '2026-12-01T14:02:00Z', { antes: 'AO VIVO HOJE XYZ', depois: 'AO VIVO HOJE XYZ (TV)', quem: 'Juliana Ficticia', origem: 'Trello', deOnde: 'trello' }),
      ev('arte-renomeada', '2026-12-01T15:00:00Z', { antes: 'AO VIVO NA TV', depois: 'AO VIVO HOJE', quem: 'Ana Souza', origem: 'PROMeiro', deOnde: 'lista' }),
      ev('arte-renomeada', '2026-12-01T15:01:00Z', { antes: 'AO VIVO HOJE', depois: 'AO VIVO NA TV', quem: 'Ana Souza', origem: 'PROMeiro', deOnde: 'lista', desfez: true }),
    ]);
    expect(itens.map((i) => i.texto)).toEqual([
      'Ana Souza devolveu o nome da arte na lista: AO VIVO HOJE → AO VIVO NA TV',
      'Ana Souza mudou a arte na lista: AO VIVO NA TV → AO VIVO HOJE',
      'Juliana Ficticia mudou a arte no Trello: AO VIVO HOJE XYZ → AO VIVO HOJE XYZ (TV)',
    ]);
  });

  it('#340: a resposta ao "qual arte é esta?" é "apontou a arte"; #487: o "viu no roteiro a arte que mudou" (legado) não aparece', () => {
    const itens = linhaDoTempoDoCard([
      ev('arte-renomeada', '2026-12-01T15:00:00Z', { antes: 'AO VIVO NA TV', depois: 'AO VIVO HOJE', quem: 'Ana Souza', origem: 'PROMeiro', deOnde: 'lista', campo: 'apontou' }),
      ev('arte-vista', '2026-12-01T16:00:00Z', { antes: 'AO VIVO HOJE', depois: 'AO VIVO HOJE (TV)', quem: 'Rafael Lima', origem: 'PROMeiro', deOnde: 'trello' }),
    ]);
    expect(itens.map((i) => i.texto)).toEqual(['Ana Souza apontou a arte: AO VIVO NA TV → AO VIVO HOJE']);
  });

  it('#487: a mexida que o roteiro mudou leva o "usar a do roteiro" (o nome do roteiro); a feita que saiu diz em que versão', () => {
    const itens = linhaDoTempoDoCard([
      ev('arte-mantida', '2026-12-01T13:00:00Z', { antes: 'HOJE 22H', depois: 'HOJE ÀS 22H', quem: 'Ana Souza', origem: 'PROMeiro', deOnde: 'roteiro' }),
      ev('arte-saiu', '2026-12-01T13:00:00Z', { antes: 'MARINA', depois: 'V2', quem: 'Ana Souza', origem: 'PROMeiro', deOnde: 'roteiro' }),
      ev('arte-saiu', '2026-12-01T13:00:00Z', { antes: 'PAREDAO', depois: null, quem: 'O texto do roteiro', origem: 'PROMeiro', deOnde: 'roteiro' }),
    ]);
    expect(itens.map((i) => i.texto)).toEqual(['PAREDAO saiu do roteiro', 'MARINA saiu do roteiro na V2', 'o roteiro mudou esta arte para HOJE 22H; no card, HOJE ÀS 22H']);
    expect(itens.map((i) => i.quem)).toEqual([null, null, null]);
    expect(itens[2].doRoteiro).toEqual({ roteiro: 'HOJE 22H', card: 'HOJE ÀS 22H' });
    expect(itens[0].doRoteiro).toBeUndefined();
  });
});

/* #371: a linha do tempo da revisão aparece sempre: o "chegou" do roteiro fica nela também com a Produção (sem ele, o
   card sem eventos e o leitor sem as versões viam só "nada ainda"). */
describe('a linha do tempo da revisão (#371)', () => {
  it('o "chegou" do roteiro com e sem a Produção, junto dos eventos do card e das versões do texto, o mais novo primeiro', async () => {
    const { linhaDoTempoDaRevisao } = await import('../src/modelo/linhaDoTempo');
    const chegou = em(26, 9, 0);
    expect(linhaDoTempoDaRevisao({ eventos: null, chegou }).map((i) => i.texto)).toEqual(['chegou']);
    expect(linhaDoTempoDaRevisao({ eventos: [], chegou }).map((i) => i.texto)).toEqual(['chegou']);
    const comCard = linhaDoTempoDaRevisao({ eventos: [ev('designer-entrou', em(26, 10, 2), { depois: 'Rafael', quem: 'Rafael' })], chegou, doTexto: [{ quando: em(26, 9, 30), texto: 'Lia criou o texto', quem: 'Lia', acao: 'criou o texto', doPROMeiro: true }] });
    expect(comCard.map((i) => i.texto)).toEqual(['Rafael pegou', 'Lia criou o texto', 'chegou']);
    expect(linhaDoTempoDaRevisao({ eventos: [], chegou: '' })).toEqual([]);
  });
});

describe('o eco (#390, #397, #399): o mesmo evento no mesmo minuto, pelo PROMeiro (ou o Padeiro) e pelo aviso do Trello, aparece uma vez só', () => {
  // o "pegou" que chega duas vezes (o PROMeiro e o aviso do Trello, segundos depois)
  const repetidos = [
    ev('designer-entrou', new Date(Date.UTC(2026, 11, 3, 13, 2, 5)).toISOString(), { depois: 'Rafael', quem: 'Rafael', origem: 'PROMeiro' }),
    ev('etapa', new Date(Date.UTC(2026, 11, 3, 13, 2, 6)).toISOString(), { antes: 'entrada', depois: 'produzindo', quem: 'Rafael' }),
    ev('designer-entrou', new Date(Date.UTC(2026, 11, 3, 13, 2, 40)).toISOString(), { depois: 'Rafael', quem: 'Rafael' }),
  ];

  it('no resumo', () => {
    expect(frasesDaLinhaDoTempo(producao(), repetidos)).toEqual(['Rafael pegou 3/12 10h02', 'em produção 10h02']);
  });

  it('na lista da linha do tempo do card', () => {
    // #403: a mudança de etapa também diz quem fez, quando se sabe
    expect(linhaDoTempoDoCard(repetidos).map((i) => i.texto)).toEqual(['Rafael em produção', 'Rafael pegou']);
  });

  it('em outro minuto, ou de outra pessoa, continua repetido', () => {
    const outros = [
      ev('designer-entrou', new Date(Date.UTC(2026, 11, 3, 13, 2)).toISOString(), { depois: 'Rafael', quem: 'Rafael' }),
      ev('designer-entrou', new Date(Date.UTC(2026, 11, 3, 13, 3)).toISOString(), { depois: 'Rafael', quem: 'Rafael' }),
      ev('designer-entrou', new Date(Date.UTC(2026, 11, 3, 13, 3)).toISOString(), { depois: 'Rafael', quem: 'Ana' }),
    ];
    expect(linhaDoTempoDoCard(outros).map((i) => i.texto)).toEqual(['Ana atribuiu Rafael', 'Rafael pegou', 'Rafael pegou']);
  });

  it('o designer da arte (#541): quem pôs, quem pegou, quem saiu e quem tirou', () => {
    const eventos = [
      ev('designer-da-arte', new Date(Date.UTC(2026, 11, 3, 13, 2)).toISOString(), { campo: 'HOJE', depois: 'Rafael', quem: 'Ana' }),
      ev('designer-da-arte', new Date(Date.UTC(2026, 11, 3, 13, 3)).toISOString(), { campo: 'SÁBADO', depois: 'Rafael', quem: 'Rafael' }),
      ev('designer-da-arte', new Date(Date.UTC(2026, 11, 3, 13, 4)).toISOString(), { campo: 'HOJE', antes: 'Rafael', quem: 'Ana' }),
      ev('designer-da-arte', new Date(Date.UTC(2026, 11, 3, 13, 5)).toISOString(), { campo: 'SÁBADO', antes: 'Rafael', quem: 'Rafael' }),
    ];
    expect(linhaDoTempoDoCard(eventos).map((i) => i.texto)).toEqual(['Rafael saiu da arte SÁBADO', 'Ana tirou Rafael da arte HOJE', 'Rafael pegou a arte SÁBADO', 'Ana pôs Rafael na arte HOJE']);
  });

  const no = (s: number) => new Date(Date.UTC(2026, 11, 3, 13, 2, s)).toISOString();
  const voltou = (s: number, e: Partial<EventoDaLinha> = {}) => ev('campo', no(s), { campo: 'caminhos', antes: '{"saida":"/x"}', depois: null, quem: 'Lia', origem: 'PROMeiro', ...e });

  it('as ações repetidas da própria pessoa aparecem todas: voltar, desfazer e voltar de novo', () => {
    const eventos = [voltou(5), voltou(10, { antes: null, depois: '{"saida":"/x"}', desfez: true }), voltou(15)];
    expect(linhaDoTempoDoCard(eventos)).toHaveLength(3);
    expect(frasesDaLinhaDoTempo(producao(), [
      ev('designer-entrou', no(5), { depois: 'Rafael', quem: 'Rafael', origem: 'PROMeiro' }),
      ev('designer-saiu', no(6), { antes: 'Rafael', quem: 'Rafael', origem: 'PROMeiro' }),
      ev('designer-entrou', no(7), { depois: 'Rafael', quem: 'Rafael', origem: 'PROMeiro' }),
    ])).toEqual(['Rafael pegou 3/12 10h02', 'Rafael saiu 10h02', 'Rafael pegou 10h02']);
  });

  it('o mesmo evento repetido só pelo aviso do Trello também aparece todo', () => {
    const doTrello = [voltou(5, { origem: undefined }), voltou(9, { origem: undefined }), voltou(12, { origem: 'Trello' })];
    expect(linhaDoTempoDoCard(doTrello)).toHaveLength(3);
  });

  it('cada eco junta com um evento só: duas ações e um eco são duas linhas', () => {
    expect(linhaDoTempoDoCard([voltou(5), voltou(6, { origem: undefined }), voltou(20)])).toHaveLength(2);
    expect(linhaDoTempoDoCard([voltou(5), voltou(6, { origem: undefined }), voltou(20), voltou(21, { origem: 'Trello' })])).toHaveLength(2);
  });

  it('o eco que o Trello data de um instante antes junta, e fica a linha do PROMeiro', () => {
    const itens = linhaDoTempoDoCard([voltou(4, { origem: undefined }), voltou(5)]);
    expect(itens).toHaveLength(1);
    expect(itens[0]).toMatchObject({ quando: no(5), doPROMeiro: true });
  });

  it('a linha da automação do Trello leva a marca (#399), para a tela mostrar diferente', () => {
    const itens = linhaDoTempoDoCard([ev('etiqueta', no(5), { campo: 'EM APROVAÇÃO', depois: 'posta', quem: 'automação do Trello', automacao: true }), voltou(30)]);
    expect(itens.map((i) => [i.texto, !!i.automacao])).toEqual([
      [expect.stringMatching(/^Lia /), false],
      ['automação do Trello pôs a etiqueta EM APROVAÇÃO', true],
    ]);
  });

  it('o Padeiro não é o aviso do Trello: o mesmo evento pelo Padeiro e pelo PROMeiro aparece duas vezes', () => {
    expect(linhaDoTempoDoCard([voltou(5), voltou(6, { origem: 'Padeiro' })])).toHaveLength(2);
  });

  it('o eco do Padeiro (#399): o que a janela do After fez e o aviso do Trello devolveu aparece uma vez, com a linha do Padeiro', () => {
    const itens = linhaDoTempoDoCard([voltou(5, { origem: 'Padeiro' }), voltou(7, { origem: undefined })]);
    expect(itens).toHaveLength(1);
    expect(itens[0]).toMatchObject({ quando: no(5), texto: expect.stringMatching(/^Lia /) });
    expect(frasesDaLinhaDoTempo(producao(), [
      ev('designer-entrou', no(5), { depois: 'Rafael', quem: 'Rafael', origem: 'Padeiro' }),
      ev('designer-entrou', no(8), { depois: 'Rafael', quem: 'Rafael', origem: 'Trello' }),
    ])).toEqual(['Rafael pegou 3/12 10h02']);
  });

  it('o eco com outro autor (#399): o Trello devolve com o dono do token, e junta como no servidor (ecoDoPROMeiro)', () => {
    const itens = linhaDoTempoDoCard([voltou(5), voltou(6, { origem: undefined, quem: 'Dono do Token' })]);
    expect(itens.map((i) => i.texto)).toEqual([expect.stringMatching(/^Lia /)]);
    const doPadeiro = linhaDoTempoDoCard([voltou(5, { origem: 'Padeiro' }), voltou(6, { origem: 'Trello', quem: 'automação do Trello' })]);
    expect(doPadeiro).toHaveLength(1);
  });
});

describe('o designer sem evento (#408)', () => {
  it('na revisão, o designer de agora que nenhum evento pôs entra na entrada da Produção; quem tem evento não repete', () => {
    const eventos = [ev('designer-entrou', em(26, 11), { depois: 'Chefe', quem: 'Chefe' }), ev('designer-saiu', em(26, 12), { antes: 'Chefe', quem: 'Chefe' })];
    const itens = linhaDoTempoDaRevisao({ eventos, chegou: '', designers: ['Tiago', 'Chefe'], entradaEm: em(26, 9) });
    expect(itens.map((i) => i.texto)).toEqual(['Chefe saiu', 'Chefe pegou', 'Tiago entrou']);
    // sem a entrada, no primeiro evento; sem nada, nenhum
    expect(linhaDoTempoDaRevisao({ eventos, chegou: '', designers: ['Tiago'] }).at(-1)).toMatchObject({ texto: 'Tiago entrou', quando: em(26, 11) });
    expect(linhaDoTempoDaRevisao({ eventos: [], chegou: '', designers: ['Tiago'] })).toEqual([]);
  });
});
