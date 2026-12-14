/* A instância de demonstração (#428, spec #421, ADR 0013): o PROMeiro sem conectores, nunca com conectores falsos.
   Liga só com DEMO=1. Aqui ficam as peças sem banco:
   - as variáveis: só as da lista passam para o app da demonstração (nenhuma de Trello, Teable, n8n, Redis, Teams,
     GitHub ou token chega), o administrador é o da demonstração e os servidores das pastas são inventados;
   - as pessoas fictícias, uma de cada papel do fluxo (os nomes e os e-mails são inventados);
   - o acesso: a senha da demonstração (DEMO_SENHA) e, depois dela, a escolha de uma das pessoas fictícias. A sessão é
     a de sempre (servidor/acesso-local.mjs: cookie HttpOnly, SameSite=Strict, na memória), com a marca da demonstração.
     Nada do modo de teste vale, e a entrada da rede local (ADR 0010) fica fechada: na demonstração só se entra assim.
   Os dados de partida ficam em servidor/demonstracao-dados.mjs, e quem sobe, semeia e recomeça, em
   servidor/demonstracao-instancia.mjs. */
import { createHash, timingSafeEqual } from 'node:crypto';
import { SENHA_MINIMA, cookieDaSessao, sessaoDoPedido } from './acesso-local.mjs';

/** Só DEMO=1 liga a demonstração. */
export const ehDemonstracao = (env) => env?.DEMO === '1';

/** A marca das sessões da demonstração (no lugar do hash da senha das sessões da rede local). */
export const MARCA_DA_DEMO = 'demonstracao';

/** O administrador da demonstração: a chave-mestra dela (o CADASTRO_ADMINS do Portainer não vale). */
export const ADMIN_DA_DEMO = 'bento.aguiar@exemplo.com';

/**
 * As pessoas fictícias, na ordem do seletor. `papel` é o id do papel; `cadastro`, o cadastro do PROMeiro em que a
 * pessoa também está (redatores, designers, editores), com a key dela.
 */
export const PESSOAS_DA_DEMO = Object.freeze([
  { email: 'caio.tavares@exemplo.com', nome: 'Caio Tavares', papel: 'redator', cadastro: 'redatores', key: 'CAIO' },
  { email: 'marina.lobo@exemplo.com', nome: 'Marina Lobo', papel: 'redator', cadastro: 'redatores', key: 'MARINA' },
  { email: 'joana.prates@exemplo.com', nome: 'Joana Prates', papel: 'redator', cadastro: 'redatores', key: 'JOANA' },
  { email: 'helena.sarmento@exemplo.com', nome: 'Helena Sarmento', papel: 'coordenador-de-promo', cadastro: 'redatores', key: 'HELENA' },
  { email: 'nara.queiroz@exemplo.com', nome: 'Nara Queiroz', papel: 'produtor', cadastro: 'designers' },
  { email: 'teo.arantes@exemplo.com', nome: 'Téo Arantes', papel: 'designer', cadastro: 'designers' },
  { email: 'lia.moreno@exemplo.com', nome: 'Lia Moreno', papel: 'designer', cadastro: 'designers' },
  { email: 'davi.rocha@exemplo.com', nome: 'Davi Rocha', papel: 'designer', cadastro: 'designers' },
  { email: 'paula.viana@exemplo.com', nome: 'Paula Viana', papel: 'produtor-edicao', cadastro: 'editores', key: 'PAULA' },
  { email: 'rui.bastos@exemplo.com', nome: 'Rui Bastos', papel: 'editor', cadastro: 'editores', key: 'RUI' },
  { email: 'elis.fontes@exemplo.com', nome: 'Elis Fontes', papel: 'editor', cadastro: 'editores', key: 'ELIS' },
  { email: 'igor.salles@exemplo.com', nome: 'Igor Salles', papel: 'editor', cadastro: 'editores', key: 'IGOR' },
  { email: ADMIN_DA_DEMO, nome: 'Bento Aguiar', papel: 'admin' },
]);

/** O nome de cada papel no seletor (os de fábrica, src/modelo/papeis.ts). */
const NOME_DO_PAPEL = { admin: 'Administrador', redator: 'Redator', 'coordenador-de-promo': 'Coordenador de promo', produtor: 'Produtor do design', designer: 'Designer', 'produtor-edicao': 'Produtor da edição', editor: 'Editor' };
/** O que a pessoa faz na demonstração, em poucas palavras, para quem escolhe. */
const O_QUE_FAZ = { admin: 'configura e recomeça', redator: 'escreve os roteiros', 'coordenador-de-promo': 'aprova os roteiros', produtor: 'coordena a arte', designer: 'faz as artes', 'produtor-edicao': 'monta a pauta', editor: 'edita as chamadas' };

