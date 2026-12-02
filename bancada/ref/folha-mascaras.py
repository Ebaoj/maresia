# Máscaras das folhas novas da cabeça (02/12/2026) -> cabelo-mascaras.bin/json, lidas por cabelo-gerar.mjs.
# Classes: 0 fundo, 1 pele, 2 cabelo. Vistas de frente, perfil e costas recortadas da folha de 5 vistas
# (coordenadas da própria folha: coluna = x da folha); a vista de cima vem da folha do cabelo separado,
# reamostrada para (fx, sx) da folha de 5 vistas pela caixa do cabelo de frente (largura) e de perfil (fundo).
# python3 -I bancada/ref/folha-mascaras.py
import json, numpy as np
from pathlib import Path
from PIL import Image
from scipy import ndimage as nd

R = Path(__file__).parent

def figura(arq):
    a = np.asarray(Image.open(arq).convert('RGB')).astype(np.float32)
    mx, mn = a.max(2), a.min(2)
    sat = (mx - mn) / np.maximum(mx, 1)
    m = (sat > 0.16) | (mx < 70)
    m = nd.binary_opening(m, iterations=1)
    m = nd.binary_fill_holes(nd.binary_closing(m, iterations=2))
    lab, n = nd.label(m)
    tam = nd.sum(m, lab, range(1, n + 1))
    return a, np.isin(lab, 1 + np.where(tam > 3000)[0])

def classes(a, m):
    # cabelo escuro, pele laranja: limiar de Otsu na luminância; olhos, sobrancelhas e narinas (manchas pequenas) voltam a ser pele
    L = a @ [0.3, 0.59, 0.11]
    hist, _ = np.histogram(L[m], 256, (0, 256)); p = hist / hist.sum(); w = np.cumsum(p); mu = np.cumsum(p * np.arange(256))
    t = np.argmax((mu[-1] * w - mu) ** 2 / np.maximum(w * (1 - w), 1e-9))
    cab = nd.binary_opening(m & (L < t), iterations=2)
    lab, n = nd.label(cab)
    tam = nd.sum(cab, lab, range(1, n + 1))
    cab = np.isin(lab, 1 + np.where(tam > 1500)[0])
    c = np.zeros(m.shape, np.uint8); c[m] = 1; c[cab] = 2
    return c

# vistas na folha de 5 vistas (colunas) e o centro de cada uma
VISTAS = {'frente': (140, 508), 'perfil': (870, 1250), 'costas': (1280, 1640)}
CX_COSTAS = 1458  # centro do pescoço de costas
if __name__ == '__main__':
    a5, m5 = figura(R / 'folha-cabeca-5vistas.jpg')
    c5 = classes(a5, m5)
    H = c5.shape[0]
    partes, meta = [], {'h': H, 'vistas': {}, 'ordem': [], 'cxCostas': CX_COSTAS}
    for k, (x0, x1) in VISTAS.items():
        partes.append(c5[:, x0:x1].copy()); meta['vistas'][k] = {'x0': x0, 'w': x1 - x0}; meta['ordem'].append(k)
    # caixa do cabelo de frente (largura) e de perfil (fundo, da nuca à franja)
    fr = c5[:, 140:508] == 2; xs = np.where(fr.any(0))[0]; hf0, hf1 = xs[0] + 140, xs[-1] + 140
    pf = c5[:, 870:1250] == 2; xs = np.where(pf.any(0))[0]; hp0, hp1 = xs[0] + 870, xs[-1] + 870
    ab, mb = figura(R / 'folha-cranio-cabelo.jpg')
    cb = classes(ab, mb)
    cima = cb[440:, 1300:1720] > 0  # cabelo de cima (a folha só tem cabelo nessa vista)
    ys, xs = np.where(cima); t0, t1, l0, l1 = ys.min(), ys.max(), xs.min(), xs.max()
    FXA, SXA, N = 140, 870, 380
    fxg = np.arange(FXA, FXA + N); sxg = np.arange(SXA, SXA + N)
    xt = np.round(l0 + (fxg - hf0) / (hf1 - hf0) * (l1 - l0)).astype(int)
    yt = np.round(t0 + (sxg - hp0) / (hp1 - hp0) * (t1 - t0)).astype(int)  # de cima: a nuca em cima, a testa embaixo
    ok_x = (xt >= 0) & (xt < cima.shape[1]); ok_y = (yt >= 0) & (yt < cima.shape[0])
    C = np.zeros((N, N), np.uint8)  # linhas = sx, colunas = fx
    C[np.ix_(ok_y, ok_x)] = cima[np.ix_(yt[ok_y], xt[ok_x])] * 2
    partes.append(C); meta['cima'] = {'fx0': FXA, 'sx0': SXA, 'n': N}
    meta['caixa'] = {'frente': [int(hf0), int(hf1)], 'perfil': [int(hp0), int(hp1)]}
    (R / 'cabelo-mascaras.bin').write_bytes(b''.join(p.tobytes() for p in partes))
    (R / 'cabelo-mascaras.json').write_text(json.dumps(meta))
    print(json.dumps(meta))
