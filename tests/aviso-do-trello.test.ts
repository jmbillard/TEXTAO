import { describe, expect, it } from 'vitest';
import { TIPOS_DE_ACAO, etapaDaLista, etapaPeloCard, eventosDoAviso, leituraDoAviso, type ListasDoQuadro } from '../src/modelo/avisoDoTrello.ts';

/* A tradução do aviso do Trello (#87) em eventos da Produção, pura: card criado no quadro vira "criada"; mudar de
   lista vira "mudou de etapa" (a lista diz a etapa: entrada das praças → Entrada; saída das praças ou entregues →
   Entregue; as outras → Produzindo); arquivar e desarquivar viram evento. Ids e nomes inventados. */

const QUADRO = 'quadroFalso';
const LISTAS: ListasDoQuadro = { quadro: QUADRO, entradas: ['lEntradaSP', 'lEntradaRJ'], saidas: ['lSaidaSP', 'lEntregues'] };
const QUEM = { id: 'membroUm', fullName: 'Designer Um', username: 'designerum' };

const acao = (type: string, data: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  id: `acao-${type}`,
  type,
  date: '2026-11-26T12:40:00.000Z',
  idMemberCreator: QUEM.id,
  memberCreator: QUEM,
  data: { board: { id: QUADRO, name: 'Quadro de teste' }, ...data },
  ...extra,
});
const card = { id: 'cardUm', name: 'Show da Noite 20/11 SP' };

describe('a etapa da lista', () => {
  it('entrada das praças → Entrada; saída ou entregues → Entregue; as outras → Produzindo', () => {
    expect(etapaDaLista('lEntradaRJ', LISTAS)).toBe('entrada');
    expect(etapaDaLista('lSaidaSP', LISTAS)).toBe('entregue');
    expect(etapaDaLista('lEntregues', LISTAS)).toBe('entregue');
    expect(etapaDaLista('lQualquer', LISTAS)).toBe('produzindo');
  });
});

