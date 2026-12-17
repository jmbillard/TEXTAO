/* Os dados fictícios das Pendências. Os volumes seguem o levantamento (26 atrações sem keys, 9 sem projeto, 8 sem
   output, 2 sem acervo, 1 sem categoria; 14 Produções sem atração; 20 casos de Duplicadas), e os casos difíceis vêm
   dos testes de uso: o caso de 3 cards, o palpite que tiraria o card com 10 artes, Rede contra Sp, o -V2, a key que
   passa da praça, as verticais, a atração nova e a Produção que está em duas listas. Todos os nomes são inventados. */

export type Praca = 'RJ' | 'SP' | 'IN';
export const PRACAS: readonly Praca[] = ['RJ', 'SP', 'IN'];
export type CampoDaAtracao = 'keys' | 'projeto' | 'output' | 'acervo' | 'categoria';
export type CampoDaProducao = 'atracao' | 'redator';
export type Campo = CampoDaAtracao | CampoDaProducao;
export type ListaId = 'atracoes' | 'producoes' | 'duplicadas' | 'manutencao';

export const NOME_DO_CAMPO: Record<Campo, string> = { keys: 'keys', projeto: 'projeto', output: 'output', acervo: 'acervo', categoria: 'categoria', atracao: 'atração', redator: 'redator' };
export const CAMPOS_DA_ATRACAO: readonly CampoDaAtracao[] = ['keys', 'projeto', 'output', 'acervo', 'categoria'];
export const CATEGORIAS = ['PROGRAMAS', 'ESPORTES', 'SHOWS', 'NOVELAS', 'FILMES', 'JORNALISMO', 'INSTITUCIONAL', 'SERIES', 'MARKETING', 'ON-AIR'];
export const ACERVOS = ['próprio', 'do filme', 'não tem acervo'];
export const REDATORES = ['Beto Fictício', 'Caio Rascunho', 'Dora Amostra', 'Lia Ensaio', 'Nuno Esboço'];
/** Os motivos do "não precisa": ficam guardados com a decisão. */
export const MOTIVOS_DE_NAO_PRECISAR: Record<CampoDaProducao, string[]> = {
  atracao: ['é patrocínio, não atração', 'pedido avulso', 'evento de uma vez só', 'outro motivo'],
  redator: ['pedido avulso, sem texto', 'card feito à mão', 'outro motivo'],
};

/** Quem usa a tela: cada pessoa vê só as listas que tem permissão de resolver. */
export interface Pessoa {
  id: 'A' | 'B';
  nome: string;
  papel: string;
  listas: readonly ListaId[];
  /** nula: todas as praças */
  pracas: readonly Praca[] | null;
}
export const PESSOAS: Record<'A' | 'B', Pessoa> = {
  A: { id: 'A', nome: 'Marina Modelo', papel: 'administradora', listas: ['atracoes', 'producoes', 'duplicadas', 'manutencao'], pracas: null },
  B: { id: 'B', nome: 'Paula Rascunho', papel: 'coordenadora de SP', listas: ['producoes'], pracas: ['SP'] },
};

/** O palpite do PROMeiro para uma falta, com o motivo à vista e o aviso que tira o palpite do lote. */
export interface Palpite {
  valor: string;
  motivo: string;
  aviso?: string;
  /** o palpite cadastra uma atração que ainda não existe */
  nova?: boolean;
  /** a categoria sugerida para a atração nova */
  categoria?: string;
}

export interface Atracao {
  id: string;
  nome: string;
  categoria: string;
  novo?: boolean;
  faltas: CampoDaAtracao[];
  palpites: Partial<Record<CampoDaAtracao, Palpite>>;
  tem: Partial<Record<CampoDaAtracao, string>>;
  /** as claquetes que chegaram com a key do palpite e não acharam atração */
  claquetes: string[];
  producoesEm90Dias: number;
}

export interface Tambem {
  lista: ListaId;
  alvo: string;
  texto: string;
}

