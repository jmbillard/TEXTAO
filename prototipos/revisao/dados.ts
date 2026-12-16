/* Os dados fictícios da tela única de revisão. Os volumes seguem o levantamento (26 atrações sem keys, 9 sem projeto,
   8 sem output, 2 sem acervo, 1 sem categoria; 14 Produções sem atração, 8 sem redator, 3 sem os dois; 20 casos de
   Duplicadas), mas todos os nomes são inventados. */

/** O que pode faltar num cadastro ou numa Produção. */
export type Campo = 'keys' | 'projeto' | 'output' | 'acervo' | 'categoria' | 'atracao' | 'redator';
/** Os tipos de problema do primeiro corte: as faltas e os três que não tinham tela. */
export type Tipo = Campo | 'duplicada' | 'fora' | 'apagar' | 'sumiu';

export interface TipoDeProblema {
  id: Tipo;
  grupo: 'Atrações' | 'Produções' | 'Duplicadas' | 'Manutenção';
  nome: string;
  icone: 'chave' | 'pasta' | 'baixar' | 'arquivo' | 'etiqueta' | 'atracao' | 'pena' | 'duplicar' | 'semCard' | 'lixo' | 'atencao';
  /** a pergunta do modo foco */
  pergunta: string;
  comPraca: boolean;
}

/** Um tipo novo entra aqui: uma linha, e as três direções passam a mostrá-lo. */
export const TIPOS: readonly TipoDeProblema[] = [
  { id: 'keys', grupo: 'Atrações', nome: 'sem keys', icone: 'chave', pergunta: 'Por qual key a claquete acha esta atração?', comPraca: false },
  { id: 'projeto', grupo: 'Atrações', nome: 'sem projeto', icone: 'pasta', pergunta: 'Onde fica a pasta do projeto?', comPraca: false },
  { id: 'output', grupo: 'Atrações', nome: 'sem output', icone: 'baixar', pergunta: 'Onde fica a pasta de output?', comPraca: false },
  { id: 'acervo', grupo: 'Atrações', nome: 'sem acervo', icone: 'arquivo', pergunta: 'De onde vêm as artes que já existem?', comPraca: false },
  { id: 'categoria', grupo: 'Atrações', nome: 'sem categoria', icone: 'etiqueta', pergunta: 'Qual é a categoria?', comPraca: false },
  { id: 'atracao', grupo: 'Produções', nome: 'sem atração', icone: 'atracao', pergunta: 'De qual atração é esta Produção?', comPraca: true },
  { id: 'redator', grupo: 'Produções', nome: 'sem redator', icone: 'pena', pergunta: 'Quem é o redator?', comPraca: true },
  { id: 'duplicada', grupo: 'Duplicadas', nome: 'duplicadas', icone: 'duplicar', pergunta: 'Qual card sai?', comPraca: true },
  { id: 'fora', grupo: 'Manutenção', nome: 'fora do Trello', icone: 'semCard', pergunta: 'O card saiu do Trello. E a Produção?', comPraca: true },
  { id: 'apagar', grupo: 'Manutenção', nome: 'apagar que falhou', icone: 'lixo', pergunta: 'O apagar não chegou ao fim.', comPraca: false },
  { id: 'sumiu', grupo: 'Manutenção', nome: 'projeto que sumiu', icone: 'atencao', pergunta: 'O projeto não está mais no disco.', comPraca: false },
];

export const NOME_DO_CAMPO: Record<Campo, string> = { keys: 'keys', projeto: 'projeto', output: 'output', acervo: 'acervo', categoria: 'categoria', atracao: 'atração', redator: 'redator' };
export const CATEGORIAS = ['PROGRAMAS', 'ESPORTES', 'SHOWS', 'NOVELAS', 'FILMES', 'JORNALISMO', 'INSTITUCIONAL', 'SERIES'];
export const ACERVOS = ['próprio', 'do filme', 'sem acervo'];
export const REDATORES = ['Beto Fictício', 'Dora Amostra', 'Caio Rascunho', 'Lia Ensaio', 'Nuno Esboço'];
/** Os campos que se escolhem numa lista; os outros se escrevem. */
export const DE_ESCOLHER: readonly Campo[] = ['acervo', 'categoria', 'atracao', 'redator'];

/** O palpite do PROMeiro para uma falta, com o motivo. */
export interface Palpite {
  valor: string;
  motivo: string;
}

