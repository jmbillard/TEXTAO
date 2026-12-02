/* Os endereços do Teams (#388, ADR 0007): um por cartão (a pauta, os filmes e o plantão), guardados no PROMeiro e
   mudados na Configuração › Teams. O endereço do fluxo do Power Automate é quase um segredo (quem o tem posta no
   canal): fica só no SQLite, nunca volta inteiro à tela (a API diz só se há um salvo, quem salvou e quando) e nunca
   vai a um log, ao histórico ou a uma mensagem de erro.
   - Quem muda: quem tem a permissão daquele cartão: o da pauta, quem monta a pauta (a permissão do Cartão do Teams na
     Edição); o do plantão, quem cuida da escala da arte; o dos filmes, só o administrador (a página Filmes da
     Configuração é só dele, e a permissão "filmes" vem na base de todo mundo). O administrador muda todos.
   - O teste: "enviar um teste" posta um cartão de prova no canal, pelo endereço salvo, e diz se deu certo.
   - A migração: o endereço do cartão da pauta vinha do Portainer (TEAMS_PAUTA_URL). Na primeira subida com esta
     versão, o valor de lá, se houver, vai para o cartão da pauta, uma vez só; depois disso vale a tela, e a variável
     pode sair do Portainer. */

import { relogioDeSaoPaulo } from '../src/modelo/horariosDoCartao.ts';

/** Os cartões, na ordem da tela: o id, o nome e a permissão de quem muda o endereço. */
export const CARTOES_DO_TEAMS = [
  { id: 'pauta', nome: 'Cartão da pauta', permissao: 'pauta' },
  { id: 'filmes', nome: 'Cartão dos filmes', permissao: 'configuracao' },
  { id: 'plantao', nome: 'Cartão do plantão', permissao: 'escala-arte' },
];
/** A variável antiga do Portainer, que migra uma vez para o cartão da pauta. */
export const VARIAVEL_ANTIGA = 'TEAMS_PAUTA_URL';
const MIGRACAO = 'teams-pauta-url-388';
const LIMITE = 2000;
const ESPERA_DO_TESTE_MS = 15_000;

const limpo = (v) => String(v ?? '').trim();
const cartaoDe = (id) => CARTOES_DO_TEAMS.find((c) => c.id === id) ?? null;

/** O motivo de recusar o endereço, ou null quando ele vale (um https://, sem espaço). O vazio tira o salvo. */
export function recusaDoEndereco(endereco) {
  const e = limpo(endereco);
  if (!e) return null;
  if (e.length > LIMITE) return 'O endereço é longo demais.';
  let url;
  try {
    url = new URL(e);
  } catch {
    return 'Isso não é um endereço: cole o endereço do fluxo do Teams (começa com https://).';
  }
  if (url.protocol !== 'https:' || /\s/.test(e)) return 'O endereço do Teams começa com https://.';
  return null;
}

/** O texto de um erro sem nenhum endereço dentro (o fetch põe o endereço na mensagem de alguns erros). */
export function semEndereco(texto, ...enderecos) {
  let t = String(texto ?? '');
  for (const e of enderecos.map(limpo).filter(Boolean)) t = t.split(e).join('[endereço]');
  return t.replace(/https?:\/\/\S+/gi, '[endereço]');
}

/** O motivo do erro de rede, sem o endereço: a mensagem e, quando há, o código da causa (ENOTFOUND, ECONNREFUSED…). */
export function motivoDoErro(e, endereco = '') {
  const codigo = e?.cause?.code ?? e?.code;
  const nome = e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'o Teams não respondeu a tempo' : e instanceof Error ? e.message : String(e);
  return semEndereco(codigo && !String(nome).includes(codigo) ? `${nome} (${codigo})` : nome, endereco);
}

/** O cartão de prova: o nome do cartão e a hora, em São Paulo. Nada da pauta, nem de quem pediu. */
export function cartaoDeTeste(cartao, instante) {
  const { dia, hora } = relogioDeSaoPaulo(new Date(instante));
  return {
    type: 'AdaptiveCard',
    $schema: 'https://adaptivecards.io/schemas/adaptive-card.json',
    version: '1.3',
    body: [
      { type: 'TextBlock', text: `TESTE DO PROMEIRO · ${cartaoDe(cartao)?.nome.toUpperCase() ?? ''}`, wrap: true, style: 'heading', size: 'Large', color: 'Accent' },
      { type: 'TextBlock', text: `Se este cartão chegou, o endereço está certo. Enviado às ${hora.replace(':', 'H')} de ${dia.slice(8, 10)}/${dia.slice(5, 7)}.`, wrap: true, size: 'Small', isSubtle: true },
    ],
  };
}

