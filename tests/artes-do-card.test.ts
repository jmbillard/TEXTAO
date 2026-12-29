import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adaptadorEmMemoria, criarArtesDoCard, quemPodeNasArtes, registroDasArtes } from '../src/dados/artesDoCard';
import type { ArteDoCard, ProducaoAberta } from '../src/dados/armazenamento';

/* As Artes do card (#479): o núcleo sem React, testado pelo adaptador em memória. */

const arte = (nome: string, feita = false): ArteDoCard => ({ nome, itens: [nome], feita, fogo: 1 });
const aberta = (artes: ArteDoCard[], extra: Partial<ProducaoAberta> = {}) => ({ artes: [], trello: null, eventos: [], artesDoCard: artes, ...extra }) as unknown as ProducaoAberta;
const nomes = (l: readonly ArteDoCard[] | null) => (l ?? []).map((a) => `${a.nome}${a.feita ? ' ✓' : ''}`);

describe('Artes do card', () => {
  it('marcar muda a lista na hora e manda o pedido ao servidor', async () => {
    const servidor = adaptadorEmMemoria({ artes: [arte('VINHETA'), arte('GC')] });
    const artes = criarArtesDoCard(servidor);
    artes.receber(aberta([arte('VINHETA'), arte('GC')]));
    servidor.segurar();
    const indo = artes.marcar('VINHETA');
    expect(nomes(artes.ler().artes)).toEqual(['VINHETA ✓', 'GC']);
    expect(servidor.pedidos).toEqual([{ tipo: 'arte', arte: 'VINHETA', acao: 'marcar' }]);
    servidor.soltar();
    expect(await indo).toEqual({ ok: true, aviso: '' });
    expect(nomes(artes.ler().artes)).toEqual(['VINHETA ✓', 'GC']);
  });

  it('o último pedido vence: a resposta de um pedido antigo não desfaz o que o mais novo pôs na hora (#289)', async () => {
    const servidor = adaptadorEmMemoria({ artes: [arte('VINHETA'), arte('GC')] });
    const artes = criarArtesDoCard(servidor);
    artes.receber(aberta([arte('VINHETA'), arte('GC')]));
    servidor.segurar();
    const primeiro = artes.marcar('VINHETA');
    const segundo = artes.marcar('GC');
    // a resposta do primeiro (só a VINHETA marcada no servidor) chega depois de o segundo sair
    await servidor.soltar(0);
    await primeiro;
    expect(nomes(artes.ler().artes)).toEqual(['VINHETA ✓', 'GC ✓']);
    await servidor.soltar();
    await segundo;
    expect(nomes(artes.ler().artes)).toEqual(['VINHETA ✓', 'GC ✓']);
  });

  it('a resposta do último pedido vale: a lista passa a ser a que o servidor devolveu', async () => {
    // no servidor, alguém já incluiu o LETTERING
    const servidor = adaptadorEmMemoria({ artes: [arte('VINHETA'), arte('LETTERING')] });
    const artes = criarArtesDoCard(servidor);
    artes.receber(aberta([arte('VINHETA')]));
    const respostas: unknown[] = [];
    artes.aoResponder((r) => respostas.push(r.aberta?.artesDoCard?.map((a) => a.nome)));
    await artes.marcar('VINHETA');
    expect(nomes(artes.ler().artes)).toEqual(['VINHETA ✓', 'LETTERING']);
    expect(respostas).toEqual([['VINHETA', 'LETTERING']]);
  });

  it('a arte (ou a alteração) que já está no card: a tela segue com a que existe', async () => {
    const noServidor = [arte('VINHETA'), arte('LETTERING', true), arte('ALTERAÇÃO: trocar a cor')];
    const jaEsta = () => Promise.reject(Object.assign(new Error('Essa arte já está na Produção.'), { status: 409, corpo: { aberta: aberta(noServidor) } }));
    const artes = criarArtesDoCard({ pedir: jaEsta });
    const incluir = { arte: () => artes.incluir('Lettering'), alteração: () => artes.incluirAlteracao('trocar a cor') };
    for (const pedido of Object.values(incluir)) {
      artes.receber(aberta([arte('VINHETA')]));
      expect(await pedido()).toEqual({ ok: true, aviso: '' });
      expect(artes.ler().artes).toEqual(noServidor);
      // a que a pessoa já via na lista continua com o aviso
      expect(await pedido()).toMatchObject({ ok: false, aviso: expect.stringContaining('Essa arte já está na Produção.') });
      expect(artes.ler().artes).toEqual(noServidor);
    }
  });

  it.each([
    ['apagar', 'LETTERING', (a: ReturnType<typeof criarArtesDoCard>) => a.apagar('LETTERING'), ['VINHETA', 'LETTERING']],
    ['apagar com vários itens', 'GC', (a: ReturnType<typeof criarArtesDoCard>) => a.apagar('GC + TARJA'), ['VINHETA', 'LETTERING', 'GC']],
    ['mudar o nome', 'LETTERING', (a: ReturnType<typeof criarArtesDoCard>) => a.renomear('LETTERING', 'CARTELA'), ['VINHETA', 'CARTELA', 'LETTERING']],
  ])('incluir a arte com o %s dela a caminho: a inclusão vale, e a tela bate com o servidor', async (oQue, nome, tirar, esperadas) => {
    const inicial = () => [arte('VINHETA'), arte('LETTERING'), ...(oQue === 'apagar com vários itens' ? [{ ...arte('GC + TARJA'), itens: ['GC', 'TARJA'] }] : [])];
    const memoria = adaptadorEmMemoria({ artes: inicial() });
    let segue = () => {};
    const devagar = new Promise<void>((ok) => (segue = ok));
    let primeiro = true;
    // o servidor só tira a arte quando o primeiro pedido segue; até lá, incluir a mesma responde que ela já está
    const pedir: typeof memoria.pedir = async (p) => {
      if (primeiro) {
        primeiro = false;
        await devagar;
      } else if (p.tipo === 'arte' && p.acao === 'incluir' && memoria.ler().artes.some((a) => [a.nome, ...a.itens].includes(p.arte)))
        throw Object.assign(new Error('Essa arte já está na Produção.'), { status: 409, corpo: { aberta: aberta([...memoria.ler().artes]) } });
      return memoria.pedir(p);
    };
    const artes = criarArtesDoCard({ pedir });
    artes.receber(aberta(inicial()));
    const tirando = tirar(artes);
    const incluindo = artes.incluir(nome);
    expect(nomes(artes.ler().artes)).toContain(nome);
    await new Promise((ok) => setTimeout(ok, 0));
    segue();
    expect((await tirando).ok).toBe(true);
    expect(await incluindo).toEqual({ ok: true, aviso: '' });
    expect(nomes(memoria.ler().artes)).toEqual(esperadas);
    expect(artes.ler().artes).toEqual(memoria.ler().artes);
  });

  it('a recusa volta a lista ao que era e entrega o aviso pronto', async () => {
    const servidor = adaptadorEmMemoria({ artes: [arte('VINHETA')] });
    const artes = criarArtesDoCard(servidor);
    artes.receber(aberta([arte('VINHETA')]));
    servidor.recusar('sem permissão para mexer no card.');
    expect(await artes.apagar('VINHETA')).toEqual({ ok: false, aviso: 'Não apagou a arte: sem permissão para mexer no card.' });
    expect(nomes(artes.ler().artes)).toEqual(['VINHETA']);
    // a arte apagada e o desfazer dela saem junto
    expect(artes.ler().apagada).toBeNull();
    expect(artes.ler().desfazer).toBeNull();
    servidor.recusar('');
    expect((await artes.marcar('VINHETA')).aviso).toBe('Não marcou a arte: o servidor não respondeu.');
  });

  it('o aviso do servidor (o Trello que falhou) vem com a mudança que deu certo', async () => {
    const servidor = adaptadorEmMemoria({ artes: [] });
    const artes = criarArtesDoCard(servidor);
    artes.receber(aberta([]));
    servidor.avisar('O Trello não recebeu: ficou só no PROMeiro.');
    expect(await artes.incluir('  GC  ')).toEqual({ ok: true, aviso: 'O Trello não recebeu: ficou só no PROMeiro.' });
    expect(nomes(artes.ler().artes)).toEqual(['GC']);
    expect(await artes.incluirAlteracao(' trocar a cor ')).toEqual({ ok: true, aviso: '' });
    expect(nomes(artes.ler().artes)).toEqual(['GC', 'ALTERAÇÃO: trocar a cor']);
    // o vazio não pede nada
    await artes.incluir('   ');
    expect(servidor.pedidos).toHaveLength(2);
  });

  it('o fogo sobe de 1 a 3 e volta a 1', async () => {
    const servidor = adaptadorEmMemoria({ artes: [{ ...arte('GC'), fogo: 3 }] });
    const artes = criarArtesDoCard(servidor);
    artes.receber(aberta([{ ...arte('GC'), fogo: 3 }]));
    servidor.segurar();
    const indo = artes.subirFogo('GC');
    expect(artes.ler().artes?.[0].fogo).toBe(1);
    await servidor.soltar();
    await indo;
    expect(servidor.ler().artes[0].fogo).toBe(1);
  });

  it('o uso de IA (#548) sobe na hora, de sem IA a 4, e do 4 volta a sem IA', async () => {
    const servidor = adaptadorEmMemoria({ artes: [arte('GC')] });
    const artes = criarArtesDoCard(servidor);
    artes.receber(aberta([arte('GC')]));
    servidor.segurar();
    const indo = artes.subirIa('GC');
    expect(artes.ler().artes?.[0].ia).toBe(1);
    expect(servidor.pedidos).toEqual([{ tipo: 'ia', arte: 'GC', nivel: 1 }]);
    await servidor.soltar();
    await indo;
    for (const n of [2, 3, 4]) {
      await artes.subirIa('GC');
      expect(artes.ler().artes?.[0].ia).toBe(n);
    }
    await artes.subirIa('GC');
    expect(artes.ler().artes?.[0].ia).toBe(0);
    expect(servidor.ler().artes[0].ia).toBe(0);
  });

  it('o designer da arte (#541): pôr e tirar mudam a arte na hora; a recusa volta ao que era', async () => {
    const servidor = adaptadorEmMemoria({ artes: [arte('GC')] });
    const artes = criarArtesDoCard(servidor);
    artes.receber(aberta([arte('GC')]));
    servidor.segurar();
    const indo = artes.designerDaArte('GC', 'Ana Exemplo', true);
    expect(artes.ler().artes?.[0].designers).toEqual(['Ana Exemplo']);
    expect(servidor.pedidos).toEqual([{ tipo: 'designer', arte: 'GC', designer: 'Ana Exemplo', entra: true }]);
    await servidor.soltar();
    await indo;
    await artes.designerDaArte('GC', 'Duda Rascunho', true);
    expect(servidor.ler().artes[0].designers).toEqual(['Ana Exemplo', 'Duda Rascunho']);
    servidor.recusar('sem permissão.');
    expect(await artes.designerDaArte('GC', 'Ana Exemplo', false)).toEqual({ ok: false, aviso: 'Não tirou Ana Exemplo da arte: sem permissão.' });
    expect(artes.ler().artes?.[0].designers).toEqual(['Ana Exemplo', 'Duda Rascunho']);
    await artes.designerDaArte('GC', 'Ana Exemplo', false);
    await artes.designerDaArte('GC', 'Duda Rascunho', false);
    expect(artes.ler().artes?.[0]).not.toHaveProperty('designers');
  });

  describe('o desfazer', () => {
    afterEach(() => vi.useRealTimers());

    it('apagar guarda o desfazer, que devolve a arte no mesmo lugar', async () => {
      vi.useFakeTimers();
      const servidor = adaptadorEmMemoria({ artes: [arte('VINHETA'), arte('GC'), arte('LETTERING')] });
      const artes = criarArtesDoCard(servidor, { agora: () => 42, prazoDaApagada: 1000 });
      artes.receber(aberta([arte('VINHETA'), arte('GC'), arte('LETTERING')]));
      await artes.apagar('GC');
      expect(nomes(artes.ler().artes)).toEqual(['VINHETA', 'LETTERING']);
      expect(artes.ler().apagada?.nome).toBe('GC');
      expect(artes.ler().desfazer).toMatchObject({ tipo: 'apagou', lugar: 1, vez: 42 });
      await artes.desfazer();
      expect(nomes(artes.ler().artes)).toEqual(['VINHETA', 'GC', 'LETTERING']);
      expect(servidor.pedidos.at(-1)).toEqual({ tipo: 'arte', arte: 'GC', acao: 'voltar' });
      expect(artes.ler().desfazer).toBeNull();
      expect(artes.ler().apagada).toBeNull();
    });

    it('a arte apagada sai de vista quando o prazo do desfazer passa', async () => {
      vi.useFakeTimers();
      const servidor = adaptadorEmMemoria({ artes: [arte('GC')] });
      const artes = criarArtesDoCard(servidor, { prazoDaApagada: 1000 });
      artes.receber(aberta([arte('GC')]));
      await artes.apagar('GC');
      expect(artes.ler().apagada?.nome).toBe('GC');
      vi.advanceTimersByTime(1000);
      expect(artes.ler().apagada).toBeNull();
    });

    it('renomear guarda o desfazer, que devolve o nome de antes', async () => {
      const servidor = adaptadorEmMemoria({ artes: [arte('GC')] });
      const artes = criarArtesDoCard(servidor);
      artes.receber(aberta([arte('GC')]));
      expect(await artes.renomear('GC', 'GC NOVO')).toEqual({ ok: true, aviso: '' });
      expect(nomes(artes.ler().artes)).toEqual(['GC NOVO']);
      expect(artes.ler().desfazer).toMatchObject({ tipo: 'renomeou', antes: 'GC', depois: 'GC NOVO' });
      await artes.desfazer();
      expect(nomes(artes.ler().artes)).toEqual(['GC']);
      expect(servidor.pedidos).toEqual([
        { tipo: 'renomear', antes: 'GC', depois: 'GC NOVO', desfazendo: false },
        { tipo: 'renomear', antes: 'GC NOVO', depois: 'GC', desfazendo: true },
      ]);
      expect(artes.ler().desfazer).toBeNull();
    });

    it('o nome de origem fica com a arte renomeada no card: a cópia mexida (#487, ADR 0014)', async () => {
      const servidor = adaptadorEmMemoria({ artes: [{ ...arte('GC'), origem: 'GC' }] });
      const artes = criarArtesDoCard(servidor);
      artes.receber(aberta([{ ...arte('GC'), origem: 'GC' }]));
      servidor.segurar();
      const indo = artes.renomear('GC', 'GC NOVO');
      expect(artes.ler().artes?.[0]).toMatchObject({ nome: 'GC NOVO', origem: 'GC' });
      await servidor.soltar();
      await indo;
      expect(artes.ler().artes?.[0]).toMatchObject({ nome: 'GC NOVO', origem: 'GC' });
    });

    it('"usar a do roteiro" volta a arte mexida ao nome do roteiro, uma de cada vez, com o desfazer (#487)', async () => {
      const lista = [{ ...arte('GC NOVO'), origem: 'GC' }, { ...arte('VINHETA 2'), origem: 'VINHETA' }];
      const servidor = adaptadorEmMemoria({ artes: lista });
      const artes = criarArtesDoCard(servidor);
      artes.receber(aberta(lista));
      expect(await artes.usarADoRoteiro('GC NOVO')).toEqual({ ok: true, aviso: '' });
      expect(nomes(artes.ler().artes)).toEqual(['GC', 'VINHETA 2']);
      expect(servidor.pedidos).toEqual([{ tipo: 'renomear', antes: 'GC NOVO', depois: 'GC', desfazendo: false }]);
      expect(artes.ler().desfazer).toMatchObject({ tipo: 'renomeou', antes: 'GC NOVO', depois: 'GC' });
      await artes.desfazer();
      expect(nomes(artes.ler().artes)).toEqual(['GC NOVO', 'VINHETA 2']);
    });

    it('"usar a do roteiro" não pede nada para a arte intocada, a nova ou a que não está no card', async () => {
      const lista = [{ ...arte('GC'), origem: 'GC' }, arte('VINHETA')];
      const servidor = adaptadorEmMemoria({ artes: lista });
      const artes = criarArtesDoCard(servidor);
      artes.receber(aberta(lista));
      expect(await artes.usarADoRoteiro('GC')).toEqual({ ok: true, aviso: '' });
      expect(await artes.usarADoRoteiro('VINHETA')).toEqual({ ok: true, aviso: '' });
      expect(await artes.usarADoRoteiro('LETTERING')).toEqual({ ok: true, aviso: '' });
      expect(servidor.pedidos).toEqual([]);
    });

    it('apontar a dúvida tira a pergunta e dá o nome do texto; o desfazer devolve os dois (#347)', async () => {
      const duvida = { texto: 'GC DO SHOW', antes: 'GC', opcoes: ['GC', 'LETTERING'] };
      const servidor = adaptadorEmMemoria({ artes: [arte('GC'), arte('LETTERING')], emDuvida: [duvida] });
      const artes = criarArtesDoCard(servidor);
      artes.receber(aberta([arte('GC'), arte('LETTERING')], { artesEmDuvida: [duvida] }));
      await artes.apontar(duvida, 'GC');
      expect(nomes(artes.ler().artes)).toEqual(['GC DO SHOW', 'LETTERING']);
      expect(artes.ler().emDuvida).toEqual([]);
      expect(artes.ler().desfazer).toMatchObject({ tipo: 'apontou', arte: 'GC' });
      await artes.desfazer();
      expect(nomes(artes.ler().artes)).toEqual(['GC', 'LETTERING']);
      expect(artes.ler().emDuvida).toEqual([duvida]);
    });

    it('a alteração marcada pronta guarda o desfazer, que a desmarca', async () => {
      const servidor = adaptadorEmMemoria({ artes: [arte('ALTERAÇÃO: COR')] });
      const artes = criarArtesDoCard(servidor);
      artes.receber(aberta([arte('ALTERAÇÃO: COR')]));
      await artes.marcarComDesfazer('ALTERAÇÃO: COR');
      expect(artes.ler().desfazer).toMatchObject({ tipo: 'marcou', nome: 'ALTERAÇÃO: COR', feita: true });
      await artes.desfazer();
      expect(nomes(artes.ler().artes)).toEqual(['ALTERAÇÃO: COR']);
      expect(servidor.pedidos.at(-1)).toEqual({ tipo: 'arte', arte: 'ALTERAÇÃO: COR', acao: 'desmarcar' });
    });

    it('no card aberto, a arte marcada feita guarda o desfazer, que a desmarca (#565)', async () => {
      const servidor = adaptadorEmMemoria({ artes: [arte('VINHETA'), arte('GC')] });
      const artes = criarArtesDoCard(servidor);
      artes.receber(aberta([arte('VINHETA'), arte('GC')]));
      await artes.marcarComDesfazer('VINHETA');
      expect(nomes(artes.ler().artes)).toEqual(['VINHETA ✓', 'GC']);
      expect(artes.ler().desfazer).toMatchObject({ tipo: 'marcou', nome: 'VINHETA', feita: true });
      await artes.desfazer();
      expect(nomes(artes.ler().artes)).toEqual(['VINHETA', 'GC']);
      expect(artes.ler().desfazer).toBeNull();
      expect(servidor.pedidos).toEqual([
        { tipo: 'arte', arte: 'VINHETA', acao: 'marcar' },
        { tipo: 'arte', arte: 'VINHETA', acao: 'desmarcar' },
      ]);
    });

    it('na lateral da revisão, a arte do pedido marcada pronta também guarda o desfazer, que a desmarca (#480)', async () => {
      const servidor = adaptadorEmMemoria({ artes: [arte('VINHETA', true)] });
      const artes = criarArtesDoCard(servidor);
      artes.receber(aberta([arte('VINHETA', true)]));
      await artes.marcarComDesfazer('VINHETA');
      expect(nomes(artes.ler().artes)).toEqual(['VINHETA']);
      expect(artes.ler().desfazer).toMatchObject({ tipo: 'marcou', nome: 'VINHETA', feita: false });
      await artes.desfazer();
      expect(nomes(artes.ler().artes)).toEqual(['VINHETA ✓']);
      expect(servidor.pedidos).toEqual([
        { tipo: 'arte', arte: 'VINHETA', acao: 'desmarcar' },
        { tipo: 'arte', arte: 'VINHETA', acao: 'marcar' },
      ]);
    });

    it('a recusa do renomear tira o desfazer dele, não o de uma mudança feita depois', async () => {
      const servidor = adaptadorEmMemoria({ artes: [arte('GC'), arte('VINHETA')] });
      const artes = criarArtesDoCard(servidor);
      artes.receber(aberta([arte('GC'), arte('VINHETA')]));
      servidor.recusar('o Trello caiu.');
      servidor.segurar();
      const renomeando = artes.renomear('GC', 'GC NOVO');
      const apagando = artes.apagar('VINHETA');
      await servidor.soltar();
      expect((await renomeando).aviso).toBe('Não mudou o texto da arte: o Trello caiu.');
      await apagando;
      expect(artes.ler().desfazer).toMatchObject({ tipo: 'apagou' });
    });
  });

  it('a fila do card: o pedido de fora das artes e a releitura respeitam o último pedido', async () => {
    const servidor = adaptadorEmMemoria({ artes: [arte('GC')] });
    const artes = criarArtesDoCard(servidor);
    artes.receber(aberta([arte('GC')]));
    const vale = artes.leitura();
    expect(vale()).toBe(true);
    const deFora = artes.entrar();
    expect(deFora.ultimo()).toBe(true);
    servidor.segurar();
    const marcando = artes.marcar('GC');
    // um pedido das artes depois: o de fora não é mais o último, e a releitura de antes não vale
    expect(deFora.ultimo()).toBe(false);
    deFora.sair();
    expect(vale()).toBe(false);
    await servidor.soltar();
    await marcando;
    // a releitura que começa agora vale, e a do pedido das artes em curso não
    const agora = artes.leitura();
    expect(agora()).toBe(true);
    servidor.segurar();
    const outro = artes.marcar('GC');
    expect(artes.leitura()()).toBe(false);
    await servidor.soltar();
    await outro;
  });

  it('a releitura que chega com um pedido a caminho vai de novo quando ele termina, uma vez; a que vale, não', async () => {
    const servidor = adaptadorEmMemoria({ artes: [arte('GC')] });
    const artes = criarArtesDoCard(servidor);
    const reler = vi.fn();
    const salvando = artes.entrar();
    const leve = artes.leitura(reler);
    expect(leve()).toBe(false);
    expect(leve()).toBe(false);
    const outro = artes.entrar();
    salvando.sair();
    expect(reler).not.toHaveBeenCalled();
    outro.sair();
    expect(reler).toHaveBeenCalledTimes(1);
    // o pedido que começou e terminou enquanto a releitura ia: ela vai de novo na hora
    const lenta = artes.leitura(reler);
    artes.entrar().sair();
    expect(reler).toHaveBeenCalledTimes(1);
    expect(lenta()).toBe(false);
    expect(reler).toHaveBeenCalledTimes(2);
    // sem pedido no meio, nada se relê
    expect(artes.leitura(reler)()).toBe(true);
    artes.entrar().sair();
    expect(reler).toHaveBeenCalledTimes(2);
  });

  it('a resposta que não é do último pedido não é entregue às telas, mas o card da tela é', async () => {
    const servidor = adaptadorEmMemoria({ artes: [arte('GC'), arte('VINHETA')] });
    const artes = criarArtesDoCard(servidor);
    artes.receber(aberta([arte('GC'), arte('VINHETA')]));
    const recebidas: (string[] | null)[] = [];
    artes.aoResponder((r) => recebidas.push(r.aberta ? (r.aberta.artesDoCard ?? []).map((a) => a.nome) : null));
    servidor.segurar();
    const um = artes.marcar('GC');
    const dois = artes.marcar('VINHETA');
    await servidor.soltar(0);
    await um;
    await servidor.soltar();
    await dois;
    // o adaptador em memória não devolve o card da tela: só a resposta do último chega
    expect(recebidas).toEqual([['GC', 'VINHETA']]);
  });
});

