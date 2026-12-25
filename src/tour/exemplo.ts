/* O roteiro de exemplo do tour da revisão: fixo, fictício, e só na memória deste navegador. Ele entra na fila pela
   mesma interface de armazenamento que a fila e o editor usam, mas nunca é gravado, não aparece para mais ninguém e
   nunca vai ao Trello (o servidor também recusa o prefixo do id, por defesa). */
import { exportar, pendencias, quantasAProduzir } from '../modelo/exportar';
import { metaVazia, type NoJSON, type Roteiro } from '../modelo/tipos';
import type { Armazenamento, EnvioTrello, Resumo } from '../dados/armazenamento';

/** O prefixo reservado do id do exemplo (o servidor recusa salvar e enviar ao Trello com ele). */
export const PREFIXO_DO_TOUR = 'tour-';
export const ID_DO_EXEMPLO = `${PREFIXO_DO_TOUR}revisao-exemplo`;
export const ehDoTour = (id: string) => id.startsWith(PREFIXO_DO_TOUR);

/** As artes que o tour aponta no editor: a que já existe (a bolinha) e a que dá trabalho (o fogo). */
export const ARTE_QUE_JA_EXISTE = 'LOGO DO FESTIVAL DE EXEMPLO';
export const ARTE_COMPLEXA = 'MAPA ANIMADO COM OS PALCOS DA ORLA';

const par = (...partes: (string | { arte: string; id: string; tipo?: string })[]): NoJSON => ({
  type: 'paragraph',
  content: partes.map((p) =>
    typeof p === 'string' ? { type: 'text', text: p } : { type: 'text', text: p.arte, marks: [{ type: 'arte', attrs: { id: p.id, subtipo: p.tipo ?? '', sugerido: false } }] },
  ),
});

const dois = (n: number) => String(n).padStart(2, '0');

/** O exemplo, com a exibição amanhã: claquete, atração e artes fictícias, o editor da Pauta e uma pendência só (sem
    redator, #240). */
export function roteiroDeExemplo(hoje = new Date()): Roteiro {
  const amanha = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
  const dia = `${dois(amanha.getDate())}/${dois(amanha.getMonth() + 1)}`;
  const agora = hoje.toISOString();
  const r: Roteiro = {
    id: ID_DO_EXEMPLO,
    meta: {
      ...metaVazia(),
      claquete: `EXEMPLO_FESTIVAL_${dia}`,
      titulo: 'Festival de exemplo',
      programa: 'Festival de Exemplo',
      dataExibicao: `${amanha.getFullYear()}-${dois(amanha.getMonth() + 1)}-${dois(amanha.getDate())}`,
      praca: 'RJ',
      redator: '',
      editor: 'Editor Fictício',
      locutor: 'Locutor Fictício',
      duracaoAlvoSeg: 30,
    },
    doc: {
      type: 'doc',
      content: [
        par('TÉC: abre no palco da orla, o público cantando junto.'),
        par('LOC: AMANHÃ, A PRAIA VIRA PALCO.'),
        par({ arte: ARTE_QUE_JA_EXISTE, id: 'tour-a1', tipo: 'logo' }),
        par('LOC: SEIS BANDAS, UMA NOITE INTEIRA DE MÚSICA.'),
        par({ arte: 'SEIS BANDAS, UMA NOITE', id: 'tour-a2', tipo: 'lettering' }),
        par('SONORA: cantora fictícia, "A gente vem pela energia de quem está aqui."'),
        par({ arte: 'NOME DA CANTORA / VOCALISTA', id: 'tour-a3', tipo: 'rodape' }),
        par('LOC: OS PALCOS ESPALHADOS PELA ORLA, DO PÔR DO SOL ATÉ DE MADRUGADA.'),
        par({ arte: ARTE_COMPLEXA, id: 'tour-a4', tipo: 'cartao' }),
        par('LOC: FESTIVAL DE EXEMPLO. AMANHÃ, DEPOIS DA NOVELA.'),
        par({ arte: 'AMANHÃ, DEPOIS DA NOVELA', id: 'tour-a5', tipo: 'assinatura' }),
      ],
    },
    revisao: 1,
    criadoEm: agora,
    atualizadoEm: agora,
    meu: true,
  };
  r.meta.revisar = pendencias(exportar(r));
  return r;
}