/** A equipe de cada papel, os grupos do seletor (#576). */
const EQUIPE_DO_PAPEL = { redator: 'Redação', 'coordenador-de-promo': 'Redação', produtor: 'Arte', designer: 'Arte', 'produtor-edicao': 'Edição', editor: 'Edição', admin: 'Administração' };
/** O começo sugerido (#576): a pessoa que aparece sozinha no alto do seletor, com o que ela tem para fazer. Pela
    Helena, quem tem poucos minutos aprova um roteiro e vê a arte receber o pedido. */
const COMECO = { email: 'helena.sarmento@exemplo.com', frase: 'Tem roteiros esperando a aprovação dela. Aprovado, o roteiro segue sozinho para a arte.' };

/** As pessoas como o seletor mostra: o nome, o e-mail, o papel pelo nome, o que faz, a equipe e, na do começo
    sugerido, a frase dela. */
export const pessoasParaEscolher = () =>
  PESSOAS_DA_DEMO.map((p) => ({
    email: p.email,
    nome: p.nome,
    papel: NOME_DO_PAPEL[p.papel] ?? p.papel,
    faz: O_QUE_FAZ[p.papel] ?? '',
    equipe: EQUIPE_DO_PAPEL[p.papel] ?? '',
    ...(p.email === COMECO.email ? { comeco: COMECO.frase } : {}),
  }));

/** As únicas variáveis que passam do Portainer para o app da demonstração. Nenhuma é de conector. */
const PASSAM = ['DEMO', 'DEMO_SENHA', 'NODE_ENV', 'PORT', 'DADOS', 'ESTATICOS', 'NODE_NO_WARNINGS', 'ACCESS_TEAM_DOMAIN', 'ACCESS_AUD', 'ACESSO', 'PROMEIRO_URL'];

/**
 * As variáveis do app da demonstração: só as da lista, com o administrador da demonstração e os servidores das pastas
 * inventados. O que ligaria um conector (Trello, Teable, n8n, Stirling, Redis, Teams, GitHub, os tokens das rotas
 * públicas) e o modo de desenvolvimento ficam de fora, mesmo preenchidos no stack.
 */
export function envDaDemonstracao(env = {}) {
  const so = Object.fromEntries(PASSAM.filter((n) => env[n] !== undefined && env[n] !== '').map((n) => [n, String(env[n])]));
  return { ...so, DEMO: '1', DEMO_SENHA: String(env.DEMO_SENHA ?? ''), CADASTRO_ADMINS: ADMIN_DA_DEMO, PASTAS_SERVIDOR_VFX: 'srv-demo-vfx', PASTAS_SERVIDOR_PROMO_BER: 'srv-demo-promo' };
}

/** As variáveis do stack que a demonstração ignora, para o aviso da partida. */
const DE_CONECTOR = /^(TRELLO|TEABLE|N8N|STIRLING|REDIS|GITHUB|TEAMS|FILMES)_|^(POSTER_PUBLICO_TOKEN|EDICAO_FOTO_TOKEN|PRODUCOES_API_TOKEN|ESCALA_DA_ARTE_API_TOKEN|CADASTRO_ADMINS|PERFIL_LOCAL|DESENVOLVIMENTO|BACKUP_FORA)$/;
export const ignoradasNaDemonstracao = (env = {}) => Object.keys(env).filter((n) => DE_CONECTOR.test(n) && env[n]);

/** A senha da demonstração vale? Precisa do mesmo tamanho mínimo da senha da rede local. */
export const senhaDaDemoVale = (env) => String(env?.DEMO_SENHA ?? '').length >= SENHA_MINIMA;

const resumo = (t) => createHash('sha256').update(String(t)).digest();
/** A senha confere, em tempo constante (os dois lados passam pelo SHA-256, para terem o mesmo tamanho). */
const confere = (dada, certa) => timingSafeEqual(resumo(dada), resumo(certa));

/**
 * O que o criarApp recebe em `demo`: as pessoas, a senha, o recomeçar e a rodada.
 * @param env as variáveis da demonstração (envDaDemonstracao)
 * @param o.recomecar volta aos dados de partida (servidor/demonstracao-instancia.mjs); sem ele, a rota responde 503
 * @param o.rodada o id desta rodada dos dados de partida (#586): muda a cada recomeço, e a página que ficou aberta
 * sabe por ele que a demonstração recomeçou
 */
