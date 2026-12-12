#!/usr/bin/env node
// Monta o relatório interativo do `ajuste-de-ui` (modos auditar e criticar): lê o `achados.json` e as capturas e gera
// o `relatorio.html`, pronto para o gestor publicar como Artifact, mais o `arquivos.json` (o mapa `files` do Artifact).
//
//   node .claude/skills/ajuste-de-ui/relatorio/montar.mjs <achados.json> [--capturas <pasta>] [--saida <pasta>]
//   node .claude/skills/ajuste-de-ui/relatorio/montar.mjs --exemplo [--saida <pasta>]   (monta e confere o exemplo)
//
// O formato do JSON está em `achados.exemplo.json`. O visual é o da moldura de protótipo, neutro e sem marca.
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const GRAVIDADES = { alta: 'alta', media: 'média', baixa: 'baixa' };
const TIPOS = { bug: 'Bugs e regras quebradas', sugestao: 'Sugestões de desenho' };
const MODOS = { auditar: 'Auditoria', criticar: 'Crítica' };
const ID = /^[A-Za-z0-9_-]{1,24}$/;
const ARQUIVO = /^[A-Za-z0-9._-]+\.(png|jpe?g|webp|gif|svg)$/i;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** Texto escapado, com `trecho` entre crases em <code>. */
const fmt = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');

/** Confere o JSON dos achados; devolve os dados normalizados ou lança com a lista do que está errado. */
export function validar(dados) {
  const erros = [];
  const texto = (v) => typeof v === 'string' && v.trim() !== '';
  if (!dados || typeof dados !== 'object') throw new Error('achados.json: precisa ser um objeto');
  if (!texto(dados.tela)) erros.push('"tela" é obrigatório');
  if (dados.modo !== undefined && !MODOS[dados.modo]) erros.push('"modo" é "auditar" ou "criticar"');
  if (!Array.isArray(dados.itens) || !dados.itens.length) erros.push('"itens" precisa ter ao menos um achado');
  const vistos = new Set();
  for (const [n, it] of (Array.isArray(dados.itens) ? dados.itens : []).entries()) {
    const quem = `itens[${n}]${it && it.id ? ` (${it.id})` : ''}`;
    if (!it || typeof it !== 'object') { erros.push(`${quem}: precisa ser um objeto`); continue; }
    if (!ID.test(String(it.id))) erros.push(`${quem}: "id" só com letras, números, _ e -`);
    else if (vistos.has(it.id)) erros.push(`${quem}: "id" repetido`);
    vistos.add(it.id);
    if (!TIPOS[it.tipo]) erros.push(`${quem}: "tipo" é "bug" ou "sugestao"`);
    if (!GRAVIDADES[it.gravidade]) erros.push(`${quem}: "gravidade" é "alta", "media" ou "baixa"`);
    for (const campo of ['titulo', 'onde', 'oque']) if (!texto(it[campo])) erros.push(`${quem}: "${campo}" é obrigatório`);
    for (const campo of ['regra', 'sugestao']) if (it[campo] !== undefined && typeof it[campo] !== 'string') erros.push(`${quem}: "${campo}" é texto`);
    if (it.capturas !== undefined && !Array.isArray(it.capturas)) erros.push(`${quem}: "capturas" é uma lista de arquivos`);
    for (const f of it.capturas || []) if (!ARQUIVO.test(String(f))) erros.push(`${quem}: captura "${f}" precisa ser só o nome do arquivo de imagem`);
  }
  for (const lista of ['aParte', 'naoRodou'])
    if (dados[lista] !== undefined && (!Array.isArray(dados[lista]) || dados[lista].some((t) => !texto(t)))) erros.push(`"${lista}" é uma lista de textos`);
  if (erros.length) throw new Error(`achados.json inválido:\n- ${erros.join('\n- ')}`);
  return dados;
}

