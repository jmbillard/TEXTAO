/* Os caminhos do filme na ficha da agenda e na lista do Padeiro (#312, #518): as linhas do cadastro com os caminhos da
   tabela dos filmes do PROMeiro (servidor/pastas-dos-filmes.mjs), a resposta da ficha depois de uma mudança e a rota
   do caminho à mão. A regra do Mac mora só aqui: o do Mac do cadastro só fica quando o caminho é o do cadastro; os
   outros vão só no Windows (o Mac sai dele, como no card). */
import { CAMINHOS_DO_FILME, caminhoDaFicha } from '../src/modelo/caminhosDoFilme.ts';
import { pode } from '../src/modelo/papeis.ts';
import { fichaDoFilme } from './filmes-recentes.mjs';

/** As colunas do cadastro de cada caminho: a do Windows e a do Mac. */
const COLUNAS = { projeto: ['projeto_win', 'projeto_mac'], saida: ['output_win', 'output_mac'] };

/** A linha do cadastro com os caminhos que valem (`CaminhosDoFilme`): o do Windows é o que vale, o do Mac só fica com
    o mesmo caminho do cadastro, e `caminhos` vai junto (a ficha edita o à mão por ele). Sem caminho nenhum, a linha
    fica como está. */
export function comOsCaminhos(f, c) {
  if (!c || (!c.projeto.caminho && !c.saida.caminho)) return f;
  const linha = { ...f, caminhos: c };
  for (const k of CAMINHOS_DO_FILME) {
    const [win, mac] = COLUNAS[k];
    if (caminhoDaFicha(f[win], f) !== c[k].caminho) linha[mac] = '';
    linha[win] = c[k].caminho;
  }
  return linha;
}

/** Os caminhos da ficha no formato do `FilmeDaAgenda` (o que a agenda guarda): o Projeto, o Output e os `caminhos`. */
const pastasDaFicha = (f, c) => {
  const { projeto, output, caminhos } = fichaDoFilme(comOsCaminhos(f, c));
  return { projeto, output, ...(caminhos ? { caminhos } : {}) };
};

/**
 * @param o.pastasDosFilmes a tabela dos filmes (criarPastasDosFilmes)
 * @param o.historicoDosFilmes o histórico da ficha (criarHistoricoDosFilmes)
 * @param o.nomeDaPessoa (email) => o nome de quem mudou
 * @param o.json, o.lerCorpo as respostas e a leitura do pedido do servidor
 */
export function criarCaminhosDaFicha({ pastasDosFilmes, historicoDosFilmes, nomeDaPessoa, json, lerCorpo }) {
  /** As linhas da agenda e da lista do Padeiro com os caminhos da tabela dos filmes, pelo título e pelo ano que o
      cadastro tem agora (os mesmos do card). */
  function comAsPastasGravadas(linhas) {
    const filmes = linhas.filmes ?? [];
    const gravadas = pastasDosFilmes.das(filmes.map((f) => f.__id), filmes);
    return { ...linhas, filmes: filmes.map((f) => comOsCaminhos(f, gravadas[String(f.__id)])) };
  }

  /** O filme mudado pela ficha (#216): o título e o ano novos valem no automático na hora. @returns os caminhos da
      ficha no formato do `FilmeDaAgenda`, ou null sem o filme */
  async function refazer(id) {
    const [f] = await pastasDosFilmes.lerCadastro([id]);
    const c = pastasDosFilmes.refazer(id, f);
    return c ? pastasDaFicha(f, c) : null;
  }

  /**
   * O caminho à mão do filme (#518), pela ficha: PUT /api/filmes/pastas/<filme> { projeto?, saida? } (o vazio volta ao
   * automático), para quem tem a permissão `filmes`. Só no PROMeiro: nada vai ao Teable (o espelho do #315 segue as
   * regras dele). O que mudou entra no histórico do filme. Responde { pastas (no formato do FilmeDaAgenda), antes,
   * depois } (o à mão cru, com os tokens; '' no automático).
   */
  async function rotaDoCaminhoAMao(req, res, filme, eu) {
    if (req.method !== 'PUT') return json(res, 405, { erro: 'Método não permitido.' });
    if (!pode(eu, 'filmes')) return json(res, 403, { erro: 'Quem não tem a permissão de filmes não muda os caminhos dos filmes.' });
    const corpo = await lerCorpo(req, 4096, 'Pedido').catch(() => null);
    if (!corpo || typeof corpo !== 'object' || !CAMINHOS_DO_FILME.some((k) => typeof corpo[k] === 'string')) return json(res, 400, { erro: 'O pedido vai com o Projeto ou o Output, em texto.' });
    const [f] = await pastasDosFilmes.lerCadastro([filme]);
    const r = pastasDosFilmes.mudarAMao(filme, corpo, f ?? null);
    if (!r) return json(res, 404, { erro: 'Esse filme não está no cadastro.' });
    const quem = { email: eu.email, nome: nomeDaPessoa(eu.email) || eu.nome || '' };
    for (const [campo, antes] of Object.entries(r.antes)) if (antes !== r.depois[campo]) historicoDosFilmes.anotar({ filme, campo, antes, depois: r.depois[campo] }, quem);
    console.log(`[filmes] ${eu.email} mudou o caminho à mão do filme ${filme} (${Object.keys(r.antes).join(', ')})`);
    return json(res, 200, { pastas: pastasDaFicha(f ?? {}, r.caminhos), antes: r.antes, depois: r.depois });
  }

  return { comAsPastasGravadas, refazer, rotaDoCaminhoAMao };
}
