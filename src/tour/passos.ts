/* A sequência de passos do tour da revisão: uma máquina pura, sem tela. Ela diz em que passo o tour está, se uma
   ação da pessoa avança, e trata pular e terminar. O desenho do balão (TourDaRevisao.tsx) só pergunta a ela. */

/** O que a pessoa faz na tela e que pode fazer o tour seguir. */
export type Acao =
  | 'colar'
  | 'escolher-arquivo'
  | 'revisar'
  | 'escolher-redator'
  | 'bolinha'
  | 'fogo-alta'
  | 'enviar'
  | 'terminar';

export type IdDoPasso = 'chegar' | 'fila' | 'ficha' | 'bolinha' | 'fogo' | 'enviar' | 'no-trello';

export interface Passo {
  id: IdDoPasso;
  /** A anotação à mão no alto do balão. */
  etapa: string;
  /** A frase curta do balão. */
  texto: string;
  /** As ações que fazem o tour seguir deste passo. */
  acoes: readonly Acao[];
  /** Onde o passo acontece: na fila ou no editor do exemplo. */
  tela: 'fila' | 'editor';
  /** A frase da segunda tela do passo, quando a ação tem duas partes (a lista de nomes aberta, o fogo a meio caminho). */
  meio?: string;
}

/** Os sete passos, na ordem, com os textos do rascunho aprovado (sem o passo do tipo, que foi cortado). */
export const PASSOS: readonly Passo[] = [
  { id: 'chegar', etapa: 'chegar', texto: 'Os roteiros chegam por aqui. Clique em Colar do Word para trazer o exemplo.', acoes: ['colar', 'escolher-arquivo'], tela: 'fila' },
  { id: 'fila', etapa: 'a fila', texto: 'Ele entrou no dia da exibição, com o que falta conferir. Clique em Revisar.', acoes: ['revisar'], tela: 'fila' },
  // #240: o editor vem da Pauta, sozinho; o que a revisão escolhe é o redator
  { id: 'ficha', etapa: 'a ficha', texto: 'A claquete já vem preenchida, e o que falta fica em Para revisar. Escolha o redator.', acoes: ['escolher-redator'], tela: 'editor',
    meio: 'Quem escreveu esta chamada? Escolha um nome.' },
  { id: 'bolinha', etapa: 'as artes', texto: 'O logo do festival já existe. Clique na bolinha dele: a arte sai do checklist.', acoes: ['bolinha'], tela: 'editor' },
  { id: 'fogo', etapa: 'as artes', texto: 'O mapa animado dá trabalho. Clique no fogo até ele virar incêndio.', acoes: ['fogo-alta'], tela: 'editor',
    meio: 'Mais um clique.' },
  { id: 'enviar', etapa: 'enviar', texto: 'Sem pendências, é só enviar. No tour é de mentira: nada vai ao Trello.', acoes: ['enviar'], tela: 'editor' },
  { id: 'no-trello', etapa: 'no Trello', texto: 'De verdade, o card iria para o Trello e entraria aqui, na agenda. Este foi só de exemplo.', acoes: ['terminar'], tela: 'fila' },
];

/** O balão de boas-vindas e o da despedida. */
export const CONVITE = { etapa: 'primeira vez por aqui?', texto: 'Em um minuto, você revisa um roteiro de exemplo, da chegada ao envio.' };
export const FIM = { etapa: 'pronto!', texto: 'A fila é sua. Os próximos roteiros são de verdade.' };

/** Onde o tour está: o convite, um dos passos (pelo índice), o fim, ou fora (pulado, recusado ou terminado). */
export type Tour =
  | { fase: 'convite' }
  | { fase: 'passo'; i: number }
  | { fase: 'fim' }
  | { fase: 'fora'; como: 'pulou' | 'terminou' };

export const convidar = (): Tour => ({ fase: 'convite' });

/** Na entrada: o convite aparece para quem ainda não viu o tour (`vistoEm` null; undefined é "não se sabe", sem
    servidor). No celular, nada: o editor ainda não é de celular, então o tour não aparece e não conta como visto, e o
    convite espera a primeira entrada pelo computador. Quem não revisa a arte (`revisa` falso, #266) também não o vê. */
export const tourNaEntrada = (vistoEm: string | null | undefined, noCelular: boolean, revisa = true): Tour | null =>
  vistoEm === null && !noCelular && revisa ? convidar() : null;

/** "Começar" no convite: o primeiro passo. */
export const comecar = (t: Tour): Tour => (t.fase === 'convite' ? { fase: 'passo', i: 0 } : t);

/** O passo atual, ou null fora dos passos (convite, fim, fora). */
export const passoAtual = (t: Tour): Passo | null => (t.fase === 'passo' ? PASSOS[t.i] : null);

/** A ação faz o tour seguir do passo atual? */
export const aceita = (t: Tour, acao: Acao): boolean => !!passoAtual(t)?.acoes.includes(acao);

/** O tour segura a ação: ela é de um passo que ainda vai chegar (o Enviar antes do passo de enviar). Segurada, ela não
    acontece; o balão só lembra o passo atual. */
export function segura(t: Tour, acao: Acao): boolean {
  if (t.fase !== 'passo') return false;
  return PASSOS.findIndex((p) => p.acoes.includes(acao)) > t.i;
}

/** A pessoa fez `acao`: se é a do passo, o tour segue (do último passo, para o fim); senão, fica onde está. */
export function seguir(t: Tour, acao: Acao): Tour {
  if (t.fase !== 'passo' || !aceita(t, acao)) return t;
  return t.i + 1 < PASSOS.length ? { fase: 'passo', i: t.i + 1 } : { fase: 'fim' };
}

/** O "Tour desta tela" da Fila e da revisão (#436; o "Fazer o tour" de antes), no cartão dos atalhos e no menu do perfil: de onde estiver, o tour volta ao primeiro passo. */
export const recomecar = (): Tour => ({ fase: 'passo', i: 0 });

/** "Agora não" no convite ou "pular tour" num passo. */
export const pular = (t: Tour): Tour => (t.fase === 'fora' ? t : { fase: 'fora', como: 'pulou' });

/** A despedida acabou: o tour sai. Só do fim; nos passos, sair é pular. */
export const terminar = (t: Tour): Tour => (t.fase === 'fim' ? { fase: 'fora', como: 'terminou' } : t);

/* ---------- andar sem ação (#434): o tour de cada tela (telas.ts), com o Próximo, as setas e o Terminar ---------- */

/** O próximo passo de um tour de `total` passos; do último, o tour termina. Fora dos passos, nada muda. */
export const proximo = (t: Tour, total: number): Tour => (t.fase !== 'passo' ? t : t.i + 1 < total ? { fase: 'passo', i: t.i + 1 } : { fase: 'fora', como: 'terminou' });

/** O passo anterior; no primeiro, fica. */
export const anterior = (t: Tour): Tour => (t.fase === 'passo' && t.i > 0 ? { fase: 'passo', i: t.i - 1 } : t);
