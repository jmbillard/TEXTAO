/* O cartão do plantão da arte no Teams (#389): o PROMeiro manda ao canal o card oficial do plantão (o que antes ia à
   mão), na véspera, pelo endereço do cartão do plantão da Configuração › Teams (#388). Sem endereço, nada é mandado.
   O corpo é o mesmo do cartão da pauta ({ card: o Adaptive Card em texto }), para o fluxo do Power Automate ser igual.
   - O plantão: o de um fim de semana (o sábado e o domingo, pela chave do sábado) ou o de um feriado (o dia de semana
     com o supervisor do feriado, #384). Nele, o supervisor e, a cada dia, quem trabalha (a regra do plantão,
     `ehDiaDePlantao`: no fim de semana, quem trabalha; no feriado, quem está de plantão) com o horário.
   - Confirmado: o plantão só vai ao Teams confirmado (pela API da escala, #385, ou pelo "Confirmar plantão" da tela).
     Até lá ele é rascunho: na hora, o card não sai e o Sistema avisa (a Configuração › Sistema e o Histórico).
   - A hora: na véspera, às 14h (a hora muda na Configuração › Teams). O agendador é o do cartão da pauta: o servidor
     confere de minuto em minuto (`horariosVencidos`, a mesma janela de meia hora) e anota cada envio antes de sair; o
     Teams que recusa é tentado de novo, até 3 vezes, enquanto a hora está na janela.
   - "Plantão atualizado": se o plantão muda depois de o card sair (e antes de acabar), sai o card com o que mudou. Ele
     espera a escala parar de mudar por alguns minutos, para uma sequência de ajustes sair num card só.
   - A confirmação atrasada (#396): o plantão confirmado depois da janela da véspera sai na hora em que confirmam,
     desde que antes de o plantão começar (o primeiro dia, no relógio de São Paulo).
   - O plantão emendado (#396): dias de plantão seguidos (um feriado colado no fim de semana) vão num card só, na
     véspera do primeiro dia, com a supervisão de cada parte quando ela muda; ele sai com todas as partes confirmadas.
   - teams_plantao_envios, no SQLite: cada envio (ou falha, ou a falta de confirmação), com o retrato do plantão como
     foi. Cada um também vai ao Histórico da Configuração, em nome do Sistema. */
import { randomUUID } from 'node:crypto';
import { horariosVencidos, horaNoPadrao, relogioDeSaoPaulo } from '../src/modelo/horariosDoCartao.ts';
import { turnoDaArteNoDia } from '../src/modelo/escalaDaArte.ts';
import { diaDaArte } from '../src/modelo/minhaEscala.ts';
import { chaveDaSupervisao, plantaoQueComecaEm, supervisaoNoDia } from '../src/modelo/supervisaoDoPlantao.ts';
import { motivoDoErro } from './webhooks-do-teams.mjs';

/** A hora de fábrica do card: 14h da véspera. */
export const HORA_DE_FABRICA = '14:00';
/** Quem anota no Histórico os envios do card. */
export const QUEM_ENVIA = 'Sistema';
const JANELA_EM_MINUTOS = 30;
const TENTATIVAS = 3;
/** Quanto tempo a escala fica sem mudar antes do "Plantão atualizado" sair. */
export const CALMA_DA_CORRECAO_MS = 2 * 60_000;
const TODO_DIA = [0, 1, 2, 3, 4, 5, 6];
const SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

const somarDias = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaDaSemana = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const diaCurto = (d) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;
/** "Sábado 5/12". */
const nomeDoDia = (dia) => `${SEMANA[diaDaSemana(dia)]} ${diaCurto(dia)}`;

export { plantaoQueComecaEm };
/** A chave do plantão de um dia (o sábado do fim de semana, ou o próprio feriado). */
export const chaveDoPlantao = (dia) => chaveDaSupervisao(dia);

/** "5 e 6/12" (o fim de semana; na virada do mês, "31/10 e 1/11"); "25/12" (o feriado); "24 a 27/12" (o plantão
    emendado, #396, de mais de dois dias). */
export function quandoDoPlantao({ dias }) {
  if (dias.length < 2) return diaCurto(dias[0]);
  const [a, b] = [dias[0], dias.at(-1)];
  const seguidos = somarDias(a, 1) === b;
  return `${a.slice(5, 7) === b.slice(5, 7) ? Number(a.slice(8, 10)) : diaCurto(a)} ${seguidos ? 'e' : 'a'} ${diaCurto(b)}`;
}

