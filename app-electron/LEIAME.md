# O PROMeiro no computador (app-electron)

O app de mesa do PROMeiro: uma janela com o PROMeiro, sem instalar nada (um `.exe` portátil no Windows, um `.app` no
Mac). Primeiro protótipo, 19/12.

## Como funciona

- **A interface vem de dentro do app.** É o PROMeiro da web (`src/`) com as peças do protótipo do editor de 19/12 por
  cima da folha (`interface/`: a Dock, a barra da seleção, o buscar e substituir, as teclas da folha, o expandir a
  folha e os atalhos do rodapé). O build fica em `interface-gerada/` (fora do git).
- **Os dados vêm do servidor.** A janela abre o endereço do PROMeiro, e o app serve a interface para a própria origem
  do PROMeiro (`protocol.handle` em `principal.cjs`): para o servidor, é o navegador de sempre. As rotas (`/api`), o
  WebSocket da escrita e o login do Cloudflare Access são os de sempre, sem nada novo no servidor.
- **O login é o do Access** (o código por e-mail), na própria janela. A janela só anda pelo PROMeiro e pelo domínio
  do Access (`*.cloudflareaccess.com`). Um link do PROMeiro para fora abre no navegador do computador.
- **A sessão fica cifrada.** Os cookies vão para o disco cifrados com a chave do sistema (o fuse
  `EnableCookieEncryption`): o Keychain no Mac, o DPAPI no Windows. Nenhum token no código nem nos logs.
- **A atualização** (`atualizacao.cjs`): ao abrir e a cada 30 minutos, o app lê o manifesto (`atualizacao.json`). Com
  uma versão maior, baixa o arquivo novo ao lado do app, confere o SHA-512 e só então mostra o aviso, com um botão:
  **Atualizar**. O clique grava os cookies, fecha o app, troca o arquivo e abre de novo, já na versão nova.

## O endereço não mora no repositório

O endereço do PROMeiro e o das atualizações entram na hora de gerar o executável:

```
PROMEIRO_URL=https://… PROMEIRO_ATUALIZACOES=https://…/atualizacao.json npm run gerar
```

O `scripts/configurar.mjs` grava `gerado/configuracao.json` (fora do git), que vai dentro do app. Para teste, as
mesmas variáveis no ambiente de quem abre o app valem por cima (e `PROMEIRO_TESTE=1` liga as ferramentas do
desenvolvedor no menu Ver).

## Gerar

```
npm install
npm run gerar        # Windows, Mac e Linux; ou gerar:win, gerar:mac, gerar:linux
npm test
```

Sai em `dist/`: `PROMeiro.exe`, `PROMeiro-mac-arm64.zip`, `PROMeiro-mac-x64.zip`, `PROMeiro-linux-x86_64.AppImage` e o
`atualizacao.json`. Os arquivos e o manifesto vão juntos para o mesmo lugar: o app acha cada arquivo pelo nome, ao
lado do manifesto. Antes de gerar uma versão para publicar, apague `dist/` (o manifesto lista o que estiver lá) e suba
o `version` do `package.json`.

## O que cada sistema pede

- **Windows:** o `.exe` portátil abre sem instalar. Sem a assinatura de código, o SmartScreen pode avisar na primeira
  vez ("Mais informações" → "Executar assim mesmo"). A atualização usa o PowerShell para trocar o `.exe`; a pasta do
  `.exe` precisa deixar escrever (a Área de Trabalho ou os Documentos servem).
- **Mac:** sem a conta de desenvolvedor da Apple, o app vai assinado "ad hoc" (`identity: "-"`). Gerado num Mac
  (`npm run gerar:mac`), o `.zip` já sai assinado; na primeira abertura, o Mac recusa e a pessoa libera em Ajustes do
  Sistema → Privacidade e Segurança → "Abrir Mesmo Assim". Gerado no Linux, a assinatura fica de fora (só o macOS
  assina) e a primeira vez pede, no Terminal,
  `xattr -cr /Applications/PROMeiro.app && codesign --force --deep --sign - /Applications/PROMeiro.app`.
  Depois disso, a atualização troca o app e assina de novo sozinha. O Mac pode pedir a senha do Keychain depois de
  cada atualização (a chave dos cookies): "Permitir sempre". Com a conta de desenvolvedor da Apple, nada disso aparece.