/** Os arquivos de imagem que vão junto da página, como `img/<arquivo>`, sem repetir. */
export function arquivosDeImagem(dados) {
  const todos = dados.itens.flatMap((it) => it.capturas || []);
  return [...new Set(todos)].map((f) => `img/${f}`);
}

function cartao(it) {
  const capturas = it.capturas || [];
  const linhas = [['Onde', it.onde], ['O que', it.oque], ['Regra', it.regra], ['Sugestão', it.sugestao]]
    .filter(([, v]) => v && v.trim() !== '')
    .map(([r, v]) => `<dt>${r}</dt><dd>${fmt(v)}</dd>`)
    .join('');
  const figuras = capturas
    .map(
      (f, n) =>
        `<figure class="cap"><button type="button" class="cap-b" data-zoom aria-label="Ampliar a captura ${n + 1} de ${esc(it.id)}"><img src="img/${esc(f)}" alt="Captura ${n + 1} de ${esc(it.id)}" loading="lazy"></button><figcaption>${esc(f.replace(/\.[a-z]+$/i, ''))}</figcaption></figure>`,
    )
    .join('');
  return `<article class="item${capturas.length ? '' : ' sem-img'}" id="item-${esc(it.id)}" data-id="${esc(it.id)}" data-tipo="${esc(it.tipo)}">
<div class="texto"><div class="cab"><span class="id">${esc(it.id)}</span><span class="sev ${esc(it.gravidade)}">${GRAVIDADES[it.gravidade]}</span></div>
<h3>${fmt(it.titulo)}</h3>
<dl>${linhas}</dl>
<div class="escolha"><div class="opcoes" role="group" aria-label="Decisão para ${esc(it.id)}"><button type="button" data-op="ignorar" aria-pressed="false">Ignorar</button><button type="button" data-op="seguir" aria-pressed="false">Seguir a sugestão</button><button type="button" data-op="outra" aria-pressed="false">Outra opção</button></div>
<textarea id="nota-${esc(it.id)}" placeholder="Nota (obrigatória em Outra opção)" aria-label="Nota para ${esc(it.id)}"></textarea>
<div class="salvo" id="salvo-${esc(it.id)}" aria-live="polite"></div></div></div>
${capturas.length ? `<div class="capturas">${figuras}</div>` : ''}
</article>`;
}

function secao(tipo, itens) {
  if (!itens.length) return '';
  return `<section class="grupo" id="grupo-${tipo}" data-tipo="${tipo}"><h2>${TIPOS[tipo]} <span class="conta">${itens.length}</span></h2>
${itens.map(cartao).join('\n')}
</section>`;
}

function lista(titulo, textos) {
  if (!textos || !textos.length) return '';
  return `<section class="rodape"><h2>${titulo}</h2><ul>${textos.map((t) => `<li>${fmt(t)}</li>`).join('')}</ul></section>`;
}