/**
 * O plantão emendado que começa no dia (#396): o plantão que começa ali e os que vêm colados depois dele (um feriado
 * colado no fim de semana, ou dois feriados seguidos), num só. null: nenhum começa ali, ou o dia de antes já é de um
 * plantão (este vai junto com aquele).
 * @param plantaoDe (dia) => o plantão que começa no dia ({ chave, dias, ... }) ou null
 * @returns { chave (a do primeiro), dias (todos), partes (os plantões, na ordem) } ou null
 */
export function plantaoEmendado(dia, plantaoDe) {
  const primeiro = plantaoDe(dia);
  if (!primeiro) return null;
  const antes = somarDias(dia, -1);
  if (plantaoDe(chaveDoPlantao(antes))?.dias.includes(antes)) return null;
  const partes = [primeiro];
  for (let p = plantaoDe(somarDias(primeiro.dias.at(-1), 1)); p && partes.length < 10; p = plantaoDe(somarDias(p.dias.at(-1), 1))) partes.push(p);
  return { chave: primeiro.chave, dias: partes.flatMap((p) => p.dias), partes };
}

/**
 * O retrato do plantão emendado (#396): os dias de todas as partes e a supervisão. Quando a mesma pessoa supervisiona
 * todas, ela vai no `supervisor` (como no plantão de uma parte só); quando muda, `supervisor` é null e `supervisores`
 * diz quem supervisiona cada parte, pelo quando.
 * @param partes [{ plantao: { chave, dias }, retrato }], na ordem
 */
export function juntarRetratos(partes) {
  if (partes.length === 1) return partes[0].retrato;
  const dias = partes.flatMap((p) => p.retrato.dias);
  const emails = new Set(partes.map((p) => p.retrato.supervisor?.email ?? null));
  if (emails.size === 1) return { supervisor: partes[0].retrato.supervisor, dias };
  return { supervisor: null, supervisores: partes.map((p) => ({ quando: quandoDoPlantao(p.plantao), supervisor: p.retrato.supervisor })), dias };
}

/** A supervisão escrita: "Sueli Visora"; no emendado com supervisões diferentes, "Ana Lima (25/12) · Bia Souza (26 e
    27/12)"; ninguém, null. */
function supervisaoEscrita(r) {
  if (r.supervisores) return r.supervisores.map((s) => `${s.supervisor?.nome ?? 'ninguém'} (${s.quando})`).join(' · ');
  return r.supervisor?.nome ?? null;
}
/** A supervisão comparável (os e-mails, por parte). */
const supervisaoComparavel = (r) => (r.supervisores ? r.supervisores.map((s) => [s.quando, s.supervisor?.email ?? null]) : (r.supervisor?.email ?? null));

const hora = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
};
/** "De 8h às 17h" (o começo e o fim "HH:MM"); sem eles (quem não bate ponto), ''. */
export const horarioDoPlantao = (inicio, fim) => (inicio && fim ? `De ${hora(inicio)} às ${hora(fim)}` : '');
/** A linha da pessoa no card: "De 8h às 17h – Nome" (sem horário, só o nome). */
const linhaDaPessoa = (p) => (p.horario ? `${p.horario} – ${p.nome}` : p.nome);

/**
 * O retrato do plantão: o supervisor e, a cada dia, quem está no plantão (pela regra do plantão da escala), pelo
 * horário e pelo nome.
 * @param o.plantao { chave, dias }; o.pessoas as da arte [{ email, nome }]; o.escala a escala da arte do período (com o
 *   semPonto e os turnos de plantão); o.turnos os turnos da arte; o.supervisao { rodizio, trocas }
 */
