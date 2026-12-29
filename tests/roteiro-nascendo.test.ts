/* O Novo roteiro que nasce por trás da folha (`dados/roteiroNascendo.ts`): a folha já tem a sala, e o servidor cria o
   roteiro com o mesmo id quantas vezes precisar pedir. A sala e o servidor aqui são de mentira; o Y.Doc é de verdade. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fromBase64 } from 'lib0/buffer';
import * as Y from 'yjs';

const s = vi.hoisted(() => ({ ler: vi.fn(), salas: [] as { gravar: () => void; gravarEmParte: (oDaqui: boolean) => void; avisar: () => void; provedor: { on: ReturnType<typeof vi.fn>; connect: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn>; params: Record<string, string> } }[], criar: vi.fn(), descartar: vi.fn(async () => {}) }));
vi.mock('../src/dados/colaboracao', () => ({
  abrirSala: () => {
    const doc = new Y.Doc();
    const ouvintes = new Set<() => void>();
    let pendente = true;
    let gravouTudo = false;
    const provedor = { params: {}, connect: vi.fn(), destroy: vi.fn(), on: vi.fn() };
    const avisar = () => ouvintes.forEach((f) => f());
    s.salas.push({ gravar: () => ((pendente = false), (gravouTudo = true), avisar()), gravarEmParte: (oDaqui) => ((pendente = !oDaqui), (gravouTudo = !oDaqui), avisar()), avisar, provedor });
    return { doc, provedor, meta: doc.getMap('meta'), pendente: () => pendente, gravou: () => gravouTudo, aoGravar: (f: () => void) => (ouvintes.add(f), () => ouvintes.delete(f)) };
  },
}));
vi.mock('../src/dados/armazenamento', () => ({ armazenamento: { ler: s.ler }, comecarPelaClaquete: s.criar, descartarRoteiro: s.descartar }));

import { haRoteiroPorNascer, roteiroNascendo } from '../src/dados/nascimentos';
import { comecarRoteiroNascendo, completarRoteiros, retomarRoteiro, type Retomada } from '../src/dados/roteiroNascendo';
import { atualizarTextoDaEtapa, guardarTextoDaEtapa, soltarTexto, textosDaEtapa, type TextoDaEtapa } from '../src/dados/textoDaEtapa';

const criado = (id: string, titulo: string) => ({ id, meta: { titulo }, atualizadoEm: '2027-01-02T10:00:00.000Z' });
const semRede = () => new Error('Sem conexão.');
const recusa = () => Object.assign(new Error('Sem permissão.'), { status: 403 });
const aoNascer = vi.fn();
const aoFalhar = vi.fn();
const comecar = () => roteiroNascendo(comecarRoteiroNascendo({ titulo: 'FLOR DE SAL 7/1', redator: 'Ana Prado', deFora: { praca: 'RJ' } }, { aoNascer, aoFalhar }))!;
const passar = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  s.salas.length = 0;
  localStorage.clear();
  s.criar.mockImplementation(async (id: string, titulo: string) => criado(id, titulo));
});
afterEach(async () => {
  // o que ficou por nascer nasce e grava: o registro é da página e passaria de um teste para o outro
  s.criar.mockImplementation(async (id: string, titulo: string) => criado(id, titulo));
  await passar(60_000);
  s.salas.forEach((x) => x.gravar());
  expect(haRoteiroPorNascer()).toBe(false);
  vi.useRealTimers();
});

describe('o Novo roteiro que nasce por trás da folha', () => {
  it('a folha já tem o roteiro e o trecho em branco; a sala só conecta depois que o servidor o criou', async () => {
    const n = comecar();
    expect(n.roteiro().meta).toMatchObject({ titulo: 'FLOR DE SAL 7/1', redator: 'Ana Prado', praca: 'RJ' });
    expect(n.sala.doc.getXmlFragment('doc').length).toBe(1);
    expect(n.ler()).toBe('criando');
    expect(s.salas[0].provedor.connect).not.toHaveBeenCalled();
    await passar();
    expect(n.ler()).toBe('nasceu');
    expect(aoNascer).toHaveBeenCalledOnce();
    expect(s.salas[0].provedor.connect).toHaveBeenCalledOnce();
    expect(s.salas[0].provedor.params.lido).toBe('2027-01-02T10:00:00.000Z');
  });

  it('na falha avisa uma vez e pede de novo com o mesmo id, com a claquete de agora', async () => {
    s.criar.mockRejectedValueOnce(semRede()).mockRejectedValueOnce(Object.assign(new Error('Caiu.'), { status: 502 }));
    const n = comecar();
    await passar();
    expect(n.ler()).toBe('sem-conexao');
    n.sala.meta.set('titulo', 'FLOR DE SAL 8/1');
    await passar(5000);
    expect(n.ler()).toBe('sem-conexao');
    await passar(10_000);
    expect(n.ler()).toBe('nasceu');
    expect(aoFalhar).toHaveBeenCalledOnce();
    expect(new Set(s.criar.mock.calls.map((c) => c[0])).size).toBe(1);
    expect(s.criar.mock.calls.map((c) => c[1])).toEqual(['FLOR DE SAL 7/1', 'FLOR DE SAL 8/1', 'FLOR DE SAL 8/1']);
  });

  it('na recusa para, com o motivo à vista, até a pessoa tentar de novo', async () => {
    s.criar.mockRejectedValueOnce(recusa());
    const n = comecar();
    await passar();
    expect([n.ler(), n.recusa()]).toEqual(['recusado', 'Sem permissão.']);
    expect(aoFalhar).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('online'));
    await passar(120_000);
    expect(s.criar).toHaveBeenCalledOnce();
    n.tentarJa();
    expect(n.recusa()).toBe('');
    await passar();
    expect(n.ler()).toBe('nasceu');
  });

  it('o pedido leva a sala e quem começou; o texto escrito antes da folha já vai nela, com o cursor no lugar', async () => {
    const id = comecarRoteiroNascendo({ titulo: 'FLOR DE SAL 7/1', redator: 'Ana Prado', deFora: {}, comeco: { texto: 'HOJE\n\nà noite', cursor: 8 } }, { pessoa: { nome: 'Ana Prado', email: 'ana.prado@exemplo.com' }, aoNascer, aoFalhar });
    const { de, sala } = s.criar.mock.calls[0][3] as { de: string; sala: string };
    expect(de).toBe('ana.prado@exemplo.com');
    const doc = new Y.Doc();
    Y.applyUpdate(doc, fromBase64(sala));
    expect(doc.getXmlFragment('doc').toArray().map((t) => t.toString().replace(/<[^>]*>/g, ''))).toEqual(['HOJE', '', 'à noite']);
    // HOJE ocupa de 1 a 5, o trecho em branco é o 7, e o "à noite" começa no 9: o cursor vem depois do "à "
    expect(roteiroNascendo(id)!.cursor).toBe(11);
    await passar();
  });

  it('fechar a página pergunta até a sala gravar, e não só até o roteiro nascer', async () => {
    const fechar = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(fechar()).toBe(false);
    comecar();
    await passar();
    expect(fechar()).toBe(true);
    s.salas[0].gravar();
    expect(fechar()).toBe(false);
  });

  it.each([[408, 'sem-conexao'], [429, 'sem-conexao'], [502, 'sem-conexao'], [403, 'recusado'], [413, 'recusado']])('o %i do servidor deixa o roteiro em %s', async (status, estado) => {
    s.criar.mockRejectedValueOnce(Object.assign(new Error('Não deu.'), { status }));
    const n = comecar();
    await passar();
    expect(n.ler()).toBe(estado);
    await passar(10_000);
    expect(s.criar).toHaveBeenCalledTimes(estado === 'recusado' ? 1 : 2);
    n.tentarJa();
  });

  it('a sala grande demais para o pedido vai como começou, e o texto chega pela conexão', async () => {
    s.criar.mockRejectedValueOnce(semRede()).mockRejectedValueOnce(semRede());
    const n = comecar();
    const folha = n.sala.doc.getXmlFragment('doc');
    const escrever = (letras: number) => (folha.get(0) as Y.XmlElement).insert(0, [new Y.XmlText('a'.repeat(letras))]);
    const noPedido = (i: number) => {
      const doc = new Y.Doc();
      Y.applyUpdate(doc, fromBase64((s.criar.mock.calls[i][3] as { sala: string }).sala));
      return doc.getXmlFragment('doc').toString().replace(/<[^>]*>/g, '').length;
    };
    await passar();
    escrever(400_000);
    await passar(5000);
    expect(noPedido(1)).toBe(400_000);
    escrever(200_000);
    await passar(10_000);
    expect(noPedido(2)).toBe(0);
  });

  describe('o texto do campo da etapa, guardado no navegador', () => {
    const ANA = { nome: 'Ana Prado', email: 'ana.prado@exemplo.com' };
    const seguir = (texto: string, antes: TextoDaEtapa | null = null) =>
      roteiroNascendo(comecarRoteiroNascendo({ titulo: 'FLOR DE SAL 7/1', redator: 'Ana Prado', deFora: {}, comeco: { texto, cursor: 0, guardado: atualizarTextoDaEtapa(ANA.email, antes, texto, 'FLOR DE SAL 7/1') } }, { pessoa: ANA, aoNascer, aoFalhar }))!;

    it('fica até a sala gravar, e não só até o roteiro nascer', async () => {
      const n = seguir('HOJE');
      expect(textosDaEtapa(ANA.email)).toMatchObject([{ id: n.roteiro().id, texto: 'HOJE', sala: expect.any(String) }]);
      await passar();
      expect(n.ler()).toBe('nasceu');
      expect(textosDaEtapa(ANA.email)).toHaveLength(1);
      s.salas[0].gravar();
      expect(textosDaEtapa(ANA.email)).toEqual([]);
    });

    it('a gravação que ainda não traz tudo daqui não o tira', async () => {
      const n = seguir('HOJE');
      const [guardado] = textosDaEtapa(ANA.email);
      await passar();
      s.salas[0].avisar();
      expect(textosDaEtapa(ANA.email)).toEqual([guardado]);
      // nem a que traz só o que se escreveu nesta página, ou só o que veio na sala retomada
      for (const oDaqui of [true, false]) {
        s.salas[0].gravarEmParte(oDaqui);
        expect(n.gravouTudo()).toBe(false);
        expect(textosDaEtapa(ANA.email)).toEqual([guardado]);
      }
      // a sala que fecha sem gravar também não
      const fechou = s.salas[0].provedor.on.mock.calls.find(([nome]) => nome === 'closed')![1] as () => void;
      fechou();
      expect(roteiroNascendo(n.roteiro().id)).toBeNull();
      expect(textosDaEtapa(ANA.email)).toMatchObject([{ id: guardado.id, texto: 'HOJE' }]);
    });
  });

  describe('retomar o Seguir que ficou no meio', () => {
    const ANA = { nome: 'Ana Prado', email: 'ana.prado@exemplo.com' };
    const quem = { pessoa: ANA, aoNascer, aoFalhar };
    const claquete = (praca = 'RJ', redator = 'Ana Prado') => ({ titulo: 'FLOR DE SAL 7/1', redator, deFora: { praca } });
    const folhaDe = (doc: Y.Doc) => doc.getXmlFragment('doc').toArray().map((t) => t.toString().replace(/<[^>]*>/g, ''));
    /** A pessoa seguiu com o texto e a página fechou; `doc`: a sala como o servidor a recebeu. */
    const seguiuESaiu = (texto: string) => {
      const n = roteiroNascendo(comecarRoteiroNascendo({ ...claquete(), comeco: { texto, cursor: 0, guardado: atualizarTextoDaEtapa(ANA.email, null, texto, 'FLOR DE SAL 7/1') } }, quem))!;
      const doc = new Y.Doc();
      Y.applyUpdate(doc, Y.encodeStateAsUpdate(n.sala.doc));
      const [guardado] = textosDaEtapa(ANA.email);
      n.desistir();
      s.criar.mockClear();
      guardarTextoDaEtapa(ANA.email, guardado);
      return { doc, guardado };
    };
    const conteudo = (texto: string) => ({ type: 'doc', content: [{ type: 'paragraph', ...(texto ? { content: [{ type: 'text', text: texto }] } : {}) }] });
    const existe = (texto = 'HOJE', troca = 0) => ({ estado: 'ok', roteiro: { ...criado('x', 'FLOR DE SAL 7/1'), doc: conteudo(texto), troca } }) as never;
    const naoExiste = { estado: 'nao-existe' } as never;
    const nascido = (r: Retomada) => roteiroNascendo((r as { abrir: string }).abrir)!;
    const juntar = (doc: Y.Doc, n: { sala: { doc: Y.Doc } }) => Y.applyUpdate(doc, Y.encodeStateAsUpdate(n.sala.doc));
    afterEach(() => textosDaEtapa(ANA.email).forEach((t) => soltarTexto(t.id)));

    it('o que não existe nasce com o mesmo id e a mesma sala', () => {
      const { doc, guardado } = seguiuESaiu('HOJE\nTEM');
      const antes = Y.encodeStateVector(doc);
      const n = nascido(retomarRoteiro(guardado, naoExiste, undefined, quem));
      expect(n.roteiro()).toMatchObject({ id: guardado.id, meta: { titulo: 'FLOR DE SAL 7/1', praca: 'RJ' } });
      expect(s.criar.mock.calls[0].slice(0, 3)).toMatchObject([guardado.id, 'FLOR DE SAL 7/1', { praca: 'RJ', redator: 'Ana Prado' }]);
      // o pedido de antes chegou atrasado: juntar não repete nem acrescenta nada
      juntar(doc, n);
      expect(folhaDe(doc)).toEqual(['HOJE', 'TEM']);
      expect(Y.encodeStateVector(doc)).toEqual(antes);
    });

    it('o que existe só abre, e o texto sai do navegador', () => {
      const { guardado } = seguiuESaiu('HOJE');
      expect(retomarRoteiro(guardado, existe(), undefined, quem)).toEqual({ abrir: guardado.id });
      expect(roteiroNascendo(guardado.id)).toBeNull();
      expect(textosDaEtapa(ANA.email)).toEqual([]);
      expect(s.criar).not.toHaveBeenCalled();
    });

    it('a mudança entra letra a letra: o que a colega escreveu no mesmo trecho e nos outros fica', async () => {
      const { doc, guardado } = seguiuESaiu('HOJE TEM\nFIM');
      const folha = doc.getXmlFragment('doc');
      const [um, dois] = folha.toArray() as Y.XmlElement[];
      (um.get(0) as Y.XmlText).insert(8, ' DA LIA');
      (dois.get(0) as Y.XmlText).insert(3, ' DA LIA');
      (um.get(0) as Y.XmlText).insert(5, 'JÁ ');
      const mudado = atualizarTextoDaEtapa(ANA.email, guardado, 'HOJE! TEM', 'FLOR DE SAL 7/1')!;
      const n = nascido(retomarRoteiro(mudado, existe(), undefined, quem));
      juntar(doc, n);
      expect(folhaDe(doc)).toEqual(['HOJE! JÁ TEM DA LIA', ' DA LIA']);
      // saiu de novo antes de gravar: a mudança está na sala, e juntar outra vez não repete
      const [deNovo] = textosDaEtapa(ANA.email);
      expect(deNovo.falta).toBe('juntar');
      n.desistir();
      juntar(doc, nascido(retomarRoteiro(deNovo, existe(), undefined, quem)));
      expect(folhaDe(doc)).toEqual(['HOJE! JÁ TEM DA LIA', ' DA LIA']);
    });

    it('sem ninguém no roteiro, a linha tirada some, e a nova entra', () => {
      const { guardado } = seguiuESaiu('UM\nDOIS\nTRÊS');
      const mudado = atualizarTextoDaEtapa(ANA.email, guardado, 'UM\nTRÊS', '')!;
      const n = nascido(retomarRoteiro(mudado, naoExiste, undefined, quem));
      expect(folhaDe(n.sala.doc)).toEqual(['UM', 'TRÊS']);
      n.desistir();
      const { guardado: outro } = seguiuESaiu('UM');
      const maior = atualizarTextoDaEtapa(ANA.email, outro, 'UM\nDOIS', '')!;
      expect(folhaDe(nascido(retomarRoteiro(maior, naoExiste, undefined, quem)).sala.doc)).toEqual(['UM', 'DOIS']);
    });

    it('da claquete, só o que a pessoa mudou entra', () => {
      const { doc, guardado } = seguiuESaiu('HOJE');
      doc.getMap('meta').set('redator', 'Lia Moraes');
      juntar(doc, nascido(retomarRoteiro(guardado, existe(), { antes: claquete(), agora: claquete('SP') }, quem)));
      expect(doc.getMap('meta').toJSON()).toMatchObject({ redator: 'Lia Moraes', praca: 'SP' });
    });

    it.each([
      ['foi apagado', { estado: 'apagado' }, /apagado/],
      ['ganhou outro texto, com mudança daqui', existe('OUTRO', 1), /trocado/],
    ])('o roteiro que %s devolve o texto, com outro id, e não nasce sozinho', (_nome, leitura, aviso) => {
      const { guardado } = seguiuESaiu('HOJE');
      const mudado = atualizarTextoDaEtapa(ANA.email, guardado, 'HOJE TEM', '')!;
      const r = retomarRoteiro(mudado, leitura as never, undefined, quem) as { texto: TextoDaEtapa; aviso: string };
      expect(r.aviso).toMatch(aviso);
      expect(r.texto.id).not.toBe(guardado.id);
      expect(r.texto.sala).toBeUndefined();
      expect(textosDaEtapa(ANA.email)).toMatchObject([{ id: r.texto.id, texto: 'HOJE TEM' }]);
      expect(s.criar).not.toHaveBeenCalled();
    });

    it.each(['lixo%%', 'bGl4byBxdWFscXVlcg==', ''])('a sala que não abre (%j) fica de fora', (sala) => {
      const { guardado } = seguiuESaiu('HOJE');
      const r = retomarRoteiro({ ...guardado, sala }, naoExiste, undefined, quem) as { texto: TextoDaEtapa };
      expect(r.texto).toMatchObject({ texto: 'HOJE' });
      expect(r.texto.sala).toBeUndefined();
    });

    it('sem resposta do servidor, nada muda', () => {
      const { guardado } = seguiuESaiu('HOJE');
      expect(retomarRoteiro(guardado, { estado: 'erro', mensagem: 'Sem conexão.' } as never, undefined, quem)).toEqual({ erro: 'Sem conexão.' });
      expect(textosDaEtapa(ANA.email)).toMatchObject([{ id: guardado.id, sala: guardado.sala }]);
    });

    it('por trás do Novo, completa o que ficou, e sem o servidor o guarda', async () => {
      const { guardado } = seguiuESaiu('HOJE');
      soltarTexto(guardado.id);
      const nasceu = vi.fn();
      s.ler.mockResolvedValueOnce({ estado: 'erro', mensagem: 'Sem conexão.' }).mockResolvedValueOnce(naoExiste);
      await completarRoteiros(ANA, nasceu);
      expect(textosDaEtapa(ANA.email)).toHaveLength(1);
      expect(s.criar).not.toHaveBeenCalled();
      await completarRoteiros(ANA, nasceu);
      await passar();
      expect(nasceu).toHaveBeenCalledOnce();
      const sala = s.salas.at(-1)!;
      expect(sala.provedor.destroy).not.toHaveBeenCalled();
      sala.gravar();
      expect(sala.provedor.destroy).toHaveBeenCalledOnce();
      expect(textosDaEtapa(ANA.email)).toEqual([]);
    });
  });

  it('quem pede de novo não espera, e dois pedidos nunca vão juntos', async () => {
    s.criar.mockRejectedValueOnce(semRede()).mockRejectedValueOnce(semRede());
    const n = comecar();
    n.tentarJa();
    expect(s.criar).toHaveBeenCalledOnce();
    await passar();
    n.tentarJa();
    n.tentarJa();
    await passar();
    expect(s.criar).toHaveBeenCalledTimes(2);
    expect(aoFalhar).toHaveBeenCalledTimes(2);
  });

  it('fica guardado até a primeira gravação da sala; a tela que saiu só a fecha depois', async () => {
    const n = comecar();
    const fechar = vi.fn();
    n.aoEntregar(fechar);
    await passar();
    expect(fechar).not.toHaveBeenCalled();
    expect(roteiroNascendo(n.roteiro().id)).toBe(n);
    s.salas[0].gravar();
    expect(fechar).toHaveBeenCalledOnce();
    expect(roteiroNascendo(n.roteiro().id)).toBeNull();
    expect(n.sala.nascimento).toBeUndefined();
  });

  it('quem desiste em branco não deixa roteiro: o pedido para, e o que já estava a caminho é descartado', async () => {
    s.criar.mockRejectedValueOnce(recusa());
    const parado = comecar();
    await passar();
    parado.desistir();
    await passar(60_000);
    expect(s.criar).toHaveBeenCalledOnce();
    const aCaminho = comecar();
    aCaminho.desistir();
    await passar();
    expect(s.descartar).toHaveBeenCalledWith(aCaminho.roteiro().id, { emBranco: true });
    expect(s.salas[1].provedor.connect).not.toHaveBeenCalled();
  });

  it('com a resposta perdida, quem desiste em branco apaga o que o servidor pode ter criado, até ele responder', async () => {
    s.criar.mockRejectedValueOnce(semRede());
    s.descartar.mockRejectedValueOnce(semRede());
    const n = comecar();
    await passar();
    n.desistir();
    await passar(4000);
    expect(s.descartar).toHaveBeenCalledOnce();
    await passar(60_000);
    expect(s.descartar).toHaveBeenCalledTimes(2);
    expect(s.criar).toHaveBeenCalledOnce();
  });
});
