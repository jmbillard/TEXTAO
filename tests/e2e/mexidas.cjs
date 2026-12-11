// `npm run e2e:mexidas` (#557): a rodada curta. Lê os arquivos mexidos, acha as baterias pelo mapa (`mapa.cjs`) e roda
// só elas, 3 ao mesmo tempo, no modo de conferência; se o diff mexe no visual, roda as mesmas no modo visual.
//   npm run e2e:mexidas                   o que mudou desde o HEAD (o que ainda não foi commitado)
//   npm run e2e:mexidas -- abc1234        o que mudou desde esse commit (o ponto de partida do ticket) até a árvore de trabalho
//   E2E_DESDE=abc1234                     o mesmo, pelo ambiente
//   npm run e2e:mexidas -- --escolher     só mostra as baterias escolhidas e por quê, sem rodar
//   E2E_JUNTAS=3, E2E_ECO=1               como no `e2e:tudo`
// Precisa do Playwright com o Chromium: NODE_PATH=$(npm root -g) npm run e2e:mexidas
const { execFileSync } = require('node:child_process');
const { orquestrar, segundos } = require('./orquestrador.cjs');
const { itensDasBaterias } = require('./itens.cjs');
const { escolher, RAIZ } = require('./mapa.cjs');

const git = (...args) => execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8' }).split('\n').filter(Boolean);

/** Os arquivos mexidos desde `desde`: os commits, o que está na árvore de trabalho e os arquivos novos ainda sem commit. */
function arquivosMexidos(desde) {
  return [...new Set([...git('diff', '--name-only', desde, '--'), ...git('ls-files', '--others', '--exclude-standard')])].sort();
}

const args = process.argv.slice(2);
const soEscolher = args.includes('--escolher');
const desde = args.find((a) => !a.startsWith('--')) ?? process.env.E2E_DESDE ?? 'HEAD';
const arquivos = arquivosMexidos(desde);
const escolha = escolher(arquivos);

console.log(`Desde ${desde}: ${arquivos.length} arquivo(s) mexido(s).`);
const porMotivo = {};
for (const [arquivo, motivo] of Object.entries(escolha.porArquivo)) (porMotivo[motivo] ??= []).push(arquivo);
for (const [motivo, lista] of Object.entries(porMotivo)) console.log(`  ${motivo}: ${lista.length > 3 ? `${lista.slice(0, 3).join(', ')} e mais ${lista.length - 3}` : lista.join(', ')}`);
if (escolha.ignorados.length) console.log(`  sem efeito nas baterias: ${escolha.ignorados.length} arquivo(s) (documentos, vitest, configurações)`);
const modos = escolha.visual ? 'conferência e visual' : 'conferência';
console.log(escolha.baterias.length ? `${escolha.completa ? 'Rodada completa' : 'Rodada curta'}: ${escolha.baterias.length} bateria(s), ${modos}.` : 'Nenhuma bateria a rodar: nada do que mudou chega a uma tela.');
if (escolha.baterias.length) console.log(`  ${escolha.baterias.join(', ')}`);

if (soEscolher || !escolha.baterias.length) process.exit(0);

const limite = Math.max(1, Number(process.env.E2E_JUNTAS) || 3);
const eco = process.env.E2E_ECO === '1';

async function rodar(modo) {
  console.log(`\n== Modo ${modo} ==`);
  const itens = itensDasBaterias(escolha.baterias, { E2E_MODO: modo });
  // Mexeu no `chegar.cjs`: a bateria que testa o helper vai primeiro, sozinha, e a rodada só segue se ela passar.
  if (escolha.primeira) {
    const [primeira, ...resto] = itens;
    const antes = await orquestrar([primeira], { limite: 1, eco, rotulo: 'bateria' });
    if (antes.ruins.length) return antes.ruins;
    return (await orquestrar(resto, { limite, eco, rotulo: 'bateria' })).ruins;
  }
  return (await orquestrar(itens, { limite, eco, rotulo: 'bateria' })).ruins;
}

(async () => {
  const inicio = Date.now();
  const ruins = [];
  for (const modo of escolha.visual ? ['conferencia', 'visual'] : ['conferencia']) {
    const dele = await rodar(modo);
    ruins.push(...dele.map((r) => `${r.nome} (${modo})`));
    if (dele.length) break;
  }
  console.log(`\nRodada curta em ${segundos(Date.now() - inicio)}.`);
  if (ruins.length) console.error(`Falharam: ${ruins.join(', ')}. Para repetir uma: npm run e2e:${ruins[0].split(' ')[0]}`);
  process.exit(ruins.length ? 1 : 0);
})();
