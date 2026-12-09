# Desenha os mapas de relevo de resto.mjs: Tripo, nosso e a diferença (vermelho = o Tripo sai mais, azul = nós saímos
# mais; branco = até 1 mm; saturado em 6 mm), com grade de 1 cm. python3 -I relevo.py relevo.json saida.png
import json, sys
import numpy as np
from PIL import Image, ImageDraw
M = json.load(open(sys.argv[1]))
paineis = []
for nome in ('frente', 'lado', 'tras'):
    m = M[nome]; nx, ny = m['nx'], m['ny']
    def cinza(a):
        a = np.array(a, dtype=float).reshape(ny, nx); v = np.nanmin(a), np.nanmax(a)
        g = np.where(np.isnan(a), 0, (a - v[0]) / (v[1] - v[0] + 1e-9) * 200 + 40)
        return np.stack([g, g, g], -1)
    d = np.array(m['dif'], dtype=float).reshape(ny, nx)
    r = np.clip(d / 6, -1, 1); im = np.ones((ny, nx, 3)) * 255
    im[..., 1] = 255 * (1 - np.abs(r)); im[..., 0] = np.where(r < 0, 255 * (1 + r), 255); im[..., 2] = np.where(r > 0, 255 * (1 - r), 255)
    im[np.abs(d) < 1] = 255; im[np.isnan(d)] = 90
    for a in (cinza(m['tripo']), cinza(m['nosso']), im):
        I = Image.fromarray(a.astype(np.uint8)).resize((nx * 3, ny * 3), Image.NEAREST); dr = ImageDraw.Draw(I)
        for k in range(0, nx, 5): dr.line([(k * 3, 0), (k * 3, ny * 3)], fill=(0, 120, 160) if (k * 2 - 110) % 50 else (0, 60, 90))
        for k in range(0, ny, 5): dr.line([(0, k * 3), (nx * 3, k * 3)], fill=(0, 120, 160) if (240 - k * 2) % 50 else (0, 60, 90))
        dr.text((4, 4), nome, fill=(0, 0, 0)); paineis.append(I)
W = paineis[0].width; H = paineis[0].height
o = Image.new('RGB', (W * 3, H * 3), (255, 255, 255))
for i, p in enumerate(paineis): o.paste(p, ((i % 3) * W, (i // 3) * H))
o.save(sys.argv[2])
