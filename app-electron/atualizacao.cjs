// A atualização do app, sem instalar nada (o pedido do Jean, 19/12: "simples e direto … que existe uma atualização e o
// que ele precisa fazer").
// 1. O app lê o manifesto (atualizacao.json, no endereço das atualizações) ao abrir e a cada 30 minutos.
// 2. Versão maior que a dele e um arquivo para este sistema: baixa em silêncio, ao lado do app, e confere o SHA-512.
// 3. Só com o arquivo conferido aparece o aviso, com um botão: Atualizar.
// 4. O clique fecha o app; um ajudante pequeno (PowerShell no Windows, bash no Mac e no Linux) espera ele sair, troca o
//    arquivo do app pelo novo e abre de novo. No Windows é o .exe portátil; no Mac, o PROMeiro.app; no Linux, o AppImage.
// O manifesto: { versao, arquivos: { "<plataforma>-<arquitetura>": { nome, sha512 (base64), tamanho } } }, com o
// arquivo no mesmo endereço do manifesto (o nome resolve relativo a ele).
const { createHash } = require('node:crypto');
const { spawn } = require('node:child_process');
const { accessSync, chmodSync, constants, createWriteStream, existsSync, mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { basename, dirname, join, resolve } = require('node:path');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const DE_TEMPOS_EM_TEMPOS = 30 * 60 * 1000;
const PRIMEIRA_OLHADA = 5 * 1000;

/** 0.1.10 > 0.1.9; o que não é número conta como 0. */
function maior(a, b) {
  const pa = String(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  }
  return false;
}

/** O que o app troca no lugar: o arquivo (ou o .app) que a pessoa abriu. Sem ele (rodando do código), nada. */
function alvoDaTroca(app) {
  if (!app.isPackaged) return null;
  if (process.platform === 'win32') return process.env.PORTABLE_EXECUTABLE_FILE ? { tipo: 'exe', caminho: process.env.PORTABLE_EXECUTABLE_FILE } : null;
  if (process.platform === 'linux') return process.env.APPIMAGE ? { tipo: 'appimage', caminho: process.env.APPIMAGE } : null;
  if (process.platform === 'darwin') return { tipo: 'app', caminho: resolve(process.execPath, '..', '..', '..') };
  return null;
}

/** Por que não dá para trocar aqui (o texto do aviso diz o que fazer), ou ''. */
function impedimento(alvo) {
  if (process.platform === 'darwin' && alvo.caminho.includes('/AppTranslocation/')) return 'mover';
  try {
    accessSync(dirname(alvo.caminho), constants.W_OK);
    return '';
  } catch {
    return process.platform === 'darwin' ? 'mover' : 'pasta';
  }
}

function criarAtualizacao({ app, ses, conf, janelas }) {
  const plataforma = `${process.platform}-${process.arch}`;
  // nada | pronta | aplicando | mover | pasta | erro
  let estado = { tipo: 'nada' };
  let baixando = false;
  let pronto = null; // { versao, arquivo } o que foi baixado e conferido

  const log = (...a) => console.log('[atualizacao]', ...a);

  function mudar(novo) {
    estado = novo;
    for (const j of janelas()) mostrarNa(j.webContents);
  }

  function mostrarNa(wc) {
    if (!wc || wc.isDestroyed()) return;
    wc.send('promeiro:atualizacao', estado.tipo === 'nada' ? null : { tipo: estado.tipo, versao: estado.versao ?? '' });
  }

  async function olhar() {
    if (!conf.atualizacoes || baixando || pronto || estado.tipo === 'aplicando') return;
    const alvo = alvoDaTroca(app);
    try {
      const r = await ses.fetch(conf.atualizacoes, { cache: 'no-store', bypassCustomProtocolHandlers: true });
      if (!r.ok) throw new Error(`o manifesto respondeu ${r.status}`);
      const manifesto = await r.json();
      const versao = String(manifesto?.versao ?? '');
      const arquivo = manifesto?.arquivos?.[plataforma];
      if (!maior(versao, app.getVersion()) || !arquivo?.nome || !arquivo?.sha512) return log(`nada novo (${app.getVersion()}; o manifesto diz ${versao || '?'})`);
      if (!alvo) return log(`há a ${versao}, mas este app não se troca sozinho (rodando do código)`);
      const motivo = impedimento(alvo);
      if (motivo) return mudar({ tipo: motivo, versao });
      baixando = true;
      const baixado = await baixar(new URL(arquivo.nome, conf.atualizacoes).href, arquivo, alvo);
      pronto = { versao, arquivo: baixado, alvo };
      log(`a ${versao} está baixada e conferida: ${baixado}`);
      mudar({ tipo: 'pronta', versao });
    } catch (e) {
      log('não deu para olhar ou baixar:', e instanceof Error ? e.message : e);
    } finally {
      baixando = false;
    }
  }

  /** Baixa para perto do app (o mesmo disco: a troca é um renomear) e confere o tamanho e o SHA-512. */
  async function baixar(url, arquivo, alvo) {
    const r = await ses.fetch(url, { cache: 'no-store', bypassCustomProtocolHandlers: true });
    if (!r.ok || !r.body) throw new Error(`o arquivo respondeu ${r.status}`);
    const destino = alvo.tipo === 'app' ? join(mkdtempSync(join(tmpdir(), 'promeiro-')), basename(arquivo.nome)) : `${alvo.caminho}.atualizando`;
    const hash = createHash('sha512');
    let tamanho = 0;
    const contar = new Transform({
      transform(pedaco, _cod, seguir) {
        hash.update(pedaco);
        tamanho += pedaco.length;
        seguir(null, pedaco);
      },
    });
    try {
      await pipeline(Readable.fromWeb(r.body), contar, createWriteStream(destino));
      if (arquivo.tamanho && tamanho !== arquivo.tamanho) throw new Error(`tamanho errado (${tamanho}, o manifesto diz ${arquivo.tamanho})`);
      if (hash.digest('base64') !== arquivo.sha512) throw new Error('o SHA-512 não confere');
    } catch (e) {
      rmSync(destino, { force: true });
      throw e;
    }
    if (alvo.tipo !== 'app') {
      if (alvo.tipo === 'appimage') chmodSync(destino, 0o755);
      return destino;
    }
    // Mac: o .zip abre ao lado do PROMeiro.app (o mesmo disco), numa pasta escondida
    const pasta = join(dirname(alvo.caminho), '.PROMeiro-atualizando');
    rmSync(pasta, { recursive: true, force: true });
    await rodar('/usr/bin/ditto', ['-x', '-k', destino, pasta]);
    rmSync(dirname(destino), { recursive: true, force: true });
    const novo = join(pasta, basename(alvo.caminho));
    if (!existsSync(novo)) throw new Error(`o .zip não tem ${basename(alvo.caminho)}`);
    return novo;
  }

  function aplicar() {
    if (!pronto || estado.tipo === 'aplicando') return;
    mudar({ tipo: 'aplicando', versao: pronto.versao });
    try {
      ajudante(pronto.alvo, pronto.arquivo);
    } catch (e) {
      log('não deu para começar a troca:', e instanceof Error ? e.message : e);
      return mudar({ tipo: 'erro', versao: pronto.versao });
    }
    // fecha as janelas como a pessoa fecharia (a página faz o que faz ao sair), grava os cookies no disco (o login do
    // Access continua depois de abrir de novo) e sai; se algo segurar a saída, sai à força em 4 s
    for (const j of janelas()) j.close();
    setTimeout(() => app.exit(0), 4000);
    ses.cookies.flushStore().catch(() => {}).finally(() => setTimeout(() => app.quit(), 800));
  }

  /** O ajudante solto, que sobrevive ao app: espera o app sair, troca o arquivo e abre de novo. */
  function ajudante(alvo, novo) {
    const pid = String(process.pid);
    if (alvo.tipo === 'exe') {
      // o PowerShell com o script em -EncodedCommand (UTF-16): os caminhos com acento ("Área de Trabalho") passam
      const q = (t) => `'${String(t).replaceAll("'", "''")}'`;
      const script = [
        `$velho = ${q(alvo.caminho)}; $novo = ${q(novo)}`,
        `try { Wait-Process -Id ${pid} -Timeout 60 -ErrorAction SilentlyContinue } catch {}`,
        // o .exe portátil fica preso enquanto o lançador termina de limpar: tenta por até 60 s
        'for ($i = 0; $i -lt 120; $i++) { try { Move-Item -LiteralPath $novo -Destination $velho -Force -ErrorAction Stop; break } catch { Start-Sleep -Milliseconds 500 } }',
        'Start-Process -FilePath $velho',
      ].join('\n');
      const codificado = Buffer.from(script, 'utf16le').toString('base64');
      soltar('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', codificado]);
      return;
    }
    // Mac e Linux: os caminhos vão como argumentos ($2, $3), sem passar pelo texto do script
    const script = [
      'pid="$1"; velho="$2"; novo="$3"; tipo="$4"',
      'for i in $(seq 1 200); do kill -0 "$pid" 2>/dev/null || break; sleep 0.3; done',
      'if [ "$tipo" = app ]; then',
      '  rm -rf "$velho.antigo" && mv "$velho" "$velho.antigo" && mv "$novo" "$velho" && rm -rf "$velho.antigo"',
      '  rm -rf "$(dirname "$novo")"',
      '  xattr -dr com.apple.quarantine "$velho" 2>/dev/null',
      // sem a assinatura da Apple, o Mac com chip Apple só abre o app assinado "ad hoc" (o codesign vem com o macOS)
      '  codesign --force --deep --sign - "$velho" 2>/dev/null',
      '  open "$velho"',
      'else',
      '  mv -f "$novo" "$velho" && chmod +x "$velho"',
      '  nohup "$velho" >/dev/null 2>&1 &',
      'fi',
    ].join('\n');
    soltar('/bin/bash', ['-c', script, 'promeiro-atualizar', pid, alvo.caminho, novo, alvo.tipo]);
  }

  function soltar(programa, args) {
    const filho = spawn(programa, args, { detached: true, stdio: 'ignore', windowsHide: true });
    filho.unref();
  }

  function comecar() {
    if (!conf.atualizacoes) return log('sem o endereço das atualizações: não procuro versão nova');
    // um arquivo meio baixado de uma vez anterior sai antes de tudo
    const alvo = alvoDaTroca(app);
    if (alvo && alvo.tipo !== 'app') rmSync(`${alvo.caminho}.atualizando`, { force: true });
    if (alvo && alvo.tipo === 'app') rmSync(join(dirname(alvo.caminho), '.PROMeiro-atualizando'), { recursive: true, force: true });
    setTimeout(olhar, PRIMEIRA_OLHADA);
    setInterval(olhar, DE_TEMPOS_EM_TEMPOS);
  }

  return { comecar, olhar, aplicar, mostrarNa };
}

function rodar(programa, args) {
  return new Promise((ok, falha) => {
    const p = spawn(programa, args, { stdio: 'ignore' });
    p.on('error', falha);
    p.on('exit', (c) => (c === 0 ? ok() : falha(new Error(`${basename(programa)} saiu com ${c}`))));
  });
}

module.exports = { criarAtualizacao, maior };
