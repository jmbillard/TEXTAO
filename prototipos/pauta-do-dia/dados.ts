/* Os dados fictícios do protótipo: nomes inventados, com a mesma forma e a mesma quantidade de um dia de verdade. */
import type { LinhaDaPauta } from '../../src/modelo/pauta';
/** Uma claquete da pauta, com o que a Produção dela diz. */
export interface Claquete {
  c: string;
  artes?: number;
  prontas?: number;
  etapa?: 'entrada' | 'produzindo' | 'entregue';
  d?: string[];
  praca?: string;
  info?: string;
  alta?: boolean;
  montadas?: string[];
}
export interface Posicao {
  editor: string;
  inicio: string;
  fim: string;
  turno: string;
  ilha?: string;
  itens: Claquete[];
  avisos?: string[];
}
export interface Dia {
  recado?: string[];
  posicoes?: Posicao[];
  sobra?: Claquete[];
  fora?: { editor: string; motivo: string }[];
}
export interface Dados {
  /** o dia e a hora em que o protótipo começa */
  agora: string;
  /** quem olha: o editor (e o designer) ligado à pessoa, nos papéis em que ela é um deles */
  editor: string;
  designer: string;
  dias: Record<string, Dia>;
  paraEscalar: Claquete[];
}

const LARA = 'Lara Montes';
const LARA_P = 'Lara Pires';
const IVO = 'Ivo Coutinho';

