import { describe, expect, it } from 'vitest';
import { ateACategoria, caminhosNoSistema, parteCerta, pastaDaAtracao } from '../src/modelo/caminhoDasPendencias';
import { caminhoInteiro, fimDoCaminho } from '../src/modelo/caminhosDoCard';

/* Os caminhos da aba Atrações das Pendências (#601), com os casos do protótipo: a parte certa (até a pasta da
   categoria), a pasta com o nome da atração, o caminho inteiro e o fim do caminho parado. Servidores, volumes e
   atrações inventados. */

const ESPORTES = ['\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\COPA_DO_BAIRRO', '\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\FUTEBOL\\COPA_DA_PRAIA', '\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\TENIS_DE_MESA'];

describe('a parte certa: até a pasta da categoria', () => {
  it('corta o caminho que as outras atrações da categoria usam na pasta da categoria, com a barra no fim', () => {
    expect(parteCerta(ESPORTES, 'ESPORTES')).toBe('\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\');
  });

  it('o caminho do Mac corta igual, com a barra dele', () => {
    expect(parteCerta(['/Volumes/VFX/PROJETOS/ESPORTES/COPA_DO_BAIRRO', '/Volumes/VFX/PROJETOS/ESPORTES/REMO'], 'ESPORTES')).toBe('/Volumes/VFX/PROJETOS/ESPORTES/');
  });

  it('o mesmo lugar no Windows e no Mac conta junto, escrito como o primeiro', () => {
    expect(parteCerta(['/Volumes/VFX/PROJETOS/ESPORTES/REMO', ESPORTES[0], '\\\\srv-sp\\PROMO_SP\\ESPORTES\\VELA'], 'ESPORTES')).toBe('/Volumes/VFX/PROJETOS/ESPORTES/');
  });

  it('a categoria que não está no caminho não dá parte certa', () => {
    expect(parteCerta(['\\\\srv-ficticio\\VFX\\PROJETOS\\FUTEBOL\\COPA'], 'ESPORTES')).toBeUndefined();
    expect(parteCerta([], 'ESPORTES')).toBeUndefined();
  });

  it('sem a maioria num começo só, não há parte certa', () => {
    expect(parteCerta(['\\\\srv-rj\\VFX\\ESPORTES\\A', '\\\\srv-sp\\PROMO_SP\\ESPORTES\\B'], 'ESPORTES')).toBeUndefined();
    expect(parteCerta(['\\\\srv-rj\\VFX\\ESPORTES\\A', '\\\\srv-rj\\VFX\\ESPORTES\\C', '\\\\srv-sp\\PROMO_SP\\ESPORTES\\B'], 'ESPORTES')).toBe('\\\\srv-rj\\VFX\\ESPORTES\\');
  });

  it('a pasta da categoria se acha sem caixa, sem acento e com o sublinhado no lugar do espaço; vale a última', () => {
    expect(ateACategoria('\\\\srv\\VFX\\Reality_Show\\FAZENDA', 'REALITY SHOW')).toBe('\\\\srv\\VFX\\Reality_Show\\');
    expect(ateACategoria('/Volumes/VFX/MUSICA/2026/música/SHOW', 'MÚSICA')).toBe('/Volumes/VFX/MUSICA/2026/música/');
    expect(ateACategoria('\\\\srv\\VFX\\PROJETOS\\X', '')).toBeUndefined();
  });
});

describe('a pasta com o nome da atração', () => {
  const certo = '\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\';

  it('escrita como as vizinhas: maiúsculas, sem acento e com sublinhado', () => {
    expect(pastaDaAtracao(certo, 'Copa do Sertão', ESPORTES)).toBe(`${certo}COPA_DO_SERTAO`);
  });

  it('as vizinhas com espaço, caixa misturada e acento deixam o nome como é', () => {
    const vizinhas = ['/Volumes/VFX/ESPORTES/Pólo Aquático', '/Volumes/VFX/ESPORTES/Remo de Mar', '/Volumes/VFX/ESPORTES/Ação Total'];
    expect(pastaDaAtracao('/Volumes/VFX/ESPORTES/', 'Vôlei de Praia', vizinhas)).toBe('/Volumes/VFX/ESPORTES/Vôlei de Praia');
  });

  it('sem vizinha de mais de uma palavra, vale o costume das últimas pastas dos outros caminhos', () => {
    const outros = ['\\\\srv\\VFX\\NOVELAS\\TERRA_NOVA', '\\\\srv\\VFX\\NOVELAS\\MAR_ALTO', '\\\\srv\\VFX\\ESPORTES\\REMO'];
    expect(pastaDaAtracao('\\\\srv\\VFX\\ESPORTES\\', 'Copa do Vale', outros)).toBe('\\\\srv\\VFX\\ESPORTES\\COPA_DO_VALE');
  });

  it('a atração sem vizinhas vai em maiúsculas, sem acento e com espaço', () => {
    expect(pastaDaAtracao('\\\\srv\\VFX\\NOVA\\', 'Festa Junina', [])).toBe('\\\\srv\\VFX\\NOVA\\FESTA JUNINA');
  });

  it('sem os caracteres que o Windows recusa', () => {
    expect(pastaDaAtracao(certo, 'Quem: Eu? <Sim>/Não.', ESPORTES)).toBe(`${certo}QUEM_EU_SIM_NAO`);
  });

  it('as vizinhas com hífen entre as palavras dão o hífen', () => {
    const vizinhas = ['/Volumes/VFX/ESPORTES/COPA-DO-BAIRRO', '/Volumes/VFX/ESPORTES/TENIS-DE-MESA', '/Volumes/VFX/ESPORTES/REMO_NA_LAGOA'];
    expect(pastaDaAtracao('/Volumes/VFX/ESPORTES/', 'Copa do Vale', vizinhas)).toBe('/Volumes/VFX/ESPORTES/COPA-DO-VALE');
  });

  it('o nome que não deixa pasta nenhuma não sugere a parte certa sozinha', () => {
    expect(pastaDaAtracao(certo, '???', ESPORTES)).toBeUndefined();
  });
});

describe('o caminho inteiro e o fim do caminho', () => {
  it('só o caminho com servidor, volume ou letra de disco é inteiro', () => {
    expect(caminhoInteiro('\\\\srv\\VFX\\X')).toBe(true);
    expect(caminhoInteiro('//srv/VFX/X')).toBe(true);
    expect(caminhoInteiro(' /Volumes/VFX/X')).toBe(true);
    expect(caminhoInteiro('Z:\\VFX\\X')).toBe(true);
    expect(caminhoInteiro('VFX\\PROJETOS\\X')).toBe(false);
  });

  it('a pasta local e o caminho que começa numa pasta não são inteiros, nos dois sistemas', () => {
    expect(caminhoInteiro('/Users/fulano/Desktop/COPA')).toBe(false);
    expect(caminhoInteiro('/PROJETOS/ESPORTES/X')).toBe(false);
    expect(caminhoInteiro('\\VFX\\X')).toBe(false);
    expect(caminhoInteiro('/VFX/X')).toBe(false);
  });

  it('parado, a raiz de qualquer servidor vira reticências e fica a última pasta', () => {
    expect(fimDoCaminho('\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\')).toBe('…\\ESPORTES\\');
    expect(fimDoCaminho('\\\\srv-sp\\PROMO_SP\\OUTPUT\\ARENA')).toBe('…\\ARENA');
    expect(fimDoCaminho('/Volumes/VFX/PROJETOS/ESPORTES/')).toBe('…/ESPORTES/');
    expect(fimDoCaminho('Z:\\X')).toBe('Z:\\X');
  });
});

describe('os caminhos no sistema de quem vê', () => {
  const caminhos = ['\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\REMO', '/Volumes/VFX/PROJETOS/ESPORTES/VELA', 'Z:\\LOCAL\\X', 'sem raiz'];

  it('no Mac, o caminho de rede vira o do volume; o autocompletar tem os com raiz, sem repetir', () => {
    const { noSistema, referencias } = caminhosNoSistema([...caminhos, '/Volumes/VFX/PROJETOS/ESPORTES/REMO'], 'mac');
    expect(noSistema('\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\')).toBe('/Volumes/VFX/PROJETOS/ESPORTES/');
    expect(referencias).toEqual(['/Volumes/VFX/PROJETOS/ESPORTES/REMO', '/Volumes/VFX/PROJETOS/ESPORTES/VELA', 'Z:\\LOCAL\\X']);
  });

  it('no Windows, o do volume vira o de rede, com o servidor tirado dos outros caminhos', () => {
    const { noSistema } = caminhosNoSistema(caminhos, 'win');
    expect(noSistema('/Volumes/VFX/PROJETOS/ESPORTES/')).toBe('\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\');
    // sem servidor conhecido para o volume, fica como veio
    expect(noSistema('/Volumes/OUTRO/X')).toBe('/Volumes/OUTRO/X');
  });
});