describe('o aviso do Trello em eventos', () => {
  it('card criado no quadro vira "criada", na etapa da lista, com quem, quando e o id da ação', () => {
    expect(eventosDoAviso(acao('createCard', { card, list: { id: 'lEntradaSP', name: 'SP ENTRADA' } }), LISTAS)).toEqual([
      { tipo: 'criada', cardId: 'cardUm', claquete: 'Show da Noite 20/11 SP', antes: null, depois: 'entrada', quem: { id: 'membroUm', nome: 'Designer Um' }, quando: '2026-11-26T12:40:00.000Z', acao: 'acao-createCard' },
    ]);
  });

  it('card copiado ou trazido de outro quadro também vira "criada"', () => {
    expect(eventosDoAviso(acao('copyCard', { card, list: { id: 'lEntradaRJ' }, cardSource: { id: 'cardVelho' } }), LISTAS)).toMatchObject([{ tipo: 'criada', cardId: 'cardUm', depois: 'entrada' }]);
    expect(eventosDoAviso(acao('moveCardToBoard', { card, list: { id: 'lOutra' }, boardSource: { id: 'quadroDeFora' } }), LISTAS)).toMatchObject([{ tipo: 'criada', cardId: 'cardUm', depois: 'produzindo' }]);
  });

  it('mudar de lista vira "mudou de etapa", antes → depois', () => {
    const mudou = acao('updateCard', { card: { ...card, idList: 'lSaidaSP' }, old: { idList: 'lEntradaSP' }, listBefore: { id: 'lEntradaSP' }, listAfter: { id: 'lSaidaSP' } });
    expect(eventosDoAviso(mudou, LISTAS)).toEqual([{ tipo: 'etapa', cardId: 'cardUm', antes: 'entrada', depois: 'entregue', quem: { id: 'membroUm', nome: 'Designer Um' }, quando: '2026-11-26T12:40:00.000Z', acao: 'acao-updateCard' }]);
  });

  it('mudar para uma lista da mesma etapa (de uma entrada para outra) não é evento', () => {
    expect(eventosDoAviso(acao('updateCard', { card, listBefore: { id: 'lEntradaSP' }, listAfter: { id: 'lEntradaRJ' } }), LISTAS)).toEqual([]);
  });

  it('arquivar vira "arquivada" (da etapa da lista para Arquivada); desarquivar volta à etapa da lista', () => {
    const arquivar = acao('updateCard', { card: { ...card, closed: true }, old: { closed: false }, list: { id: 'lSaidaSP' } });
    expect(eventosDoAviso(arquivar, LISTAS)).toMatchObject([{ tipo: 'arquivada', cardId: 'cardUm', antes: 'entregue', depois: 'arquivada' }]);
    const desarquivar = acao('updateCard', { card: { ...card, closed: false }, old: { closed: true }, list: { id: 'lQualquer' } });
    expect(eventosDoAviso(desarquivar, LISTAS)).toMatchObject([{ tipo: 'desarquivada', cardId: 'cardUm', antes: 'arquivada', depois: 'produzindo' }]);
  });

  it('o que não é do quadro configurado, ou não é deste ticket, não vira evento', () => {
    // de outro quadro
    expect(eventosDoAviso({ ...acao('createCard', { card, list: { id: 'lEntradaSP' } }), data: { board: { id: 'outroQuadro' }, card, list: { id: 'lEntradaSP' } } }, LISTAS)).toEqual([]);
    // sem quadro configurado
    expect(eventosDoAviso(acao('createCard', { card, list: { id: 'lEntradaSP' } }), { ...LISTAS, quadro: '' })).toEqual([]);
    // outras mudanças do card (a descrição, a capa), comentários: não são eventos da Produção
    expect(eventosDoAviso(acao('updateCard', { card, old: { desc: 'Antiga' } }), LISTAS)).toEqual([]);
    expect(eventosDoAviso(acao('commentCard', { card, text: 'oi' }), LISTAS)).toEqual([]);
    // sem o id da ação, sem a data, sem card, ou nem uma ação
    expect(eventosDoAviso({ ...acao('createCard', { card, list: { id: 'lEntradaSP' } }), id: '' }, LISTAS)).toEqual([]);
    expect(eventosDoAviso({ ...acao('createCard', { card, list: { id: 'lEntradaSP' } }), date: 'ontem' }, LISTAS)).toEqual([]);
    expect(eventosDoAviso(acao('createCard', { list: { id: 'lEntradaSP' } }), LISTAS)).toEqual([]);
    expect(eventosDoAviso(null, LISTAS)).toEqual([]);
    expect(eventosDoAviso('lixo', LISTAS)).toEqual([]);
  });

  it('a ação feita por um app (o Butler, no appCreator) leva o app, com o membro como veio (#399)', () => {
    const doButler = acao('createCard', { card, list: { id: 'lEntradaSP' } }, { appCreator: { id: 'appFalso' } });
    expect(eventosDoAviso(doButler, LISTAS)).toMatchObject([{ tipo: 'criada', quem: { id: 'membroUm', nome: 'Designer Um' }, app: 'appFalso' }]);
    expect(eventosDoAviso(acao('createCard', { card, list: { id: 'lEntradaSP' } }, { appCreator: null }), LISTAS)[0]).not.toHaveProperty('app');
  });

  it('sem quem fez (a automação do Trello às vezes não traz o membro), o evento vem sem quem', () => {
    const semMembro = { ...acao('createCard', { card, list: { id: 'lEntradaSP' } }), memberCreator: undefined, idMemberCreator: undefined };
    expect(eventosDoAviso(semMembro, LISTAS)).toMatchObject([{ tipo: 'criada', quem: null }]);
  });
});

/* #88: os outros eventos. O designer entra ou sai (os membros do card), a arte é marcada ou desmarcada (o item do
   checklist), um campo muda (prioridade, complexidade, praça, entrega), antes → depois. */