/* ---------- o adaptador em memória ---------- */

let exemplo: Roteiro | null = null;
/** O envio simulado do exemplo: a caminho (saiu da fila e ainda não entrou na agenda) ou já na Agenda. */
let envio: { estado: 'a-caminho' | 'no-trello'; trello: EnvioTrello } | null = null;

/** Põe o exemplo na fila deste navegador (ou tira, com null), sem envio. Devolve se havia um antes. */
export function colocarExemplo(r: Roteiro | null): boolean {
  const havia = !!exemplo;
  exemplo = r;
  envio = null;
  return havia;
}

/** O Enviar do exemplo no tour: guarda o que está na tela, só na memória, e devolve um envio simulado. Nada vai ao
    servidor nem ao Trello. O exemplo sai da fila e fica a caminho até `exemploNoTrello`. */
export async function enviarExemplo(r: Roteiro): Promise<EnvioTrello> {
  const trello: EnvioTrello = { estado: 'enviado', em: new Date().toISOString() };
  if (exemplo?.id !== r.id) return trello;
  exemplo = { ...copia(r), atualizadoEm: trello.em };
  envio = { estado: 'a-caminho', trello };
  return trello;
}

/** O exemplo enviado entra na Agenda (com a fila já na tela, para a vaga abrir). Devolve se entrou. */
export function exemploNoTrello(): boolean {
  if (!exemplo || envio?.estado !== 'a-caminho') return false;
  envio = { ...envio, estado: 'no-trello' };
  return true;
}

const copia = (r: Roteiro): Roteiro => JSON.parse(JSON.stringify(r)) as Roteiro;

const resumo = (r: Roteiro): Resumo => ({
  id: r.id,
  meta: r.meta,
  nArtes: quantasAProduzir(exportar(r)),
  atualizadoEm: r.atualizadoEm,
  dono: null,
  publico: false,
  podeEditar: true,
  meu: true,
  ...(envio?.estado === 'no-trello' ? { trello: envio.trello } : {}),
});

/** O armazenamento de sempre, com o exemplo do tour somado à listagem. Tudo o que tem o prefixo do tour responde da
    memória, sem rede; o resto passa direto para `base`. */
export function comExemplo(base: Armazenamento): Armazenamento {
  return {
    get tipo() {
      return base.tipo;
    },
    async listar(quais) {
      const lista = await base.listar(quais);
      // a caminho do Trello, o exemplo não está nem na fila nem na agenda
      return exemplo && envio?.estado !== 'a-caminho' ? [...lista.filter((r) => r.id !== exemplo?.id), resumo(exemplo)] : lista;
    },
    async ler(id, abreAFolha) {
      if (!ehDoTour(id)) return base.ler(id, abreAFolha);
      return exemplo?.id === id ? { estado: 'ok', roteiro: copia(exemplo) } : { estado: 'nao-existe' };
    },
    async salvar(roteiro, marco, automatico) {
      if (!ehDoTour(roteiro.id)) return base.salvar(roteiro, marco, automatico);
      if (exemplo?.id === roteiro.id) exemplo = { ...copia(roteiro), atualizadoEm: new Date().toISOString() };
    },
    async apagar(id) {
      if (!ehDoTour(id)) return base.apagar(id);
      if (exemplo?.id === id) exemplo = null;
    },
    versoes: (id) => (ehDoTour(id) ? Promise.resolve([]) : base.versoes(id)),
    lerVersao: (id, n) => (ehDoTour(id) ? Promise.reject(new Error('O exemplo do tour não tem histórico.')) : base.lerVersao(id, n)),
    usuarios: () => base.usuarios(),
    andamento: () => base.andamento(),
  };
}