describe('vários pedidos seguidos na mesma arte', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  type Falha = 'antes de gravar' | 'depois de gravar' | 'recusa' | 'pendurado';
  type Artes = ReturnType<typeof criarArtesDoCard>;

  /** Um servidor como o de verdade: confere a arte quando o pedido chega e grava depois (o Trello), com a demora de cada um. */
  function servidorDeVerdade(inicial: ArteDoCard[], { demora = () => 40, falha = () => null }: { demora?: () => number; falha?: () => Falha | null } = {}) {
    const memoria = adaptadorEmMemoria({ artes: inicial });
    const chegaram: string[] = [];
    const recusa = (status: number, corpo = {}) => Object.assign(new Error(`recusado: ${status}`), { status, corpo });
    const tem = (nome: string) => memoria.ler().artes.some((a) => [a.nome, ...a.itens].includes(nome));
    const agora = () => aberta([...memoria.ler().artes]);
    const pedir: typeof memoria.pedir = async (p) => {
      const como = falha();
      await esperar(demora());
      chegaram.push(p.tipo === 'arte' ? `${p.acao} ${p.arte}` : p.tipo === 'renomear' ? `renomear ${p.antes} ${p.depois}` : p.tipo);
      if (como === 'pendurado') return new Promise(() => {});
      if (como === 'antes de gravar') throw new TypeError('Failed to fetch');
      if (como === 'recusa') throw recusa(502);
      if (p.tipo === 'arte' && p.acao === 'incluir' && tem(p.arte)) throw recusa(409, { aberta: agora() });
      if (p.tipo === 'arte' && (p.acao === 'voltar' ? tem(p.arte) : p.acao !== 'incluir' && !tem(p.arte))) throw recusa(404);
      if (p.tipo === 'renomear' && (!tem(p.antes) || tem(p.depois))) throw recusa(tem(p.antes) ? 409 : 404);
      const antes = memoria.ler().artes;
      await esperar(demora());
      if (p.tipo === 'arte' && p.acao === 'apagar' && !tem(p.arte) && antes.length) throw recusa(502);
      const r = await memoria.pedir(p);
      const resposta = { ...r, aberta: agora() };
      await esperar(demora());
      if (como === 'depois de gravar') throw new TypeError('Failed to fetch');
      return resposta;
    };
    return { pedir, reler: async () => (await esperar(5), agora()), memoria, chegaram };
  }
  async function preparar(inicial: ArteDoCard[], opcoes: Parameters<typeof servidorDeVerdade>[1] = {}) {
    const servidor = servidorDeVerdade(inicial, opcoes);
    const artes = criarArtesDoCard(servidor);
    artes.receber(aberta(inicial));
    const conferir = async (pedidos: Promise<unknown>[], passos = '') => {
      let acabou = false;
      void Promise.all(pedidos).then(() => (acabou = true));
      await vi.advanceTimersByTimeAsync(1_200_000);
      expect(acabou, `preso: ${passos}`).toBe(true);
      expect(artes.ler().artes, passos).toEqual(servidor.memoria.ler().artes);
    };
    return { servidor, artes, conferir };
  }
  const TRES = () => [arte('VINHETA'), arte('GC'), arte('LETTERING')];

  it.each<[string, (a: Artes) => Promise<unknown>, string[], string[]]>([
    ['apagar', (a) => a.apagar('GC'), ['apagar GC', 'incluir GC', 'apagar GC'], ['VINHETA', 'LETTERING']],
    ['marcar', (a) => a.marcar('GC'), ['apagar GC', 'incluir GC', 'marcar GC'], ['VINHETA', 'LETTERING', 'GC ✓']],
    ['renomear', (a) => a.renomear('GC', 'TARJA'), ['apagar GC', 'incluir GC', 'renomear GC TARJA'], ['VINHETA', 'LETTERING', 'TARJA']],
    ['desfazer', (a) => a.desfazer(), ['apagar GC', 'incluir GC'], ['VINHETA', 'LETTERING', 'GC']],
  ])('apagar, incluir e %s antes de o primeiro responder: cada um na vez dele', async (_, depois, pedidos, fim) => {
    const { servidor, artes, conferir } = await preparar(TRES());
    const todos = [artes.apagar('GC'), artes.incluir('GC'), depois(artes)];
    expect(nomes(artes.ler().artes)).toEqual(fim);
    await conferir(todos);
    expect(servidor.chegaram).toEqual(pedidos);
    expect(nomes(artes.ler().artes)).toEqual(fim);
  });

  it('as artes diferentes seguem juntas', async () => {
    const { servidor, artes, conferir } = await preparar(TRES());
    const todos = [artes.apagar('GC'), artes.incluir('GC'), artes.marcar('VINHETA')];
    await vi.advanceTimersByTimeAsync(45);
    expect(servidor.chegaram).toEqual(['apagar GC', 'marcar VINHETA']);
    await conferir(todos);
  });

  it('sem rede, apagar e incluir falham os dois, e a arte continua na tela', async () => {
    const { artes, conferir } = await preparar(TRES(), { falha: () => 'antes de gravar' });
    const todos = [artes.apagar('GC'), artes.incluir('GC')];
    await conferir(todos);
    expect(nomes(artes.ler().artes)).toEqual(['VINHETA', 'GC', 'LETTERING']);
  });

  it('o pedido pendurado falha no prazo, e o seguinte da mesma arte vai', async () => {
    const falhas: Falha[] = ['pendurado'];
    const { servidor, artes, conferir } = await preparar(TRES(), { falha: () => falhas.shift() ?? null });
    const apagando = artes.apagar('GC');
    const marcando = artes.marcar('GC');
    const incluindo = artes.incluir('GC');
    await conferir([apagando, marcando, incluindo]);
    expect(await apagando).toEqual({ ok: false, aviso: 'Não apagou a arte: o servidor não respondeu.' });
    expect(servidor.chegaram[0]).toBe('apagar GC');
    expect(servidor.chegaram).toHaveLength(3);
  });

  it.each(Array.from({ length: Number(process.env.SORTEADAS ?? 60) }, (_, i) => i + 1))('a sequência sorteada %i termina com a tela igual ao servidor', async (semente) => {
    let a = semente * 0x9e3779b1;
    const numero = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
    };
    const um = <T,>(de: readonly T[]) => de[Math.floor(numero() * de.length)];
    const { artes, conferir } = await preparar(TRES(), {
      demora: () => Math.floor(numero() * 60),
      falha: () => (numero() < 0.25 ? um(['antes de gravar', 'depois de gravar', 'recusa', 'pendurado'] as const) : null),
    });
    const passos: string[] = [];
    const pedidos: Promise<unknown>[] = [];
    for (let i = 0; i < 8; i++) {
      const [nome, outro] = [um(['GC', 'GC', 'VINHETA', 'TARJA']), um(['TARJA', 'CARTELA'])];
      const acoes: Record<string, () => Promise<unknown>> = {
        apagar: () => artes.apagar(nome),
        incluir: () => artes.incluir(nome),
        marcar: () => artes.marcar(nome),
        renomear: () => artes.renomear(nome, outro),
        fogo: () => artes.subirFogo(nome),
        desfazer: () => artes.desfazer(),
      };
      const acao = um(Object.keys(acoes));
      passos.push(`${acao} ${nome}${acao === 'renomear' ? ` ${outro}` : ''}`);
      pedidos.push(acoes[acao]());
      const vistas = nomes(artes.ler().artes).map((n) => n.replace(' ✓', ''));
      expect(new Set(vistas).size, `${passos.join(' > ')}: ${vistas}`).toBe(vistas.length);
      await vi.advanceTimersByTimeAsync(um([0, 0, 5, 50]));
    }
    await conferir(pedidos, passos.join(' > '));
  });
});