export function retratoDoPlantao({ plantao, pessoas, escala, turnos, supervisao }) {
  const nome = (email) => pessoas.find((p) => p.email === email)?.nome ?? email;
  const s = supervisaoNoDia(plantao.chave, supervisao);
  return {
    supervisor: s ? { email: s.email, nome: nome(s.email) } : null,
    dias: plantao.dias.map((dia) => ({
      dia,
      pessoas: pessoas
        .flatMap((p) => {
          const n = turnoDaArteNoDia(p.email, dia, escala, turnos);
          // #394: quem supervisiona num dia de folga trabalha nele, mas vai no cabeçalho, não entre quem está no plantão
          const d = diaDaArte(n, dia);
          return d.estado === 'trabalha' && d.plantao && !(n.trabalhou && n.motivo === 'supervisao') ? [{ email: p.email, nome: p.nome, horario: horarioDoPlantao(d.inicio, d.fim), inicio: d.inicio ?? '99:99' }] : [];
        })
        .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.nome.localeCompare(b.nome, 'pt-BR'))
        .map(({ inicio: _i, ...p }) => p),
    })),
  };
}

/** O retrato sem os nomes (o que conta como mudança: quem, o horário e o supervisor; trocar o nome não é mudança). */
export const retratoComparavel = (r) => JSON.stringify({ s: supervisaoComparavel(r), d: r.dias.map((d) => [d.dia, d.pessoas.map((p) => [p.email, p.horario])]) });

/** O que mudou de um retrato para outro, em linhas legíveis: o supervisor e, a cada dia, o horário trocado, quem saiu
    e quem entrou. */
export function oQueMudouNoPlantao(antes, depois) {
  const linhas = [];
  if (JSON.stringify(supervisaoComparavel(antes)) !== JSON.stringify(supervisaoComparavel(depois))) linhas.push(`Supervisão: ${supervisaoEscrita(antes) ?? 'ninguém'} → ${supervisaoEscrita(depois) ?? 'ninguém'}`);
  for (const d of depois.dias) {
    const a = antes.dias.find((x) => x.dia === d.dia)?.pessoas ?? [];
    const dia = nomeDoDia(d.dia);
    for (const p of d.pessoas) {
      const x = a.find((y) => y.email === p.email);
      if (x && x.horario !== p.horario) linhas.push(`${dia}: ${p.nome}, ${x.horario || 'sem horário'} → ${p.horario || 'sem horário'}`);
    }
    for (const x of a) if (!d.pessoas.some((p) => p.email === x.email)) linhas.push(`− ${dia}: ${linhaDaPessoa(x)}`);
    for (const p of d.pessoas) if (!a.some((x) => x.email === p.email)) linhas.push(`+ ${dia}: ${linhaDaPessoa(p)}`);
  }
  return linhas;
}

const texto = (text, extra = {}) => ({ type: 'TextBlock', text, wrap: true, ...extra });

/**
 * O Adaptive Card do plantão, no estilo do cartão da pauta: o cabeçalho (o título "Plantão" com o quando, e o
 * supervisor), o que mudou (só no "Plantão atualizado"), cada dia com "De 8h às 17h – Nome" e o botão "Abrir a Minha
 * escala" (Action.OpenUrl).
 * @param retrato o do plantão; o.plantao { chave, dias }; o.mudancas as linhas do que mudou; o.link ('' sem)
 */
export function cartaoDoPlantao(retrato, { plantao, mudancas = null, link = '' }) {
  const atualizado = Array.isArray(mudancas);
  return {
    type: 'AdaptiveCard',
    $schema: 'https://adaptivecards.io/schemas/adaptive-card.json',
    version: '1.3',
    body: [
      {
        type: 'ColumnSet',
        style: 'emphasis',
        columns: [
          { type: 'Column', width: '50px', items: [texto('🗓️', { horizontalAlignment: 'Center', style: 'heading', size: 'ExtraLarge' })] },
          {
            type: 'Column',
            width: 'stretch',
            items: [
              texto(`${atualizado ? 'PLANTÃO ATUALIZADO' : 'PLANTÃO'} - ${quandoDoPlantao(plantao).toUpperCase()}`, { style: 'heading', size: 'Large', color: atualizado ? 'Attention' : 'Accent' }),
              texto(supervisaoEscrita(retrato) ? `Supervisão: ${supervisaoEscrita(retrato)}` : 'sem supervisão', { spacing: 'None', size: 'Small', weight: 'Bolder' }),
            ],
          },
        ],
      },
      ...(atualizado && mudancas.length
        ? [{ type: 'Container', id: 'oQueMudou', spacing: 'Medium', items: [texto('O que mudou', { weight: 'Bolder', size: 'Small' }), ...mudancas.map((m) => texto(m, { size: 'Small', spacing: 'None' }))] }]
        : []),
      ...retrato.dias.map((d) => ({
        type: 'Container',
        style: 'emphasis',
        separator: true,
        spacing: 'Medium',
        items: [
          texto(nomeDoDia(d.dia).toUpperCase(), { weight: 'Bolder', size: 'Small', color: 'Accent' }),
          d.pessoas.length ? texto(d.pessoas.map(linhaDaPessoa).join('\n'), { size: 'Small', spacing: 'Small' }) : texto('ninguém no plantão', { size: 'Small', spacing: 'Small', isSubtle: true }),
        ],
      })),
    ],
    // o link para a Sua semana (o Hoje com ela aberta) num botão do card (sem o endereço do PROMeiro, sem o botão)
    ...(link ? { actions: [{ type: 'Action.OpenUrl', title: 'Abrir a sua semana', url: link }] } : {}),
  };
}

