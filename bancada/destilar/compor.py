# Junta as fotos de fotos.mjs numa comparação: Tripo (régua) em cima, a nossa no meio e, embaixo, a diferença de
# forma (as duas pintadas com a mesma tinta de normais; cinza = igual, cor forte = a superfície vira para outro lado).
# python3 -I compor.py pasta-cores pasta-normais saida.png "texto do rodapé"
import sys
import numpy as np
from PIL import Image, ImageDraw
cor, nor, saida, texto = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else ''
V = ['frente', 'tres', 'perfil', 'cima', 'costas']
esc = 0.5
w, h = int(600 * esc), int(660 * esc)
o = Image.new('RGB', (w * len(V), h * 3 + 40), (255, 255, 255))
d = ImageDraw.Draw(o)
for i, v in enumerate(V):
    a = Image.open(f'{cor}/tripo-{v}.png').convert('RGB').resize((w, h))
    b = Image.open(f'{cor}/nosso-{v}.png').convert('RGB').resize((w, h))
    na = np.asarray(Image.open(f'{nor}/tripo-{v}.png').convert('RGB').resize((w, h))).astype(float)
    nb = np.asarray(Image.open(f'{nor}/nosso-{v}.png').convert('RGB').resize((w, h))).astype(float)
    fundo = np.array([196, 196, 198.0])
    fa = np.abs(na - fundo).sum(-1) < 6; fb = np.abs(nb - fundo).sum(-1) < 6
    dif = np.abs(na - nb).sum(-1) / 3
    im = np.full((h, w, 3), 235.0)
    so = fa ^ fb # só um dos dois tem figura: a silhueta diferente
    im[so] = [40, 90, 200]
    ambos = ~fa & ~fb
    k = np.clip(dif / 60, 0, 1)[ambos]
    im[ambos] = np.stack([150 + 105 * k, 150 * (1 - k), 150 * (1 - k)], -1)
    o.paste(a, (i * w, 0)); o.paste(b, (i * w, h)); o.paste(Image.fromarray(im.astype(np.uint8)), (i * w, 2 * h))
    d.text((i * w + 4, 4), v, fill=(0, 0, 0))
d.text((4, h + 4), 'nossa (código)', fill=(0, 0, 0)); d.text((4, 4 + 14), 'Tripo (régua)', fill=(0, 0, 0))
d.text((4, 2 * h + 4), 'diferença: vermelho = normal diferente, azul = silhueta diferente', fill=(0, 0, 0))
d.text((6, 3 * h + 12), texto, fill=(0, 0, 0))
o.save(saida)