export function opcoesDaDemo(env, { recomecar = null, rodada = null } = {}) {
  const senha = senhaDaDemoVale(env) ? String(env.DEMO_SENHA) : '';
  return { pessoas: PESSOAS_DA_DEMO, admin: ADMIN_DA_DEMO, temSenha: !!senha, confere: (dada) => !!senha && typeof dada === 'string' && dada.length > 0 && confere(dada, senha), recomecar, rodada };
}

const ERRO_DA_SENHA = 'A senha da demonstração não confere.';

/**
 * O acesso da demonstração dentro do app: quem pede (pela sessão da demonstração) e as rotas /api/demo/entrar e
 * /api/demo/sair.
 * @param o.demo as opções (opcoesDaDemo)  @param o.sessoes as sessões (criarSessoes)  @param o.limite o limite de
 * tentativas (criarLimite)  @param o.passouPeloAccess (req) => Promise<boolean>: o JWT do Access conferiu (a
 * demonstração atrás do Cloudflare Access dispensa a senha, nunca a escolha da pessoa)
 */
export function criarAcessoDaDemo({ demo, sessoes, limite, passouPeloAccess = async () => false, json, lerCorpo }) {
  const daDemo = (email) => demo.pessoas.find((p) => p.email === email) ?? null;
  /** A sessão da demonstração do pedido ({ id, email }), ou null. */
  const sessaoDe = (req) => {
    const id = sessaoDoPedido(req);
    const s = sessoes.ler(id);
    return s && s.marca === MARCA_DA_DEMO ? { id, email: s.email } : null;
  };
  const ipDe = (req) => String(req.socket?.remoteAddress ?? '');
  return {
    /** Quem pede: a pessoa fictícia da sessão, ou null (sem sessão, ou só com a senha, ainda sem escolher). */
    identificar(req) {
      const s = sessaoDe(req);
      const p = s?.email ? daDemo(s.email) : null;
      return p ? { email: p.email, nome: p.nome, origem: 'demo', sessao: s.id } : null;
    },
    /** O que o /api/eu diz da demonstração: se já passou pela senha, as pessoas (só depois dela) e a rodada (#586). */
    async estado(req) {
      const passou = !!sessaoDe(req) || (await passouPeloAccess(req));
      return { passou, pessoas: passou ? pessoasParaEscolher() : [], ...(demo.temSenha ? {} : { semSenha: true }), ...(demo.rodada ? { rodada: demo.rodada } : {}) };
    },
    /** POST /api/demo/entrar { senha?, pessoa? } e POST /api/demo/sair. */
    async rota(req, res, caminho) {
      if (req.method !== 'POST') return json(res, 405, { erro: 'Método não permitido.' });
      const atual = sessaoDe(req);
      if (caminho === '/api/demo/sair') {
        if (atual) sessoes.fechar(atual.id);
        res.setHeader('set-cookie', cookieDaSessao(req, null));
        return json(res, 200, { ok: true });
      }
      const corpo = (await lerCorpo(req).catch(() => ({}))) ?? {};
      const pessoa = String(corpo.pessoa ?? '').trim().toLowerCase().slice(0, 200);
      let passou = !!atual || (await passouPeloAccess(req));
      if (!passou) {
        const chaves = [`demo:${ipDe(req)}`];
        const falta = limite.falta(chaves);
        if (falta > 0) {
          const s = Math.ceil(falta / 1000);
          res.setHeader('retry-after', String(s));
          return json(res, 429, { erro: `Muitas tentativas. Tente de novo em ${s > 90 ? `${Math.ceil(s / 60)} minutos` : `${s} segundos`}.`, espera: s });
        }
        limite.errou(chaves);
        if (!demo.confere(String(corpo.senha ?? '').slice(0, 500))) {
          console.warn(`[demonstração] entrada recusada de ${ipDe(req) || 'IP desconhecido'}`);
          return json(res, 401, { erro: demo.temSenha ? ERRO_DA_SENHA : 'A demonstração está sem a senha (DEMO_SENHA): ninguém entra por aqui.' });
        }
        limite.acertou(chaves);
        passou = true;
      }
      if (pessoa && !daDemo(pessoa)) return json(res, 400, { erro: 'Essa pessoa não é da demonstração.' });
      // a sessão troca de id a cada passo (a senha, a pessoa, a troca de pessoa)
      if (atual) sessoes.fechar(atual.id);
      const id = sessoes.abrir(pessoa, MARCA_DA_DEMO);
      res.setHeader('set-cookie', cookieDaSessao(req, id, sessoes.prazo));
      if (pessoa) console.log(`[demonstração] alguém entrou como ${pessoa}`);
      return json(res, 200, { ok: true, pessoas: pessoasParaEscolher() });
    },
  };
}