export interface Card {
  codigo: string;
  etapa: 'entrada' | 'produzindo' | 'entregue' | 'arquivada';
  entrada: string;
  entrega: string;
  designers: string;
  artes: string;
  status: string;
  roteiro: string;
}

export interface Item {
  id: string;
  classe: 'atracao' | 'producao' | 'duplicada' | 'aviso';
  /** dos avisos e das duplicadas; nas faltas, o tipo é cada campo que falta */
  tipo?: Tipo;
  titulo: string;
  sub: string;
  praca?: string;
  /** chegou desde ontem */
  novo?: boolean;
  /** o que falta, no começo */
  faltas: Campo[];
  palpites: Partial<Record<Campo, Palpite>>;
  /** o que já está preenchido: o contexto */
  tem: Partial<Record<Campo | 'etapa' | 'entrada' | 'designers' | 'artes' | 'roteiro', string>>;
  /** fatos soltos do contexto */
  fatos: string[];
  /** as Produções da mesma key se resolvem juntas */
  key?: string;
  cards?: Card[];
  /** qual card o PROMeiro acha que sai (-1: sem palpite) */
  sai?: number;
  motivoDoSai?: string;
  acoes?: { id: string; nome: string; feito: string; perigo?: boolean }[];
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[^\w\s&]/g, '').toUpperCase();

const NOMES: [string, string][] = [
  ['Festa na Praça', 'SHOWS'], ['Cozinha de Exemplo', 'PROGRAMAS'], ['Manhã Modelo', 'PROGRAMAS'], ['Jornal da Vila', 'JORNALISMO'], ['Bola Rolando', 'ESPORTES'],
  ['Sessão do Sofá', 'FILMES'], ['Viola e Prosa', 'SHOWS'], ['Arena Fictícia', 'ESPORTES'], ['Rio Claro', 'NOVELAS'], ['Tarde Aberta', 'PROGRAMAS'],
  ['Giro do Bairro', 'JORNALISMO'], ['Mesa Posta', 'PROGRAMAS'], ['Domingo no Parque', 'PROGRAMAS'], ['Cine Madrugada', 'FILMES'], ['Placar Final', 'ESPORTES'],
  ['Virada de Exemplo', 'SHOWS'], ['Trilha Sonora', 'SHOWS'], ['Radar da Cidade', 'JORNALISMO'], ['Café com Notícia', 'JORNALISMO'], ['Horizonte', 'SERIES'],
  ['Clube do Riso', 'PROGRAMAS'], ['Copa das Ruas', 'ESPORTES'], ['Noite de Gala', 'SHOWS'], ['Portal do Tempo', 'SERIES'], ['Planeta Quintal', 'PROGRAMAS'],
  ['Volta ao Lar', 'NOVELAS'], ['Esquina do Samba', 'SHOWS'], ['Ponto de Encontro', 'PROGRAMAS'], ['Fala, Comunidade', 'JORNALISMO'], ['Estrada Afora', 'SERIES'],
  ['Luz do Sertão', 'NOVELAS'], ['Mar Aberto', 'FILMES'], ['Torneio de Verão', 'ESPORTES'],
];

/* 0 a 25 sem keys (23 a 25 também sem pastas); 26 a 30 sem projeto e sem output; 31 só sem projeto; 32 sem categoria;
   30 e 32 sem acervo. Sete das sem keys não têm palpite: nenhuma claquete chegou com o nome delas. */