const PESSOAS = {
  designers: [
    { nome: 'Rafaela Designer', idNoTrello: 'membroDois' },
    { nome: 'Caio Sem Id', idNoTrello: '' },
  ],
};
const CAMPOS = {
  campos: {
    prioridade: { id: 'campoPrioridade', opcoes: { opAlta: 'ALTA', opMedia: 'MÉDIA' } },
    complexidade: { id: 'campoComplexidade', opcoes: { opBaixa: 'BAIXA', opMediaC: 'MÉDIA', opAltaC: 'ALTA' } },
    praca: { id: 'campoPraca', opcoes: { opSP: 'SP', opRJ: 'RJ' } },
  },
};
const COMPLETO: ListasDoQuadro = { ...LISTAS, ...PESSOAS, ...CAMPOS };

describe('designer entrou ou saiu (os membros do card)', () => {
  it('o membro ligado ao designer pelo id do Trello entra com o nome da tabela designers', () => {
    const entrou = acao('addMemberToCard', { card, idMember: 'membroDois', member: { id: 'membroDois', name: 'rafa.trello' } });
    expect(eventosDoAviso(entrou, COMPLETO)).toEqual([
      { tipo: 'designer-entrou', cardId: 'cardUm', antes: null, depois: 'Rafaela Designer', quem: { id: 'membroUm', nome: 'Designer Um' }, quando: '2026-11-26T12:40:00.000Z', acao: 'acao-addMemberToCard' },
    ]);
  });

  it('sem o id na tabela, liga pelo nome (sem caixa nem acento); sem ligação, fica o nome do membro', () => {
    expect(eventosDoAviso(acao('removeMemberFromCard', { card, idMember: 'membroTres', member: { id: 'membroTres', name: 'CAIO sem id' } }), COMPLETO)).toMatchObject([
      { tipo: 'designer-saiu', antes: 'Caio Sem Id', depois: null },
    ]);
    expect(eventosDoAviso(acao('addMemberToCard', { card, idMember: 'membroQuatro', member: { id: 'membroQuatro', name: 'Pessoa Nova' } }), COMPLETO)).toMatchObject([
      { tipo: 'designer-entrou', antes: null, depois: 'Pessoa Nova' },
    ]);
    // sem nome nenhum (nem do membro), não há o que anotar
    expect(eventosDoAviso(acao('addMemberToCard', { card, idMember: 'membroCinco' }), COMPLETO)).toEqual([]);
  });
});

describe('arte marcada ou desmarcada (o item do checklist)', () => {
  it('marcar o item vira "arte marcada" com o nome dele; desmarcar, "arte desmarcada"', () => {
    const marcar = acao('updateCheckItemStateOnCard', { card, checklist: { id: 'lista', name: 'ARTES PRODUZIDAS' }, checkItem: { id: 'item', name: 'GC SHOW DA NOITE', state: 'complete' } });
    expect(eventosDoAviso(marcar, COMPLETO)).toEqual([
      { tipo: 'arte-marcada', cardId: 'cardUm', antes: null, depois: 'GC SHOW DA NOITE', quem: { id: 'membroUm', nome: 'Designer Um' }, quando: '2026-11-26T12:40:00.000Z', acao: 'acao-updateCheckItemStateOnCard' },
    ]);
    const desmarcar = acao('updateCheckItemStateOnCard', { card, checklist: { id: 'lista' }, checkItem: { id: 'item', name: 'GC SHOW DA NOITE', state: 'incomplete' } });
    expect(eventosDoAviso(desmarcar, COMPLETO)).toMatchObject([{ tipo: 'arte-desmarcada', antes: 'GC SHOW DA NOITE', depois: null }]);
    expect(eventosDoAviso(acao('updateCheckItemStateOnCard', { card, checkItem: { id: 'item', state: 'complete' } }), COMPLETO)).toEqual([]);
  });
});