describe('o adaptador em memória do modo sem servidor', () => {
  it('guarda as artes que o card leu e responde os pedidos sobre elas', async () => {
    const servidor = adaptadorEmMemoria({}, { guardaALeitura: true });
    const artes = criarArtesDoCard(servidor);
    artes.receber(aberta([arte('VINHETA'), arte('GC')]));
    expect(await artes.marcar('GC')).toEqual({ ok: true, aviso: '' });
    expect(nomes(artes.ler().artes)).toEqual(['VINHETA', 'GC ✓']);
    expect(nomes(servidor.ler().artes)).toEqual(['VINHETA', 'GC ✓']);
  });
});

describe('quem pode nas artes', () => {
  it('mexer (marcar e renomear): quem atribui arte ou o designer do card', () => {
    expect(quemPodeNasArtes({ podeAtribuir: true, voce: null, designers: ['Lia Moraes'] }).mexer).toBe(true);
    expect(quemPodeNasArtes({ podeAtribuir: false, voce: 'lia moraes', designers: ['Lia Moraes'] }).mexer).toBe(true);
    expect(quemPodeNasArtes({ podeAtribuir: false, voce: 'Caio Prates', designers: ['Lia Moraes'] }).mexer).toBe(false);
  });

  it('a complexidade e o uso de IA: quem atribui arte (com ou sem a ligação de designer) ou o designer do card', () => {
    expect(quemPodeNasArtes({ podeAtribuir: true, voce: null, designers: [] }).marcas).toBe(true);
    expect(quemPodeNasArtes({ podeAtribuir: false, voce: 'Lia Moraes', designers: ['Lia Moraes'] }).marcas).toBe(true);
    expect(quemPodeNasArtes({ podeAtribuir: false, voce: 'Caio Prates', designers: ['Lia Moraes'] }).marcas).toBe(false);
    expect(quemPodeNasArtes({ podeAtribuir: false, voce: null, designers: ['Lia Moraes'], edita: true }).marcas).toBe(false);
  });

  it('mudar (apagar, incluir, apontar): quem atribui arte com a ligação de designer, ou o designer do card', () => {
    // o administrador sem a ligação de designer mexe, mas não muda
    expect(quemPodeNasArtes({ podeAtribuir: true, voce: null, designers: [] })).toMatchObject({ mexer: true, mudar: false });
    expect(quemPodeNasArtes({ podeAtribuir: true, voce: 'Caio Prates', designers: [] })).toMatchObject({ mexer: true, mudar: true });
    expect(quemPodeNasArtes({ podeAtribuir: false, voce: 'Lia Moraes', designers: ['Lia Moraes'] })).toMatchObject({ mexer: true, mudar: true });
    expect(quemPodeNasArtes({ podeAtribuir: false, voce: null, designers: ['Lia Moraes'] })).toMatchObject({ mexer: false, mudar: false });
  });

  it('#605: editar o texto: quem mexe, qualquer item; quem edita chamadas, só a alteração que incluiu', () => {
    const item = (nome: string, incluidaPorVoce?: boolean) => ({ nome, itens: [nome], feita: false, fogo: 1 as const, ...(incluidaPorVoce ? { incluidaPorVoce } : {}) });
    const editor = quemPodeNasArtes({ podeAtribuir: false, voce: null, designers: ['Lia Moraes'], edita: true });
    expect(editor.editarOTexto(item('ALTERAÇÃO: selo', true))).toBe(true);
    expect(editor.editarOTexto(item('ALTERAÇÃO: sorteio'))).toBe(false);
    expect(editor.editarOTexto(item('VINHETA', true))).toBe(false);
    const designer = quemPodeNasArtes({ podeAtribuir: false, voce: 'Lia Moraes', designers: ['Lia Moraes'] });
    expect(designer.editarOTexto(item('ALTERAÇÃO: sorteio'))).toBe(true);
    expect(designer.editarOTexto(item('VINHETA'))).toBe(true);
    expect(quemPodeNasArtes({ podeAtribuir: false, voce: null, designers: [] }).editarOTexto(item('ALTERAÇÃO: selo', true))).toBe(false);
  });
});