const SEM_PALPITE = new Set([3, 8, 13, 17, 19, 22, 25]);
const ATRACOES: Item[] = NOMES.map(([nome, cat], i) => {
  const faltas: Campo[] = [];
  if (i <= 25) faltas.push('keys');
  if ((i >= 23 && i <= 25) || (i >= 26 && i <= 31)) faltas.push('projeto');
  if ((i >= 23 && i <= 25) || (i >= 26 && i <= 30)) faltas.push('output');
  if (i === 30 || i === 32) faltas.push('acervo');
  if (i === 32) faltas.push('categoria');
  const key = semAcento(nome);
  const pasta = `${cat}/${key.replace(/\s+/g, '_')}`;
  const n = 2 + ((i * 7) % 11);
  const palpites: Item['palpites'] = {};
  if (faltas.includes('keys') && !SEM_PALPITE.has(i)) palpites.keys = { valor: key, motivo: `${n} claquetes chegaram com "${key}" e não acharam atração` };
  if (faltas.includes('projeto') && i !== 32) palpites.projeto = { valor: `PROJETOS/2026/${pasta}`, motivo: `é onde ficam as outras de ${cat}` };
  if (faltas.includes('output') && i !== 32) palpites.output = { valor: `OUTPUT/2026/${pasta}`, motivo: `é onde ficam as outras de ${cat}` };
  if (faltas.includes('acervo')) palpites.acervo = { valor: 'próprio', motivo: '174 das 199 atrações usam o próprio' };
  if (faltas.includes('categoria')) palpites.categoria = { valor: 'ESPORTES', motivo: 'o nome parece o de um torneio' };
  const tem: Item['tem'] = {};
  if (!faltas.includes('categoria')) tem.categoria = cat;
  if (!faltas.includes('keys')) tem.keys = key;
  if (!faltas.includes('projeto')) tem.projeto = `PROJETOS/2026/${pasta}`;
  if (!faltas.includes('output')) tem.output = `OUTPUT/2026/${pasta}`;
  if (!faltas.includes('acervo')) tem.acervo = i % 9 === 5 ? 'do filme' : 'próprio';
  return {
    id: `a${i}`,
    classe: 'atracao',
    titulo: nome,
    sub: faltas.includes('categoria') ? 'sem categoria' : cat,
    novo: i === 4 || i === 21,
    faltas,
    palpites,
    tem,
    fatos: palpites.keys ? [`${key} 12/12 RJ`, `${key} 14/12 SP`, `${key} (B) 19/12 RJ`].slice(0, 1 + (i % 3)).map((c) => `chegou sem achar atração: ${c}`) : faltas.includes('keys') ? ['Nenhuma claquete chegou com este nome em 90 dias.'] : [`${n + 3} Produções em 90 dias`],
  };
});

/* 19 Produções: 11 só sem atração, 3 sem os dois, 5 só sem redator. As da mesma key se resolvem juntas. */
const P = (id: string, claquete: string, praca: string, key: string, faltas: Campo[], extra: Partial<Item> & { atr?: Palpite; red?: Palpite; temAtr?: string; temRed?: string; etapa?: string; designers?: string; artes?: string; roteiro?: string }): Item => ({
  id,
  classe: 'producao',
  titulo: claquete,
  sub: key,
  praca,
  key,
  faltas,
  palpites: { ...(extra.atr ? { atracao: extra.atr } : {}), ...(extra.red ? { redator: extra.red } : {}) },
  tem: { etapa: extra.etapa ?? 'entregue', entrada: extra.tem?.entrada ?? '09/12', designers: extra.designers ?? 'Ana Exemplo', artes: extra.artes ?? '3 de 3', roteiro: extra.roteiro ?? 'sem roteiro no PROMeiro', ...(extra.temAtr ? { atracao: extra.temAtr } : {}), ...(extra.temRed ? { redator: extra.temRed } : {}) },
  fatos: extra.fatos ?? [],
  novo: extra.novo,
});
const nova = (nome: string): Palpite => ({ valor: nome, motivo: 'não há atração com esta key: o PROMeiro cadastra e liga' });
const daKey = (nome: string): Palpite => ({ valor: nome, motivo: 'a key é a mesma de outras claquetes desta atração' });
const ultimas = (nome: string, n: number): Palpite => ({ valor: nome, motivo: `as ${n} últimas claquetes da atração foram de ${nome.split(' ')[0]}` });