describe('campo mudado: prioridade, complexidade, praça (pelos campos ligados), com a opção pelo nome', () => {
  const mudou = (idCampo: string, idValue: string | null, velho: string | null) =>
    acao('updateCustomFieldItem', { card, customField: { id: idCampo, name: 'Nome no Trello', type: 'list' }, customFieldItem: { id: 'item', idCustomField: idCampo, idModel: 'cardUm', idValue }, old: { idValue: velho } });

  it('prioridade: antes → depois pelo nome da opção', () => {
    expect(eventosDoAviso(mudou('campoPrioridade', 'opAlta', 'opMedia'), COMPLETO)).toEqual([
      { tipo: 'campo', campo: 'prioridade', cardId: 'cardUm', antes: 'MÉDIA', depois: 'ALTA', quem: { id: 'membroUm', nome: 'Designer Um' }, quando: '2026-11-26T12:40:00.000Z', acao: 'acao-updateCustomFieldItem' },
    ]);
  });

  it('complexidade: preenchida pela primeira vez (antes vazio) e limpa (depois vazio)', () => {
    expect(eventosDoAviso(mudou('campoComplexidade', 'opAltaC', null), COMPLETO)).toMatchObject([{ tipo: 'campo', campo: 'complexidade', antes: null, depois: 'ALTA' }]);
    expect(eventosDoAviso(mudou('campoComplexidade', null, 'opBaixa'), COMPLETO)).toMatchObject([{ tipo: 'campo', campo: 'complexidade', antes: 'BAIXA', depois: null }]);
  });

  it('praça: a opção vira a sigla da praça', () => {
    expect(eventosDoAviso(mudou('campoPraca', 'opRJ', 'opSP'), COMPLETO)).toMatchObject([{ tipo: 'campo', campo: 'praca', antes: 'SP', depois: 'RJ' }]);
  });

  it('a opção que não se conhece fica com o id; o campo que não está ligado, ou que não mudou, não é evento', () => {
    expect(eventosDoAviso(mudou('campoPrioridade', 'opNova', null), COMPLETO)).toMatchObject([{ campo: 'prioridade', antes: null, depois: 'opNova' }]);
    expect(eventosDoAviso(mudou('campoDoOutput', 'qualquer', null), COMPLETO)).toEqual([]);
    expect(eventosDoAviso(mudou('campoPrioridade', 'opAlta', 'opAlta'), COMPLETO)).toEqual([]);
    // sem a configuração dos campos, nenhum campo é ligado
    expect(eventosDoAviso(mudou('campoPrioridade', 'opAlta', null), LISTAS)).toEqual([]);
  });

  it('o campo de texto ou número (não de opções) vale pelo valor', () => {
    const texto = acao('updateCustomFieldItem', { card, customField: { id: 'campoComplexidade', type: 'number' }, customFieldItem: { idCustomField: 'campoComplexidade', value: { number: '3' } }, old: { value: { number: '1' } } });
    expect(eventosDoAviso(texto, COMPLETO)).toMatchObject([{ campo: 'complexidade', antes: '1', depois: '3' }]);
  });
});