export interface Producao {
  id: string;
  claquete: string;
  praca: Praca;
  key: string;
  codigo: string;
  /** vertical não leva redator: fica fora de "sem redator" */
  vertical: boolean;
  novo?: boolean;
  faltas: CampoDaProducao[];
  palpites: Partial<Record<CampoDaProducao, Palpite>>;
  tem: Partial<Record<CampoDaProducao, string>>;
  pediu: string;
  roteiro: string;
  chegou: string;
  entrega: string;
  etapa: 'entrada' | 'produzindo' | 'entregue';
  designers: string;
  artes: string[];
  /** quem mais escreveu para a atração, com quantas claquetes */
  redatoresDaAtracao?: [string, number][];
  /** o PROMeiro acha que esta falta não precisa ser preenchida */
  naoPrecisa?: Partial<Record<CampoDaProducao, string>>;
  tambem?: Tambem[];
}

export interface Arte {
  nome: string;
  entregue: boolean;
}
export interface Card {
  codigo: string;
  /** a claquete como está escrita no card */
  claquete: string;
  etapa: 'entrada' | 'produzindo' | 'entregue' | 'arquivada';
  entrou: string;
  chegou: 'pelo roteiro' | 'pelo n8n' | 'feito à mão';
  designer: string;
  artes: Arte[];
  roteiro: string;
}
export interface Caso {
  id: string;
  titulo: string;
  praca: Praca;
  novo?: boolean;
  cards: Card[];
  /** qual card o palpite de hoje tiraria (nulo: sem palpite) */
  palpite: number | null;
  motivo: string;
  /** as duas linhas são do mesmo card */
  mesmoCard?: boolean;
  nota?: string;
  /** o card que ficaria tem outro problema aberto */
  alertaDeFora?: string;
  tambem?: Tambem[];
}

