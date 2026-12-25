/** Põe no `html` a `--largura-da-barra`: quanto a barra de rolagem da janela ocupa neste navegador (0 na que passa por cima
    da página). O recuo do `body` (estilos.css) usa a medida para a página ter a mesma largura com e sem a barra. Quem
    muda o zoom ou liga um mouse com a tela aberta muda a barra: a caixa de medida, fora da tela, avisa. */
export function guardarOLugarDaBarra() {
  const caixa = document.createElement('div');
  caixa.setAttribute('aria-hidden', 'true');
  caixa.style.cssText = 'position: fixed; top: -99px; width: 50px; height: 50px; overflow: scroll; visibility: hidden';
  const dentro = document.createElement('div');
  caixa.append(dentro);
  // fora do body: a página não a vê
  document.documentElement.append(caixa);
  const medir = () => document.documentElement.style.setProperty('--largura-da-barra', `${50 - dentro.getBoundingClientRect().width}px`);
  medir();
  new ResizeObserver(medir).observe(dentro);
}