const PRODUCOES: Item[] = [
  P('p1', 'Fim de Ano Exemplo 20/12 RJ', 'RJ', 'FIM DE ANO EXEMPLO', ['atracao'], { atr: nova('Fim de Ano Exemplo'), temRed: 'Dora Amostra', etapa: 'produzindo', artes: '1 de 4', roteiro: 'V2, revisado em 10/12', novo: true }),
  P('p2', 'Fim de Ano Exemplo (B) 21/12 RJ', 'RJ', 'FIM DE ANO EXEMPLO', ['atracao'], { atr: nova('Fim de Ano Exemplo'), temRed: 'Dora Amostra', etapa: 'entrada', designers: 'sem designer', artes: '0 de 2', roteiro: 'revisado em 11/12', novo: true }),
  P('p3', 'Fim de Ano Exemplo (C) 22/12 SP', 'SP', 'FIM DE ANO EXEMPLO', ['atracao'], { atr: nova('Fim de Ano Exemplo'), temRed: 'Dora Amostra', etapa: 'entrada', designers: 'Clara Modelo', artes: '0 de 3', roteiro: 'revisado em 11/12' }),
  P('p4', 'Rei e Rainha da Vila 13/12 RJ', 'RJ', 'REI E RAINHA DA VILA', ['atracao'], { atr: nova('Rei e Rainha da Vila'), temRed: 'Caio Rascunho', roteiro: 'revisado em 05/12' }),
  P('p5', 'Rei e Rainha da Vila (B) 13/12 RJ', 'RJ', 'REI E RAINHA DA VILA', ['atracao'], { atr: nova('Rei e Rainha da Vila'), temRed: 'Caio Rascunho', designers: 'Ivo Teste', roteiro: 'revisado em 05/12', fatos: ['Há outra Produção com esta mesma claquete: veja nas Duplicadas.'] }),
  P('p6', 'Virada de Exemplo 31/12 SP', 'SP', 'VIRADA DE EXEMPLO', ['atracao'], { atr: daKey('Virada de Exemplo'), temRed: 'Lia Ensaio', etapa: 'produzindo', artes: '2 de 6', roteiro: 'V3, revisado em 12/12' }),
  P('p7', 'Virada de Exemplo (Regressiva) 31/12 SP', 'SP', 'VIRADA DE EXEMPLO', ['atracao'], { atr: daKey('Virada de Exemplo'), temRed: 'Lia Ensaio', etapa: 'entrada', designers: 'sem designer', artes: '0 de 1', roteiro: 'revisado em 12/12' }),
  P('p8', 'Copa das Ruas (Feminino) 19/12 SP', 'SP', 'COPA DAS RUAS', ['atracao'], { atr: daKey('Copa das Ruas'), temRed: 'Beto Fictício', roteiro: 'revisado em 08/12' }),
  P('p9', 'Clássicos da Vila 19/12 RJ', 'RJ', 'CLASSICOS DA VILA', ['atracao'], { temRed: 'Nuno Esboço', roteiro: 'revisado em 09/12', fatos: ['Nenhuma atração tem esta key nem um nome parecido.'] }),
  P('p10', 'Show da Laje 27/12 RJ', 'RJ', 'SHOW DA LAJE', ['atracao'], { atr: nova('Show da Laje'), temRed: 'Dora Amostra', etapa: 'entrada', artes: '0 de 2', roteiro: 'revisado em 14/12', novo: true }),
  P('p11', 'Brinde 21/12 IN', 'IN', 'BRINDE', ['atracao'], { temRed: 'Beto Fictício', roteiro: 'revisado em 10/12', fatos: ['Parece um patrocínio, não uma atração. Dá para ignorar.'] }),
  P('p12', 'Corrida da Virada 31/12 SP', 'SP', 'CORRIDA DA VIRADA', ['atracao', 'redator'], { atr: nova('Corrida da Virada'), red: ultimas('Beto Fictício', 3), fatos: ['Pedido avulso: nasceu sem roteiro.'] }),
  P('p13', 'VERT Virada de Exemplo 31/12 SP', 'SP', 'VIRADA DE EXEMPLO', ['atracao', 'redator'], { atr: daKey('Virada de Exemplo'), red: ultimas('Lia Ensaio', 4), artes: '1 de 1', fatos: ['Vertical: nasceu sem roteiro.'] }),
  P('p14', 'VERT Fim de Ano Exemplo 20/12 RJ', 'RJ', 'FIM DE ANO EXEMPLO', ['atracao', 'redator'], { atr: nova('Fim de Ano Exemplo'), red: ultimas('Dora Amostra', 3), artes: '1 de 1', fatos: ['Vertical: nasceu sem roteiro.'] }),
  P('p15', 'VERT Bola Rolando 14/12 RJ', 'RJ', 'BOLA ROLANDO', ['redator'], { temAtr: 'Bola Rolando', red: ultimas('Caio Rascunho', 5), artes: '1 de 1', fatos: ['Vertical: nasceu sem roteiro.'] }),
  P('p16', 'VERT Manhã Modelo 15/12 SP', 'SP', 'MANHA MODELO', ['redator'], { temAtr: 'Manhã Modelo', red: ultimas('Dora Amostra', 4), artes: '1 de 1', fatos: ['Vertical: nasceu sem roteiro.'] }),
  P('p17', 'VERT Placar Final 16/12 RJ', 'RJ', 'PLACAR FINAL', ['redator'], { temAtr: 'Placar Final', red: ultimas('Caio Rascunho', 3), artes: '1 de 1', fatos: ['Vertical: nasceu sem roteiro.'], novo: true }),
  P('p18', 'Tarja Mesa Posta 12/12 SP', 'SP', 'MESA POSTA', ['redator'], { temAtr: 'Mesa Posta', artes: '1 de 1', fatos: ['Card criado à mão no Trello.', 'As últimas claquetes da atração são de três redatores diferentes.'] }),
  P('p19', 'Selo Horizonte 10/12 RJ', 'RJ', 'HORIZONTE', ['redator'], { temAtr: 'Horizonte', artes: '2 de 2', fatos: ['Pedido avulso: nasceu sem roteiro.'] }),
];