/** O HTML do relatório e a lista de imagens que vão junto. */
export function montarRelatorio(dados) {
  validar(dados);
  const rotulo = MODOS[dados.modo] || 'Auditoria';
  const titulo = `${rotulo} de ${dados.tela}`;
  const n = dados.itens.length;
  const porGravidade = Object.keys(GRAVIDADES)
    .map((g) => [g, dados.itens.filter((it) => it.gravidade === g).length])
    .filter(([, q]) => q)
    .map(([g, q]) => `${q} ${GRAVIDADES[g]}`)
    .join(' · ');
  const descricao = `${rotulo} da tela ${dados.tela}: ${n} ${n === 1 ? 'achado' : 'achados'} com captura e sugestão. Em cada um, quem lê escolhe ignorar, seguir a sugestão ou outra opção, com uma nota.`;
  const meta = [dados.data, dados.base].filter(Boolean).map(esc).join(' · ');
  const secoes = Object.keys(TIPOS)
    .map((tipo) => secao(tipo, dados.itens.filter((it) => it.tipo === tipo)))
    .join('\n');
  const filtros = [['todos', 'Todos'], ['aberto', 'Sem escolha'], ...Object.entries({ bug: 'Bugs', sugestao: 'Sugestões' })]
    .filter(([k]) => k === 'todos' || k === 'aberto' || dados.itens.some((it) => it.tipo === k))
    .map(([k, r], i) => `<button type="button" data-f="${k}" aria-pressed="${i === 0}">${r}</button>`)
    .join('');
  const html = `<title>${esc(titulo)}</title>
<meta name="claude:search" content="${esc(descricao)}">
<meta name="claude:viewport-fit-sides" content="cover">
<style>${CSS}</style>
<header class="barra"><span class="selo">RELATÓRIO</span><h1>${esc(titulo)}</h1>
<div class="tema" role="group" aria-label="Tema"><button type="button" data-tema="auto" aria-pressed="true">auto</button><button type="button" data-tema="light" aria-pressed="false">claro</button><button type="button" data-tema="dark" aria-pressed="false">escuro</button></div></header>
<main class="pagina">
<p class="meta">${n} ${n === 1 ? 'achado' : 'achados'}${porGravidade ? ` (${porGravidade})` : ''}${meta ? ` · ${meta}` : ''}</p>
<p class="lead">Em cada achado, escolha ignorar, seguir a sugestão ou outra opção (com uma nota). As escolhas ficam guardadas na página e quem pediu o relatório lê daqui.</p>
<div class="resumo" aria-live="polite"><span><b id="n-seguir">0</b> seguir</span><span><b id="n-outra">0</b> outra opção</span><span><b id="n-ignorar">0</b> ignorar</span><span><b id="n-aberto">${n}</b> sem escolha</span><span class="estado" id="estado">Carregando as escolhas…</span></div>
<div class="filtros" role="group" aria-label="Mostrar">${filtros}</div>
${secoes}
${lista('Ficou de fora, com outro dono', dados.aParte)}
${lista('Não rodou', dados.naoRodou)}
</main>
<dialog id="zoom" aria-label="Captura ampliada"><button type="button" id="fechar">Fechar</button><img id="zoom-img" alt=""></dialog>
<script>${SCRIPT}</script>
`;
  return { html, titulo, imagens: arquivosDeImagem(dados) };
}