export const DADOS: Dados = {
  agora: '2026-12-24T09:00:00-03:00',
  editor: 'Gilberto Cordeiro',
  designer: LARA,
  dias: {
    '2026-12-15': { posicoes: [{ editor: 'Gilberto Cordeiro', inicio: '06:00', fim: '15:00', turno: 'Manhã', ilha: 'AVID 22', itens: [{ c: 'Bom Dia Vila 16/12 (AH)', artes: 3 }, { c: 'Ilha Bela 17/12', artes: 2 }] }] },
    '2026-12-17': { recado: ['A grade de domingo muda: o filme começa às 13h.'], posicoes: [{ editor: 'Elena Varanda', inicio: '10:00', fim: '19:00', turno: 'Manhã', ilha: 'AVID 46', itens: [{ c: 'Quem Canta 18/12 (AH)', artes: 3 }] }, { editor: 'Lino Duarte', inicio: '14:00', fim: '23:00', turno: 'Tarde', ilha: 'ILHA 12', itens: [{ c: 'Matinê 20/12 (NAH)', artes: 7, d: [IVO] }] }] },
    '2026-12-21': { posicoes: [{ editor: 'Gilberto Cordeiro', inicio: '06:00', fim: '15:00', turno: 'Manhã', ilha: 'AVID 22', itens: [{ c: 'Mais Cedo 22/12 (AH)', artes: 3, montadas: ['A', 'H'] }, { c: 'Rumo Certo 22/12', artes: 2 }] }, { editor: 'Lino Duarte', inicio: '14:00', fim: '23:00', turno: 'Tarde', ilha: 'ILHA 12', itens: [{ c: 'Matinê 25/12 (NAH)', artes: 6, d: [IVO] }] }] },
    '2026-12-23': { posicoes: [{ editor: 'Elena Varanda', inicio: '10:00', fim: '19:00', turno: 'Manhã', ilha: 'VDI 5', itens: [{ c: 'Quem Canta 24/12 (AH)', artes: 3 }, { c: 'Quem Canta(Prologo)24/12', artes: 2 }] }, { editor: 'Pedro Sales Amaral', inicio: '22:00', fim: '06:00', turno: 'Madrugada', ilha: 'AVID 46', itens: [{ c: 'Vale Prata 26/12-2', artes: 2, d: [LARA] }] }] },
    // o dia de hoje, com a forma do dia de verdade: 4 editores de manhã, 1 de madrugada, 12 claquetes
    '2026-12-24': {
      posicoes: [
        { editor: 'Gilberto Cordeiro', inicio: '06:00', fim: '15:00', turno: 'Manhã', ilha: 'AVID 22', itens: [{ c: 'Mais Cedo 25/12 (AH)', artes: 3 }, { c: 'Por Aqui 25/12 (AH)', artes: 3 }, { c: 'Por Aqui(Prologo)25/12', artes: 2 }] },
        { editor: 'Murilo Carvalhosa', inicio: '06:00', fim: '15:00', turno: 'Manhã', ilha: 'AVID 46', avisos: ['Confere o áudio da vinheta antes de exportar.'], itens: [{ c: 'Vento 25/12 (AH)', artes: 3 }] },
        { editor: 'Elena Varanda', inicio: '10:00', fim: '19:00', turno: 'Manhã', ilha: 'VDI 5', itens: [{ c: 'Quem Canta 25/12 (AH)', artes: 3 }, { c: 'Quem Canta(Prologo)25/12', artes: 3 }, { c: 'Quem Canta 26/12 (AH)', artes: 3 }] },
        { editor: 'Lino Duarte', inicio: '12:00', fim: '19:00', turno: 'Manhã', ilha: 'ILHA 12', avisos: ['O filme de terça trocou: usa o título novo.'], itens: [{ c: 'Vento(Prologo)25/12', artes: 2 }, { c: 'Matinê 29/12 (NAH)', artes: 7, d: [IVO] }] },
        { editor: 'Pedro Sales Amaral', inicio: '22:00', fim: '06:00', turno: 'Madrugada', ilha: 'AVID 46', itens: [{ c: 'Vila Criativa (Teaser)2 16/01', artes: 2, d: [LARA], praca: 'RJ' }, { c: 'Vale Prata 26/12-2', artes: 2, d: [LARA] }, { c: 'Domingueira 27/12', artes: 3, d: [IVO] }] },
      ],
    },
    // amanhã: o que falta fazer, o recado, quem dividiu a ilha, quem falta e o que está sem editor
    '2026-12-25': {
      recado: ['Plantão de Natal: a ilha 46 fecha às 18h. Quem terminar antes ajuda na chamada do especial.'],
      posicoes: [
        { editor: 'Gilberto Cordeiro', inicio: '06:00', fim: '15:00', turno: 'Manhã', ilha: 'AVID 22', itens: [{ c: 'Mais Cedo 26/12 (AH)', artes: 4, prontas: 1, etapa: 'produzindo', d: [LARA] }, { c: 'Especial de Fim de Ano da Vila Criativa com Convidados 31/12 (NAH)', artes: 6, prontas: 2, etapa: 'produzindo', d: [LARA, IVO], info: 'Usa a trilha nova do especial, que está na pasta da campanha.' }, { c: 'Por Aqui 26/12', etapa: 'entrada' }] },
        { editor: 'Murilo Carvalhosa', inicio: '06:00', fim: '15:00', turno: 'Manhã', ilha: 'AVID 46', itens: [] },
        { editor: 'Elena Varanda', inicio: '14:00', fim: '23:00', turno: 'Tarde', ilha: 'AVID 22', avisos: ['Entra às 16h.', 'A ilha 22 está sem a mesa de som.'], itens: [{ c: 'Quem Canta 27/12 (AH)', artes: 3, alta: true, etapa: 'entrada', d: [IVO] }, { c: 'Vento 26/12 (AH)', artes: 3, montadas: ['A'] }] },
        { editor: 'Pedro Sales Amaral', inicio: '22:00', fim: '06:00', turno: 'Madrugada', ilha: 'AVID 46', itens: [{ c: 'Domingueira 27/12', artes: 5, prontas: 4, etapa: 'produzindo', d: [LARA_P] }, { c: 'Rumo Certo 28/12', artes: 2, d: [LARA], praca: 'RJ' }] },
      ],
      sobra: [{ c: 'Ilha Bela 27/12', artes: 2, d: [LARA] }, { c: 'Bom Dia Vila 28/12 (AH)', etapa: 'entrada' }, { c: 'Matinê 01/01 (NAH)', artes: 7, prontas: 3, etapa: 'produzindo', d: [IVO] }],
      fora: [{ editor: 'Lino Duarte', motivo: 'folga' }],
    },
    '2026-12-26': { posicoes: [{ editor: 'Elena Varanda', inicio: '10:00', fim: '19:00', turno: 'Manhã', ilha: 'VDI 5', itens: [{ c: 'Quem Canta 28/12', artes: 3 }] }], sobra: [{ c: 'Vale Prata 29/12', artes: 2, d: [LARA] }, { c: 'Vento 28/12', artes: 3 }] },
    '2026-12-28': { posicoes: [{ editor: 'Gilberto Cordeiro', inicio: '06:00', fim: '15:00', turno: 'Manhã', ilha: 'AVID 22', itens: [{ c: 'Mais Cedo 29/12 (AH)', etapa: 'entrada', d: [IVO] }, { c: 'Bom Dia Vila 29/12 (AH)', etapa: 'entrada' }] }] },
    '2026-12-29': { recado: ['A coordenação confere tudo às 17h.'], posicoes: [{ editor: 'Lino Duarte', inicio: '12:00', fim: '19:00', turno: 'Tarde', ilha: 'ILHA 12', itens: [{ c: 'Matinê 01/01 (NAH)', artes: 7, prontas: 3, etapa: 'produzindo', d: [IVO] }] }] },
  },
  paraEscalar: [
    { c: 'Mais Cedo 28/12 (AH)', etapa: 'entregue' },
    { c: 'Rumo Certo 28/12 (AH)', etapa: 'entregue' },
    { c: 'Vila Criativa 02/01 (NAH)', etapa: 'produzindo' },
    { c: 'Quem Canta(Prologo)29/12', etapa: 'entrada' },
    { c: 'Domingueira 03/01', etapa: 'entrada', praca: 'RJ' },
  ],
};

/** A claquete que já tinha dia e ganhou editor no rascunho. Ela já estava na pauta: continua na conta do dia e no designer,
    ao contrário da que entra agora (`noRascunho`). */
export type LinhaQueMudou = LinhaDaPauta & { mudouNoRascunho?: true };
export const mudouNoRascunho = (l: LinhaDaPauta) => !!(l as LinhaQueMudou).mudouNoRascunho;
