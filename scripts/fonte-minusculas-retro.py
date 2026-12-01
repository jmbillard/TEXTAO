"""As minúsculas do logo no Retrô (#316): a Silkscreen só tem maiúsculas (o "e" dela é o mesmo desenho do "E"), então
este script desenha o "e", o "i", o "r" e o "o" na mesma grade dela (o pixel de 125 unidades, as hastes de 2 pixels do
negrito, as maiúsculas com 5 pixels de altura e as minúsculas com 4) e grava um subconjunto só com essas quatro letras
em `src/fontes/silkscreen-minusculas.woff2`. O CSS do Retrô usa esse subconjunto antes da Silkscreen no logo; as outras
letras continuam vindo da Silkscreen.

Rodar (precisa do fontTools com o brotli): python3 scripts/fonte-minusculas-retro.py
"""
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

PIXEL = 125  # o pixel da Silkscreen (1000 unidades por em)
# as letras, de cima para baixo; a última linha fica na linha de base. "#" é um pixel aceso.
LETRAS = {
    'e': ['.###.', '##.##', '####.', '.####'],
    'i': ['##', '..', '..', '##', '##', '##'],
    'r': ['####.', '##.##', '##...', '##...'],
    'o': ['.###.', '##.##', '##.##', '.###.'],
}


def desenhar(linhas):
    """Um quadrado por pixel aceso, deslocado 1 pixel à direita (o recuo da Silkscreen), em sentido horário."""
    pen = TTGlyphPen(None)
    altura = len(linhas)
    for i, linha in enumerate(linhas):
        y = (altura - 1 - i) * PIXEL
        for j, c in enumerate(linha):
            if c != '#':
                continue
            x = (j + 1) * PIXEL
            pen.moveTo((x, y))
            pen.lineTo((x, y + PIXEL))
            pen.lineTo((x + PIXEL, y + PIXEL))
            pen.lineTo((x + PIXEL, y))
            pen.closePath()
    return pen.glyph()


def main():
    nomes = ['.notdef', *LETRAS]
    fb = FontBuilder(1000, isTTF=True)
    fb.setupGlyphOrder(nomes)
    fb.setupCharacterMap({ord(c): c for c in LETRAS})
    glifos = {'.notdef': TTGlyphPen(None).glyph(), **{c: desenhar(l) for c, l in LETRAS.items()}}
    fb.setupGlyf(glifos)
    # a largura: 1 pixel de recuo, o desenho e 1 pixel de folga (como na Silkscreen: o "O" com 7 pixels, o "I" com 4)
    larguras = {'.notdef': 500, **{c: (len(l[-1]) + 2) * PIXEL for c, l in LETRAS.items()}}
    fb.setupHorizontalMetrics({n: (larguras[n], getattr(glifos[n], 'xMin', 0)) for n in nomes})
    # as métricas verticais da Silkscreen, para a linha não mudar de altura
    fb.setupHorizontalHeader(ascent=1030, descent=-370)
    fb.setupNameTable({'familyName': 'Silkscreen minusculas', 'styleName': 'Bold'})
    fb.setupOS2(usWeightClass=700, sTypoAscender=1030, sTypoDescender=-370, usWinAscent=1030, usWinDescent=370, sxHeight=4 * PIXEL, sCapHeight=5 * PIXEL)
    fb.setupPost()
    fb.font.flavor = 'woff2'
    destino = Path(__file__).resolve().parent.parent / 'src' / 'fontes' / 'silkscreen-minusculas.woff2'
    fb.save(str(destino))
    print(destino, destino.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