export interface Aviso {
  id: string;
  tipo: 'fora' | 'apagar' | 'sumiu';
  titulo: string;
  praca?: Praca;
  codigo: string;
  novo?: boolean;
  resumo: string;
  fatos: string[];
  tambem?: Tambem[];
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
export const ATRACOES: readonly Atracao[] = NOMES.map(([nome, cat], i) => {
  const faltas: CampoDaAtracao[] = [];
  if (i <= 25) faltas.push('keys');
  if ((i >= 23 && i <= 25) || (i >= 26 && i <= 31)) faltas.push('projeto');
  if ((i >= 23 && i <= 25) || (i >= 26 && i <= 30)) faltas.push('output');
  if (i === 30 || i === 32) faltas.push('acervo');
  if (i === 32) faltas.push('categoria');
  const key = semAcento(nome);
  const pasta = `${i === 32 ? 'ESPORTES' : cat}\\${key.replace(/\s+/g, '_')}`;
  // as pastas ficam em mais de um servidor (o de SP na 27), e a sugestão da 28 veio de um Mac
  const projeto = `${i === 27 ? '\\\\servidor-sp\\PROMO_SP' : '\\\\servidor-rj\\VFX'}\\PROJETOS\\2026\\${pasta}`;
  const output = `${i === 27 ? '\\\\servidor-sp\\PROMO_SP' : '\\\\servidor-rj\\EDIT_IN_PLACE'}\\OUTPUT\\2026\\${pasta}`;
  const n = 2 + ((i * 7) % 11);
  const palpites: Atracao['palpites'] = {};
  if (faltas.includes('keys') && !SEM_PALPITE.has(i)) palpites.keys = { valor: key, motivo: `${n} claquetes chegaram com esta key e não acharam atração` };
  // a key curta que já é de outra atração: o palpite vem com o aviso e fica fora do lote
  if (i === 7) palpites.keys = { valor: 'ARENA', motivo: '4 claquetes chegaram com esta key e não acharam atração', aviso: 'ARENA já é key do Torneio de Verão' };
  if (faltas.includes('projeto')) palpites.projeto = { valor: i === 28 ? `/Volumes/VFX/PROJETOS/2026/${pasta.replace(/\\/g, '/')}` : projeto, motivo: `é onde ficam as outras de ${cat}` };
  if (faltas.includes('output')) palpites.output = { valor: output, motivo: `é onde ficam as outras de ${cat}` };
  if (i === 29) palpites.projeto = { ...palpites.projeto!, aviso: 'o Padeiro não achou esta pasta no disco' };
  if (faltas.includes('acervo')) palpites.acervo = { valor: 'próprio', motivo: '174 das 199 atrações usam o acervo próprio' };
  if (faltas.includes('categoria')) palpites.categoria = { valor: 'ESPORTES', motivo: 'as claquetes dela saem na grade do esporte' };
  const tem: Atracao['tem'] = {};
  if (!faltas.includes('categoria')) tem.categoria = cat;
  if (!faltas.includes('keys')) tem.keys = i === 32 ? `${key}, ARENA` : key;
  if (!faltas.includes('projeto')) tem.projeto = projeto;
  if (!faltas.includes('output')) tem.output = output;
  if (!faltas.includes('acervo')) tem.acervo = i % 9 === 5 ? 'do filme' : 'próprio';
  return {
    id: `a${i}`,
    nome,
    categoria: faltas.includes('categoria') ? '' : cat,
    novo: i === 4 || i === 21,
    faltas,
    palpites,
    tem,
    claquetes: palpites.keys ? [`${palpites.keys.valor} 12/12 RJ`, `${palpites.keys.valor} 14/12 SP`, `${palpites.keys.valor} (B) 19/12 RJ`].slice(0, 1 + (i % 3)) : [],
    producoesEm90Dias: n + 3,
  };
});

const ARTES_PADRAO = ['Chamada 30s', 'Tarja', 'Assinatura', 'Cartela de data', 'Vinheta', 'Selo'];
const P = (id: string, claquete: string, praca: Praca, key: string, faltas: CampoDaProducao[], extra: Partial<Producao>): Producao => ({
  id,
  claquete,
  praca,
  key,
  codigo: `PR-${4300 + Number(id.slice(1)) * 3}`,
  vertical: claquete.startsWith('VERT '),
  faltas,
  palpites: {},
  tem: {},
  pediu: 'Marta Pedido',
  roteiro: '',
  chegou: 'pelo roteiro do PROMeiro',
  entrega: '20/12',
  etapa: 'entregue',
  designers: 'Ana Exemplo',
  artes: ARTES_PADRAO.slice(0, 3),
  ...extra,
});
const nova = (nome: string, categoria: string): Palpite => ({ valor: nome, motivo: 'não há atração com esta key', nova: true, categoria });
const existe = (nome: string): Palpite => ({ valor: nome, motivo: `o nome bate com a atração ${nome}, que ainda está sem esta key` });
const VERTICAL: Partial<Producao> = { roteiro: '', chegou: 'pelo n8n, sem roteiro', artes: ['Vertical 9:16'], pediu: 'Téo Amostra' };

/* 19 Produções: 14 sem atração (3 delas também sem redator) e 5 só sem redator, das quais 3 são verticais. */
export const PRODUCOES: readonly Producao[] = [
  P('p1', 'Fim de Ano Exemplo 20/12 RJ', 'RJ', 'FIM DE ANO EXEMPLO', ['atracao'], { palpites: { atracao: nova('Fim de Ano Exemplo', 'SHOWS') }, tem: { redator: 'Dora Amostra' }, etapa: 'produzindo', roteiro: 'Fim de Ano Exemplo, V2 de 10/12', entrega: '18/12', novo: true }),
  P('p2', 'Fim de Ano Exemplo (B) 21/12 RJ', 'RJ', 'FIM DE ANO EXEMPLO', ['atracao'], { palpites: { atracao: nova('Fim de Ano Exemplo', 'SHOWS') }, tem: { redator: 'Dora Amostra' }, etapa: 'entrada', designers: 'sem designer', roteiro: 'Fim de Ano Exemplo, V2 de 10/12', entrega: '19/12', novo: true }),
  P('p3', 'Fim de Ano Exemplo (C) 22/12 SP', 'SP', 'FIM DE ANO EXEMPLO', ['atracao'], { palpites: { atracao: nova('Fim de Ano Exemplo', 'SHOWS') }, tem: { redator: 'Dora Amostra' }, etapa: 'entrada', designers: 'Clara Modelo', roteiro: 'Fim de Ano Exemplo, V2 de 10/12', entrega: '20/12' }),
  P('p4', 'Rei e Rainha da Vila 13/12 RJ', 'RJ', 'REI E RAINHA DA VILA', ['atracao'], { palpites: { atracao: nova('Rei e Rainha da Vila', 'SHOWS') }, tem: { redator: 'Caio Rascunho' }, roteiro: 'Rei e Rainha da Vila, de 05/12', entrega: '11/12' }),
  P('p5', 'Rei e Rainha da Vila (B) 13/12 RJ', 'RJ', 'REI E RAINHA DA VILA', ['atracao'], { codigo: 'PR-4120', palpites: { atracao: nova('Rei e Rainha da Vila', 'SHOWS') }, tem: { redator: 'Caio Rascunho' }, designers: 'Ivo Teste', roteiro: 'Rei e Rainha da Vila, de 05/12', entrega: '11/12', tambem: [{ lista: 'duplicadas', alvo: 'd0', texto: 'duplicada com o PR-4127' }] }),
  P('p6', 'Virada de Exemplo 31/12 SP', 'SP', 'VIRADA DE EXEMPLO', ['atracao'], { palpites: { atracao: existe('Virada de Exemplo') }, tem: { redator: 'Lia Ensaio' }, etapa: 'produzindo', artes: ARTES_PADRAO, roteiro: 'Virada de Exemplo, V3 de 12/12', entrega: '26/12', pediu: 'Téo Amostra' }),
  P('p7', 'Virada de Exemplo (Regressiva) 31/12 SP', 'SP', 'VIRADA DE EXEMPLO', ['atracao'], { palpites: { atracao: existe('Virada de Exemplo') }, tem: { redator: 'Lia Ensaio' }, etapa: 'entrada', designers: 'sem designer', artes: ['Regressiva 10s'], roteiro: 'Virada de Exemplo, V3 de 12/12', entrega: '28/12', pediu: 'Téo Amostra' }),
  P('p8', 'Copa das Ruas (Feminino) 19/12 SP', 'SP', 'COPA DAS RUAS', ['atracao'], { palpites: { atracao: existe('Copa das Ruas') }, tem: { redator: 'Beto Fictício' }, roteiro: 'Copa das Ruas (Feminino), de 08/12', entrega: '17/12' }),
  P('p9', 'Clássicos da Vila 19/12 RJ', 'RJ', 'CLASSICOS DA VILA', ['atracao'], { tem: { redator: 'Nuno Esboço' }, roteiro: 'Clássicos da Vila, de 09/12', entrega: '17/12' }),
  P('p10', 'Show da Laje 27/12 RJ', 'RJ', 'SHOW DA LAJE', ['atracao'], { palpites: { atracao: nova('Show da Laje', 'SHOWS') }, tem: { redator: 'Dora Amostra' }, etapa: 'entrada', roteiro: 'Show da Laje, de 14/12', entrega: '23/12', novo: true }),
  P('p11', 'Brinde 21/12 IN', 'IN', 'BRINDE', ['atracao'], { tem: { redator: 'Beto Fictício' }, roteiro: 'Brinde, de 10/12', entrega: '19/12', naoPrecisa: { atracao: 'é patrocínio, não atração' } }),
  P('p12', 'Corrida da Virada 31/12 SP', 'SP', 'CORRIDA DA VIRADA', ['atracao', 'redator'], { palpites: { atracao: nova('Corrida da Virada', 'ESPORTES'), redator: { valor: 'Beto Fictício', motivo: 'foi o Beto quem pediu a peça' } }, pediu: 'Beto Fictício', chegou: 'pedido avulso, sem roteiro', entrega: '29/12', redatoresDaAtracao: [['Beto Fictício', 3]] }),
  P('p13', 'VERT Virada de Exemplo 31/12 SP', 'SP', 'VIRADA DE EXEMPLO', ['atracao', 'redator'], { ...VERTICAL, palpites: { atracao: existe('Virada de Exemplo') }, entrega: '28/12' }),
  P('p14', 'VERT Fim de Ano Exemplo 20/12 RJ', 'RJ', 'FIM DE ANO EXEMPLO', ['atracao', 'redator'], { ...VERTICAL, palpites: { atracao: nova('Fim de Ano Exemplo', 'SHOWS') }, entrega: '18/12' }),
  P('p15', 'VERT Bola Rolando 14/12 RJ', 'RJ', 'BOLA ROLANDO', ['redator'], { ...VERTICAL, tem: { atracao: 'Bola Rolando' }, entrega: '12/12' }),
  P('p16', 'VERT Manhã Modelo 15/12 SP', 'SP', 'MANHA MODELO', ['redator'], { ...VERTICAL, tem: { atracao: 'Manhã Modelo' }, entrega: '13/12' }),
  P('p17', 'VERT Placar Final 16/12 RJ', 'RJ', 'PLACAR FINAL', ['redator'], { ...VERTICAL, tem: { atracao: 'Placar Final' }, entrega: '14/12', novo: true }),
  P('p18', 'Tarja Mesa Posta 12/12 SP', 'SP', 'MESA POSTA', ['redator'], { tem: { atracao: 'Mesa Posta' }, chegou: 'card feito à mão no Trello', pediu: 'Dora Amostra', artes: ['Tarja'], entrega: '11/12', redatoresDaAtracao: [['Dora Amostra', 5], ['Lia Ensaio', 2], ['Nuno Esboço', 1]] }),
  P('p19', 'Selo Horizonte 10/12 RJ', 'RJ', 'HORIZONTE', ['redator'], { tem: { atracao: 'Horizonte' }, chegou: 'pedido avulso, sem roteiro', pediu: 'Caio Rascunho', artes: ['Selo', 'Assinatura'], entrega: '09/12', palpites: { redator: { valor: 'Caio Rascunho', motivo: 'foi o Caio quem pediu a peça' } }, redatoresDaAtracao: [['Caio Rascunho', 4], ['Nuno Esboço', 2]] }),
];

const artes = (nomes: string[], entregues: number): Arte[] => nomes.map((nome, i) => ({ nome, entregue: i < entregues }));
const TRES = ARTES_PADRAO.slice(0, 3);
const DEZ = ['Chamada 30s', 'Chamada 15s', 'Tarja', 'Assinatura', 'Cartela de data', 'Vinheta', 'Selo', 'Contagem', 'Lettering', 'Encerramento'];

/* Os casos difíceis dos testes, escritos à mão. Os códigos não se repetem. */
const DIFICEIS: Caso[] = [
  {
    id: 'd0', titulo: 'Rei e Rainha da Vila (B) 13/12 RJ', praca: 'RJ', novo: true, palpite: 1, motivo: 'entrou depois, está sem designer e sem arte entregue',
    cards: [
      { codigo: 'PR-4120', claquete: 'Rei e Rainha da Vila (B) 13/12 RJ', etapa: 'entregue', entrou: '07/12 10:10', chegou: 'pelo roteiro', designer: 'Ivo Teste', artes: artes(TRES, 3), roteiro: 'de 05/12' },
      { codigo: 'PR-4127', claquete: 'Rei e Rainha da Vila (B) 13/12 RJ', etapa: 'entrada', entrou: '08/12 16:20', chegou: 'pelo n8n', designer: '', artes: artes(TRES, 0), roteiro: 'de 05/12' },
    ],
    tambem: [{ lista: 'producoes', alvo: 'p5', texto: 'o card PR-4120 também está sem atração' }],
  },
  {
    id: 'd1', titulo: 'Favela Modelo (Tarja) 11/12 RJ', praca: 'RJ', palpite: null, motivo: 'os dois têm trabalho feito e as artes são diferentes', nota: 'Podem ser dois pedidos com o mesmo nome.',
    cards: [
      { codigo: 'PR-4133', claquete: 'Favela Modelo (Tarja) 11/12 RJ', etapa: 'entregue', entrou: '05/12 10:11', chegou: 'pelo roteiro', designer: 'Clara Modelo', artes: artes(['Tarja de abertura', 'Tarja de patrocínio'], 2), roteiro: 'de 04/12' },
      { codigo: 'PR-4140', claquete: 'Favela Modelo (Tarja) 11/12 RJ', etapa: 'produzindo', entrou: '06/12 16:21', chegou: 'feito à mão', designer: 'Ivo Teste', artes: artes(['Tarja de encerramento'], 0), roteiro: '' },
    ],
  },
  {
    id: 'd2', titulo: 'Você na Vila 05/12 RJ', praca: 'RJ', palpite: 1, motivo: 'entrou depois',
    cards: [
      { codigo: 'PR-4146', claquete: 'Você na Vila 05/12 RJ', etapa: 'arquivada', entrou: '28/11 09:02', chegou: 'pelo n8n', designer: '', artes: [], roteiro: '' },
      { codigo: 'PR-4153', claquete: 'Você na Vila 05/12 RJ', etapa: 'entregue', entrou: '29/11 11:40', chegou: 'pelo roteiro', designer: 'Clara Modelo', artes: artes(DEZ, 10), roteiro: 'V2 de 28/11' },
    ],
  },
  {
    id: 'd3', titulo: 'VERT Quem Ama Exemplo 08/12', praca: 'SP', palpite: 1, motivo: 'entrou 3 segundos depois',
    cards: [
      { codigo: 'PR-4159', claquete: 'VERT Quem Ama Exemplo 08/12 Rede', etapa: 'entregue', entrou: '02/12 10:14', chegou: 'pelo n8n', designer: 'Ana Exemplo', artes: artes(['Vertical 9:16 Rede'], 1), roteiro: '' },
      { codigo: 'PR-4166', claquete: 'VERT Quem Ama Exemplo 08/12 Sp', etapa: 'entregue', entrou: '02/12 10:14', chegou: 'pelo n8n', designer: 'Ivo Teste', artes: artes(['Vertical 9:16 Sp'], 1), roteiro: '' },
    ],
  },
  {
    id: 'd4', titulo: 'Giro do Bairro 02/12 RJ', praca: 'RJ', palpite: 1, motivo: 'entrou depois e não tem arte entregue',
    cards: [
      { codigo: 'PR-4172', claquete: 'Giro do Bairro 02/12 RJ', etapa: 'entregue', entrou: '26/11 10:19', chegou: 'pelo roteiro', designer: 'Ana Exemplo', artes: artes(TRES, 3), roteiro: 'de 25/11' },
      { codigo: 'PR-4179', claquete: 'Giro do Bairro 02/12 RJ', etapa: 'produzindo', entrou: '27/11 16:29', chegou: 'pelo n8n', designer: '', artes: artes(TRES, 0), roteiro: 'de 25/11' },
      { codigo: 'PR-4186', claquete: 'Giro do Bairro 02/12 RJ', etapa: 'arquivada', entrou: '01/12 09:02', chegou: 'pelo n8n', designer: '', artes: artes(TRES, 0), roteiro: 'de 25/11' },
    ],
    tambem: [{ lista: 'manutencao', alvo: 'g1', texto: 'o apagar do PR-4186 falhou no Teable' }],
  },
  {
    id: 'd5', titulo: 'Tarde Aberta 05/12 SP', praca: 'SP', palpite: 1, motivo: 'entrou depois',
    cards: [
      { codigo: 'PR-4192', claquete: 'Tarde Aberta 05/12 SP', etapa: 'produzindo', entrou: '30/11 10:18', chegou: 'pelo roteiro', designer: 'Ivo Teste', artes: artes(['Chamada 30s', 'Tarja'], 1), roteiro: 'de 29/11' },
      { codigo: 'PR-4199', claquete: 'Tarde Aberta 05/12-V2 SP', etapa: 'produzindo', entrou: '01/12 16:28', chegou: 'pelo roteiro', designer: 'Ivo Teste', artes: artes(['Chamada 30s', 'Tarja'], 0), roteiro: 'V2 de 01/12' },
    ],
    alertaDeFora: 'O PR-4192 saiu do Trello ontem',
    tambem: [{ lista: 'manutencao', alvo: 'f2', texto: 'o card PR-4192 está fora do Trello' }],
  },
  {
    id: 'd6', titulo: 'Sessão do Sofá 06/12 RJ', praca: 'RJ', palpite: 1, motivo: 'entrou depois e está sem designer',
    cards: [
      { codigo: 'PR-4205', claquete: 'Sessão do Sofá 06/12 RJ', etapa: 'entregue', entrou: '28/11 08:50', chegou: 'feito à mão', designer: 'Ivo Teste', artes: artes(['Chamada 30s'], 1), roteiro: '' },
      { codigo: 'PR-4212', claquete: 'Sessão do Sofá 06/12 RJ', etapa: 'produzindo', entrou: '30/11 16:26', chegou: 'pelo roteiro', designer: '', artes: artes(DEZ.slice(0, 6), 2), roteiro: 'de 29/11' },
    ],
  },
  {
    id: 'd7', titulo: 'Terra Exemplo 09/12 RJ', praca: 'RJ', palpite: null, motivo: 'as duas linhas são do mesmo card', mesmoCard: true,
    cards: [
      { codigo: 'PR-4218', claquete: 'Terra Exemplo 09/12 RJ', etapa: 'entregue', entrou: '03/12 10:17', chegou: 'pelo roteiro', designer: 'Ana Exemplo', artes: artes(TRES, 3), roteiro: 'de 02/12' },
      { codigo: 'PR-4218', claquete: 'Terra Exemplo 09/12 RJ', etapa: 'entregue', entrou: '03/12 10:17', chegou: 'pelo roteiro', designer: 'Ana Exemplo', artes: artes(TRES, 3), roteiro: 'de 02/12' },
    ],
  },
  {
    id: 'd8', titulo: 'Cozinha de Exemplo 03/12 SP', praca: 'SP', palpite: 1, motivo: 'foi arquivado ainda na entrada',
    cards: [
      { codigo: 'PR-4224', claquete: 'Cozinha de Exemplo 03/12 SP', etapa: 'entregue', entrou: '27/11 10:15', chegou: 'pelo roteiro', designer: 'Ana Exemplo', artes: artes(TRES, 3), roteiro: 'de 26/11' },
      { codigo: 'PR-4231', claquete: 'Cozinha de Exemplo 03/12 SP', etapa: 'arquivada', entrou: '28/11 16:25', chegou: 'pelo n8n', designer: '', artes: artes(TRES, 0), roteiro: 'de 26/11' },
    ],
    alertaDeFora: 'O PR-4224, o card que ficaria, foi apagado no Trello',
    tambem: [{ lista: 'manutencao', alvo: 'f1', texto: 'o card PR-4224 está fora do Trello' }],
  },
  {
    id: 'd9', titulo: 'Manhã Modelo 15/12 SP', praca: 'SP', palpite: 1, motivo: 'entrou depois, está sem designer e sem arte entregue',
    cards: [
      { codigo: 'PR-4237', claquete: 'Manhã Modelo 15/12 SP', etapa: 'entregue', entrou: '09/12 10:12', chegou: 'pelo roteiro', designer: 'Clara Modelo', artes: artes(TRES, 3), roteiro: 'de 08/12' },
      { codigo: 'PR-4244', claquete: 'Manhã Modelo 15/12 SP', etapa: 'entrada', entrou: '10/12 16:22', chegou: 'pelo n8n', designer: '', artes: artes(TRES, 0), roteiro: 'de 08/12' },
    ],
    tambem: [{ lista: 'manutencao', alvo: 's1', texto: 'o projeto do Padeiro desta Produção sumiu do disco' }],
  },
];

/* Os "gêmeos": a mesma claquete, as mesmas artes, um deles vazio e sem designer. */
const GEMEOS: [string, Praca][] = [
  ['Bola Rolando 14/12 RJ', 'RJ'], ['Jornal da Vila 12/12 SP', 'SP'], ['Placar Final 07/12 RJ', 'RJ'], ['Viola e Prosa 29/11 SP', 'SP'], ['Arena Fictícia 30/11 RJ', 'RJ'],
  ['Rio Claro (C) 28/11 RJ', 'RJ'], ['Mesa Posta 26/11 SP', 'SP'], ['Cine Madrugada 22/11 RJ', 'RJ'], ['Trilha Sonora 20/11 SP', 'SP'], ['Estrada Afora 21/10 IN', 'IN'],
];
const DESIGNERS = ['Ana Exemplo', 'Clara Modelo', 'Ivo Teste'];
const FACEIS: Caso[] = GEMEOS.map(([claquete, praca], i) => {
  const [, dd, mm] = claquete.match(/(\d\d)\/(\d\d)/)!;
  const dia = (menos: number) => `${String(Math.max(1, Number(dd) - menos)).padStart(2, '0')}/${mm}`;
  const arquivado = i % 3 === 1;
  return {
    id: `d${10 + i}`,
    titulo: claquete,
    praca,
    palpite: 1,
    motivo: arquivado ? 'foi arquivado ainda na entrada, sem designer e sem arte' : 'entrou depois, está sem designer e sem arte entregue',
    cards: [
      { codigo: `PR-${4250 + i * 13}`, claquete, etapa: 'entregue', entrou: `${dia(6)} 10:${20 + i}`, chegou: 'pelo roteiro', designer: DESIGNERS[i % 3], artes: artes(TRES, 3), roteiro: `de ${dia(7)}` },
      { codigo: `PR-${4257 + i * 13}`, claquete, etapa: arquivado ? 'arquivada' : 'entrada', entrou: `${dia(5)} 16:${30 + i}`, chegou: 'pelo n8n', designer: '', artes: artes(TRES, 0), roteiro: `de ${dia(7)}` },
    ],
  };
});
export const CASOS: readonly Caso[] = [...DIFICEIS, ...FACEIS];

export const AVISOS: readonly Aviso[] = [
  { id: 'f1', tipo: 'fora', titulo: 'Cozinha de Exemplo 03/12 SP', praca: 'SP', codigo: 'PR-4224', resumo: 'o card foi apagado no Trello há 2 dias', fatos: ['O card PR-4224 saiu do Trello em 14/12, às 18:40.', 'A Produção continua no PROMeiro e no Teable, com as 3 artes entregues.'], tambem: [{ lista: 'duplicadas', alvo: 'd8', texto: 'duplicada com o PR-4231' }] },
  { id: 'f2', tipo: 'fora', titulo: 'Tarde Aberta 05/12 SP', praca: 'SP', codigo: 'PR-4192', novo: true, resumo: 'o card foi movido para outro quadro ontem', fatos: ['O card PR-4192 foi para o quadro "Arquivo 2026" em 15/12, às 09:12.', 'Ainda falta 1 das 2 artes.'], tambem: [{ lista: 'duplicadas', alvo: 'd5', texto: 'duplicada com o PR-4199' }] },
  { id: 'g1', tipo: 'apagar', titulo: 'Giro do Bairro 02/12 RJ', praca: 'RJ', codigo: 'PR-4186', resumo: 'saiu do PROMeiro e do Trello, ficou no Teable', fatos: ['Ana Exemplo apagou o PR-4186 em 13/12, às 11:05.', 'O Trello apagou. O Teable não respondeu (tempo esgotado).', 'A linha continua no Teable e voltou como duplicada.'], tambem: [{ lista: 'duplicadas', alvo: 'd4', texto: 'voltou como duplicada do PR-4172' }] },
  { id: 's1', tipo: 'sumiu', titulo: 'Manhã Modelo 15/12 SP', praca: 'SP', codigo: 'PR-4237', novo: true, resumo: 'o Padeiro não achou o projeto no disco', fatos: ['PROJETOS/2026/PROGRAMAS/MANHA_MODELO/MANHA_MODELO_15-12_SP.aep', 'O Padeiro de Clara Modelo avisou em 15/12, às 17:31.', 'O PROMeiro tirou o projeto dos recentes do Padeiro.'], tambem: [{ lista: 'duplicadas', alvo: 'd9', texto: 'duplicada com o PR-4244' }] },
];

/** Todas as atrações que dá para escolher ao ligar uma Produção. */
/** Os caminhos de projeto e de output de todas as atrações: de onde saem as pastas do autocompletar. */
export const PASTAS_CONHECIDAS: readonly string[] = [...new Set(ATRACOES.flatMap((a) => [a.tem.projeto, a.tem.output]).filter((v): v is string => !!v))];
export const ATRACOES_PARA_LIGAR = NOMES.map(([n]) => n).sort((a, b) => a.localeCompare(b, 'pt-BR'));
