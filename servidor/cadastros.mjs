/* Cadastros que o PROMeiro usa para reconhecer os roteiros: atrações (com as keys das claquetes),
   redatores e editores (com as keys da pauta). Desde o #423 (ADR 0013), com o armazém (`local`), vivem no
   cadastro do PROMeiro (servidor/cadastro-do-promeiro.mjs) e o Teable conectado recebe a cópia; sem ele (os testes
   que montam o módulo à mão), lê e grava no Teable pela API, como antes. Redator e editor novos também viram opção
   no campo personalizado do Trello. Remover tira do cadastro e deixa a opção no Trello, para os cards antigos
   continuarem com o nome.

   Tabelas (IDs tbl… da API):
     TEABLE_CADASTRO      atrações (atracao, categoria, campos dos caminhos)
     TEABLE_ATRACOES      KEY_atracoes (key, atracoes → link para a atração)
     TEABLE_REDATORES     redatores (redator, redator_ID, customField_ID, email: o do login, que liga a pessoa ao cadastro)
     TEABLE_KEY_REDATORES KEY_redatores (key, redator → link para o redator): o autor do Word ou o login
     TEABLE_EDITORES      editores (editor, editor_ID, customField_ID, email)
     TEABLE_KEY_EDITORES  KEY_editores (key, editor → link para o editor) */

import { atracaoParecida } from '../src/modelo/correcaoDeGrafia.ts';
import { chaveDaPasta, chaveDoNome } from './projeto-do-padeiro.mjs';
import { criarCadastroComCopia, criarCopiaNoTeable } from './cadastro-do-promeiro.mjs';
import { areaDaPasta, camposQuePodeMudar, conflitosDasKeys, keyComparavel } from '../src/modelo/atracoesDaConfiguracao.ts';
import { PASTAS_DAS_ATRACOES, pastasCalculadas } from '../src/modelo/pastasDasAtracoes.ts';
import { servidoresDosCaminhos, servidoresMaisUsados } from '../src/modelo/caminhosDaArte.ts';

const POR_PAGINA = 1000;
const texto = (v) => (Array.isArray(v) ? v.map(texto).filter(Boolean).join(', ') : v == null ? '' : String(typeof v === 'object' ? (v.title ?? v.name ?? '') : v)).trim();
/** O e-mail do login guardado no cadastro de redator ou de editor (#106), minúsculo; '' sem nenhum. */
const emailDe = (f) => texto(f.email).toLowerCase();
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const links = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => (typeof x === 'object' ? x?.id : null)).filter(Boolean);
/** Key como o n8n e a pauta escrevem: a regra única das keys (`keyComparavel`, também nas telas). */
export const normalizarKey = keyComparavel;

/* ---------- o acervo da atração ---------- */
/** O acervo de uma atração, por dentro: próprio (as artes são dela), do filme (sessão de filme: as artes são do filme
    do dia) ou sem acervo (genérica). */
export const ACERVOS = ['proprio', 'filme', 'sem'];
// as opções do campo acervo no Teable
const OPCOES_DO_ACERVO = { proprio: 'próprio', filme: 'do filme', sem: 'sem acervo' };
const semAcentoMinusculo = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
// singleSelect: texto, ou lista (ou lista em JSON) com uma opção
export const opcaoDe = (v) => {
  if (Array.isArray(v)) return opcaoDe(v[0]);
  if (typeof v === 'string' && v.startsWith('[')) {
    try {
      return opcaoDe(JSON.parse(v));
    } catch {
      return v;
    }
  }
  return v == null ? '' : String(typeof v === 'object' ? (v.name ?? v.title ?? '') : v);
};
/** O acervo de uma linha da tabela de atrações (a opção do campo acervo, por dentro); vazio (ou desconhecido) vale
    próprio. */
export function acervoDaAtracao(linha) {
  const s = semAcentoMinusculo(opcaoDe(linha?.acervo));
  if (s === 'do filme') return 'filme';
  if (s === 'sem acervo') return 'sem';
  return 'proprio';
}

/** Campos que nunca entram no formulário dos caminhos. */
export const NAO_EDITAVEIS = new Set(['formula', 'link', 'lookup', 'rollup', 'createdTime', 'lastModifiedTime', 'createdBy', 'lastModifiedBy', 'autoNumber', 'button', 'attachment']);

const FILA_VAZIA = Object.freeze({ pendentes: 0, presa: false, desde: null, erro: '', recusados: [], esperandoRecusados: 0 });

