/* Os dados de partida da demonstração (#428): tudo inventado, com cara de promo de TV. Nenhum nome, programa, e-mail
   ou servidor é de verdade. Entram pelo próprio app (as rotas das telas), cada pedido como uma das pessoas fictícias,
   com o relógio andando: a história começa duas semanas antes de hoje e chega até agora.
   - os cadastros: as atrações (com a categoria e as pastas), os redatores, os designers e os editores;
   - a escala da arte e a pauta da edição dos últimos dias (publicada) e de amanhã (rascunho);
   - os roteiros escritos no PROMeiro em todos os estados do ciclo e um roteiro de fora, na Fila;
   - uma campanha com algumas Produções;
   - as Produções em todas as etapas, com a linha do tempo. */
import { ADMIN_DA_DEMO, PESSOAS_DA_DEMO } from './demonstracao.mjs';

const CAIO = 'caio.tavares@exemplo.com';
const MARINA = 'marina.lobo@exemplo.com';
const JOANA = 'joana.prates@exemplo.com';
const HELENA = 'helena.sarmento@exemplo.com';
const NARA = 'nara.queiroz@exemplo.com';
const TEO = 'teo.arantes@exemplo.com';
const LIA = 'lia.moreno@exemplo.com';
const DAVI = 'davi.rocha@exemplo.com';
const PAULA = 'paula.viana@exemplo.com';
const RUI = 'rui.bastos@exemplo.com';
const ADMIN = ADMIN_DA_DEMO;
const nomeDe = (email) => PESSOAS_DA_DEMO.find((p) => p.email === email)?.nome ?? email;

/** As atrações: o nome, a categoria, a key e a pasta (o projeto e o output saem dela). */
export const ATRACOES_DA_DEMO = Object.freeze([
  { nome: 'Vento Norte', categoria: 'NOVELA', key: 'VENTO NORTE', pasta: 'NOVELAS/VENTO NORTE' },
  { nome: 'Flor de Sal', categoria: 'NOVELA', key: 'FLOR DE SAL', pasta: 'NOVELAS/FLOR DE SAL' },
  { nome: 'Jornal Primeira Página', categoria: 'JORNALISMO', key: 'PRIMEIRA PAGINA', pasta: 'JORNALISMO/PRIMEIRA PAGINA' },
  { nome: 'Domingo de Festa', categoria: 'SHOWS', key: 'DOMINGO DE FESTA', pasta: 'SHOWS/DOMINGO DE FESTA' },
  { nome: 'Cozinha Aberta', categoria: 'VARIEDADES', key: 'COZINHA ABERTA', pasta: 'VARIEDADES/COZINHA ABERTA' },
  { nome: 'Café com Prosa', categoria: 'VARIEDADES', key: 'CAFE COM PROSA', pasta: 'VARIEDADES/CAFE COM PROSA' },
  { nome: 'Arena Total', categoria: 'ESPORTE', key: 'ARENA TOTAL', pasta: 'ESPORTE/ARENA TOTAL' },
  { nome: 'A Casa do Lago', categoria: 'REALITY', key: 'CASA DO LAGO', pasta: 'REALITY/A CASA DO LAGO' },
  { nome: 'Plantão 24', categoria: 'SERIES', key: 'PLANTAO 24', pasta: 'SERIES/PLANTAO 24' },
  { nome: 'Sessão Pipoca', categoria: 'FILME', key: 'SESSAO PIPOCA', pasta: 'FILMES/SESSAO PIPOCA' },
]);

/* ---------- o texto dos roteiros ---------- */

const txt = (t) => ({ type: 'text', text: t });
/** Uma linha do roteiro: textos e artes ({ arte, id, tipo }); `tipo` é o tipo do parágrafo. */
const par = (tipo, ...partes) => ({
  type: 'paragraph',
  attrs: { tipo, confirmado: true },
  content: partes.map((p) => (typeof p === 'string' ? txt(p) : { type: 'text', text: p.arte, marks: [{ type: 'arte', attrs: { id: p.id, subtipo: p.tipo ?? '', sugerido: false } }] })),
});
// a indicação para a edição (o tipo `edicao` do trecho, src/modelo/trecho.ts)
const tec = (t) => par('edicao', t);
const loc = (...p) => par('locucao', ...p);
const arte = (texto, id, tipo = 'lettering') => par('arte', { arte: texto, id, tipo });
const doc = (...linhas) => ({ type: 'doc', content: linhas });

const DIA = 86_400_000;

