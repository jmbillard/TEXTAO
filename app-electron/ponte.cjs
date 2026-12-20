// A ponte entre o app e a página (preload, no mundo isolado): desenha o aviso da versão nova por cima do PROMeiro e
// manda o clique do Atualizar para o app. A página não ganha nada: nenhuma função do app fica exposta a ela.
// O aviso tem a cara do `.aviso` do PROMeiro (a pílula escura no pé, ao centro) e usa os tokens da página (--tinta,
// --papel, --sans, --sombra-menu), que entram no shadow DOM por herança; fora do PROMeiro (o login, as páginas do app),
// valem os do tema claro.
const { ipcRenderer } = require('electron');

const TEXTOS = {
  pronta: { texto: 'Tem uma versão nova do PROMeiro.', botao: 'Atualizar', dica: 'O PROMeiro fecha e abre de novo, já na versão nova.' },
  aplicando: { texto: 'Atualizando: o PROMeiro já abre de novo.' },
  mover: { texto: 'Tem uma versão nova do PROMeiro. Para atualizar, arraste o PROMeiro para a pasta Aplicativos e abra de novo.' },
  pasta: { texto: 'Tem uma versão nova do PROMeiro. Para atualizar, copie o PROMeiro para a Área de Trabalho e abra de lá.' },
  erro: { texto: 'Não deu para atualizar agora.', botao: 'Tentar de novo', dica: 'O PROMeiro fecha e abre de novo, já na versão nova.' },
};

const ESTILO = `
:host { all: initial; }
.avisos { position: fixed; left: 16px; right: 16px; bottom: 24px; display: flex; justify-content: center; pointer-events: none; z-index: 2147483647; }
.aviso {
  pointer-events: auto; max-width: 560px; box-sizing: border-box; display: flex; align-items: center; gap: 14px;
  background: var(--tinta, #1a1916); color: var(--papel, #fffefb); padding: 7px 7px 7px 18px; border-radius: 12px;
  font: 500 13.5px/1.35 var(--sans, 'Inter Variable', Inter, -apple-system, 'Segoe UI', sans-serif);
  box-shadow: var(--sombra-menu, 0 8px 24px rgb(26 25 22 / 22%)); animation: surgir 0.25s cubic-bezier(0.22, 1, 0.36, 1);
  min-width: 0; overflow-wrap: anywhere;
}
.aviso.sem-botao { padding: 10px 18px; }
.aviso button {
  flex: none; height: 32px; padding: 0 14px; border: 0; border-radius: 9px; cursor: pointer;
  background: var(--papel, #fffefb); color: var(--tinta, #1a1916); font-family: inherit; font-size: 13.5px; font-weight: 600; line-height: 1;
  transition: opacity 0.15s cubic-bezier(0.22, 1, 0.36, 1), transform 0.08s cubic-bezier(0.22, 1, 0.36, 1);
}
.aviso button:hover { opacity: 0.9; }
.aviso button:active { transform: scale(0.98); }
.aviso button:focus-visible { outline: 2px solid var(--papel, #fffefb); outline-offset: 2px; }
@keyframes surgir { from { opacity: 0; transform: translateY(10px); } }
@media (prefers-reduced-motion: reduce) { .aviso { animation: none; } }
`;

let raiz = null;

function desenhar(estado) {
  if (!document.documentElement) return;
  if (!estado) {
    raiz?.host.remove();
    raiz = null;
    return;
  }
  const t = TEXTOS[estado.tipo];
  if (!t) return;
  if (!raiz || !raiz.host.isConnected) {
    const host = document.createElement('promeiro-app-aviso');
    raiz = host.attachShadow({ mode: 'closed' });
    (document.body ?? document.documentElement).appendChild(host);
  }
  raiz.replaceChildren();
  const estilo = document.createElement('style');
  estilo.textContent = ESTILO;
  const avisos = document.createElement('div');
  avisos.className = 'avisos';
  const aviso = document.createElement('div');
  aviso.className = t.botao ? 'aviso' : 'aviso sem-botao';
  aviso.setAttribute('role', 'status');
  aviso.setAttribute('aria-live', 'polite');
  const texto = document.createElement('span');
  texto.textContent = t.texto;
  aviso.appendChild(texto);
  if (t.botao) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.textContent = t.botao;
    botao.title = t.dica;
    botao.addEventListener('click', () => ipcRenderer.send('promeiro:atualizar'));
    aviso.appendChild(botao);
  }
  avisos.appendChild(aviso);
  raiz.append(estilo, avisos);
}

let ultimo = null;
ipcRenderer.on('promeiro:atualizacao', (_e, estado) => {
  ultimo = estado;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => desenhar(ultimo), { once: true });
  else desenhar(estado);
});

// as páginas do próprio app: o Tentar de novo (sem conexão) e o endereço do PROMeiro (o primeiro acesso, ou Trocar o
// endereço no menu). Só as páginas do app falam disso com o app; o app confere de onde veio.
if (location.protocol === 'file:') {
  window.addEventListener('DOMContentLoaded', () => {
    document.querySelector('[data-tentar]')?.addEventListener('click', () => ipcRenderer.send('promeiro:tentar-de-novo'));
    document.querySelector('[data-trocar-endereco]')?.addEventListener('click', () => ipcRenderer.send('promeiro:trocar-endereco'));
    const form = document.querySelector('form[data-endereco]');
    if (!form) return;
    const campo = form.elements.namedItem('endereco');
    const erro = form.querySelector('[data-erro]');
    const cancelar = form.querySelector('[data-cancelar]');
    void ipcRenderer.invoke('promeiro:endereco-atual').then((atual) => {
      if (!atual) return;
      campo.value = atual;
      campo.select();
      cancelar.hidden = false;
    });
    cancelar.addEventListener('click', () => ipcRenderer.send('promeiro:tentar-de-novo'));
    campo.addEventListener('input', () => {
      erro.hidden = true;
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const resposta = await ipcRenderer.invoke('promeiro:guardar-endereco', campo.value);
      if (resposta?.ok) return;
      erro.textContent = resposta?.erro ?? 'Esse endereço não serve. Confira e tente de novo.';
      erro.hidden = false;
      campo.focus();
    });
  });
}