export function criarCadastros(env, { buscar = fetch, vocabulario = null, local = null } = {}) {
  const base = (env.TEABLE_URL || '').replace(/\/+$/, '');
  // um token só, que lê e grava (TEABLE_TOKEN_ESCRITA é o nome antigo, ainda aceito)
  const leitura = env.TEABLE_TOKEN || env.TEABLE_TOKEN_ESCRITA || '';
  const escrita = leitura;
  // as tabelas do Teable (os ids da API)
  const tt = {
    atracoes: env.TEABLE_CADASTRO || '',
    keysAtracoes: env.TEABLE_ATRACOES || '',
    redatores: env.TEABLE_REDATORES || '',
    editores: env.TEABLE_EDITORES || '',
    keysEditores: env.TEABLE_KEY_EDITORES || '',
    keysRedatores: env.TEABLE_KEY_REDATORES || '',
    // a tabela designers (a da seção Pessoas): aqui só para a fila de reenvio da cópia (#432)
    designers: env.tabelas?.designers?.id || '',
  };
  const campoAtracao = env.TEABLE_CAMPO_NOME || 'atracao';
  const campoCategoria = env.TEABLE_CAMPO_CATEGORIA || 'categoria';
  const campoKeyLink = env.TEABLE_CAMPO_ATRACAO || 'atracoes';
  const caminhos = (env.TEABLE_CAMPOS_CAMINHO || 'projeto_win,output_win').split(',').map((s) => s.trim()).filter(Boolean);
  const trello = { chave: env.TRELLO_KEY || '', token: env.TRELLO_TOKEN || '', api: (env.TRELLO_API || 'https://api.trello.com/1').replace(/\/+$/, '') };
  const teableLigado = !!(base && leitura && (tt.atracoes || tt.redatores || tt.editores));
  /* O cadastro do PROMeiro (#423, ADR 0013): com o armazém (`local`), as tabelas são as do SQLite, sempre ligadas, e o
     Teable conectado recebe a cópia (e faz a carga inicial, uma vez). Sem ele, o de antes: lê e grava no Teable. */
  /** Os servidores das pastas da configuração (#432): máquinas de verdade, nunca no código. */
  const daConfiguracao = { vfx: String(env.PASTAS_SERVIDOR_VFX ?? '').trim(), promoBer: String(env.PASTAS_SERVIDOR_PROMO_BER ?? '').trim() };
  /** Os servidores que as atrações do cadastro usam, menos a `menos` (id); no empate, o da mudada por último. */
  const servidoresDoCadastro = (menos = '') =>
    servidoresMaisUsados(
      local
        .registros('atracoes')
        .filter((l) => l.id !== menos)
        .sort((x, y) => y.mudadoEm.localeCompare(x.mudadoEm))
        .map((l) => PASTAS_DAS_ATRACOES.flatMap((p) => [texto(l.f[p.win]), texto(l.f[p.campo])])),
    );
  /** Os campos calculados de uma pasta digitada, com a regra das fórmulas do Teable: o Windows, o Mac e o ano. O
      servidor é o da configuração; sem ele, o da própria pasta ou o que as outras atrações mais usam no mesmo volume
      (o do VFX e o do EDIT_IN_PLACE são o mesmo: um serve ao outro). */
  function calcularPasta({ area, campo }, digitada, doCadastro) {
    const servidores = { ...Object.fromEntries(Object.entries(doCadastro).map(([v, x]) => [v, x.servidor])), ...servidoresDosCaminhos([texto(digitada)]) };
    const { vfx, promo_ber: promoBer, edit_in_place: editInPlace } = servidores;
    return pastasCalculadas({ [campo]: digitada }, {
      vfx: daConfiguracao.vfx || (area === 'output' ? (editInPlace ?? vfx) : (vfx ?? editInPlace)),
      promoBer: daConfiguracao.promoBer || promoBer,
    });
  }
  /** As pastas das atrações calculadas pelo PROMeiro (#432), só as das digitadas que mudaram. */
  const calcularPastas = (tabela, mudados, _registro, id) => {
    const vieram = tabela === 'atracoes' ? PASTAS_DAS_ATRACOES.filter((p) => p.campo in (mudados ?? {})) : [];
    if (!vieram.length) return {};
    const doCadastro = servidoresDoCadastro(id);
    return Object.assign({}, ...vieram.map((p) => calcularPasta(p, mudados[p.campo] ?? '', doCadastro)));
  };
  /** O caminho do Mac no campo do Windows (`\Volumes\VFX\…`): a atração gravada quando nenhum servidor era conhecido. */
  const semServidor = (win) => /^\\{1,2}Volumes\\/i.test(texto(win));
  /** Na partida, as gravadas sem servidor ganham o dele, só aqui, sem ir para a cópia no Teable. Na dúvida entre dois
      servidores, ficam como estão. */
  function porOServidorNasPastas() {
    const doCadastro = servidoresDoCadastro();
    const emDuvida = !daConfiguracao.vfx && ['vfx', 'edit_in_place'].some((v) => doCadastro[v]?.empate);
    for (const { id, f } of local.registros('atracoes'))
      for (const p of PASTAS_DAS_ATRACOES) {
        if (!texto(f[p.campo]) || !semServidor(f[p.win])) continue;
        const noPromoBer = /[\\/]promo_ber/i.test(texto(f[p.campo]));
        if (noPromoBer ? !daConfiguracao.promoBer && doCadastro.promo_ber?.empate : emDuvida) continue;
        const win = calcularPasta(p, f[p.campo], doCadastro)[p.win];
        if (win?.startsWith('\\\\') && !semServidor(win)) local.mudar('atracoes', id, { [p.win]: win });
      }
  }
  const doPROMeiro = local
    ? criarCadastroComCopia({
        armazem: local,
        copia: criarCopiaNoTeable({ url: base, token: leitura, buscar }),
        doTeable: teableLigado || tt.designers ? tt : {},
        calcular: calcularPastas,
        // o Teable ainda tem o Windows sem servidor que a partida consertou aqui
        trazer: (tabela, campo, valor) => !(tabela === 'atracoes' && PASTAS_DAS_ATRACOES.some((p) => p.win === campo) && semServidor(valor)),
        nomes: { atracoes: campoAtracao },
        donos: { keysAtracoes: campoKeyLink },
      })
    : null;
  const t = doPROMeiro ? Object.fromEntries(Object.keys(tt).map((k) => [k, k])) : tt;
  const ligado = doPROMeiro ? true : teableLigado;

  /* ---------- Teable ---------- */
  async function teable(metodo, caminho, corpo, token = escrita) {
    const r = await buscar(`${base}/api${caminho}`, {
      method: metodo,
      headers: { authorization: `Bearer ${token}`, ...(corpo ? { 'content-type': 'application/json' } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) {
      const msg = (await r.text().catch(() => '')).slice(0, 200);
      throw Object.assign(new Error(r.status === 403 || r.status === 401 ? 'O token do Teable não tem permissão para gravar nesta tabela.' : `O Teable respondeu ${r.status}: ${msg}`), { status: 422 });
    }
    return r.status === 204 ? {} : r.json().catch(() => ({}));
  }
  async function registros(tabela) {
    if (doPROMeiro) return doPROMeiro.registros(tabela);
    const todos = [];
    for (let pular = 0; pular < 20 * POR_PAGINA; pular += POR_PAGINA) {
      const r = await teable('GET', `/table/${encodeURIComponent(tabela)}/record?fieldKeyType=name&take=${POR_PAGINA}&skip=${pular}`, null, leitura);
      const pagina = r.records ?? [];
      todos.push(...pagina.map((x) => ({ id: x.id, f: x.fields ?? {} })));
      if (pagina.length < POR_PAGINA) break;
    }
    return todos;
  }
  // o esquema (os campos) é sempre o do Teable: sem ele, nenhum (as categorias saem do que já está gravado)
  const campos = (tabela) => {
    const id = doPROMeiro ? (teableLigado ? tt[tabela] : '') : tabela;
    if (!id) return Promise.resolve([]);
    return teable('GET', `/table/${encodeURIComponent(id)}/field`, null, leitura).then((r) => (Array.isArray(r) ? r : []));
  };
  async function criar(tabela, fields) {
    if (doPROMeiro) return doPROMeiro.criar(tabela, fields);
    const r = await teable('POST', `/table/${encodeURIComponent(tabela)}/record`, { fieldKeyType: 'name', typecast: true, records: [{ fields }] });
    const rec = r.records?.[0];
    if (!rec?.id) throw Object.assign(new Error('O Teable não devolveu o registro criado.'), { status: 422 });
    return rec;
  }
  const mudarRegistro = (tabela, id, fields) =>
    doPROMeiro ? doPROMeiro.mudar(tabela, id, fields) : teable('PATCH', `/table/${encodeURIComponent(tabela)}/record/${encodeURIComponent(id)}`, { fieldKeyType: 'name', typecast: true, record: { fields } });
  const apagarRegistro = (tabela, id) => (doPROMeiro ? doPROMeiro.apagar(tabela, id) : teable('DELETE', `/table/${encodeURIComponent(tabela)}/record/${encodeURIComponent(id)}`));

  /* ---------- Trello: opção nova no campo personalizado ---------- */
  async function opcaoNoTrello(campo, nome) {
    if (!trello.chave || !trello.token || !campo) return null;
    const url = `${trello.api}/customField/${encodeURIComponent(campo)}/options?key=${encodeURIComponent(trello.chave)}&token=${encodeURIComponent(trello.token)}`;
    const r = await buscar(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pos: 'bottom', value: { text: nome } }), signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw Object.assign(new Error(`O Trello respondeu ${r.status} ao criar a opção.`), { status: 422 });
    return (await r.json())?.id ?? null;
  }
  /** O campo do Trello (REDATOR/EDITOR): do ambiente ou de quem já está cadastrado. */
  const campoDoTrello = (lista, padrao) => padrao || lista.map((x) => x.campoTrello).find(Boolean) || '';

  /* ---------- leitura ---------- */
  let lido = null;
  // se a tabela de atrações do Teable tem o campo acervo (lido junto com o esquema): sem ele, a gravação não o escreve
  let temAcervo = false;
  let lidoEm = 0;

  /** O valor do campo pelo nome configurado, com espaço ou sublinhado ("projeto win" ou "projeto_win"), sem caixa. */
  const mesmoNome = (a, b) => String(a ?? '').trim().toLowerCase().replace(/[\s_]+/g, '_') === String(b ?? '').trim().toLowerCase().replace(/[\s_]+/g, '_');
  const campoPeloNome = (f, nome) => (nome in f ? f[nome] : f[Object.keys(f).find((k) => mesmoNome(k, nome)) ?? '']);

  /** As categorias (opções do campo, ou o que já aparece) e os campos que as fórmulas dos caminhos usam. */
  async function esquemaDasAtracoes(linhas) {
    const lista = await campos(t.atracoes).catch(() => []);
    const porId = new Map(lista.map((c) => [c.id, c]));
    const cat = lista.find((c) => c.name === campoCategoria);
    const escolhas = cat?.options?.choices?.map((c) => c.name).filter(Boolean) ?? [];
    const categorias = escolhas.length ? escolhas : [...new Set(linhas.map((l) => texto(l.f[campoCategoria])).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    // cada fórmula de caminho cita os campos por {fldXXX}: são eles que o formulário pede
    const usados = [];
    const formulas = {};
    // as pastas por área (#220): os campos que cada fórmula usa direto (o Output que só segue o Projeto não tem nenhum)
    const camposDasPastas = {};
    for (const nome of caminhos) {
      // o nome pode vir com espaço ("projeto win") ou como o nome interno ("projeto_win")
      const igual = (x) => mesmoNome(x, nome);
      const f = lista.find((c) => igual(c.name) || igual(c.dbFieldName));
      const expr = f?.options?.expression ?? '';
      formulas[nome] = expr.replace(/\{(fld\w+)\}/g, (_, id) => `{${porId.get(id)?.name ?? id}}`);
      const area = areaDaPasta(nome);
      if (area) camposDasPastas[area] ??= [];
      for (const [, id] of expr.matchAll(/\{(fld\w+)\}/g)) {
        const c = porId.get(id);
        if (!c || NAO_EDITAVEIS.has(c.type) || c.isComputed || c.name === campoAtracao || c.name === campoCategoria) continue;
        if (area && !camposDasPastas[area].includes(c.name)) camposDasPastas[area].push(c.name);
        if (usados.some((u) => u.nome === c.name)) continue;
        usados.push({ nome: c.name, tipo: c.type, opcoes: c.options?.choices?.map((x) => x.name) ?? null });
      }
    }
    // no PROMeiro, o acervo é sempre gravado (a cópia no Teable leva só o que a tabela de lá tem)
    temAcervo = !!doPROMeiro || lista.some((c) => c.name === 'acervo');
    // #432: sem a tabela de atrações do Teable, as pastas são as do PROMeiro: a ficha pede as digitadas (`projeto` e
    // `output`), e os caminhos no Windows e no Mac saem delas (pastasDasAtracoes.ts)
    if (doPROMeiro && !(teableLigado && tt.atracoes))
      return {
        categorias,
        camposCaminho: PASTAS_DAS_ATRACOES.map((p) => ({ nome: p.campo, tipo: 'singleLineText', opcoes: null })),
        formulas: Object.fromEntries(PASTAS_DAS_ATRACOES.map((p) => [p.win, `{${p.campo}}`])),
        camposDasPastas: Object.fromEntries(PASTAS_DAS_ATRACOES.map((p) => [p.area, [p.campo]])),
      };
    return { categorias, camposCaminho: usados, formulas, camposDasPastas };
  }

  async function ler(forcar = false) {
    if (!ligado) return { ligado: false, atracoes: [], redatores: [], editores: [], categorias: [], camposCaminho: [], formulas: {}, camposDasPastas: {}, conflitos: [] };
    if (lido && !forcar && Date.now() - lidoEm < 60_000) return lido;
    // a carga inicial a partir do Teable (#423): uma vez por tabela; com o Teable fora, tenta de novo na próxima leitura
    if (doPROMeiro?.faltaCarga()) await doPROMeiro.carregar().catch((e) => console.warn(`[cadastros] a carga inicial do Teable não rodou: ${e instanceof Error ? e.message : e}`));
    const [atr, kAtr, red, kRed, edi, kEdi] = await Promise.all([
      t.atracoes ? registros(t.atracoes) : [],
      t.keysAtracoes ? registros(t.keysAtracoes) : [],
      t.redatores ? registros(t.redatores) : [],
      t.keysRedatores ? registros(t.keysRedatores) : [],
      t.editores ? registros(t.editores) : [],
      t.keysEditores ? registros(t.keysEditores) : [],
    ]);
    const keysPor = (lista, campoLink) => {
      const m = new Map();
      for (const k of lista) for (const alvo of links(k.f[campoLink])) (m.get(alvo) ?? m.set(alvo, []).get(alvo)).push({ id: k.id, key: texto(k.f.key) });
      return m;
    };
    const kA = keysPor(kAtr, campoKeyLink);
    const kE = keysPor(kEdi, 'editor');
    const kR = keysPor(kRed, 'redator');
    const esquema = t.atracoes ? await esquemaDasAtracoes(atr) : { categorias: [], camposCaminho: [], formulas: {}, camposDasPastas: {} };
    const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
    lido = {
      ligado: true,
      // o Teable conectado (recebe a cópia); sem o armazém do PROMeiro, é ele a fonte
      teable: teableLigado,
      atracoes: atr
        .map((l) => ({
          id: l.id,
          nome: texto(l.f[campoAtracao]),
          categoria: texto(l.f[campoCategoria]),
          acervo: acervoDaAtracao(l.f),
          keys: (kA.get(l.id) ?? []).filter((k) => k.key),
          // as linhas vêm pelo nome do campo, que no Teable tem espaço ("projeto win"): o configurado é "projeto_win" (#241)
          caminhos: Object.fromEntries(caminhos.map((c) => [c, texto(campoPeloNome(l.f, c))])),
          campos: Object.fromEntries(esquema.camposCaminho.map((c) => [c.nome, texto(l.f[c.nome])])),
        }))
        .filter((a) => a.nome)
        .sort(porNome),
      redatores: red
        .map((l) => ({ id: l.id, nome: texto(l.f.redator), email: emailDe(l.f), keys: (kR.get(l.id) ?? []).filter((k) => k.key), trello: !!texto(l.f.redator_ID), campoTrello: texto(l.f.customField_ID) }))
        .filter((r) => r.nome)
        .sort(porNome),
      editores: edi
        .map((l) => ({ id: l.id, nome: texto(l.f.editor), email: emailDe(l.f), keys: (kE.get(l.id) ?? []).filter((k) => k.key), trello: !!texto(l.f.editor_ID), campoTrello: texto(l.f.customField_ID) }))
        .filter((e) => e.nome)
        .sort(porNome),
      ...esquema,
    };
    // a key única (#220): a mesma key em duas atrações, para o aviso do topo da página Atrações
    lido.conflitos = conflitosDasKeys(lido.atracoes);
    lidoEm = Date.now();
    return lido;
  }

  /** Depois de gravar: a lista daqui e o vocabulário de reconhecimento passam a valer na hora. `entrou`: as keys de
      atração que acabaram de ser gravadas ([{ nome, chaves }]), para o reconhecimento não esperar o Teable; `null`
      depois de uma remoção, para o que esperava o Teable não voltar. */
  async function depois(entrou = []) {
    lidoEm = 0;
    await vocabulario?.renovar?.(entrou).catch(() => {});
  }

  const erro = (msg, status = 400) => Object.assign(new Error(msg), { status });
  const exigir = (cond, msg) => {
    if (!cond) throw erro(msg);
  };
  const nomeLimpo = (s, max = 80) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  /** Um pedaço de caminho como vai à atração: sem o espaço das pontas, e o de dentro como veio (há pastas de verdade
      com dois espaços); o longo demais é recusado, nunca cortado. null vazio. */
  const caminhoLimpo = (s) => {
    const c = String(s ?? '').trim();
    exigir(c.length <= 200, 'O caminho passa de 200 caracteres.');
    return c || null;
  };
  async function keyLivre(tabelaKeys, key) {
    const atual = await ler();
    const lista = tabelaKeys === t.keysAtracoes ? atual.atracoes : tabelaKeys === t.keysRedatores ? atual.redatores : atual.editores;
    const dono = lista.find((x) => x.keys.some((k) => k.key === key));
    if (dono) throw erro(`A key ${key} já é de ${dono.nome}.`, 409);
  }

  return {
    ligado,
    /** O Teable conectado: com o cadastro do PROMeiro, ele recebe a cópia (#423). */
    teable: teableLigado,
    /** A carga inicial (#423), na subida: as tabelas do PROMeiro ainda não carregadas recebem as do Teable, uma vez. */
    carregar: async () => {
      if (!doPROMeiro) return {};
      try {
        const feitas = doPROMeiro.faltaCarga() ? await doPROMeiro.carregar() : {};
        // #432: os cadastros de antes da fila que nunca chegaram ao Teable vão para lá, uma vez
        await doPROMeiro.varrer();
        return feitas;
      } finally {
        // também com o Teable fora do ar
        porOServidorNasPastas();
        lidoEm = 0;
      }
    },
    /** O cadastro do PROMeiro com a cópia (null sem o armazém): juntar atrações grava nele (#432). */
    doPROMeiro,
    /** Manda de novo ao Teable a cópia que falhou (#432); devolve o estado da fila. */
    reenviar: async () => {
      if (!doPROMeiro) return FILA_VAZIA;
      const r = await doPROMeiro.reenviar();
      lidoEm = 0;
      return r;
    },
    /** A fila de reenvio da cópia (#432): { pendentes, presa, desde, erro, recusados, esperandoRecusados }. */
    estadoDaFila: () => doPROMeiro?.estadoDaFila() ?? FILA_VAZIA,
    /** A chave-mestra (CADASTRO_ADMINS) que este módulo recebeu: na partida, a mesma do servidor (#203). */
    chaveMestra: () => String(env.CADASTRO_ADMINS ?? ''),
    ler,

    /** Atração nova. A que parece uma que já existe (a comparação da correção de grafia, #118) é recusada com o nome
        da que existe, para não nascer outra grafia da mesma atração; com `outra`, a pessoa confirmou que é outra, e o
        nome vai como ela escreveu. */
    async novaAtracao({ nome, categoria, acervo: qual = 'proprio', keys = [], campos: extra = {}, outra = false }) {
      exigir(t.atracoes && t.keysAtracoes, 'Faltam as tabelas de atrações no servidor (TEABLE_CADASTRO e TEABLE_ATRACOES).');
      nome = nomeLimpo(nome);
      exigir(nome, 'Dê um nome para a atração.');
      const lista = [...new Set(keys.map(normalizarKey).filter(Boolean))].slice(0, 20);
      exigir(lista.length, 'A atração precisa de pelo menos uma key.');
      exigir(ACERVOS.includes(qual), 'Escolha o acervo: próprio, do filme ou sem acervo.');
      const atual = await ler();
      exigir(!atual.atracoes.some((a) => a.nome.toLowerCase() === nome.toLowerCase()), `${nome} já está cadastrada.`);
      const parecida = outra === true ? null : atracaoParecida(nome, atual.atracoes);
      if (parecida) throw erro(`${nome} parece ${parecida.ficha.nome}, que já está cadastrada. Se for outra atração, salve de novo.`, 409);
      for (const k of lista) await keyLivre(t.keysAtracoes, k);
      const fields = { [campoAtracao]: nome };
      if (categoria) fields[campoCategoria] = nomeLimpo(categoria, 40);
      if (temAcervo) fields.acervo = OPCOES_DO_ACERVO[qual];
      for (const c of atual.camposCaminho) if (extra[c.nome] != null && String(extra[c.nome]).trim()) fields[c.nome] = caminhoLimpo(extra[c.nome]);
      const rec = await criar(t.atracoes, fields);
      for (const k of lista) await criar(t.keysAtracoes, { key: k, [campoKeyLink]: [{ id: rec.id }] });
      await depois([{ nome, chaves: lista }]);
      return { id: rec.id, nome, keys: lista };
    },

    /**
     * A atração nova do projeto criado no Padeiro (#144), como o fluxo "PROMO - PROJETO" do n8n cadastrava: a mesma
     * pelo nome (sem acentos, símbolos nem caixa) ou pela pasta do projeto só é ligada ao card, sem mexer na key nem
     * na categoria dela; senão entra com o acervo próprio, as pastas (os campos `projeto` e `output`, que as fórmulas
     * dos caminhos leem) e uma categoria que já existe (sem caixa, acentos, espaços nem símbolos): a do tipo de projeto
     * no Padeiro (`categoria`) e, sem ela entre as opções, a que bate com o tipo. Sem nenhuma das duas, fica sem
     * categoria: nenhuma opção nova nasce. Nasce sem key (a mesma regra do fluxo do n8n,
     * decisão de 10/12/2026). Sem a conferência da grafia parecida: o designer já criou a pasta com esse nome.
     * @returns { atracao: { id, nome }, existia }
     */
    async atracaoDoProjeto({ nome, tipo = '', categoria: daCategoria = '', pasta = '', output = '' }) {
      exigir(t.atracoes && t.keysAtracoes, 'faltam as tabelas de atrações');
      nome = nomeLimpo(nome);
      exigir(nome, 'a atração veio sem nome');
      const atual = await ler(true);
      const chave = pasta ? chaveDaPasta(pasta) : '';
      const pastasDe = (a) => [a.campos?.projeto, ...Object.entries(a.caminhos ?? {}).filter(([c]) => /^projeto/i.test(c)).map(([, v]) => v)].filter(Boolean);
      const existente = atual.atracoes.find((a) => chaveDoNome(a.nome) === chaveDoNome(nome)) ?? (chave ? atual.atracoes.find((a) => pastasDe(a).some((p) => chaveDaPasta(p) === chave)) : null);
      if (existente) return { atracao: { id: existente.id, nome: existente.nome }, existia: true };
      const opcao = (s) => {
        const chave = chaveDoNome(nomeLimpo(s, 40));
        return chave ? (atual.categorias.find((c) => chaveDoNome(c) === chave) ?? '') : '';
      };
      const categoria = opcao(daCategoria) || opcao(tipo);
      const fields = { [campoAtracao]: nome };
      if (categoria) fields[campoCategoria] = categoria;
      if (temAcervo) fields.acervo = OPCOES_DO_ACERVO.proprio;
      if (pasta) fields.projeto = String(pasta).slice(0, 500);
      if (output) fields.output = String(output).slice(0, 500);
      const rec = await criar(t.atracoes, fields);
      await depois([]);
      return { atracao: { id: rec.id, nome }, existia: false };
    },

    /**
     * Muda a atração (#220), só nos campos dela na tabela de atrações: o nome, a categoria ('' a deixa sem) e os campos
     * das pastas da área de quem muda (`pastas`: as que a pessoa muda, de pastasQuePodeMudar). O campo que uma pasta de
     * outra área também usa é recusado; as keys ficam no "+ key" e no "fica com". Devolve { id, nome, categoria, campos }:
     * `campos`, os das pastas como foram gravados ('' vazio).
     * O nome que mudou chama `aoRenomear({ de, para, outras, categoria })` (`outras`, os nomes das outras fichas) na
     * mesma transação do SQLite: é ele que passa os cards para o nome novo, e devolve o que fazer depois de ela fechar.
     */
    async mudarAtracao(id, { nome, categoria, campos: extra } = {}, { pastas = [], aoRenomear = null } = {}) {
      exigir(t.atracoes, 'Falta a tabela de atrações no servidor (TEABLE_CADASTRO).');
      const atual = await ler(true);
      const a = atual.atracoes.find((x) => x.id === id);
      exigir(a, 'Esta atração não está mais nos cadastros.');
      const fields = {};
      if (nome !== undefined) {
        const limpo = nomeLimpo(nome);
        exigir(limpo, 'Dê um nome para a atração.');
        const outra = atual.atracoes.find((x) => x.id !== id && x.nome.toLowerCase() === limpo.toLowerCase());
        if (outra) throw erro(`${outra.nome} já está cadastrada.`, 409);
        if (limpo !== a.nome) fields[campoAtracao] = limpo;
      }
      if (categoria !== undefined) fields[campoCategoria] = nomeLimpo(categoria, 40) || null;
      if (extra && typeof extra === 'object') {
        const podem = camposQuePodeMudar(atual.camposDasPastas ?? {}, pastas);
        for (const [campo, valor] of Object.entries(extra)) {
          if (!podem.includes(campo)) throw erro(`A pasta que usa ${campo} é de outra área: cada área muda só as pastas dela.`, 403);
          fields[campo] = caminhoLimpo(valor);
        }
      }
      if (Object.keys(fields).length) {
        const para = fields[campoAtracao];
        const reconhecer = () => depois(para ? [{ nome: para, chaves: a.keys.map((k) => k.key) }] : null);
        const nosCards = para && aoRenomear ? () => aoRenomear({ de: a.nome, para, outras: atual.atracoes.filter((x) => x.id !== id).map((x) => x.nome), categoria: campoCategoria in fields ? texto(fields[campoCategoria]) : a.categoria }) : null;
        if (doPROMeiro) {
          // o reconhecimento já lê o nome novo quando as telas releem, sem esperar a cópia no Teable
          const junto = nosCards && (() => {
            const fim = nosCards();
            return () => (fim?.(), void reconhecer());
          });
          await doPROMeiro.mudar(t.atracoes, id, fields, { junto });
        } else {
          await mudarRegistro(t.atracoes, id, fields);
          nosCards?.()?.();
        }
        // o nome novo vale já para o reconhecimento (as keys continuam as mesmas)
        await reconhecer();
      }
      const novo = fields[campoAtracao] ?? a.nome;
      const campos = extra && typeof extra === 'object' ? Object.fromEntries(Object.keys(extra).map((c) => [c, fields[c] ?? ''])) : {};
      return { id, nome: novo, categoria: categoria !== undefined ? (fields[campoCategoria] ?? '') : a.categoria, campos };
    },

    /** "Fica com" (#220): a key em conflito fica só na atração escolhida; os registros dela nas outras saem da tabela
        de keys das atrações. */
    async ficarComAKey(key, atracaoId) {
      exigir(t.keysAtracoes, 'Falta a tabela de keys das atrações no servidor (TEABLE_ATRACOES).');
      const atual = await ler(true);
      const c = atual.conflitos.find((x) => x.key === keyComparavel(String(key ?? '')));
      exigir(c, `A key ${keyComparavel(String(key ?? ''))} não está em mais de uma atração.`);
      const fica = c.atracoes.find((x) => x.id === atracaoId);
      exigir(fica, 'Esta atração não está no conflito da key.');
      const saem = c.atracoes.filter((x) => x.id !== atracaoId);
      for (const x of saem) {
        const dela = atual.atracoes.find((a) => a.id === x.id)?.keys.filter((k) => keyComparavel(k.key) === c.key) ?? [];
        for (const k of dela) await apagarRegistro(t.keysAtracoes, k.id);
      }
      await depois(null);
      return { key: c.key, ficou: fica.nome, sairam: saem.map((x) => x.nome) };
    },

    /** Troca o acervo de uma atração que já existe. */
    async mudarAcervo(id, qual) {
      exigir(t.atracoes, 'Falta a tabela de atrações no servidor (TEABLE_CADASTRO).');
      exigir(ACERVOS.includes(qual), 'Escolha o acervo: próprio, do filme ou sem acervo.');
      const atual = await ler();
      const a = atual.atracoes.find((x) => x.id === id);
      exigir(a, 'Esta atração não está mais nos cadastros.');
      exigir(temAcervo, 'A tabela de atrações do Teable não tem a coluna do acervo.');
      await mudarRegistro(t.atracoes, id, { acervo: OPCOES_DO_ACERVO[qual] });
      await depois();
      return { id, nome: a.nome, acervo: qual };
    },

    /** Dá a key. `conflito` (só na atração, o "Usar mesmo assim" das Pendências, #600) aceita a key que já é de outra
        atração: o conflito aparece na Configuração › Atrações, com o "fica com". */
    async novaKey(tipo, alvoId, key, { conflito = false } = {}) {
      const tabela = { atracao: t.keysAtracoes, redator: t.keysRedatores, editor: t.keysEditores }[tipo];
      exigir(tabela, 'Falta a tabela de keys no servidor.');
      key = normalizarKey(key);
      exigir(key, 'Escreva a key.');
      if (!(conflito && tipo === 'atracao')) await keyLivre(tabela, key);
      const link = { atracao: campoKeyLink, redator: 'redator', editor: 'editor' }[tipo];
      const rec = await criar(tabela, { key, [link]: [{ id: alvoId }] });
      // a key nova de uma atração vale já para o reconhecimento (o nome vem da leitura que conferiu a key livre)
      const dona = tipo === 'atracao' ? (await ler()).atracoes.find((a) => a.id === alvoId)?.nome : '';
      await depois(dona ? [{ nome: dona, chaves: [key] }] : []);
      return { id: rec.id, key };
    },

    /**
     * Dá várias keys de uma vez à atração (as Pendências, #600). Confere todas antes de gravar a primeira: as que já são
     * de outra atração recusam juntas (409, com `donas`: [{ key, dona }]), e com `conflito` entram assim mesmo (o "Usar
     * mesmo assim"). A key que já é desta atração não entra de novo. Se uma falha no meio, as que já entraram saem.
     * @returns [{ id, key }] as keys que entraram
     */
    async novasKeys(alvoId, keys, { conflito = false } = {}) {
      exigir(t.keysAtracoes, 'Falta a tabela de keys no servidor.');
      const lista = [...new Set((Array.isArray(keys) ? keys : []).map(normalizarKey).filter(Boolean))];
      exigir(lista.length, 'Escreva a key.');
      const { atracoes } = await ler();
      const alvo = atracoes.find((a) => a.id === alvoId);
      exigir(alvo, 'Esta atração não está mais no cadastro.');
      const novas = lista.filter((k) => !alvo.keys.some((x) => x.key === k));
      const donas = novas.flatMap((k) => atracoes.filter((a) => a.id !== alvoId && a.keys.some((x) => x.key === k)).map((a) => ({ key: k, dona: a.nome })));
      if (donas.length && !conflito) throw Object.assign(erro(donas.map((d) => `A key ${d.key} já é de ${d.dona}.`).join(' '), 409), { donas });
      const dadas = [];
      try {
        for (const key of novas) dadas.push({ id: (await criar(t.keysAtracoes, { key, [campoKeyLink]: [{ id: alvoId }] })).id, key });
      } catch (e) {
        for (const d of dadas) await apagarRegistro(t.keysAtracoes, d.id).catch(() => {});
        await depois(null);
        throw e;
      }
      await depois(dadas.length ? [{ nome: alvo.nome, chaves: novas }] : []);
      return dadas;
    },

    async novoRedator({ nome, keys = [], user = '' }) {
      exigir(t.redatores, 'Falta a tabela de redatores no servidor (TEABLE_REDATORES).');
      nome = nomeLimpo(nome);
      exigir(nome, 'Escreva o nome do redator.');
      // sem key, o próprio nome; "user" é o nome antigo do campo, ainda aceito
      const lista = [...new Set([...keys, user].map(normalizarKey).filter(Boolean))].slice(0, 20);
      if (!lista.length) lista.push(normalizarKey(nome));
      const atual = await ler();
      exigir(!atual.redatores.some((r) => r.nome.toLowerCase() === nome.toLowerCase()), `${nome} já está cadastrado.`);
      exigir(t.keysRedatores, 'Falta a tabela de keys dos redatores no servidor (TEABLE_KEY_REDATORES).');
      for (const k of lista) await keyLivre(t.keysRedatores, k);
      const campo = campoDoTrello(atual.redatores, env.TRELLO_CAMPO_REDATOR);
      const opcao = await opcaoNoTrello(campo, nome);
      const rec = await criar(t.redatores, { redator: nome, ...(opcao ? { redator_ID: opcao, customField_ID: campo } : {}) });
      for (const k of lista) await criar(t.keysRedatores, { key: k, redator: [{ id: rec.id }] });
      await depois();
      return { id: rec.id, nome, keys: lista, trello: !!opcao };
    },

    async novoEditor({ nome, keys = [] }) {
      exigir(t.editores, 'Falta a tabela de editores no servidor (TEABLE_EDITORES).');
      nome = nomeLimpo(nome);
      exigir(nome, 'Escreva o nome do editor.');
      const lista = [...new Set(keys.map(normalizarKey).filter(Boolean))].slice(0, 20);
      const atual = await ler();
      exigir(!atual.editores.some((e) => e.nome.toLowerCase() === nome.toLowerCase()), `${nome} já está cadastrado.`);
      if (lista.length) exigir(t.keysEditores, 'Falta a tabela de keys dos editores no servidor (TEABLE_KEY_EDITORES).');
      for (const k of lista) await keyLivre(t.keysEditores, k);
      const campo = campoDoTrello(atual.editores, env.TRELLO_CAMPO_EDITOR);
      const opcao = await opcaoNoTrello(campo, nome);
      const rec = await criar(t.editores, { editor: nome, ...(opcao ? { editor_ID: opcao, customField_ID: campo } : {}) });
      for (const k of lista) await criar(t.keysEditores, { key: k, editor: [{ id: rec.id }] });
      await depois();
      return { id: rec.id, nome, keys: lista, trello: !!opcao };
    },

    /** Grava (ou apaga, com '') o e-mail do login no cadastro de redator ou de editor (#106): é ele que liga a pessoa
        que entra no PROMeiro ao cadastro. O mesmo e-mail não fica em dois cadastros do mesmo tipo. Devolve o de antes,
        para o desfazer. */
    async mudarEmail(tipo, id, email) {
      const tabela = { redator: t.redatores, editor: t.editores }[tipo];
      exigir(tabela, 'Só redatores e editores têm e-mail.');
      email = String(email ?? '').trim().toLowerCase();
      exigir(!email || EMAIL.test(email), 'Escreva um e-mail.');
      const lista = (await ler())[tipo === 'redator' ? 'redatores' : 'editores'];
      const item = lista.find((x) => x.id === id);
      exigir(item, 'Este cadastro não existe mais.');
      const dono = email && lista.find((x) => x.id !== id && x.email === email);
      if (dono) throw erro(`${email} já é de ${dono.nome}.`, 409);
      await mudarRegistro(tabela, id, { email: email || null });
      await depois();
      return { id, nome: item.nome, email, antes: item.email };
    },

    /** Remove do Teable (só administradores). A opção no Trello fica, para os cards antigos. */
    async remover(tipo, id) {
      const tabela = { atracao: t.atracoes, redator: t.redatores, editor: t.editores, keyAtracao: t.keysAtracoes, keyRedator: t.keysRedatores, keyEditor: t.keysEditores }[tipo];
      exigir(tabela, 'Tipo de cadastro desconhecido.');
      // atração, redator e editor levam as keys junto, para não sobrar key apontando para ninguém
      const keysDe = { atracao: ['atracoes', t.keysAtracoes], redator: ['redatores', t.keysRedatores], editor: ['editores', t.keysEditores] }[tipo];
      if (keysDe) {
        const atual = await ler();
        const item = atual[keysDe[0]].find((x) => x.id === id);
        for (const k of item?.keys ?? []) await apagarRegistro(keysDe[1], k.id);
      }
      await apagarRegistro(tabela, id);
      await depois(null);
      return { ok: true };
    },
  };
}
