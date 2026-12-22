/* A folha aberta parada (#612): o estado da `TelaDeEscrita` com tudo quieto, para mostrar as peças da folha fora
   dela (a vitrine) e para os testes. Quem usa troca só o que precisa (a busca que abre, a Dock que recolhe). */
import type { Editor } from '@tiptap/core';
import type { FolhaAberta } from './folhaAberta';
import { metaVazia } from '../../modelo/tipos';

const parado = () => {};

export function folhaParada(editor: Editor, resto: Partial<FolhaAberta> = {}): FolhaAberta {
  return {
    editor,
    roteiro: 'r1',
    meta: metaVazia(),
    comentarios: { lidos: null, ler: parado, juntar: parado },
    artigo: null,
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
    listas: { presentes: [], escondidas: new Set(), recolhidas: new Set(), aVista: [], gaveta: false, edicao: false, alternar: parado, dobrar: parado, abrir: parado, esconderTodas: parado, guardar: parado, lateral: null, guardarLateral: parado },
    busca: { aberta: false, comTroca: false, vez: 0, abrir: parado, fechar: parado, lugar: null, guardarLugar: parado },
    menu: { lugar: null, abrir: parado, fechar: parado },
    polegar: false,
    pino: { ligado: false, alternar: parado, parar: parado, noTrecho: parado },
    comentarOTexto: parado,
    dock: { forma: 'aberta', sobreposta: false, podeAbrir: true, cabe: true, abrir: parado, recolher: parado, fecharPorCima: parado },
    mapa: { ligado: true, cabe: true, alternar: parado },
    barra: { aVista: false, mostrou: parado },
    enviarPelaTecla: null,
    ...resto,
  };
}
