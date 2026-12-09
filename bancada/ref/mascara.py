# máscara do menino numa folha de fundo cinza liso, e as vistas separadas por colunas vazias
import numpy as np
from PIL import Image
from scipy import ndimage as nd

def mascara(arq):
    a = np.asarray(Image.open(arq).convert('RGB')).astype(np.float32)
    h, w, _ = a.shape
    # fundo: mediana das bordas (o cinza tem um leve degradê: estimar por coluna)
    borda = np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3)])
    bg = np.median(borda, axis=0)
    d = np.linalg.norm(a - bg, axis=2)
    mx, mn = a.max(2), a.min(2)
    sat = (mx - mn) / np.maximum(mx, 1)
    m = (d > 30) | (sat > 0.13)
    m = nd.binary_opening(m, iterations=1)
    m = nd.binary_fill_holes(nd.binary_closing(m, iterations=2))
    lab, n = nd.label(m)
    tam = nd.sum(m, lab, range(1, n + 1))
    keep = np.isin(lab, 1 + np.where(tam > 0.002 * h * w)[0])
    return a, keep

def vistas(m):
    col = m.any(0)
    xs = np.where(col)[0]
    blocos, ini = [], xs[0]
    for p, q in zip(xs[:-1], xs[1:]):
        if q - p > 8: blocos.append((ini, p)); ini = q
    blocos.append((ini, xs[-1]))
    return blocos

if __name__ == '__main__':
    for f in ['corpo.png', 'cabeca.png']:
        a, m = mascara(f)
        b = vistas(m)
        print(f, 'vistas', b)
        for (x0, x1) in b:
            ys = np.where(m[:, x0:x1 + 1].any(1))[0]
            print('  x', x0, x1, 'y', ys[0], ys[-1], 'altura', ys[-1] - ys[0])
        Image.fromarray((m * 255).astype(np.uint8)).save(f.replace('.png', '-mascara.png'))
