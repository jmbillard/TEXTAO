// As partes do `e2e:hoje` (#554): o Hoje de cada papel, um arquivo por parte, cada um com o seu servidor.
// `soOsEstilos` é o que a volta do `e2e:temas` chama no modo visual (veja `estilos.cjs`).
const PARTES = [
  { nome: 'designer', arquivo: 'designer.cjs', papel: 'Designer' },
  { nome: 'editor', arquivo: 'editor.cjs', papel: 'Editor' },
  { nome: 'redator', arquivo: 'redator.cjs', papel: 'Redator' },
  { nome: 'produtor-do-design', arquivo: 'produtor-do-design.cjs', papel: 'Produtor do design' },
  { nome: 'produtor-da-edicao', arquivo: 'produtor-da-edicao.cjs', papel: 'Produtor da edição' },
  { nome: 'administrador', arquivo: 'administrador.cjs', papel: 'Administrador' },
  { nome: 'escala', arquivo: 'escala.cjs', papel: 'a Minha escala' },
  { nome: 'folga', arquivo: 'folga.cjs', papel: 'o Designer de folga' },
];

module.exports = { PARTES };
