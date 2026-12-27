// O dia dos e2e: o do calendário em São Paulo. A Pauta vira o dia às 6h (`diaDaPautaAgora`): da meia-noite às 6h, a Pauta
// e o Montar sem dia abrem na véspera, e o que os e2e semeiam é pelo calendário. O navegador que espera o dia do
// calendário vai para o meio-dia dele antes de abrir a página.
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
/** Põe o relógio do navegador (a página ou o contexto) ao meio-dia de hoje. */
const aoMeioDia = (tela) => tela.clock.setSystemTime(new Date(`${hoje}T12:00:00-03:00`));
module.exports = { hoje, aoMeioDia };