/* 20 casos de Duplicadas. O palpite de quem sai vem com o motivo; dois casos ficam sem palpite. */
const DESIGNERS = ['Ana Exemplo', 'Clara Modelo', 'Ivo Teste', 'Ana Exemplo e Ivo Teste'];
const CLAQUETES: [string, string][] = [
  ['Rei e Rainha da Vila (B) 13/12 RJ', 'RJ'], ['Favela Modelo (Tarja) 11/12 RJ', 'RJ'], ['Manhã Modelo 15/12 SP', 'SP'], ['Bola Rolando 14/12 RJ', 'RJ'], ['Jornal da Vila 12/12 SP', 'SP'],
  ['Cozinha de Exemplo 03/12 SP', 'SP'], ['Sessão do Sofá 06/12 RJ', 'RJ'], ['Placar Final 07/12 RJ', 'RJ'], ['Tarde Aberta 09/12 SP', 'SP'], ['Giro do Bairro 02/12 RJ', 'RJ'],
  ['Viola e Prosa 29/11 SP', 'SP'], ['Arena Fictícia 30/11 RJ', 'RJ'], ['Rio Claro (C) 28/11 RJ', 'RJ'], ['Mesa Posta 26/11 SP', 'SP'], ['Cine Madrugada 22/11 RJ', 'RJ'],
  ['Trilha Sonora 20/11 SP', 'SP'], ['Radar da Cidade 15/11 RJ', 'RJ'], ['Clube do Riso 08/11 SP', 'SP'], ['Noite de Gala 01/11 RJ', 'RJ'], ['Estrada Afora 21/10 IN', 'IN'],
];
const MOTIVOS: [string, (c: Card[]) => Card[]][] = [
  ['entrou depois e está sem designer', (c) => [c[0], { ...c[1], designers: 'sem designer', etapa: 'entrada', artes: '0 de 3', entrega: '', status: '' }]],
  ['foi arquivado ainda na entrada', (c) => [c[0], { ...c[1], etapa: 'arquivada', designers: 'sem designer', artes: '0 de 3', entrega: '', status: '' }]],
  ['entrou depois e não tem arte entregue', (c) => [c[0], { ...c[1], etapa: 'produzindo', artes: '0 de 3', entrega: '', roteiro: 'sem roteiro no PROMeiro' }]],
];
const DUPLICADAS: Item[] = CLAQUETES.map(([claquete, praca], i) => {
  const dia = claquete.match(/(\d\d)\/(\d\d)/)!;
  const d = Number(dia[1]);
  const base: Card = { codigo: `PR-${4120 + i * 13}`, etapa: 'entregue', entrada: `${String(Math.max(1, d - 6)).padStart(2, '0')}/${dia[2]} 10:${10 + i}`, entrega: `${String(Math.max(2, d - 2)).padStart(2, '0')}/${dia[2]}`, designers: DESIGNERS[i % 4], artes: '3 de 3', status: i % 3 ? 'aprovado' : 'aprovado, no ar', roteiro: 'revisado' };
  const outro: Card = { ...base, codigo: `PR-${4127 + i * 13}`, entrada: `${String(Math.max(1, d - 5)).padStart(2, '0')}/${dia[2]} 16:${20 + i}` };
  const semPalpite = i === 1 || i === 6;
  const [motivo, mudar] = MOTIVOS[i % 3];
  let cards = semPalpite ? [base, { ...outro, designers: DESIGNERS[(i + 1) % 4], artes: i === 1 ? '1 de 1' : '2 de 3', etapa: 'produzindo' as const, entrega: '', status: 'em produção' }] : mudar([base, outro]);
  if (i === 1) cards = [{ ...cards[0], artes: '2 de 2', status: 'aprovado' }, cards[1]];
  if (i === 9) cards = [...cards, { ...outro, codigo: 'PR-4250', etapa: 'arquivada', designers: 'sem designer', artes: '0 de 3', entrega: '', status: '', entrada: `0${Math.max(1, d - 1)}/${dia[2]} 09:02` }];
  return {
    id: `d${i}`,
    classe: 'duplicada',
    tipo: 'duplicada',
    titulo: claquete,
    sub: `${cards.length} cards`,
    praca,
    novo: i === 0,
    faltas: [],
    palpites: {},
    tem: {},
    fatos: i === 1 ? ['Os dois cards têm artes diferentes: podem ser dois pedidos com o mesmo nome.'] : [],
    cards,
    sai: semPalpite ? -1 : 1,
    motivoDoSai: semPalpite ? 'os dois têm trabalho feito' : motivo,
  };
});

