// As mensagens dos comentários do roteiro escrito (#610, extraído no #612): quem uma menção acha (a pessoa, ou a equipe
// inteira citada) e o corrigir, o apagar e o trazer de volta da própria mensagem. A rota mora no app.mjs; aqui ficam as
// regras, com o banco e as pessoas que o app passa.
import { equipesComoQuem, mencoesDoTexto, papelDaEquipe, podeMexerNaMensagem, quemAvisar, textoDoComentario } from '../src/modelo/comentarios.ts';

/**
 * @param {object} p
 * @param {ReturnType<typeof import('./comentarios.mjs').criarComentarios>} p.comentarios o banco dos comentários
 * @param {() => Promise<{ nome: string, email: string }[]>} p.citaveis quem se cita no roteiro
 * @param {(email: string) => Promise<string>} p.papelDe o papel de cada pessoa (a área do comentário)
 * @param {() => { nome: string, email?: string, ativo?: boolean }[]} p.designers os designers da tabela, também quem ainda não entrou
 * @param {(id: string, quem: { email: string }) => { ler: boolean }} p.acesso quem lê o roteiro
 * @param {(eu: object, permissao: string) => boolean} p.pode as permissões de quem pede
 */
export function criarMensagensDoComentario({ comentarios, citaveis, papelDe, designers, acesso, pode }) {
  /** Quem uma menção acha (P32): a pessoa, ou cada um com o papel da equipe citada (@Design acha os designers). */
  async function citadasDoTexto(texto) {
    const todas = await citaveis();
    const achadas = [];
    for (const p of mencoesDoTexto(texto, [...equipesComoQuem(), ...todas])) {
      const papel = papelDaEquipe(p);
      if (!papel) achadas.push(p);
      else {
        for (const x of todas) if ((await papelDe(x.email)) === papel) achadas.push(x);
        // os designers da tabela, mesmo quem ainda não entrou no PROMeiro, são o Design
        if (papel === 'arte') for (const d of designers()) if (d.ativo !== false && d.email) achadas.push({ nome: d.nome, email: String(d.email).trim().toLowerCase() });
      }
    }
    return [...new Map(achadas.map((p) => [p.email, p])).values()];
  }

  /**
   * P7 (teste de uso, 19/12/2026): quem escreveu corrige, apaga ou traz de volta a própria mensagem (o comentário ou a
   * resposta). Devolve o status e o corpo da resposta; `lerTexto` lê o texto novo do pedido, só no corrigir.
   * @param {{ eu: { email: string }, id: string, cid: string, acao: 'editar' | 'apagar' | 'desapagar', agora: string, lerTexto: () => Promise<unknown> }} pedido
   */
  async function mexer({ eu, id, cid, acao, agora, lerTexto }) {
    const c = comentarios.um(id, cid);
    if (c.autor.email !== eu.email || c.sugestao) return { status: 403, corpo: { erro: 'Só quem escreveu a mensagem a corrige ou apaga.' } };
    if (!pode(eu, 'comentar')) return { status: 403, corpo: { erro: 'Quem não tem a permissão de comentar só lê os comentários.' } };
    if (acao === 'editar') {
      if (!podeMexerNaMensagem(c, eu.email)) return { status: 404, corpo: { erro: 'Essa mensagem não existe mais.' } };
      const texto = textoDoComentario(await lerTexto());
      if (!texto) return { status: 400, corpo: { erro: 'Escreva a mensagem.' } };
      comentarios.editar(id, cid, texto, agora);
      // quem passou a ser citado na correção ganha o aviso (quem já era não ganha outro)
      const antes = new Set((await citadasDoTexto(c.texto)).map((p) => p.email));
      const novas = (await citadasDoTexto(texto)).filter((p) => !antes.has(p.email) && acesso(id, p).ler);
      const avisos = quemAvisar({ autor: eu.email, donoDoRoteiro: '', citadas: novas.map((p) => p.email) }).filter((x) => x.motivo === 'mencao');
      comentarios.avisarDe(id, cid, avisos, agora);
    } else if (acao === 'apagar') comentarios.apagar(id, cid, agora);
    else comentarios.desapagar(id, cid);
    console.log(`[comentarios] ${eu.email} ${acao === 'editar' ? 'corrigiu' : acao === 'apagar' ? 'apagou' : 'trouxe de volta'} a mensagem ${cid} em ${id}`);
    return { status: 200, corpo: { comentario: comentarios.um(id, cid) } };
  }

  return { citadasDoTexto, mexer };
}

/** As ações sobre a própria mensagem (as outras, resolver e aceitar, são do comentário). */
export const ehAcaoDaMensagem = (acao) => acao === 'editar' || acao === 'apagar' || acao === 'desapagar';