const ehHora = (h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h);

/**
 * @param db o SQLite do PROMeiro (as tabelas teams_plantao_envios e teams_plantao_hora são criadas aqui)
 * @param endereco () => o endereço do cartão do plantão (Configuração › Teams, #388); '' sem
 * @param plantao (dia) => o plantão que começa no dia (pela chave): { chave, dias, retrato, confirmado } ou null
 * @param anotar (linhas) => vai ao Histórico da Configuração (em nome do Sistema)
 * @param link () => o endereço da Sua semana no PROMeiro ('' sem)
 * @param enviar (url, init) o fetch do Teams (os testes trocam pelo falso); relogio () => o instante de agora
 * @returns conferir() manda o que chegou na hora e as correções (nunca lança); emDia() espera os envios em curso;
 *   hora() e mudarHora(hora, { por }); secao() o que a Configuração mostra (a hora, o último envio e o aviso)
 */
export function criarCartaoDoPlantao({ db, endereco: doCartao = () => '', plantao, anotar = () => {}, link = () => '', enviar = fetch, relogio = () => new Date() }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS teams_plantao_envios (
      id TEXT PRIMARY KEY,
      chave TEXT UNIQUE,
      plantao TEXT NOT NULL,
      ate TEXT NOT NULL,
      tipo TEXT NOT NULL,
      estado TEXT NOT NULL,
      tentativas INTEGER NOT NULL DEFAULT 1,
      em TEXT NOT NULL,
      retrato TEXT NOT NULL,
      erro TEXT
    );
    CREATE INDEX IF NOT EXISTS teams_plantao_envios_plantao ON teams_plantao_envios (plantao, em);
    CREATE TABLE IF NOT EXISTS teams_plantao_hora (id INTEGER PRIMARY KEY CHECK (id = 1), hora TEXT NOT NULL, por TEXT, em TEXT NOT NULL);
  `);
  const q = {
    pelaChave: db.prepare('SELECT id, estado, tentativas FROM teams_plantao_envios WHERE chave = ?'),
    anotar: db.prepare('INSERT INTO teams_plantao_envios (id, chave, plantao, ate, tipo, estado, em, retrato) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    deNovo: db.prepare("UPDATE teams_plantao_envios SET estado = 'enviando', tentativas = tentativas + 1, em = ?, retrato = ?, erro = NULL WHERE id = ?"),
    // o que estava sem confirmação e foi confirmado ainda na janela: sai agora (não conta como tentativa)
    confirmado: db.prepare("UPDATE teams_plantao_envios SET estado = 'enviando', em = ?, retrato = ? WHERE id = ?"),
    fim: db.prepare('UPDATE teams_plantao_envios SET estado = ?, erro = ? WHERE id = ?'),
    // #396: os cards da véspera que não saíram por falta de confirmação, de plantões que ainda não começaram
    semConfirmacao: db.prepare("SELECT id, plantao FROM teams_plantao_envios WHERE tipo = 'plantao' AND estado = 'sem-confirmacao' AND plantao > ? ORDER BY plantao"),
    // os plantões que já foram ao Teams e ainda não acabaram
    enviados: db.prepare("SELECT DISTINCT plantao FROM teams_plantao_envios WHERE estado = 'enviado' AND ate >= ?"),
    ultimoEnviado: db.prepare("SELECT retrato FROM teams_plantao_envios WHERE plantao = ? AND estado = 'enviado' ORDER BY em DESC, rowid DESC LIMIT 1"),
    ultimoDoPlantao: db.prepare('SELECT id, tipo, estado, tentativas, retrato FROM teams_plantao_envios WHERE plantao = ? ORDER BY em DESC, rowid DESC LIMIT 1'),
    ultimo: db.prepare('SELECT plantao, ate, tipo, estado, em, erro, retrato FROM teams_plantao_envios ORDER BY em DESC, rowid DESC LIMIT 1'),
    hora: db.prepare('SELECT hora, por, em FROM teams_plantao_hora WHERE id = 1'),
    gravarHora: db.prepare('INSERT INTO teams_plantao_hora (id, hora, por, em) VALUES (1, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET hora = excluded.hora, por = excluded.por, em = excluded.em'),
  };
  let fila = Promise.resolve();
  const emFila = (f) => (fila = fila.then(f).catch((e) => console.warn(`[teams] ${e instanceof Error ? e.message : e}`)));
  /** A correção esperando a calma: o retrato novo de cada plantão e desde quando ele está assim. */
  const esperando = new Map();

  const endereco = () => String(doCartao() ?? '').trim();
  /** #396: o plantão emendado que começa no dia, com o retrato juntado; confirmado só com todas as partes confirmadas. */
  const emendado = (dia) => {
    const e = plantaoEmendado(dia, plantao);
    if (!e) return null;
    return { chave: e.chave, dias: e.dias, retrato: juntarRetratos(e.partes.map((p) => ({ plantao: p, retrato: p.retrato }))), confirmado: e.partes.every((p) => p.confirmado) };
  };
  const horaDoCard = () => q.hora.get()?.hora ?? HORA_DE_FABRICA;
  const doPlantao = (p) => `plantão de ${quandoDoPlantao(p)}`;
  const historico = (depois) => anotar([{ oque: 'Teams: Cartão do plantão', antes: '—', depois }]);

  async function mandar(id, cartao, oQue) {
    let erro = null;
    const para = endereco();
    try {
      const r = await enviar(para, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ card: JSON.stringify(cartao) }) });
      if (!r.ok) erro = `o Teams respondeu ${r.status}`;
    } catch (e) {
      // o erro nunca leva o endereço (#388)
      erro = motivoDoErro(e, para);
    }
    q.fim.run(erro ? 'falhou' : 'enviado', erro, id);
    historico(erro ? `${oQue}: não foi ao Teams (${erro})` : `${oQue}: enviado`);
    if (erro) console.warn(`[teams] não mandei o ${oQue}: ${erro}`);
    else console.log(`[teams] mandei o ${oQue}`);
  }

  /** O card da véspera: na hora (dentro da janela), o plantão que começa amanhã, uma vez (pela chave do plantão). */
  async function vespera(agora) {
    for (const v of horariosVencidos([{ hora: horaDoCard(), dias: TODO_DIA, pauta: 'amanha' }], agora, JANELA_EM_MINUTOS)) {
      const p = emendado(v.pautaDe);
      if (!p) continue;
      const chave = `${p.chave} véspera`;
      const ja = q.pelaChave.get(chave);
      if (ja && (ja.estado === 'enviado' || ja.estado === 'enviando' || (ja.estado === 'falhou' && ja.tentativas >= TENTATIVAS))) continue;
      const em = agora.toISOString();
      if (!p.confirmado) {
        // rascunho na hora: o card não sai e o Sistema avisa, uma vez (se confirmar ainda na janela, o card sai)
        if (!ja) {
          q.anotar.run(randomUUID(), chave, p.chave, p.dias.at(-1), 'plantao', 'sem-confirmacao', em, JSON.stringify(p.retrato));
          historico(`${doPlantao(p)}: não saiu, falta confirmar o plantão`);
          console.warn(`[teams] o card do ${doPlantao(p)} não saiu: falta confirmar o plantão`);
        }
        continue;
      }
      let id = ja?.id;
      if (id && ja.estado === 'falhou') q.deNovo.run(em, JSON.stringify(p.retrato), id);
      else if (id) q.confirmado.run(em, JSON.stringify(p.retrato), id);
      else q.anotar.run((id = randomUUID()), chave, p.chave, p.dias.at(-1), 'plantao', 'enviando', em, JSON.stringify(p.retrato));
      esperando.delete(p.chave);
      await mandar(id, cartaoDoPlantao(p.retrato, { plantao: p, link: link() }), doPlantao(p));
    }
    // #396: o que ficou sem confirmação na hora e foi confirmado depois da janela sai agora, se o plantão ainda não
    // começou (o primeiro dia é depois de hoje, em São Paulo)
    const { dia: hoje } = relogioDeSaoPaulo(agora);
    for (const ja of q.semConfirmacao.all(hoje)) {
      const p = emendado(ja.plantao);
      if (!p?.confirmado) continue;
      q.confirmado.run(agora.toISOString(), JSON.stringify(p.retrato), ja.id);
      esperando.delete(p.chave);
      await mandar(ja.id, cartaoDoPlantao(p.retrato, { plantao: p, link: link() }), doPlantao(p));
    }
  }

  /** O "Plantão atualizado": o plantão que já foi e mudou desde o último card (e a escala parou de mudar). */
  async function correcoes(agora) {
    const { dia: hoje } = relogioDeSaoPaulo(agora);
    for (const { plantao: chave } of q.enviados.all(hoje)) {
      const p = emendado(chave);
      if (!p) continue;
      const antes = JSON.parse(q.ultimoEnviado.get(chave).retrato);
      const agoraComo = retratoComparavel(p.retrato);
      if (retratoComparavel(antes) === agoraComo) {
        esperando.delete(chave);
        continue;
      }
      const e = esperando.get(chave);
      if (!e || e.como !== agoraComo) {
        esperando.set(chave, { como: agoraComo, desde: agora.getTime() });
        continue;
      }
      if (agora.getTime() - e.desde < CALMA_DA_CORRECAO_MS) continue;
      const ultimo = q.ultimoDoPlantao.get(chave);
      const em = agora.toISOString();
      let id;
      if (ultimo.tipo === 'atualizado' && ultimo.estado === 'falhou' && retratoComparavel(JSON.parse(ultimo.retrato)) === agoraComo) {
        if (ultimo.tentativas >= TENTATIVAS) continue;
        q.deNovo.run(em, JSON.stringify(p.retrato), (id = ultimo.id));
      } else q.anotar.run((id = randomUUID()), null, chave, p.dias.at(-1), 'atualizado', 'enviando', em, JSON.stringify(p.retrato));
      await mandar(id, cartaoDoPlantao(p.retrato, { plantao: p, mudancas: oQueMudouNoPlantao(antes, p.retrato), link: link() }), `plantão atualizado de ${quandoDoPlantao(p)}`);
    }
  }

  return {
    conferir: () =>
      emFila(async () => {
        if (!endereco()) return;
        const agora = relogio();
        await vespera(agora);
        await correcoes(agora);
      }),
    emDia: () => fila,
    hora: horaDoCard,
    /** Grava a hora do card ("HH:MM", em São Paulo, na véspera). Lança com { status: 400 } a que não é hora. Diz se mudou. */
    mudarHora(nova, { por = '' } = {}) {
      const h = horaNoPadrao(String(nova ?? ''));
      if (!ehHora(h)) throw Object.assign(new Error(`"${String(nova ?? '').slice(0, 10)}" não é uma hora.`), { status: 400 });
      if (h === horaDoCard()) return false;
      q.gravarHora.run(h, por, relogio().toISOString());
      return true;
    },
    /** A hora, o último envio e o aviso do Sistema: o plantão que ainda não acabou e cujo card não saiu (falta
        confirmar, ou o Teams recusou). */
    secao() {
      const u = q.ultimo.get();
      const { dia: hoje } = relogioDeSaoPaulo(relogio());
      const p = u ? { chave: u.plantao, dias: [u.plantao, u.ate] } : null;
      const quando = p ? (p.dias[0] === p.dias[1] ? diaCurto(p.dias[0]) : quandoDoPlantao(p)) : '';
      const aviso =
        u && u.ate >= hoje && (u.estado === 'sem-confirmacao' || u.estado === 'falhou')
          ? u.estado === 'sem-confirmacao'
            ? `o card do plantão de ${quando} não saiu: falta confirmar o plantão`
            : `o card do plantão de ${quando} não foi ao Teams (${u.erro})`
          : null;
      return {
        hora: horaDoCard(),
        ultimo: u ? { plantao: u.plantao, quando, tipo: u.tipo, estado: u.estado, em: u.em, ...(u.erro ? { erro: u.erro } : {}) } : null,
        aviso,
      };
    },
  };
}

