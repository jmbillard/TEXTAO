// A massa grande de dados das medidas: tamanhos redondos, nomes inventados e semente fixa.
const DIA = 86_400_000;
export const TAMANHOS = {
  atracoes: 200, KEY_atracoes: 240, filmes: 3000, exibicoes: 600, ARTE_producao: 8000, arquivadas: 7600, naoEntregues: 20,
  EDICAO_producao: 16000, ARTES_acervo: 24000, prioridade: 7000, mensagens: 7500, projetos: 130,
  designers: 30, redatores: 40, editores: 40, KEY_editores: 70, KEY_redatores: 40, KEY_designers: 25,
  // o que só existe no SQLite do PROMeiro
  roteirosEnviados: 700, roteirosNaFila: 25, eventosPorProducaoRecente: 8,
};
const T = TAMANHOS;

/** `entregues`: quantas Produções a mais, das antigas, passam para a última semana e entram na coluna Entregue. */
export function gerar({ semente = 20261224, agora = Date.now(), entregues = 0 } = {}) {
  let s = semente >>> 0;
  const r = () => ((s = (s + 0x6d2b79f5) | 0), (() => { let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; })());
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const um = (l) => l[Math.floor(r() * l.length)];
  const sorteio = (pares) => { let x = r() * pares.reduce((t, p) => t + p[1], 0); for (const [v, p] of pares) if ((x -= p) < 0) return v; return pares[0][0]; };
  const semAcento = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
  const dataSP = (ms) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  const sp = (dia, h) => new Date(`${dia}T${h}:00-03:00`).toISOString();
  const hoje = dataSP(agora);
  const diaMais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DIA).toISOString().slice(0, 10);

  const PRE = ['Show', 'Festa', 'Cozinha', 'Novela', 'Jogo', 'Rota', 'Janela', 'Manhã', 'Noite', 'Clube', 'Quintal', 'Estação', 'Mundo', 'Terra', 'Ponte', 'Vila', 'Farol', 'Circo', 'Mesa', 'Trilha'];
  const POS = ['Clara', 'da Praça', 'de Vó', 'Sinfonia', 'do Bairro', 'Azul', 'dos Ventos', 'Fictício', 'em Cena', 'Aberta', 'do Riso', 'Animado', 'da Serra', 'Inventada', 'do Mar', 'Sem Fim'];
  const NOMES = ['Ana', 'Beto', 'Caio', 'Dora', 'Enzo', 'Flora', 'Gil', 'Hebe', 'Ivo', 'Joana', 'Kelvin', 'Lara', 'Mauro', 'Nina', 'Otto', 'Paula', 'Quirino', 'Rosa', 'Saulo', 'Tânia', 'Ulisses', 'Vera', 'Wagner', 'Yara', 'Zeca'];
  const SOBRE = ['Moura', 'Furtado', 'Lima', 'Prado', 'Teles', 'Campos', 'Nunes', 'Rocha', 'Vidal', 'Serra', 'Pires', 'Falcão', 'Brito'];
  const ARTES = ['HOJE', 'AMANHÃ', 'DOMINGO', 'SÁBADO', 'LOGO', 'VINHETA', 'ESTREIA', 'ÚLTIMO CAPÍTULO', 'ELENCO', 'NOVO HORÁRIO', 'AO VIVO', 'DEPOIS DO JORNAL', 'NESTA SEXTA', 'SEGUNDA', 'PLACAR', 'MAPA ANIMADO', 'NOME DO CONVIDADO', 'CARTELA FINAL', 'QR CODE', 'LETTERING DE ABERTURA'];
  const PAL = 'a cidade acorda cedo e ninguém sabe quem apagou a luz da praça quando o circo chegou com a música que todos lembram agora é tarde para voltar mas a festa continua hoje depois da novela não perca o encontro que vai mudar tudo nesta semana'.split(' ');
  const frase = (n) => { let t = ''; while (t.length < n) t += (t ? ' ' : '') + um(PAL); return t.slice(0, n); };

  const pessoa = (i) => `${NOMES[i % NOMES.length]} ${SOBRE[(i * 7 + Math.floor(i / NOMES.length)) % SOBRE.length]}`;
  const email = (n) => `${semAcento(n).toLowerCase().replace(/ /g, '.')}@exemplo.com`;
  const pessoas = (pref, de, n, campo, a) => Array.from({ length: n }, (_, i) => { const nome = pessoa(de + i); return { id: `rec${pref}${String(i).padStart(4, '0')}`, fields: { [campo]: nome, email: email(nome), ...a(i) } }; });
  const designers = pessoas('Des', 0, T.designers, 'designer', (i) => ({ designer_ID: `membro${i}`, status: i < 20 ? 'ativo' : 'inativo' }));
  const redatores = pessoas('Red', 30, T.redatores, 'redator', (i) => ({ redator_ID: `opRed${i}`, customField_ID: 'campoRed' }));
  const editores = pessoas('Edi', 70, T.editores, 'editor', (i) => ({ editor_ID: `opEdi${i}`, customField_ID: 'campoEdi' }));
  // as pessoas com que o medidor entra, sempre nos primeiros lugares
  Object.assign(designers[0].fields, { designer: 'Lia Moraes', email: 'lia.moraes@exemplo.com', designer_ID: 'membroLia' });
  Object.assign(redatores[0].fields, { redator: 'Rita Sousa', email: 'rita.sousa@exemplo.com' });
  Object.assign(editores[0].fields, { editor: 'Bruno Teixeira', email: 'bruno.teixeira@exemplo.com' });
  const link = (l, campo) => ({ id: l.id, title: l.fields[campo] });

  const usadas = new Set();
  const atracoes = Array.from({ length: T.atracoes }, (_, i) => {
    let nome; do nome = `${um(PRE)} ${um(POS)}${r() < 0.15 ? ` ${int(2, 9)}` : ''}`; while (usadas.has(nome)); usadas.add(nome);
    const P = semAcento(nome); const cat = um(['Variedades', 'Novela', 'Esporte', 'Jornalismo', 'Série', 'Humor']);
    const pasta = (raiz) => `\\\\arte-ficticia\\PROMO\\${raiz}\\${semAcento(cat)}\\${P}\\${P} 2026`;
    return { id: `recAtr${String(i).padStart(4, '0')}`, fields: { atracao: nome, categoria: cat, acervo: i < 3 ? 'do filme' : 'próprio', projeto_win: pasta('PROJETOS'), output_win: pasta('OUTPUT\\PUBLICO'), projeto: pasta('PROJETOS'), output: pasta('OUTPUT\\PUBLICO'), pattern: null } };
  });
  Object.assign(atracoes[0].fields, { atracao: 'Sessão da Tarde' }); Object.assign(atracoes[1].fields, { atracao: 'Tela Fictícia' }); Object.assign(atracoes[2].fields, { atracao: 'Cinema de Mentira' });
  const KEY_atracoes = Array.from({ length: T.KEY_atracoes }, (_, i) => { const a = atracoes[i % T.atracoes]; const key = semAcento(a.fields.atracao) + (i >= T.atracoes ? ' ESPECIAL' : ''); return { id: `recKat${i}`, fields: { key, atracoes: [link(a, 'atracao')] } }; });
  for (const k of KEY_atracoes) { const a = atracoes.find((x) => x.id === k.fields.atracoes[0].id); (a.fields.pattern ??= []).push({ id: k.id, title: k.fields.key }); }
  const chaves = (pref, n, donos, campo) => Array.from({ length: n }, (_, i) => { const d = donos[i % donos.length]; const p = semAcento(d.fields[campo]).split(' '); return { id: `rec${pref}${i}`, fields: { key: i < donos.length ? p.join(' ') : `${p[0]} ${p[1][0]}${i}`, [campo]: link(d, campo) } }; });

  const F1 = ['A Volta', 'O Segredo', 'Uma Noite', 'O Último Trem', 'A Casa', 'Corrida', 'O Reino', 'Duas Vidas', 'Fuga', 'O Verão', 'Missão', 'A Ilha', 'Zona', 'Bravos', 'Herança', 'Luzes', 'Kosmos', 'Janela', 'Névoa', 'Tempestade'];
  const F2 = ['de Papel', 'dos Esquecidos', 'em Alto-Mar', 'do Inverno', 'sem Retorno', 'dos Gigantes', 'na Montanha', 'do Silêncio', 'de Vidro', 'Perdida', 'ao Amanhecer', 'dos Três Irmãos', 'no Deserto'];
  const filmes = Array.from({ length: T.filmes }, (_, i) => {
    const titulo = `${um(F1)} ${um(F2)}${i % 3 ? ` ${int(2, 99)}` : ''}${r() < 0.1 ? ' - O Capítulo Que Ninguém Contou' : ''}`; const ano = int(1975, 2026);
    const L = semAcento(titulo)[0]; const pasta = `${semAcento(titulo).replace(/[^A-Z0-9]+/g, ' ').trim()}`;
    const win = (x) => `\\\\arte-ficticia\\PROMO\\${x}\\FILMES\\TITULOS\\_${L}_\\${pasta}`;
    const mac = (x) => `/Volumes/PROMO/${x}/FILMES/TITULOS/_${L}_/${pasta}`;
    return { id: `recFil${String(i).padStart(5, '0')}`, fields: { titulo, ano_de_producao: ano, cadastrado_em: new Date(agora - r() * 460 * DIA).toISOString(), nome_da_pasta: pasta, projeto_win: win('PROJETOS'), projeto_mac: mac('PROJETOS'), output_win: win('OUTPUT'), output_mac: mac('OUTPUT'),
      poster: r() < 0.15 ? [{ name: 'poster.png', token: `tokPoster${i}`, mimetype: 'image/png', size: 60000, presignedUrl: `http://teable-falso/api/attachments/read/poster${i}` }] : null } };
  });

  /* ---------- a produção da arte ---------- */
  const prazos = [[7, 100 + entregues], [30, 500], [90, 1100], [365, 4600 - entregues], [470, 1700]];
  const idades = []; { let de = 0; for (const [ate, n] of prazos) { for (let i = 0; i < n; i++) idades.push(de + r() * (ate - de)); de = ate; } }
  idades.sort((a, b) => a - b);
  const nArtes = () => sorteio([[0, 30], [1, 11], [2, 11], [3, 11], [4, 9], [5, 6], [6, 7], [7, 3], [8, 3], [9, 2], [10, 1], [11, 1], [int(12, 18), 2]]);
  const nomeDeArte = () => (r() < 0.75 ? um(ARTES) : frase(int(15, 40)).toUpperCase());
  const dosAtivos = designers.slice(0, 20);
  const ARTE_producao = idades.map((idade, i) => {
    const a = i % 11 === 10 ? null : um(atracoes); const doFilme = a && atracoes.indexOf(a) < 3 ? um(filmes) : null;
    const entrada = agora - idade * DIA; const exibe = dataSP(entrada + int(1, 4) * DIA);
    const praca = sorteio([['G5', 90], ['SP', 6], ['RJ', 4]]);
    const nome = doFilme ? doFilme.fields.titulo : a ? a.fields.atracao : `Institucional ${um(POS)}`;
    const claquete = `${nome} ${ddmm(exibe)}${r() < 0.2 ? ` (${um(['H', 'AH', 'p', 'DIA'])})` : ''}${praca === 'G5' ? '' : ` ${praca}`}`;
    const naoEntregue = i % 7 === 3 && i < T.naoEntregues * 7; const arquivado = i >= T.ARTE_producao - T.arquivadas + 31 + entregues || (i < 300 && i % 10 === 9) || i === 305;
    const comDesigner = !naoEntregue ? r() < 0.6 : i % 2 === 0; const d = comDesigner ? [um(dosAtivos), ...(r() < 0.05 ? [um(dosAtivos)] : [])] : [];
    // a Lia (a designer das medidas) com demandas dela
    if (naoEntregue && i % 4 === 0) d[0] = designers[0];
    const artes = Array.from({ length: nArtes() }, nomeDeArte);
    return { id: `recArt${String(i).padStart(5, '0')}`, lastModifiedTime: new Date(Math.min(agora, entrada + DIA)).toISOString(), fields: {
      card_ID: `c0ffee${String(i + 1).padStart(18, '0')}`, claquete, key: semAcento(claquete), praca, artes: artes.join(' | '), artes_quantidade: artes.length, artes_existentes: null, texto: frase(int(300, 1700)), doc: `https://exemplo.com/ficticio/${'d'.repeat(90)}`,
      status: naoEntregue ? (comDesigner ? '["PRODUZINDO"]' : '[]') : '["FINALIZADO"]', entregue: !naoEntregue, arquivado, designer: d.map((x) => link(x, 'designer')), designers: d.map((x) => x.fields.designer).join(', ') || null,
      data_entrada: new Date(entrada).toISOString(), data_entrega: naoEntregue ? null : new Date(Math.min(agora, entrada + int(1, 30) * 3_600_000)).toISOString(), data_inicio: new Date(entrada).toISOString(),
      redator: link(um(redatores), 'redator'), editor: r() < 0.6 ? link(um(editores), 'editor') : null, atracao: a ? [link(a, 'atracao')] : null, filme: doFilme ? { id: doFilme.id, title: doFilme.fields.titulo } : null, prioridade: r() < 0.06 ? 'ALTA' : null, complexidade: int(1, 3), urgencia: 1, uso_IA: 0, workflow: null } };
  });

  /* ---------- a pauta da edição: 20 a 50 linhas no dia útil, poucas no domingo ---------- */
  const porExibicao = new Map(); for (const p of ARTE_producao) { const d = dataSP(Date.parse(p.fields.data_entrada) + DIA); (porExibicao.get(d) ?? porExibicao.set(d, []).get(d)).push(p.fields.claquete); }
  const EDICAO_producao = [];
  const TURNOS = [['06:00', '14:00'], ['09:00', '17:00'], ['14:00', '22:00'], ['16:00', '23:59']];
  for (let n = 3; EDICAO_producao.length < T.EDICAO_producao; n--) {
    const dia = diaMais(hoje, n); const dow = new Date(`${dia}T12:00:00Z`).getUTCDay();
    const linhas = n > 0 ? (dow === 0 ? 6 : 29) : dow === 0 ? int(2, 7) : int(30, 50); const quem = dow === 0 ? 1 : int(10, 20); const desloca = int(0, 24); const daqui = porExibicao.get(dia) ?? [];
    for (let k = 0; k < linhas && EDICAO_producao.length < T.EDICAO_producao; k++) {
      const e = editores[k % quem === 0 ? 0 : (desloca + (k % quem)) % editores.length]; const t = TURNOS[(k % quem) % 4];
      const claquete = r() < 0.2 ? um(['REUNIÃO FICTÍCIA', 'CALHAUS', 'COMUNICAÇÃO', 'OBS: conferir o material']) : daqui[k] ?? `${um(atracoes).fields.atracao} ${ddmm(diaMais(dia, int(0, 3)))}`;
      EDICAO_producao.push({ id: `recPau${String(EDICAO_producao.length).padStart(5, '0')}`, fields: { claquete, key: semAcento(claquete), editor: link(e, 'editor'), data: sp(dia, '00:00'), expediente_inicio: sp(dia, t[0]), expediente_fim: sp(dia, t[1]), anotacao: r() < 0.2 ? '1' : null, alterado_em: new Date(agora - Math.max(0, -n) * DIA - 3_600_000).toISOString() } });
    }
  }

  const exibicoes = Array.from({ length: T.exibicoes }, (_, i) => { const f = um(filmes); const dia = diaMais(hoje, i < 45 ? int(0, 21) : -int(1, 400)); const p = i < 45 ? ARTE_producao[i * 5] : um(ARTE_producao); const a = atracoes[i % 3]; return { id: `recExi${i}`, fields: { exibicao: `${f.fields.titulo} (${f.fields.ano_de_producao}) - ${a.fields.atracao} ${ddmm(dia)}`, data_de_exibicao: sp(dia, '15:00'), card_ID: p.fields.card_ID, link: `https://trello.com/c/${p.fields.card_ID}`, inedito: r() < 0.35 ? '1' : null, output: f.fields.output_win, criado_em: new Date(agora - r() * 400 * DIA).toISOString(), artes: null, artes_existentes: null, filme: { id: f.id, title: f.fields.titulo }, sessao: link(a, 'atracao'), labels: null } }; });
  const ARTES_acervo = Array.from({ length: T.ARTES_acervo }, (_, i) => { const f = r() < 0.55 ? um(filmes) : null; const p = um(ARTE_producao); return { id: `recAce${i}`, lastModifiedTime: new Date(agora - r() * 460 * DIA).toISOString(), fields: { arte: nomeDeArte(), tipo: um(['GC', 'CTL', 'VHT', 'CARTÃO', null]), atracao: link(um(atracoes), 'atracao'), claquete: { id: p.id, title: p.fields.claquete }, filme: f ? { id: f.id, title: f.fields.titulo } : null, caminho: null, complexidade: 1, uso_IA: 0 } }; });
  const prioridade = Array.from({ length: T.prioridade }, (_, i) => { const p = ARTE_producao[Math.min(T.ARTE_producao - 1, i + int(0, 1200))]; return { id: `recPri${i}`, fields: { key: p.fields.key, claquete: p.fields.claquete, data: p.fields.data_entrada } }; });
  const mensagens = Array.from({ length: T.mensagens }, (_, i) => ({ id: `recMen${i}`, fields: { receivedDateTime: new Date(agora - r() * 300 * DIA).toISOString(), from: pessoa(int(0, 111)), jobTitle: 'Editor fictício', groupID: `grupo-ficticio-${int(1, 4)}`, messageID: String(1_700_000_000_000 + i), content: r() < 0.1 ? um(atracoes).fields.output_win : frase(int(10, 160)) } }));
  const projetos = Array.from({ length: T.projetos }, (_, i) => { const p = ARTE_producao[i]; const a = um(atracoes); return { id: `recPro${i}`, fields: { aep: `${a.fields.projeto_win}\\${p.fields.key.replace(/\//g, '_')}.aep`, atracao: a.fields.atracao, tipo: null, pasta: a.fields.projeto_win, output: a.fields.output_win, filme_ano: null, designer_login: `login${i % 20}`, designer_sigla: `LG${i % 20}`, momento: 'aberto', card_ID: p.fields.card_ID, versao: '1.0.0', data: new Date(agora - r() * 20 * DIA).toISOString() } }; });

  /* ---------- só do SQLite: os roteiros (o texto e as artes no documento do editor) ---------- */
  const roteiro = (i, p) => {
    const artes = (p ? p.fields.artes.split(' | ').filter(Boolean) : []).concat(p ? [] : Array.from({ length: int(2, 10) }, nomeDeArte)); const content = []; let resto = p ? p.fields.texto.length : int(400, 1700); let k = 0;
    while (resto > 0 || k < artes.length) { const t = `LOC: ${frase(int(50, 110))} `; resto -= t.length; content.push({ type: 'paragraph', content: [{ type: 'text', text: t }, ...(k < artes.length ? [{ type: 'text', text: artes[k], marks: [{ type: 'arte', attrs: { id: `a${k++}`, subtipo: '', sugerido: false } }] }] : [])] }); }
    const claquete = p ? p.fields.claquete : `${um(atracoes).fields.atracao} ${ddmm(diaMais(hoje, int(0, 4)))}`; const em = p ? p.fields.data_entrada : new Date(agora - r() * DIA).toISOString(); const id = `roteiro-massa-${String(i).padStart(4, '0')}`;
    const meta = { claquete, titulo: claquete, programa: claquete.replace(/ \d\d\/.*/, ''), tipoPrograma: 'variedades', dataExibicao: dataSP(Date.parse(em) + 2 * DIA), capitulo: null, edicao: '', praca: p?.fields.praca ?? 'SP', redator: (p?.fields.redator ?? link(um(redatores), 'redator')).title, editor: p?.fields.editor?.title ?? 'Bruno Teixeira', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
    return { id, card: p?.fields.card_ID ?? null, nArtes: artes.length, roteiro: { id, meta, doc: { type: 'doc', content }, revisao: 1, criadoEm: em, atualizadoEm: em, publico: true } };
  };
  const comRoteiro = ARTE_producao.filter((p, i) => i < T.roteirosEnviados && p);
  const roteiros = [...comRoteiro.map((p, i) => roteiro(i, p)), ...Array.from({ length: T.roteirosNaFila }, (_, i) => roteiro(T.roteirosEnviados + i, null))];

  return { hoje, diaMais, r, int, um, registros: { atracoes, KEY_atracoes, filmes, exibicoes, ARTE_producao, EDICAO_producao, ARTES_acervo, prioridade, mensagens, projetos, designers, redatores, editores, KEY_editores: chaves('Ked', T.KEY_editores, editores, 'editor'), KEY_redatores: chaves('Kre', T.KEY_redatores, redatores, 'redator'), KEY_designers: chaves('Kde', T.KEY_designers, designers, 'designer') }, roteiros };
}