describe('a entrega do card', () => {
  it('o prazo (a data de entrega do card) mudado vira "campo mudado: entrega", antes → depois', () => {
    const prazo = acao('updateCard', { card: { ...card, due: '2026-11-28T03:00:00.000Z' }, old: { due: '2026-11-27T03:00:00.000Z' }, list: { id: 'lQualquer' } });
    expect(eventosDoAviso(prazo, COMPLETO)).toMatchObject([{ tipo: 'campo', campo: 'entrega', antes: '2026-11-27T03:00:00.000Z', depois: '2026-11-28T03:00:00.000Z' }]);
    const semPrazo = acao('updateCard', { card: { ...card, due: null }, old: { due: '2026-11-27T03:00:00.000Z' }, list: { id: 'lQualquer' } });
    expect(eventosDoAviso(semPrazo, COMPLETO)).toMatchObject([{ campo: 'entrega', antes: '2026-11-27T03:00:00.000Z', depois: null }]);
  });

  it('marcar a entrega como concluída é a etapa Entregue; desmarcar volta à etapa da lista', () => {
    const concluiu = acao('updateCard', { card: { ...card, dueComplete: true }, old: { dueComplete: false }, list: { id: 'lQualquer' } });
    expect(eventosDoAviso(concluiu, COMPLETO)).toMatchObject([{ tipo: 'etapa', antes: 'produzindo', depois: 'entregue' }]);
    const desfez = acao('updateCard', { card: { ...card, dueComplete: false }, old: { dueComplete: true }, list: { id: 'lEntradaSP' } });
    expect(eventosDoAviso(desfez, COMPLETO)).toMatchObject([{ tipo: 'etapa', antes: 'entregue', depois: 'entrada' }]);
    // na lista de saída, concluir não muda a etapa (já é Entregue)
    expect(eventosDoAviso(acao('updateCard', { card: { ...card, dueComplete: true }, old: { dueComplete: false }, list: { id: 'lSaidaSP' } }), COMPLETO)).toEqual([]);
  });
});

/* #322: o aviso em dia com as Produções de hoje. Os payloads seguem o formato das ações do Trello (o `action` do
   webhook e das ações do quadro): `type`, `date`, `memberCreator` e `data` com o quadro, a lista, o card e o que mudou.
   Ids e nomes inventados. */
const doTrello = (type: string, data: Record<string, unknown>) =>
  acao(type, { list: { id: 'lEntradaSP', name: 'SP ENTRADA' }, card: { id: 'cardUm', name: 'Show da Noite 20/11 SP', idShort: 412, shortLink: 'AbCd1234' }, ...data });

describe('fora do Trello (#297): o card apagado no quadro', () => {
  it('deleteCard (o card só com o id e o idShort) vira "fora do Trello: apagado"', () => {
    const apagado = acao('deleteCard', { list: { id: 'lEntradaSP', name: 'SP ENTRADA' }, card: { id: 'cardUm', idShort: 412 } });
    expect(eventosDoAviso(apagado, COMPLETO)).toEqual([
      { tipo: 'fora-do-trello', cardId: 'cardUm', antes: null, depois: 'apagado', quem: { id: 'membroUm', nome: 'Designer Um' }, quando: '2026-11-26T12:40:00.000Z', acao: 'acao-deleteCard' },
    ]);
  });
});

describe('as etiquetas do card (#282: a etiqueta FILMES muda o bloco)', () => {
  it('pôr a etiqueta vira "etiqueta" posta, com o nome; tirar, a tirada', () => {
    const posta = doTrello('addLabelToCard', { label: { id: 'etiquetaFilmes', name: 'FILMES', color: 'purple' }, text: 'FILMES' });
    expect(eventosDoAviso(posta, COMPLETO)).toEqual([
      { tipo: 'etiqueta', campo: 'FILMES', cardId: 'cardUm', antes: null, depois: 'posta', quem: { id: 'membroUm', nome: 'Designer Um' }, quando: '2026-11-26T12:40:00.000Z', acao: 'acao-addLabelToCard' },
    ]);
    const tirada = doTrello('removeLabelFromCard', { label: { id: 'etiquetaFilmes', name: 'FILMES', color: 'purple' }, text: 'FILMES' });
    expect(eventosDoAviso(tirada, COMPLETO)).toMatchObject([{ tipo: 'etiqueta', campo: 'FILMES', antes: 'posta', depois: null }]);
  });

  it('a etiqueta só de cor (sem nome) não é evento', () => {
    expect(eventosDoAviso(doTrello('addLabelToCard', { label: { id: 'soCor', name: '', color: 'green' } }), COMPLETO)).toEqual([]);
  });
});