/** A escala da arte (#581), em dias contados a partir de hoje (0 é hoje), numa semana de sete: a manhã trabalha de
    anteontem a depois de amanhã e folga nos dois dias seguintes, que a noite cobre; a noite folga hoje e amanhã (hoje o
    Davi está de plantão). Assim todo dia tem alguém da arte, em qualquer dia da semana em que a demonstração começa. */
const ESCALA_DA_PARTIDA = Object.freeze({ manha: [-2, -1, 0, 1, 2], noite: [2, 3, 4, 5, 6] });

/**
 * Semeia pelo app. @param o.pedir (email, metodo, caminho, corpo?) => { status, corpo }  @param o.irPara (instante)
 * põe o relógio  @param o.hoje o dia de partida  @returns as contagens do que entrou
 */
export async function semearADemonstracao({ pedir, irPara, hoje = new Date() }) {
  const agora = new Date(hoje);
  const diaIso = (n) => new Date(agora.getTime() + n * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const hojeIso = diaIso(0);
  /** Os dias da semana (0 domingo … 6 sábado) dos dias contados a partir de hoje. */
  const diasDaSemana = (relativos) => [...new Set(relativos.map((n) => new Date(`${diaIso(n)}T12:00:00Z`).getUTCDay()))].sort((a, b) => a - b);
  /** O instante do dia `n` (0 é hoje) às `hora` de São Paulo; nunca depois de agora. */
  const instante = (n, hora) => new Date(Math.min(Date.parse(`${diaIso(n)}T${hora}:00-03:00`), agora.getTime()));
  const em = (n, hora) => irPara(instante(n, hora));
  const diaMes = (n) => {
    const iso = diaIso(n);
    return `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
  };
  /** Um pedido que tem de dar certo: a semeadura para no primeiro que falha, dizendo qual. */
  const p = async (email, metodo, caminho, corpo) => {
    const r = await pedir(email, metodo, caminho, corpo);
    if (r.status >= 300) throw new Error(`[demonstração] a semeadura parou em ${metodo} ${caminho} (${nomeDe(email)}): ${r.status} ${JSON.stringify(r.corpo)?.slice(0, 300)}`);
    return r.corpo;
  };
  const feito = { atrações: 0, pessoas: 0, roteiros: 0, Produções: 0, 'dias de pauta': 0 };

  /* ---------- duas semanas atrás: os cadastros e as pessoas ---------- */
  em(-14, '09:10');
  for (const a of ATRACOES_DA_DEMO) {
    await p(ADMIN, 'POST', '/api/cadastros/atracoes', { nome: a.nome, categoria: a.categoria, keys: [a.key], acervo: a.categoria === 'FILME' ? 'filme' : 'proprio', outra: true, campos: { projeto: `//srv-demo-vfx/VFX/${a.pasta}/${hojeIso.slice(0, 4)}`, output: `//srv-demo-vfx/EDIT_IN_PLACE/${a.pasta}` } });
    feito.atrações += 1;
  }
  for (const pessoa of PESSOAS_DA_DEMO) {
    if (pessoa.cadastro === 'designers') await p(ADMIN, 'POST', '/api/cadastros/designers', { nome: pessoa.nome, email: pessoa.email });
    else if (pessoa.cadastro) {
      const c = await p(ADMIN, 'POST', `/api/cadastros/${pessoa.cadastro}`, { nome: pessoa.nome, keys: [pessoa.key] });
      await p(ADMIN, 'PATCH', `/api/cadastros/${pessoa.cadastro}/${c.id}`, { email: pessoa.email });
    }
    // cada um entra uma vez (fica nas pessoas, com o nome) e já viu o convite do tour
    await p(pessoa.email, 'GET', '/api/eu');
    await p(pessoa.email, 'POST', '/api/eu/tour');
    feito.pessoas += 1;
  }
  // a escala da arte (#581): o padrão de cada designer (o turno e os dias) gira com o dia em que a demonstração começa,
  // para que todo dia tenha alguém da arte e hoje tenha gente trabalhando, a Lia de folga e o Davi de plantão
  await p(NARA, 'PUT', '/api/escala-da-arte/padrao', { email: TEO, turno: 'manha', dias: diasDaSemana(ESCALA_DA_PARTIDA.manha) });
  await p(NARA, 'PUT', '/api/escala-da-arte/padrao', { email: LIA, turno: 'manha', dias: diasDaSemana(ESCALA_DA_PARTIDA.manha) });
  await p(NARA, 'PUT', '/api/escala-da-arte/padrao', { email: DAVI, turno: 'noite', dias: diasDaSemana(ESCALA_DA_PARTIDA.noite) });
  await p(NARA, 'PUT', '/api/escala-da-arte/padrao', { email: NARA, turno: 'manha', dias: diasDaSemana(ESCALA_DA_PARTIDA.manha) });
  em(-6, '10:20');
  await p(NARA, 'POST', '/api/escala-da-arte/excecoes', { email: LIA, tipo: 'plantao', de: diaIso(-4), turno: 'plantao-10h', observacao: 'Cobre o fechamento do Domingo de Festa' });
  em(-2, '10:20');
  await p(NARA, 'POST', '/api/escala-da-arte/excecoes', { email: LIA, tipo: 'folga', de: diaIso(0), observacao: 'Compensação do plantão' });
  await p(NARA, 'POST', '/api/escala-da-arte/excecoes', { email: DAVI, tipo: 'plantao', de: diaIso(0), turno: 'plantao-12h', observacao: 'Fecha a tabela do Arena Total' });

  /* ---------- os roteiros: cada história anda no relógio ---------- */

  /** Começa o roteiro (o dono) e grava o texto, a praça, a atração e a data; `com` são os outros redatores. */
  const escrever = async (dono, id, { titulo, programa, praca, data, texto, com = [], duracao = 30 }) => {
    const existe = (await pedir(dono, 'GET', `/api/roteiros/${id}`)).status === 200;
    if (!existe) await p(dono, 'POST', '/api/roteiros-escritos', { id, titulo });
    const r = await p(dono, 'GET', `/api/roteiros/${id}`);
    const nArtes = JSON.stringify(texto).split('"type":"arte"').length - 1;
    await p(dono, 'PUT', `/api/roteiros/${id}`, {
      roteiro: { ...r, meta: { ...r.meta, titulo, praca, programa, dataExibicao: data, duracaoAlvoSeg: duracao }, doc: texto, ...(com.length ? { compartilhadoCom: com.map((email) => ({ email, editar: true })) } : {}) },
      nArtes,
    });
    if (!existe) feito.roteiros += 1;
  };
  const aprovacao = (quem, id, acao, extra = {}) => p(quem, 'POST', `/api/roteiros-escritos/${id}/aprovacao`, { acao, ...extra });
  /** Aprova: a Produção nasce. Devolve { id, claquete, fila }. */
  const aprovar = async (id, quem = HELENA) => {
    const r = await aprovacao(quem, id, 'aprovar');
    const naFila = (await p(quem, 'GET', '/api/roteiros')).find((x) => x.id === r.fila);
    if (r.producao?.nova) feito.Produções += 1;
    return { id: r.producao.id, fila: r.fila, claquete: naFila?.meta?.claquete ?? '' };
  };
  const producao = (quem, caminho, corpo) => p(quem, 'POST', `/api/producoes/${caminho}`, corpo);
  /** Pegar (como o botão do card): a Produção vai para Produzindo, com quem pegou de designer. */
  const pegar = (quem, id) => producao(quem, 'etapa', { producao: id, etapa: 'produzindo' });
  const entrarJunto = (quem, id) => producao(quem, 'designer', { producao: id, designer: nomeDe(quem), entra: true });
  const conversa = (quem, id, texto) => p(quem, 'POST', `/api/producoes/${id}/conversa`, { texto });

  // 1) Vento Norte: o caminho inteiro, já exibido
  em(-9, '10:05');
  await escrever(CAIO, 'demo-vento-norte', {
    titulo: `Vento Norte ${diaMes(-4)}`, programa: 'Vento Norte', praca: 'G5', data: diaIso(-4), com: [MARINA],
    texto: doc(tec('Abre no farol, o mar batendo nas pedras. Trilha em suspense.'), loc('ELA VOLTOU PARA CONTAR A VERDADE.'), arte('ELA VOLTOU', 'vn1'), tec('Corta para a praça: os dois se encaram.'), loc('E NADA NA VILA VAI SER COMO ANTES.'), loc('VENTO NORTE. ', { arte: 'CAPÍTULO DECISIVO', id: 'vn2', tipo: 'lettering' }, '. NESTE SÁBADO.'), arte('SÁBADO, DEPOIS DO JORNAL', 'vn3', 'assinatura')),
  });
  em(-9, '15:40');
  await aprovacao(MARINA, 'demo-vento-norte', 'mandar');
  em(-8, '09:30');
  const vento = await aprovar('demo-vento-norte');
  em(-8, '10:15');
  await pegar(TEO, vento.id);
  em(-8, '10:40');
  await conversa(TEO, vento.id, 'Peguei. Vou usar o pacote do farol que já está no acervo.');
  em(-8, '11:05');
  await conversa(RUI, vento.id, 'Boa. Preciso da assinatura até amanhã cedo para fechar a edição.');
  em(-7, '09:20');
  for (const a of ['ELA VOLTOU', 'CAPÍTULO DECISIVO', 'SÁBADO, DEPOIS DO JORNAL']) await producao(TEO, 'arte', { producao: vento.id, arte: a, acao: 'marcar' });
  em(-7, '09:45');
  await producao(TEO, 'etapa', { producao: vento.id, etapa: 'entregue' });

  // 2) Domingo de Festa: reprovado, corrigido, aprovado, produzido e entregue ontem
  em(-6, '11:00');
  await escrever(MARINA, 'demo-domingo-de-festa', {
    titulo: `Domingo de Festa ${diaMes(2)}`, programa: 'Domingo de Festa', praca: 'G5', data: diaIso(2),
    texto: doc(tec('Plateia de pé, luzes do palco. Sobe a banda.'), loc('O DOMINGO MAIS ANIMADO DA TV ESTÁ CHEGANDO.'), arte('DOMINGO DE FESTA', 'df1', 'logo'), loc('TRÊS ATRAÇÕES, UM PALCO SÓ.'), arte('TRÊS ATRAÇÕES', 'df2')),
  });
  em(-6, '16:10');
  await aprovacao(MARINA, 'demo-domingo-de-festa', 'mandar');
  em(-5, '09:50');
  await p(HELENA, 'POST', '/api/roteiros/demo-domingo-de-festa/comentarios', { texto: 'Falta dizer o horário. Fecha com o dia e a hora.', ancora: { trecho: 'TRÊS ATRAÇÕES, UM PALCO SÓ.', antes: '', depois: '', pos: 0 } });
  await aprovacao(HELENA, 'demo-domingo-de-festa', 'reprovar', { motivo: 'Faltou a assinatura com o dia e o horário.' });
  em(-5, '14:30');
  await escrever(MARINA, 'demo-domingo-de-festa', {
    titulo: `Domingo de Festa ${diaMes(2)}`, programa: 'Domingo de Festa', praca: 'G5', data: diaIso(2),
    texto: doc(tec('Plateia de pé, luzes do palco. Sobe a banda.'), loc('O DOMINGO MAIS ANIMADO DA TV ESTÁ CHEGANDO.'), arte('DOMINGO DE FESTA', 'df1', 'logo'), loc('TRÊS ATRAÇÕES, UM PALCO SÓ.'), arte('TRÊS ATRAÇÕES', 'df2'), loc('DOMINGO DE FESTA. NESTE DOMINGO, DEPOIS DO FUTEBOL.'), arte('DOMINGO, DEPOIS DO FUTEBOL', 'df3', 'assinatura')),
  });
  await aprovacao(MARINA, 'demo-domingo-de-festa', 'mandar');
  em(-4, '09:15');
  const domingo = await aprovar('demo-domingo-de-festa');
  em(-4, '10:00');
  await pegar(LIA, domingo.id);
  em(-3, '15:20');
  await conversa(PAULA, domingo.id, 'Entra na pauta de hoje, com o Rui. A assinatura pode vir primeiro?');
  em(-3, '15:42');
  await conversa(LIA, domingo.id, 'Pode. Subo a assinatura hoje e o resto amanhã.');
  em(-2, '11:30');
  await producao(LIA, 'arte', { producao: domingo.id, arte: 'DOMINGO, DEPOIS DO FUTEBOL', acao: 'marcar' });
  em(-1, '16:00');
  for (const a of ['DOMINGO DE FESTA', 'TRÊS ATRAÇÕES']) await producao(LIA, 'arte', { producao: domingo.id, arte: a, acao: 'marcar' });
  em(-1, '16:20');
  await producao(LIA, 'etapa', { producao: domingo.id, etapa: 'entregue' });

  // 3) Arena Total: produzindo agora, com duas pessoas, prioridade e prazo
  em(-3, '09:30');
  await escrever(JOANA, 'demo-arena-total', {
    titulo: `Arena Total ${diaMes(1)}`, programa: 'Arena Total', praca: 'SP', data: diaIso(1), com: [CAIO], duracao: 45,
    texto: doc(tec('Estádio lotado, câmera lenta do gol. Narração em off.'), loc('NOVENTA MINUTOS PARA ENTRAR NA HISTÓRIA.'), arte('A GRANDE FINAL', 'at1'), loc('OS DOIS MELHORES TIMES DO CAMPEONATO, FRENTE A FRENTE.'), arte('TABELA DO CAMPEONATO COM OS DOIS FINALISTAS', 'at2', 'cartao'), par('sonora', 'Técnico fictício: "A gente treinou o ano inteiro para este jogo."'), arte('NOME DO TÉCNICO / TREINADOR', 'at3', 'rodape'), loc('ARENA TOTAL. AMANHÃ, AO VIVO.'), arte('AMANHÃ, 16H, AO VIVO', 'at4', 'assinatura')),
  });
  em(-3, '13:00');
  await aprovacao(CAIO, 'demo-arena-total', 'mandar');
  em(-2, '09:05');
  const arena = await aprovar('demo-arena-total');
  em(-2, '09:40');
  await producao(NARA, 'prazo', { producao: arena.id, prazo: new Date(Date.parse(`${diaIso(1)}T12:00:00-03:00`)).toISOString() });
  await p(NARA, 'POST', '/api/prioridade', { producoes: [arena.id], com: true });
  em(-2, '10:10');
  await pegar(TEO, arena.id);
  em(-2, '10:12');
  await entrarJunto(DAVI, arena.id);
  em(-2, '14:25');
  await conversa(DAVI, arena.id, 'A tabela eu faço à noite. O Téo fica com a abertura e a assinatura.');
  em(-1, '11:00');
  await producao(TEO, 'arte', { producao: arena.id, arte: 'A GRANDE FINAL', acao: 'marcar' });
  em(-1, '15:15');
  await p(RUI, 'POST', '/api/producoes/pedido', { acao: 'juntar', producao: arena.id, artes: ['HORÁRIO NOVO: 16H30'], classificacao: 'alteracao' });
  await conversa(RUI, arena.id, 'O jogo mudou de horário: pedi a alteração da assinatura para 16h30.');
  em(-1, '17:30');
  // #591: o Téo e o Davi leram o pedido do Rui. Sem a visita, o aviso fica no caminho Produções, e o primeiro clique
  // do visitante nele abre o card Arena Total sozinho (o aviso leva ao card com a conversa, #246)
  for (const quem of [TEO, DAVI]) await p(quem, 'POST', `/api/producoes/${arena.id}/conversa/visto`);
  await producao(TEO, 'fogo', { producao: arena.id, arte: 'TABELA DO CAMPEONATO COM OS DOIS FINALISTAS', nivel: 3 });

  // 4) Cozinha Aberta: produzindo, e o texto mudou depois de aprovado (a V2 espera a aprovação; o card continua)
  em(-2, '10:30');
  await escrever(MARINA, 'demo-cozinha-aberta', {
    titulo: `Cozinha Aberta ${diaMes(3)}`, programa: 'Cozinha Aberta', praca: 'RJ', data: diaIso(3),
    texto: doc(tec('Bancada da cozinha, panela no fogo. Clima de casa.'), loc('UMA RECEITA DE FAMÍLIA, DO JEITO QUE A SUA AVÓ FAZIA.'), arte('RECEITA DE FAMÍLIA', 'ca1'), loc('COZINHA ABERTA. SÁBADO, NO FIM DA MANHÃ.'), arte('SÁBADO, 11H', 'ca2', 'assinatura')),
  });
  em(-2, '11:15');
  await aprovacao(MARINA, 'demo-cozinha-aberta', 'mandar');
  em(-2, '15:00');
  const cozinha = await aprovar('demo-cozinha-aberta');
  em(-1, '09:10');
  await pegar(LIA, cozinha.id);
  em(0, '08:40');
  await escrever(MARINA, 'demo-cozinha-aberta', {
    titulo: `Cozinha Aberta ${diaMes(3)}`, programa: 'Cozinha Aberta', praca: 'RJ', data: diaIso(3),
    texto: doc(tec('Bancada da cozinha, panela no fogo. Clima de casa.'), loc('UMA RECEITA DE FAMÍLIA, DO JEITO QUE A SUA AVÓ FAZIA.'), arte('RECEITA DE FAMÍLIA', 'ca1'), loc('E UMA CONVIDADA QUE COZINHA PELA PRIMEIRA VEZ NA TV.'), arte('CONVIDADA ESPECIAL', 'ca3'), loc('COZINHA ABERTA. SÁBADO, NO FIM DA MANHÃ.'), arte('SÁBADO, 11H', 'ca2', 'assinatura')),
  });

  // 5) Jornal Primeira Página e 6) Sessão Pipoca: aprovados, na Entrada, esperando alguém pegar
  em(-1, '10:00');
  await escrever(CAIO, 'demo-primeira-pagina', {
    titulo: `Jornal Primeira Página ${diaMes(4)}`, programa: 'Jornal Primeira Página', praca: 'G5', data: diaIso(4), duracao: 15,
    texto: doc(tec('Redação em movimento, telas ao fundo.'), loc('UMA SEMANA DE REPORTAGENS ESPECIAIS SOBRE AS CIDADES DO INTERIOR.'), arte('SÉRIE ESPECIAL: CIDADES DO INTERIOR', 'pp1'), loc('PRIMEIRA PÁGINA. A PARTIR DE SEGUNDA.'), arte('A PARTIR DE SEGUNDA, 19H', 'pp2', 'assinatura')),
  });
  em(-1, '11:40');
  await aprovacao(CAIO, 'demo-primeira-pagina', 'mandar');
  em(-1, '14:05');
  const jornal = await aprovar('demo-primeira-pagina');
  em(-1, '15:10');
  await escrever(JOANA, 'demo-sessao-pipoca', {
    titulo: `Sessão Pipoca ${diaMes(5)}`, programa: 'Sessão Pipoca', praca: 'G5', data: diaIso(5),
    texto: doc(tec('Cenas do filme: a perseguição na ponte, a virada do final.'), loc('UMA AVENTURA PARA VER COM A FAMÍLIA INTEIRA.'), arte('O TESOURO DA ILHA PERDIDA', 'sp1', 'logo'), loc('SESSÃO PIPOCA. DOMINGO, DEPOIS DO ALMOÇO.'), arte('DOMINGO, 14H', 'sp2', 'assinatura')),
  });
  em(-1, '16:30');
  await aprovacao(JOANA, 'demo-sessao-pipoca', 'mandar');
  em(0, '08:15');
  const pipoca = await aprovar('demo-sessao-pipoca');
  em(0, '08:25');
  await producao(NARA, 'prazo', { producao: pipoca.id, prazo: new Date(Date.parse(`${diaIso(2)}T15:00:00-03:00`)).toISOString() });

  // 7) Café com Prosa: mandado hoje cedo, esperando a Helena (a primeira ida)
  em(-1, '17:00');
  await escrever(JOANA, 'demo-cafe-com-prosa', {
    titulo: `Café com Prosa ${diaMes(6)}`, programa: 'Café com Prosa', praca: 'G5', data: diaIso(6),
    texto: doc(tec('Sofá do estúdio, luz da manhã. A apresentadora serve o café.'), loc('TODA MANHÃ, UMA BOA CONVERSA.'), arte('CAFÉ COM PROSA', 'cp1', 'logo'), loc('NESTA SEMANA, HISTÓRIAS DE QUEM MUDOU DE VIDA.'), arte('SEMANA ESPECIAL: RECOMEÇOS', 'cp2'), loc('CAFÉ COM PROSA. DE SEGUNDA A SEXTA.'), arte('SEGUNDA A SEXTA, 9H', 'cp3', 'assinatura')),
  });
  em(0, '08:50');
  await aprovacao(JOANA, 'demo-cafe-com-prosa', 'mandar');

  // 8) A Casa do Lago: reprovado ontem, corrigido e mandado de novo (a volta)
  em(-2, '16:00');
  await escrever(CAIO, 'demo-casa-do-lago', {
    titulo: `A Casa do Lago ${diaMes(4)}`, programa: 'A Casa do Lago', praca: 'G5', data: diaIso(4), com: [JOANA],
    texto: doc(tec('A casa vista de cima, o lago em volta. Clima de tensão.'), loc('DOZE PESSOAS, UMA CASA E NENHUM SEGREDO GUARDADO.'), arte('DOZE PARTICIPANTES', 'cl1')),
  });
  em(-2, '17:20');
  await aprovacao(CAIO, 'demo-casa-do-lago', 'mandar');
  em(-1, '09:40');
  await aprovacao(HELENA, 'demo-casa-do-lago', 'reprovar', { motivo: 'Está curto: falta o gancho da eliminação e a assinatura.' });
  em(-1, '13:30');
  await escrever(CAIO, 'demo-casa-do-lago', {
    titulo: `A Casa do Lago ${diaMes(4)}`, programa: 'A Casa do Lago', praca: 'G5', data: diaIso(4), com: [JOANA],
    texto: doc(tec('A casa vista de cima, o lago em volta. Clima de tensão.'), loc('DOZE PESSOAS, UMA CASA E NENHUM SEGREDO GUARDADO.'), arte('DOZE PARTICIPANTES', 'cl1'), loc('NESTA SEMANA, ALGUÉM VAI EMBORA.'), arte('NOITE DE ELIMINAÇÃO', 'cl2'), loc('A CASA DO LAGO. TERÇA, DEPOIS DA NOVELA.'), arte('TERÇA, DEPOIS DA NOVELA', 'cl3', 'assinatura')),
  });
  em(-1, '13:45');
  await aprovacao(JOANA, 'demo-casa-do-lago', 'mandar');

  // 9) Plantão 24: reprovado hoje, para corrigir, com o comentário preso ao trecho
  em(-1, '15:30');
  await escrever(MARINA, 'demo-plantao-24', {
    titulo: `Plantão 24 ${diaMes(7)}`, programa: 'Plantão 24', praca: 'G5', data: diaIso(7),
    texto: doc(tec('Corredor do hospital, a maca passando. Sirene ao fundo.'), loc('NUM PLANTÃO, TUDO PODE MUDAR EM UM MINUTO.'), arte('PLANTÃO 24', 'p1', 'logo'), loc('A NOVA TEMPORADA COMEÇA COM UM CASO IMPOSSÍVEL.'), arte('NOVA TEMPORADA', 'p2'), loc('PLANTÃO 24. ESTREIA NA QUINTA.'), arte('ESTREIA QUINTA', 'p3', 'assinatura')),
  });
  em(-1, '17:10');
  await aprovacao(MARINA, 'demo-plantao-24', 'mandar');
  em(0, '09:05');
  await p(HELENA, 'POST', '/api/roteiros/demo-plantao-24/comentarios', { texto: 'Esse gancho já foi usado na temporada passada. Tenta outro?', ancora: { trecho: 'UM CASO IMPOSSÍVEL', antes: 'A NOVA TEMPORADA COMEÇA COM ', depois: '.', pos: 0 } });
  await aprovacao(HELENA, 'demo-plantao-24', 'reprovar', { motivo: 'Trocar o gancho da segunda frase e pôr o horário na assinatura.' });

  // 10) Flor de Sal e 11) Sessão Pipoca da semana que vem: sendo escritos
  em(0, '09:20');
  await escrever(CAIO, 'demo-flor-de-sal', {
    titulo: `Flor de Sal ${diaMes(8)}`, programa: 'Flor de Sal', praca: 'G5', data: diaIso(8), com: [MARINA],
    texto: doc(tec('Salina ao amanhecer, ela caminha sozinha.'), loc('UM AMOR QUE O TEMPO NÃO APAGOU.'), arte('FLOR DE SAL', 'fs1', 'logo'), loc('A NOVA NOVELA DAS SEIS.')),
  });
  em(0, '09:35');
  await escrever(JOANA, 'demo-arena-bastidores', {
    titulo: `Arena Total ${diaMes(9)}`, programa: 'Arena Total', praca: 'SP', data: diaIso(9),
    texto: doc(tec('Vestiário vazio, as camisas penduradas.'), loc('O QUE ACONTECE ANTES DE A BOLA ROLAR.')),
  });

  // um pedido avulso da edição, sem roteiro, na Entrada
  em(0, '09:50');
  const avulso = await pedir(PAULA, 'POST', '/api/producoes/pedido', { acao: 'criar', claquete: `Vento Norte ${diaMes(3)} selo`, praca: 'G5', artes: ['SELO ÚLTIMA SEMANA'], classificacao: 'nova', atracao: 'Vento Norte' });
  if (avulso.status >= 300) throw new Error(`[demonstração] o pedido avulso: ${avulso.status} ${JSON.stringify(avulso.corpo)}`);
  feito.Produções += 1;

  // um roteiro de fora (o Word que chegou pela Fila, não escrito aqui): na revisão da Fila, com a atração, a data, o redator,
  // o editor e as artes; ele existe para a Fila mostrar de onde vêm os roteiros de fora (#583). O lettering do Word veio
  // longo: a "Arte longa" que a importação guardaria faz dele o roteiro da demonstração que pede revisão, a âncora do
  // "+N para revisar" no tour da revisão (quem revisa confere e diz que está certo, ou encurta)
  em(0, '09:40');
  const dataDeFora = diaIso(2);
  await p(TEO, 'PUT', '/api/roteiros/demo-de-fora-primeira-pagina', {
    roteiro: {
      origem: 'primeira-pagina-especial.docx',
      publico: true,
      meta: {
        claquete: `PRIMEIRA PAGINA ${diaMes(2)}`, titulo: `Jornal Primeira Página ${diaMes(2)}`, programa: 'Jornal Primeira Página', tipoPrograma: 'outro', dataExibicao: dataDeFora, capitulo: null, edicao: '', praca: 'G5',
        redator: nomeDe(MARINA), editor: nomeDe(RUI), locutor: '', selo: '', duracaoAlvoSeg: 20, duracaoModo: 'fechar', layout: 'coluna_unica', status: 'revisao', revisar: ['Arte longa'],
      },
      doc: doc(tec('Redação ao fundo, a apresentadora de pé ao lado da bancada.'), loc('A SEMANA TEVE MUITA COISA ACONTECENDO NAS CIDADES DO INTERIOR.'), arte('OS MELHORES MOMENTOS DA SEMANA NAS CIDADES DO INTERIOR', 'pe1'), loc('NO SÁBADO, UM JORNAL ESPECIAL PARA REVER OS MELHORES MOMENTOS.'), arte('SÁBADO, 20H', 'pe2', 'assinatura')),
    },
    nArtes: 2,
  });

  // uma campanha, com as Produções que andam juntas (#583)
  em(0, '09:55');
  const { campanha } = await p(NARA, 'POST', '/api/campanhas', { nome: 'Fim de ano no ar' });
  await p(NARA, 'POST', `/api/campanhas/${campanha.id}/producoes`, { producoes: [arena.id, domingo.id, cozinha.id, pipoca.id], liga: true });

  /* ---------- a pauta da edição: os dias publicados e o rascunho de amanhã ---------- */
  const base = (claquete) => claquete.replace(/\s*\([A-Z]+\)$/, '');
  const posicoes = (dia, linhas) => linhas.map(([turno, editor, horario, demandas, avisos = []], i) => ({ id: `demo-${dia}-${i}`, turno, editor, ilha: '', horario, demandas: demandas.map((texto, k) => ({ id: `demo-${dia}-${i}-${k}`, texto })), avisos: avisos.map((texto, k) => ({ id: `demo-${dia}-${i}-a${k}`, texto })) }));
  const pauta = {
    [-4]: [['manha', 'Rui Bastos', '7h às 16h', [base(vento.claquete), 'COMUNICAÇÃO']], ['noite', 'Igor Salles', '16h às 0h30', ['Plantão 24 reprise']]],
    [-3]: [['manha', 'Rui Bastos', '7h às 16h', ['Café com Prosa semana']], ['manha', 'Elis Fontes', '7h às 16h', ['Jornal Primeira Página institucional']], ['noite', 'Igor Salles', '16h às 0h30', ['COMUNICAÇÃO']]],
    [-2]: [['manha', 'Elis Fontes', '7h às 16h', ['Flor de Sal teaser']], ['noite', 'Igor Salles', '16h às 0h30', ['A Casa do Lago resumo']]],
    [-1]: [['manha', 'Rui Bastos', '7h às 16h', ['Sessão Pipoca institucional']], ['manha', 'Elis Fontes', '7h às 16h', ['COMUNICAÇÃO']], ['noite', 'Igor Salles', '16h às 0h30', ['Arena Total melhores momentos']]],
    [0]: [['manha', 'Rui Bastos', '7h às 16h', [base(domingo.claquete)], ['Redatora acompanha às 10h']], ['manha', 'Elis Fontes', '7h às 16h', [base(arena.claquete)]], ['noite', 'Igor Salles', '16h às 0h30', []]],
    [1]: [['manha', 'Rui Bastos', '7h às 16h', []], ['manha', 'Elis Fontes', '7h às 16h', []], ['noite', 'Igor Salles', '16h às 0h30', []]],
  };
  for (const n of [-4, -3, -2, -1, 0, 1]) {
    em(n - 1, '17:30');
    const dia = diaIso(n);
    await p(PAULA, 'PUT', `/api/montar-pauta?dia=${dia}`, { posicoes: posicoes(dia, pauta[n]) });
    // amanhã fica no rascunho: quem monta a pauta publica na demonstração
    if (n <= 0) await p(PAULA, 'POST', `/api/montar-pauta/publicar?dia=${dia}`);
    feito['dias de pauta'] += 1;
  }
  void jornal;
  void cozinha;
  return feito;
}