/** O que está errado no HTML montado (lista vazia quando está tudo certo): escape, itens e imagens. */
export function conferir(html, dados, imagens) {
  const problemas = [];
  if (!/<title>[^<]+<\/title>/.test(html)) problemas.push('sem <title>');
  if (!/<meta name="claude:search" content="[^"]+">/.test(html)) problemas.push('sem a meta claude:search');
  if (/<script[^>]*\ssrc=|<link[^>]*stylesheet|@import|https?:\/\/(?!fonts\.g)/i.test(html.replace(/<script>[\s\S]*?<\/script>/, ''))) problemas.push('referência externa');
  const corpo = html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<script>[\s\S]*?<\/script>/, '');
  if ((corpo.match(/<script/gi) || []).length) problemas.push('<script> vindo do JSON sem escapar');
  for (const it of dados.itens) {
    if (!html.includes(`id="item-${it.id}"`)) problemas.push(`falta o item ${it.id}`);
    for (const campo of ['titulo', 'onde', 'oque', 'regra', 'sugestao'])
      if (it[campo] && /[<>"]/.test(it[campo]) && corpo.includes(it[campo])) problemas.push(`${it.id}: "${campo}" saiu sem escapar`);
  }
  for (const img of imagens) if (!html.includes(`src="${img}"`)) problemas.push(`imagem ${img} listada e não usada`);
  for (const m of corpo.matchAll(/<img src="([^"]+)"/g)) if (m[1] !== 'img/' && !imagens.includes(m[1])) problemas.push(`imagem ${m[1]} usada e não listada`);
  return problemas;
}

/** Grava `relatorio.html`, copia as capturas para `<saida>/img/` e grava `arquivos.json` (publicado -> arquivo local). */
export function escrever(dados, { capturas, saida }) {
  const { html, imagens } = montarRelatorio(dados);
  mkdirSync(join(saida, 'img'), { recursive: true });
  const faltam = imagens.filter((i) => !existsSync(join(capturas, basename(i))));
  if (faltam.length) throw new Error(`faltam capturas em ${capturas}:\n- ${faltam.map((i) => basename(i)).join('\n- ')}`);
  const arquivos = {};
  for (const i of imagens) {
    const destino = join(saida, i);
    copyFileSync(join(capturas, basename(i)), destino);
    arquivos[i] = resolve(destino);
  }
  writeFileSync(join(saida, 'relatorio.html'), html);
  writeFileSync(join(saida, 'arquivos.json'), `${JSON.stringify(arquivos, null, 2)}\n`);
  return { html, imagens, arquivos };
}

/** Uma imagem de mentira para o exemplo (as capturas reais vêm do Playwright). */
function imagemDeExemplo(nome) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="420" viewBox="0 0 720 420"><rect width="720" height="420" fill="#e8ecef"/><rect x="24" y="24" width="672" height="48" rx="4" fill="#c9d1d8"/><rect x="24" y="96" width="320" height="300" rx="4" fill="#d9dfe4"/><rect x="368" y="96" width="328" height="140" rx="4" fill="#d9dfe4"/><text x="40" y="54" font-family="monospace" font-size="18" fill="#3a444e">${esc(nome)} (exemplo)</text></svg>\n`;
}

function principal(argv) {
  const opcao = (nome) => {
    const i = argv.indexOf(nome);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const exemplo = argv.includes('--exemplo');
  const entrada = exemplo ? join(AQUI, 'achados.exemplo.json') : argv.find((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
  if (!entrada) {
    console.error('uso: montar.mjs <achados.json> [--capturas <pasta>] [--saida <pasta>]  |  montar.mjs --exemplo [--saida <pasta>]');
    return 2;
  }
  const dados = JSON.parse(readFileSync(entrada, 'utf8'));
  const saida = resolve(opcao('--saida') || (exemplo ? mkdtempSync(join(tmpdir(), 'relatorio-exemplo-')) : dirname(resolve(entrada))));
  let capturas = resolve(opcao('--capturas') || dirname(resolve(entrada)));
  if (exemplo) {
    capturas = join(saida, 'capturas-de-exemplo');
    mkdirSync(capturas, { recursive: true });
    for (const f of new Set(dados.itens.flatMap((it) => it.capturas || []))) writeFileSync(join(capturas, f), imagemDeExemplo(f));
  }
  const { html, imagens, arquivos } = escrever(dados, { capturas, saida });
  console.log(`relatório: ${join(saida, 'relatorio.html')} (${dados.itens.length} achados, ${imagens.length} imagens)`);
  console.log(`arquivos do Artifact (mapa "files"): ${join(saida, 'arquivos.json')}`);
  for (const [publicado, local] of Object.entries(arquivos)) console.log(`  ${publicado} <- ${local}`);
  if (exemplo) {
    const problemas = conferir(html, dados, imagens);
    if (problemas.length) {
      console.error(`conferência falhou:\n- ${problemas.join('\n- ')}`);
      return 1;
    }
    console.log('conferência do exemplo: ok (escape, itens e imagens)');
  }
  return 0;
}

// Neutro, como a moldura de protótipo (`.claude/skills/prototype/moldura/moldura.html`): a mesma fonte mono, os cinzas
// grafite, o raio pequeno e a barra de 38px. Nenhuma cor de marca; só a gravidade alta leva o tom de alerta.
const CSS = `
:root{--fundo:#eef1f3;--painel:#fff;--painel2:#f3f5f7;--borda:#d5dbe0;--borda2:#b9c2ca;--texto:#1d2429;--suave:#56626d;--acento:#00707d;--acento-tinta:#dff2f4;--acento-texto:#fff;--alerta:#a8321b;--alerta-tinta:#f8e6e2;--barra:38px;--mono:ui-monospace,'SFMono-Regular','JetBrains Mono',Menlo,Consolas,'DejaVu Sans Mono','Liberation Mono',monospace;color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--fundo:#121619;--painel:#191e23;--painel2:#20262c;--borda:#2b333b;--borda2:#3a444e;--texto:#cfd8e0;--suave:#8895a1;--acento:#34d6e8;--acento-tinta:#0b2a30;--acento-texto:#121619;--alerta:#ff8a70;--alerta-tinta:#3a201a;color-scheme:dark}}
:root[data-theme="dark"]{--fundo:#121619;--painel:#191e23;--painel2:#20262c;--borda:#2b333b;--borda2:#3a444e;--texto:#cfd8e0;--suave:#8895a1;--acento:#34d6e8;--acento-tinta:#0b2a30;--acento-texto:#121619;--alerta:#ff8a70;--alerta-tinta:#3a201a;color-scheme:dark}
*{box-sizing:border-box;min-width:0}
[hidden]{display:none!important}
html,body{margin:0}
body{background:var(--fundo);color:var(--texto);font:400 13px/1.5 var(--mono);overflow-x:clip}
button,textarea{font:inherit;color:inherit}
:focus-visible{outline:2px solid var(--acento);outline-offset:2px}
.barra{position:sticky;top:0;z-index:10;height:var(--barra);background:var(--painel);border-bottom:1px solid var(--borda);padding:0 max(12px,env(safe-area-inset-right,0px)) 0 max(12px,env(safe-area-inset-left,0px));display:flex;align-items:center;gap:12px}
.barra h1{font:600 12.5px var(--mono);margin:0 auto 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.selo{flex:none;font-weight:700;font-size:9.5px;letter-spacing:.14em;color:var(--acento-texto);background:var(--acento);padding:1px 5px;border-radius:3px}
.tema{display:inline-flex;flex:none;border:1px solid var(--borda2);border-radius:5px;overflow:hidden}
.tema button{border:0;background:none;padding:3px 8px;cursor:pointer;color:var(--suave);font-size:11px;white-space:nowrap}
.tema button+button{border-left:1px solid var(--borda2)}
.tema button:hover{color:var(--texto);background:var(--painel2)}
.tema button[aria-pressed="true"]{background:var(--acento);color:var(--acento-texto);font-weight:700}
.pagina{max-width:1200px;margin:0 auto;padding:22px max(16px,env(safe-area-inset-right,0px)) 48px max(16px,env(safe-area-inset-left,0px))}
.meta{margin:0 0 6px;color:var(--suave);font-size:11px;letter-spacing:.08em;text-transform:uppercase;overflow-wrap:anywhere}
.lead{margin:0 0 16px;color:var(--suave);max-width:78ch}
.resumo{display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center;background:var(--painel);border:1px solid var(--borda);border-radius:5px;padding:9px 12px;position:sticky;top:calc(var(--barra) + 8px);z-index:5}
.resumo b{font-variant-numeric:tabular-nums}
.resumo .estado{margin-left:auto;color:var(--suave);font-size:11px;text-align:right}
.filtros{display:flex;flex-wrap:wrap;gap:4px;margin:14px 0 4px}
.filtros button,.opcoes button{border:1px solid var(--borda);background:var(--painel);border-radius:5px;padding:2px 10px;cursor:pointer;white-space:nowrap}
.filtros button{font-size:11px}
.filtros button:hover,.opcoes button:hover{border-color:var(--borda2);background:var(--painel2)}
.filtros button[aria-pressed="true"],.opcoes button[aria-pressed="true"]{border-color:var(--acento);background:var(--acento-tinta);color:var(--acento);font-weight:700}
h2{font:600 12px var(--mono);letter-spacing:.14em;text-transform:uppercase;margin:26px 0 10px;display:flex;align-items:center;gap:10px;color:var(--suave)}
h2::after{content:'';flex:1;height:1px;background:var(--borda)}
.conta{font-weight:400;font-variant-numeric:tabular-nums}
.item{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;background:var(--painel);border:1px solid var(--borda);border-radius:6px;padding:16px;margin-bottom:10px}
.item.sem-img{grid-template-columns:minmax(0,1fr)}
.cab{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.id{font-weight:700;font-variant-numeric:tabular-nums}
.sev{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;padding:0 7px;border-radius:3px;border:1px solid var(--borda2);color:var(--suave)}
.sev.media{color:var(--texto)}
.sev.alta{color:var(--alerta);background:var(--alerta-tinta);border-color:transparent;font-weight:700}
.item h3{font:600 14px/1.35 var(--mono);margin:6px 0 10px;overflow-wrap:anywhere}
.item dl{margin:0;display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px}
.item dt{color:var(--suave)}
.item dd{margin:0;overflow-wrap:anywhere}
code{background:var(--painel2);border:1px solid var(--borda);padding:0 4px;border-radius:3px;font-size:12px}
.escolha{margin-top:14px;border-top:1px solid var(--borda);padding-top:12px}
.opcoes{display:flex;flex-wrap:wrap;gap:4px}
.opcoes button{min-height:34px;padding:4px 12px}
textarea{display:block;width:100%;margin-top:8px;border:1px solid var(--borda);border-radius:5px;padding:7px 9px;background:var(--fundo);min-height:60px;resize:vertical;font-size:16px}
textarea[aria-invalid="true"]{border-color:var(--alerta)}
.salvo{font-size:11px;color:var(--suave);margin-top:6px;min-height:1.4em}
.cap{margin:0}
.cap+.cap{margin-top:10px}
.cap-b{display:block;width:100%;padding:0;border:1px solid var(--borda2);border-radius:5px;background:#fff;cursor:zoom-in;overflow:hidden}
.cap-b img{display:block;width:100%;height:auto}
.cap figcaption{font-size:11px;color:var(--suave);margin-top:4px;overflow-wrap:anywhere}
.rodape ul{margin:0;padding-left:18px}
.rodape li{margin-bottom:4px;overflow-wrap:anywhere}
dialog{border:0;padding:0;background:transparent;max-width:96vw;max-height:94vh;overflow:visible}
dialog::backdrop{background:rgb(0 0 0/.72)}
dialog img{display:block;max-width:96vw;max-height:88vh;border-radius:5px;background:#fff}
dialog button{display:block;margin:0 0 6px auto;border:1px solid var(--borda2);background:var(--painel);border-radius:5px;padding:3px 10px;cursor:pointer}
@media (max-width:760px){.item{grid-template-columns:minmax(0,1fr);padding:12px}.resumo{position:static}.resumo .estado{margin-left:0;width:100%;text-align:left}}
@media (prefers-reduced-motion:no-preference){.item,.grupo{transition:opacity .15s}}
`;

const SCRIPT = `{
const itens=[...document.querySelectorAll('.item')];
const escolhas={};
let db=null,filtro='todos';
const $=(s)=>document.querySelector(s);
const guardar=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const ler=(k)=>{try{return localStorage.getItem(k)}catch(e){return null}};
function tema(t){
  if(t==='auto')document.documentElement.removeAttribute('data-theme');else document.documentElement.setAttribute('data-theme',t);
  document.querySelectorAll('[data-tema]').forEach((b)=>b.setAttribute('aria-pressed',String(b.dataset.tema===t)));
}
tema(ler('relatorio-tema')||'auto');
function pintar(id){
  const e=escolhas[id]||{};
  document.querySelectorAll('#item-'+id+' [data-op]').forEach((b)=>b.setAttribute('aria-pressed',String(b.dataset.op===e.opcao)));
  const ta=$('#nota-'+id);
  if(document.activeElement!==ta)ta.value=e.nota||'';
  ta.setAttribute('aria-invalid',String(e.opcao==='outra'&&!(e.nota||'').trim()));
}
function aplicarFiltro(){
  itens.forEach((el)=>{
    const o=(escolhas[el.dataset.id]||{}).opcao;
    el.hidden=!(filtro==='todos'||(filtro==='aberto'&&!o)||filtro===el.dataset.tipo);
  });
  document.querySelectorAll('.grupo').forEach((g)=>{g.hidden=!g.querySelector('.item:not([hidden])')});
}
function resumo(){
  const n={seguir:0,outra:0,ignorar:0,aberto:0};
  itens.forEach((el)=>{const o=(escolhas[el.dataset.id]||{}).opcao;n[o&&o in n?o:'aberto']++});
  for(const k in n)$('#n-'+k).textContent=n[k];
  aplicarFiltro();
}
async function salvar(id){
  const e=escolhas[id]||{};
  const s=$('#salvo-'+id);
  if(e.opcao==='outra'&&!(e.nota||'').trim()){s.textContent='Escreva a nota para guardar a outra opção.';return}
  if(!db){s.textContent='Não guardei esta escolha: mande-a pelo chat.';return}
  s.textContent='Guardando…';
  try{
    await db.doc('escolhas/'+id).set({opcao:e.opcao||null,nota:e.nota||'',quando:new Date().toLocaleString('pt-BR')});
    s.textContent='Guardado.';
  }catch(err){s.textContent='Não guardou ('+((err&&err.code)||'erro')+'). Tente de novo.'}
}
const timers={};
document.addEventListener('click',(ev)=>{
  const b=ev.target.closest('[data-op]');
  if(b){
    const id=b.closest('.item').dataset.id;
    const atual=(escolhas[id]||{}).opcao;
    escolhas[id]={...(escolhas[id]||{}),opcao:atual===b.dataset.op?undefined:b.dataset.op};
    pintar(id);resumo();salvar(id);
    if(escolhas[id].opcao==='outra')$('#nota-'+id).focus();
    return;
  }
  const f=ev.target.closest('[data-f]');
  if(f){
    filtro=f.dataset.f;
    document.querySelectorAll('[data-f]').forEach((x)=>x.setAttribute('aria-pressed',String(x===f)));
    aplicarFiltro();return;
  }
  const t=ev.target.closest('[data-tema]');
  if(t){tema(t.dataset.tema);guardar('relatorio-tema',t.dataset.tema);return}
  const z=ev.target.closest('[data-zoom]');
  if(z){const img=z.querySelector('img');$('#zoom-img').src=img.src;$('#zoom-img').alt=img.alt;$('#zoom').showModal()}
});
$('#fechar').addEventListener('click',()=>$('#zoom').close());
$('#zoom').addEventListener('click',(ev)=>{if(ev.target.id==='zoom')$('#zoom').close()});
document.addEventListener('input',(ev)=>{
  const ta=ev.target.closest('textarea');
  if(!ta)return;
  const id=ta.id.slice(5);
  escolhas[id]={...(escolhas[id]||{}),nota:ta.value};
  pintar(id);
  clearTimeout(timers[id]);
  timers[id]=setTimeout(()=>salvar(id),800);
});
resumo();
(async()=>{
  const estado=$('#estado');
  const t=setTimeout(()=>{estado.textContent='As escolhas guardadas não carregaram. Dá para escolher mesmo assim.'},10000);
  try{db=await window.claude?.use?.('db')}catch(e){db=null}
  if(!db){clearTimeout(t);estado.textContent='Esta página não guarda as escolhas aqui: mande-as pelo chat.';return}
  db.collection('escolhas').onSnapshot((snap)=>{
    clearTimeout(t);
    snap.docs.forEach((d)=>{
      const v=d.data();
      escolhas[d.id]={opcao:v.opcao||undefined,nota:v.nota||''};
      if($('#item-'+d.id))pintar(d.id);
    });
    resumo();
    estado.textContent=snap.metadata&&snap.metadata.fromCache?'Escolhas do cache':'Escolhas guardadas';
  },()=>{clearTimeout(t);estado.textContent='As escolhas guardadas não carregaram.'});
})();
}`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(principal(process.argv.slice(2)));
