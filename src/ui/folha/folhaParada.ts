/* A folha aberta parada (#612): o estado da `TelaDeEscrita` com tudo quieto, para mostrar as peças da folha fora
   dela (a vitrine) e para os testes. Quem usa troca só o que precisa (a busca que abre, a Dock que recolhe). */
import type { Editor } from '@tiptap/core';
import type { FolhaAberta } from './folhaAberta';

const parado = () => {};

export function folhaParada(editor: Editor, resto: Partial<FolhaAberta> = {}): FolhaAberta {
  return {
    editor,
    roteiro: 'r1',
    artigo: null,
    main: null,
    lateral: null,
    guardarLateral: parado,
    avisar: parado,
    eu: { nome: 'Ana', email: 'ana@exemplo.com' },
    campoDoTitulo: { current: null },
    escreve: true,
    celular: false,
    visao: 'texto',
    trocarVisao: parado,
    naFolha: false,
    alternarFolha: parado,
    workspace: 'escrita',
    escolherWorkspace: parado,
    listas: { presentes: [], escondidas: new Set(), recolhidas: new Set(), aVista: [], gaveta: false, alternar: parado, dobrar: parado, abrir: parado, esconderTodas: parado, guardar: parado },
    busca: { aberta: false, comTroca: false, vez: 0, abrir: parado, fechar: parado, lugar: null, guardarLugar: parado },
    menu: { lugar: null, abrir: parado, fechar: parado },
    polegar: false,
    pinando: false,
    alternarPino: parado,
    pararPino: parado,
    comentarNoTrecho: parado,
    comentarOTexto: parado,
    dock: { forma: 'aberta', sobreposta: false, podeAbrir: true, cabe: true, abrir: parado, recolher: parado, fecharPorCima: parado },
    mapa: true,
    cabeOMapa: true,
    alternarMapa: parado,
    enviarPelaTecla: null,
    selecaoAVista: { current: false },
    ...resto,
  };
}