describe('o nome do card (a claquete)', () => {
  it('renomear o card vira "campo mudado: claquete", antes → depois', () => {
    const renomeado = doTrello('updateCard', { card: { id: 'cardUm', name: 'Show da Noite 21/11 SP', idShort: 412, shortLink: 'AbCd1234' }, old: { name: 'Show da Noite 20/11 SP' } });
    expect(eventosDoAviso(renomeado, COMPLETO)).toMatchObject([{ tipo: 'campo', campo: 'claquete', antes: 'Show da Noite 20/11 SP', depois: 'Show da Noite 21/11 SP' }]);
    // o mesmo nome (só espaço a mais) não é evento
    expect(eventosDoAviso(doTrello('updateCard', { card: { id: 'cardUm', name: 'Show da Noite 20/11 SP ' }, old: { name: 'Show da Noite 20/11 SP' } }), COMPLETO)).toEqual([]);
  });
});

describe('o que o aviso não traz inteiro: a leitura do card depois dele', () => {
  it('o checklist mudado (item novo, renomeado, apagado; checklist novo ou tirado) pede a leitura do checklist do card, sem evento', () => {
    const item = { id: 'item1', name: 'GC SHOW DA NOITE', state: 'incomplete' };
    const checklist = { id: 'lista1', name: 'ARTES' };
    const acoes = [
      doTrello('createCheckItem', { checkItem: item, checklist }),
      doTrello('updateCheckItem', { checkItem: { ...item, name: 'GC DO SHOW' }, checklist, old: { name: 'GC SHOW DA NOITE' } }),
      doTrello('deleteCheckItem', { checkItem: item, checklist }),
      doTrello('addChecklistToCard', { checklist }),
      doTrello('removeChecklistFromCard', { checklist }),
    ];
    for (const a of acoes) {
      expect(eventosDoAviso(a, COMPLETO)).toEqual([]);
      expect(leituraDoAviso(a, COMPLETO)).toEqual({ cardId: 'cardUm', checklist: true, cardNovo: false, anexados: [] });
    }
  });

  it('o card de outro card anexado (o filme, #283) pede a ligação pelo shortLink; o anexo de arquivo, nada', () => {
    const filme = doTrello('addAttachmentToCard', { attachment: { id: 'anexo1', name: 'https://trello.com/c/FiLmE123/88-shrek', url: 'https://trello.com/c/FiLmE123/88-shrek', previewUrl: null } });
    expect(eventosDoAviso(filme, COMPLETO)).toEqual([]);
    expect(leituraDoAviso(filme, COMPLETO)).toEqual({ cardId: 'cardUm', checklist: false, cardNovo: false, anexados: ['FiLmE123'] });
    const arquivo = doTrello('addAttachmentToCard', { attachment: { id: 'anexo2', name: 'logo.png', url: 'https://trello.com/1/cards/cardUm/attachments/anexo2/download/logo.png' } });
    expect(leituraDoAviso(arquivo, COMPLETO)).toBeNull();
  });

  it('o card novo pede a leitura do card inteiro (as etiquetas, os membros e o checklist com que ele já nasceu)', () => {
    expect(leituraDoAviso(acao('createCard', { card, list: { id: 'lEntradaSP' } }), COMPLETO)).toEqual({ cardId: 'cardUm', checklist: true, cardNovo: true, anexados: [], grade: true });
  });

  it('#324: o nome mudado pede o filme pela grade de novo; o mesmo nome, nada', () => {
    expect(leituraDoAviso(doTrello('updateCard', { card: { ...card, name: 'Show da Noite 21/11 SP' }, old: { name: 'Show da Noite 20/11 SP' } }), COMPLETO)).toEqual({ cardId: 'cardUm', checklist: false, cardNovo: false, anexados: [], grade: true });
    expect(leituraDoAviso(doTrello('updateCard', { card, old: { name: card.name } }), COMPLETO)).toBeNull();
  });

  it('#324: o anexo tirado pede os anexos relidos, com o card do Trello que ele dizia (o filme), quando diz', () => {
    const filme = doTrello('deleteAttachmentFromCard', { attachment: { id: 'anexo1', name: 'https://trello.com/c/FiLmE123/88-shrek' } });
    expect(eventosDoAviso(filme, COMPLETO)).toEqual([]);
    expect(leituraDoAviso(filme, COMPLETO)).toEqual({ cardId: 'cardUm', checklist: false, cardNovo: false, anexados: [], anexoTirado: ['FiLmE123'] });
    expect(leituraDoAviso(doTrello('deleteAttachmentFromCard', { attachment: { id: 'anexo2', name: 'logo.png' } }), COMPLETO)).toEqual({ cardId: 'cardUm', checklist: false, cardNovo: false, anexados: [], anexoTirado: [] });
  });

  it('#324: o card movido para outro quadro fica "fora do Trello" (movido); o de outro quadro que chega, não', () => {
    const saiu = doTrello('moveCardFromBoard', { boardTarget: { id: 'quadroDeFora' }, list: { id: 'lEntradaSP' } });
    expect(eventosDoAviso(saiu, COMPLETO)).toMatchObject([{ tipo: 'fora-do-trello', cardId: 'cardUm', antes: null, depois: 'movido' }]);
    expect(eventosDoAviso({ ...saiu, data: { ...saiu.data, board: { id: 'quadroDeFora' } } }, COMPLETO)).toEqual([]);
  });

  it('o resto (e o que não é do quadro) não pede leitura', () => {
    expect(leituraDoAviso(doTrello('addMemberToCard', { idMember: 'membroDois', member: { id: 'membroDois', name: 'Rafa' } }), COMPLETO)).toBeNull();
    expect(leituraDoAviso({ ...doTrello('createCheckItem', { checkItem: { id: 'i', name: 'X' } }), data: { board: { id: 'outro' }, card } }, COMPLETO)).toBeNull();
  });

  it('a recuperação pede ao quadro também os tipos novos', () => {
    expect(TIPOS_DE_ACAO).toEqual(expect.arrayContaining(['deleteCard', 'addLabelToCard', 'removeLabelFromCard', 'addAttachmentToCard', 'createCheckItem', 'updateCheckItem', 'deleteCheckItem', 'addChecklistToCard', 'removeChecklistFromCard', 'moveCardFromBoard', 'deleteAttachmentFromCard']));
  });
});

