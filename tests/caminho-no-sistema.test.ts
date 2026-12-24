import { describe, expect, it } from 'vitest';
import { nosDoisSistemas, redesConhecidas } from '../src/modelo/caminhosDaArte';
import { caminhosDoCard } from '../src/modelo/caminhosDoCard';
import { caminhosNoSistema } from '../src/modelo/caminhoDasPendencias';

/* O caminho sai no sistema de quem vê também no card, no Hoje e nos filmes (a mesma regra da ficha da atração): o
   `/Volumes/…` ganha no Windows o servidor do volume, pelas redes conhecidas. Servidor, volumes e atrações inventados. */

const REDES = ['\\\\arte-srv\\PROMO'];
const SEM_RAIZES = { saida: '', projeto: '' };
const MAC = { saida: '/Volumes/PROMO/OUTPUT/{atracao}', projeto: '/Volumes/PROMO/PROJETOS/VEM PRO SHOW' };
const WIN = { saida: '\\\\arte-srv\\PROMO\\OUTPUT\\{atracao}', projeto: '\\\\arte-srv\\PROMO\\PROJETOS\\VEM PRO SHOW' };
const contexto = { atracao: 'VEM PRO SHOW' };
const textos = (pastas: typeof MAC, sistema: 'win' | 'mac', ajuste?: Parameters<typeof caminhosDoCard>[0]['ajuste']) => {
  const c = caminhosDoCard({ claquete: '', pastas: { ...pastas, subpastas: [{ rotulo: 'CRÉDITOS', caminho: 'CRÉDITOS' }, { rotulo: 'SOLTA', caminho: `${pastas.projeto}${sistema === 'win' ? '/SOLTA' : '\\SOLTA'}`, solta: true }] }, raizes: SEM_RAIZES, sistema, contexto, ajuste, caminhosDeRede: REDES });
  return [c.projeto.texto, c.saida.texto, ...c.subpastas.map((s) => s.caminho.texto)];
};

describe('o caminho no sistema de quem vê, no card', () => {
  it('o gravado em /Volumes aparece e se copia como caminho de rede no Windows', () => {
    expect(textos(MAC, 'win')).toEqual([
      '\\\\arte-srv\\PROMO\\PROJETOS\\VEM PRO SHOW',
      '\\\\arte-srv\\PROMO\\OUTPUT\\VEM PRO SHOW',
      '\\\\arte-srv\\PROMO\\OUTPUT\\VEM PRO SHOW\\CRÉDITOS',
      '\\\\arte-srv\\PROMO\\PROJETOS\\VEM PRO SHOW\\SOLTA',
    ]);
  });
  it('o gravado como caminho de rede aparece e se copia em /Volumes no Mac', () => {
    expect(textos(WIN, 'mac')).toEqual([
      '/Volumes/PROMO/PROJETOS/VEM PRO SHOW',
      '/Volumes/PROMO/OUTPUT/VEM PRO SHOW',
      '/Volumes/PROMO/OUTPUT/VEM PRO SHOW/CRÉDITOS',
      '/Volumes/PROMO/PROJETOS/VEM PRO SHOW/SOLTA',
    ]);
  });
  it('a exceção do card também', () => {
    const [projeto, saida] = textos(WIN, 'win', { saida: '/Volumes/PROMO/À MÃO', projeto: '\\\\Volumes\\PROMO\\TORTO' });
    expect([projeto, saida]).toEqual(['\\\\arte-srv\\PROMO\\TORTO', '\\\\arte-srv\\PROMO\\À MÃO']);
  });
  it('sem o servidor do volume, o caminho fica como está', () => {
    const c = caminhosDoCard({ claquete: '', pastas: { saida: '/Volumes/OUTRO/OUTPUT', projeto: '' }, raizes: SEM_RAIZES, sistema: 'win', caminhosDeRede: REDES });
    expect(c.saida.texto).toBe('/Volumes/OUTRO/OUTPUT');
  });
});

describe('as redes conhecidas: o servidor de cada volume, sem os em dúvida', () => {
  const a = (servidor: string, volume = 'PROMO') => [`\\\\${servidor}\\${volume}\\X`];
  it('o que mais atrações usam', () => {
    expect(redesConhecidas([a('um'), a('dois'), a('dois')])).toEqual(['\\\\dois\\promo']);
  });
  it('no empate, nenhum, nem o dos outros caminhos', () => {
    expect(redesConhecidas([a('um'), a('dois')], [a('um')[0]])).toEqual([]);
    expect(caminhosNoSistema([a('um')[0], a('dois')[0]], 'win').noSistema('/Volumes/PROMO/Y')).toBe('/Volumes/PROMO/Y');
  });
  it('o volume que nenhuma atração usa vale o dos outros caminhos', () => {
    expect(redesConhecidas([a('um')], [a('dois')[0], a('filmes', 'ACERVO')[0]])).toEqual(['\\\\um\\promo', '\\\\filmes\\acervo']);
  });
  it('o //Volumes torto é o caminho do Mac, não o servidor "Volumes"', () => {
    expect(nosDoisSistemas('\\\\Volumes\\PROMO\\X')).toEqual({ win: '', mac: '/Volumes/PROMO/X' });
  });
});