const AVISOS: Item[] = [
  { id: 'f1', classe: 'aviso', tipo: 'fora', titulo: 'Cozinha de Exemplo 03/12 SP', sub: 'apagado no Trello há 2 dias', praca: 'SP', faltas: [], palpites: {}, tem: { etapa: 'entregue', entrada: '27/11', designers: 'Ana Exemplo e Clara Modelo', artes: '3 de 3' }, fatos: ['Saiu do Trello em 14/12, às 18:40.', 'A Produção continua no PROMeiro e no Teable, com as 3 artes entregues.'], acoes: [{ id: 'apagar', nome: 'Apagar aqui também', feito: 'Apagada no PROMeiro e no Teable', perigo: true }, { id: 'manter', nome: 'Manter sem card', feito: 'Fica sem card' }] },
  { id: 'f2', classe: 'aviso', tipo: 'fora', titulo: 'Tarde Aberta 09/12 SP', sub: 'movido para outro quadro ontem', praca: 'SP', novo: true, faltas: [], palpites: {}, tem: { etapa: 'produzindo', entrada: '04/12', designers: 'Ivo Teste', artes: '1 de 2' }, fatos: ['Foi movido para o quadro "Arquivo 2026" em 15/12, às 09:12.', 'Ainda falta 1 arte.'], acoes: [{ id: 'manter', nome: 'Manter sem card', feito: 'Fica sem card' }, { id: 'apagar', nome: 'Apagar aqui também', feito: 'Apagada no PROMeiro e no Teable', perigo: true }] },
  { id: 'g1', classe: 'aviso', tipo: 'apagar', titulo: 'Giro do Bairro 02/12 RJ', sub: 'saiu do PROMeiro, ficou no Teable', faltas: [], palpites: {}, tem: {}, fatos: ['Apagado por Ana Exemplo em 13/12, às 11:05.', 'O Trello apagou. O Teable não respondeu (tempo esgotado).', 'A linha continua no Teable e pode voltar como Duplicada.'], acoes: [{ id: 'tentar', nome: 'Tentar de novo', feito: 'Apagada também no Teable' }, { id: 'deixar', nome: 'Deixar como está', feito: 'Fica no Teable' }] },
  { id: 's1', classe: 'aviso', tipo: 'sumiu', titulo: 'MANHA_MODELO_15-12_SP.aep', sub: 'o Padeiro não achou o projeto no disco', novo: true, faltas: [], palpites: {}, tem: {}, fatos: ['PROJETOS/2026/PROGRAMAS/MANHA_MODELO/MANHA_MODELO_15-12_SP.aep', 'O Padeiro de Clara Modelo avisou em 15/12, às 17:31.', 'O PROMeiro tirou o projeto dos recentes do Padeiro.'], acoes: [{ id: 'ciente', nome: 'Está certo', feito: 'Conferido' }, { id: 'voltar', nome: 'Devolver aos recentes', feito: 'Voltou aos recentes do Padeiro' }] },
];

export const ITENS: readonly Item[] = [...ATRACOES, ...PRODUCOES, ...DUPLICADAS, ...AVISOS];
/** Todas as atrações que dá para escolher ao ligar uma Produção. */
export const ATRACOES_PARA_LIGAR = NOMES.map(([n]) => n).sort((a, b) => a.localeCompare(b, 'pt-BR'));