describe('a etapa pelo card (os membros e as etiquetas, como a releitura do Teable fazia)', () => {
  it('com designer ou etiqueta de trabalho, Produzindo (com o marcador); sem nada, Entrada', () => {
    expect(etapaPeloCard({ etapa: 'entrada', designers: ['Rafa'], etiquetas: [] })).toEqual({ etapa: 'produzindo', marcador: '' });
    expect(etapaPeloCard({ etapa: 'entrada', designers: [], etiquetas: ['AGUARDANDO MATERIAL'] })).toEqual({ etapa: 'produzindo', marcador: 'Aguardando material' });
    expect(etapaPeloCard({ etapa: 'produzindo', designers: [], etiquetas: ['FILME'] })).toEqual({ etapa: 'entrada', marcador: '' });
  });

  it('a etiqueta FINALIZADO entrega; a Entregue e a Arquivada não voltam por membro ou etiqueta (a lista e o arquivar decidem)', () => {
    expect(etapaPeloCard({ etapa: 'produzindo', designers: ['Rafa'], etiquetas: ['FINALIZADO'] })).toEqual({ etapa: 'entregue', marcador: '' });
    expect(etapaPeloCard({ etapa: 'entregue', designers: [], etiquetas: [] })).toEqual({ etapa: 'entregue', marcador: '' });
    expect(etapaPeloCard({ etapa: 'arquivada', designers: ['Rafa'], etiquetas: [] })).toEqual({ etapa: 'arquivada', marcador: '' });
  });
});