describe('uma instância por card', () => {
  it('as telas que abrem o mesmo card dividem a mesma instância; a última que larga a leva embora', async () => {
    const registro = registroDasArtes(() => adaptadorEmMemoria());
    const largarCard = registro.usar('p1');
    const largarHoje = registro.usar('p1');
    const doCard = registro.de('p1');
    expect(registro.de('p1')).toBe(doCard);
    expect(registro.de('p2')).not.toBe(doCard);
    doCard.receber(aberta([arte('GC')]));
    expect(nomes(registro.de('p1').ler().artes)).toEqual(['GC']);
    largarCard();
    await Promise.resolve();
    expect(registro.de('p1')).toBe(doCard);
    // largar e pegar de novo na mesma hora (o modo estrito do React) fica com a mesma
    largarHoje();
    const deNovo = registro.usar('p1');
    await Promise.resolve();
    expect(registro.de('p1')).toBe(doCard);
    deNovo();
    await Promise.resolve();
    expect(registro.de('p1')).not.toBe(doCard);
  });
});

describe('as Artes do card no Hoje (#481)', () => {
  it('o que se marca pelo Hoje aparece no card aberto: as duas telas usam a mesma instância', async () => {
    const registro = registroDasArtes(() => adaptadorEmMemoria({ artes: [arte('HOJE'), arte('AMANHÃ')] }));
    const largarHoje = registro.usar('p1');
    registro.de('p1').receber(aberta([arte('HOJE'), arte('AMANHÃ')]));
    const largarCard = registro.usar('p1');
    await registro.de('p1').marcar('HOJE');
    expect(nomes(registro.de('p1').ler().artes)).toEqual(['HOJE ✓', 'AMANHÃ']);
    largarHoje();
    largarCard();
  });

  it('a releitura do Hoje que começou antes de um pedido no card não desfaz a marca; a que começa depois vale', async () => {
    const servidor = adaptadorEmMemoria({ artes: [arte('HOJE'), arte('AMANHÃ')] });
    const registro = registroDasArtes(() => servidor);
    const largar = registro.usar('p1');
    const artes = registro.de('p1');
    artes.receber(aberta([arte('HOJE'), arte('AMANHÃ')]));
    const chegou = registro.releitura();
    servidor.segurar();
    const indo = artes.marcar('HOJE');
    // a leitura velha (sem a marca) chega com o pedido a caminho, e de novo depois da resposta: não vale
    chegou('p1', aberta([arte('HOJE'), arte('AMANHÃ')]));
    expect(nomes(artes.ler().artes)).toEqual(['HOJE ✓', 'AMANHÃ']);
    await servidor.soltar();
    await indo;
    chegou('p1', aberta([arte('HOJE'), arte('AMANHÃ')]));
    expect(nomes(artes.ler().artes)).toEqual(['HOJE ✓', 'AMANHÃ']);
    // a releitura que começa depois traz o que outra pessoa mudou
    registro.releitura()('p1', aberta([arte('HOJE', true), arte('AMANHÃ', true)]));
    expect(nomes(artes.ler().artes)).toEqual(['HOJE ✓', 'AMANHÃ ✓']);
    largar();
  });

  it('a releitura do Hoje não faz nascer instância para os cards que só passaram pela tela', async () => {
    let nasceram = 0;
    const registro = registroDasArtes(() => (nasceram++, adaptadorEmMemoria()));
    const chegou = registro.releitura();
    chegou('p1', aberta([arte('HOJE')]));
    chegou('p2', aberta([arte('VINHETA')]));
    expect(nasceram).toBe(0);
    // o card que uma tela passou a usar depois de a releitura começar fica com o que a tela leu
    const largar = registro.usar('p3');
    registro.de('p3').receber(aberta([arte('GC', true)]));
    chegou('p3', aberta([arte('GC')]));
    expect(nomes(registro.de('p3').ler().artes)).toEqual(['GC ✓']);
    largar();
  });
});