/**
 * @param db o SQLite do PROMeiro (as tabelas teams_webhooks e teams_webhooks_migracoes são criadas aqui)
 * @param portainer as variáveis de ambiente (só a antiga, TEAMS_PAUTA_URL, é lida, uma vez)
 * @param enviar (url, init) o fetch do Teams (os testes trocam pelo falso); relogio () => o instante de agora
 * @returns endereco(cartao) o endereço salvo ('' sem); secao(podeMudar) o que a tela vê (sem o endereço);
 *   salvar(cartao, endereco, { por }) grava ('' tira) e diz se mudou; testar(cartao) posta o cartão de prova
 */
export function criarWebhooksDoTeams({ db, portainer = process.env, enviar = fetch, relogio = () => new Date() }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS teams_webhooks (cartao TEXT PRIMARY KEY, endereco TEXT NOT NULL, por TEXT, em TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS teams_webhooks_migracoes (nome TEXT PRIMARY KEY, em TEXT NOT NULL);
  `);
  const q = {
    um: db.prepare('SELECT cartao, endereco, por, em FROM teams_webhooks WHERE cartao = ?'),
    gravar: db.prepare('INSERT OR REPLACE INTO teams_webhooks (cartao, endereco, por, em) VALUES (?, ?, ?, ?)'),
    tirar: db.prepare('DELETE FROM teams_webhooks WHERE cartao = ?'),
    migrou: db.prepare('SELECT nome FROM teams_webhooks_migracoes WHERE nome = ?'),
    migrar: db.prepare('INSERT INTO teams_webhooks_migracoes (nome, em) VALUES (?, ?)'),
  };

  // a migração (#388): a variável antiga vai para o cartão da pauta, uma vez só (depois, vale a tela)
  if (!q.migrou.get(MIGRACAO)) {
    const antigo = limpo(portainer[VARIAVEL_ANTIGA]);
    const em = relogio().toISOString();
    db.exec('BEGIN');
    try {
      if (antigo && !recusaDoEndereco(antigo) && !q.um.get('pauta')) q.gravar.run('pauta', antigo, `Portainer (${VARIAVEL_ANTIGA})`, em);
      q.migrar.run(MIGRACAO, em);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    if (antigo) console.log(`[teams] o endereço do cartão da pauta veio do Portainer (${VARIAVEL_ANTIGA}) para a Configuração › Teams${recusaDoEndereco(antigo) ? ': não, ele não é um https:// válido' : ''}; a variável já pode sair do Portainer`);
  }

  const endereco = (cartao) => limpo(q.um.get(cartao)?.endereco);

  return {
    endereco,
    /** Os cartões como a tela vê: se há endereço salvo, quem salvou, quando e se a pessoa pode mudar. Nunca o endereço. */
    secao(podeMudar = () => false) {
      return CARTOES_DO_TEAMS.map((c) => {
        const l = q.um.get(c.id);
        return { cartao: c.id, nome: c.nome, salvo: !!l, por: l?.por ?? null, em: l?.em ?? null, podeMudar: !!podeMudar(c) };
      });
    },
    /** Grava o endereço do cartão ('' tira). Lança com { status: 400 } o endereço que não vale. Devolve se mudou. */
    salvar(cartao, novo, { por = '' } = {}) {
      if (!cartaoDe(cartao)) throw Object.assign(new Error('Esse cartão do Teams não existe.'), { status: 404 });
      const recusa = recusaDoEndereco(novo);
      if (recusa) throw Object.assign(new Error(recusa), { status: 400 });
      const e = limpo(novo);
      if (e === endereco(cartao)) return false;
      if (e) q.gravar.run(cartao, e, por, relogio().toISOString());
      else q.tirar.run(cartao);
      return true;
    },
    /** Posta o cartão de prova pelo endereço salvo: { ok } ou { ok: false, erro } (o erro sem o endereço). Nunca lança. */
    async testar(cartao) {
      const e = endereco(cartao);
      if (!e) return { ok: false, erro: 'Nenhum endereço salvo para este cartão.' };
      try {
        const r = await enviar(e, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ card: JSON.stringify(cartaoDeTeste(cartao, relogio())) }),
          signal: AbortSignal.timeout(ESPERA_DO_TESTE_MS),
        });
        return r.ok ? { ok: true } : { ok: false, erro: `o Teams respondeu ${r.status}` };
      } catch (x) {
        return { ok: false, erro: motivoDoErro(x, e) };
      }
    },
  };
}
