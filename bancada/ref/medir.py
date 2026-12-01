# Mede o neto na folha de modelo (frente e perfil, mesma escala) e escreve a receita de volumes em fatias.
# uso: python3 -I medir.py corpo.png saida.json
# Cada fatia (1 cm) de cada parte vira um elipsoide: largura pela vista de frente, profundidade pelo perfil, cor pela
# maioria dos pixels da fatia. Os ossos saem dos pontos medidos (axila, gancho, pulso, tornozelo).
import json, sys
import numpy as np
from PIL import Image
from mascara import mascara, vistas

ALTURA = 1.36   # metros, do alto do cabelo à sola
PASSO = 0.01    # fatia

arq, saida = sys.argv[1], sys.argv[2]
a, m = mascara(arq)
vs = vistas(m)
(fx0, fx1), (sx0, sx1) = vs[0], vs[1]
F, S = m[:, fx0:fx1 + 1], m[:, sx0:sx1 + 1]
AF, AS = a[:, fx0:fx1 + 1], a[:, sx0:sx1 + 1]
ys = np.where(F.any(1))[0]
topo, sola = ys[0], ys[-1]
esc = ALTURA / (sola - topo)          # m por pixel
def Y(py): return (sola - py) * esc   # altura em metros

def corridas(linha, minimo=3):
    xs = np.where(linha)[0]
    if len(xs) == 0: return []
    out, ini = [], xs[0]
    for p, q in zip(xs[:-1], xs[1:]):
        if q - p > 1:
            if p - ini + 1 >= minimo: out.append((ini, p))
            ini = q
    if xs[-1] - ini + 1 >= minimo: out.append((ini, xs[-1]))
    return out

# centro do corpo na frente: meio do vão entre as pernas na altura do joelho (~0,3 H)
lj = sola - int(0.3 * (sola - topo))
cr = corridas(F[lj])
pernas = sorted(cr, key=lambda r: -(r[1] - r[0]))[:2]
cx = (min(p[0] for p in pernas) + max(p[1] for p in pernas)) / 2
# centro em z no perfil: meio do tronco na altura da barriga (~0,55 H)
lb = sola - int(0.55 * (sola - topo))
r = max(corridas(S[lb]), key=lambda r: r[1] - r[0])
cz = (r[0] + r[1]) / 2
def X(px): return (px - cx) * esc
def Z(px): return (px - cz) * esc

# classe de cada pixel: pele (laranja saturado), cabelo (escuro), pano (o resto); camisa e calça pela listra:
# nas linhas da camisa a listra lilás deixa o azul perto do vermelho (p90 de b-r acima de -60), na calça não
def classes(A, M):
    mx, mn = A.max(2), A.min(2)
    sat, val = (mx - mn) / np.maximum(mx, 1), mx / 255
    c = np.full(M.shape, -1, np.int8)
    c[M] = 2
    c[M & (sat >= 0.65) & (val > 0.45)] = 0
    c[M & (val <= 0.45)] = 1
    return c
CF, CS = classes(AF, F), classes(AS, S)
bmr = AF[:, :, 2] - AF[:, :, 0]
linha_camisa = np.zeros(F.shape[0], bool)
for py in range(topo, sola):
    xs = np.where(CF[py] == 2)[0]
    if len(xs) > 10: linha_camisa[py] = np.percentile(bmr[py, xs], 90) > -60
# a barra da camisa: a última linha de camisa descendo do peito (antes de uma faixa longa de calça)
barra = None
for py in range(topo + int(0.4 * (sola - topo)), sola):
    if not linha_camisa[py] and not linha_camisa[py:py + 25].any(): barra = py; break
def grupo(py, px0, px1, braco=False):
    c = CF[max(0, py - 2):py + 3, px0:px1 + 1].ravel()
    c = c[c >= 0]
    if len(c) == 0: return 'pele'
    k = np.bincount(c, minlength=3).argmax()
    if k == 0: return 'pele'
    if k == 1: return 'cabelo'
    return 'camisa' if (braco or py < barra) else 'calca'
def mediana(sel): return np.median(AF[sel].reshape(-1, 3), axis=0)
rows = np.arange(F.shape[0])[:, None]
camisa_px = (CF == 2) & (rows < barra)
pal = {
    'pele': mediana(CF == 0), 'cabelo': mediana(CF == 1),
    'camisa': mediana(camisa_px & (bmr < -60)), 'listra': mediana(camisa_px & (bmr >= -45)),
    'calca': mediana((CF == 2) & (rows >= barra)),
}

# ------------------------------------------------ pontos de referência pela contagem de corridas
linhas = list(range(sola, topo, -1))
n_corr = {py: len(corridas(F[py])) for py in linhas}
# gancho: subindo das pernas, a primeira linha onde a parte do meio vira uma corrida só (com braços: 3 corridas)
def partes(py):
    cr = corridas(F[py])
    if not cr: return {}
    # o tronco/perna: corridas que cruzam ou ficam perto do centro; braços: as de fora
    meio = [c for c in cr if c[0] <= cx + 60 / 1 and c[1] >= cx - 60]
    return cr
# altura do gancho: as duas pernas se juntam
gancho = None
for py in linhas[int(0.1 * len(linhas)):]:
    cr = [c for c in corridas(F[py]) if abs((c[0] + c[1]) / 2 - cx) < 0.12 / esc]
    if len(cr) == 1 and cr[0][0] < cx < cr[0][1]: gancho = py; break
# axila: subindo, os braços deixam de estar soltos (a linha vira uma corrida só)
axila = None
for py in range(gancho, topo, -1):
    if len(corridas(F[py])) == 1: axila = py; break
# fim das mãos: descendo, a última linha com corrida bem longe do centro
fim_mao = None
for py in range(axila, gancho + int(0.3 / esc)):
    longe = [c for c in corridas(F[py]) if abs((c[0] + c[1]) / 2 - cx) > 0.13 / esc]
    if longe: fim_mao = py
# pescoço: a corrida mais estreita entre a axila e o alto da cabeça (na metade de cima)
larg = {py: (lambda c: c[1] - c[0])(max(corridas(F[py]), key=lambda c: c[1] - c[0])) for py in range(topo + 5, axila)}
faixa = [py for py in larg if Y(py) > Y(axila) + 0.05 and Y(py) < Y(axila) + 0.25]
pescoco = min(faixa, key=lambda py: larg[py])

pts = {k: round(Y(v), 3) for k, v in dict(gancho=gancho, axila=axila, fim_mao=fim_mao, pescoco=pescoco, barra=barra).items()}
print('escala', esc, 'pontos', pts, file=sys.stderr)

# ------------------------------------------------ fatias
vol = []
def lado_de(xm): return 'E' if xm > 0 else 'D'   # o neto olha para +z: a esquerda dele é +x (na folha, à direita de quem vê)
def perfil_z(py, quem='maior'):
    cr = corridas(S[py])
    if not cr: return None
    c = max(cr, key=lambda c: c[1] - c[0])
    return Z(c[0]), Z(c[1])

yG, yA, yM, yP = Y(gancho), Y(axila), Y(fim_mao), Y(pescoco)
# o pulso: onde o braço é mais fino na metade de baixo do braço
for py in range(sola - 1, topo, -int(round(PASSO / esc))):
    y = Y(py)
    cr = corridas(F[py])
    if not cr: continue
    pz = perfil_z(py)
    if y > yP + 0.03 and pz:
        # cabeça: cabelo e pele separados pixel a pixel, nas duas vistas (a fatia de cabelo vai de trás até a franja,
        # a de pele vai da orelha até a ponta do nariz)
        # cabeça: a fatia é a silhueta inteira (frente e perfil); a cor sai depois pela projeção da folha
        ef = max(cr, key=lambda c: c[1] - c[0]); es = max(corridas(S[py]), key=lambda c: c[1] - c[0])
        xa, xb, za, zb = X(ef[0]), X(ef[1] + 1), Z(es[0]), Z(es[1] + 1)
        vol.append({'f': 'elipsoide', 'c': [round((xa + xb) / 2, 4), round(y, 4), round((za + zb) / 2, 4)], 'r': [round((xb - xa) / 2, 4), round(PASSO * 1.5, 4), round((zb - za) / 2, 4)], 'g': 'pele', 'osso': 'cabeca', 'k': 0.02})
        continue
    for c in cr:
        xa, xb = X(c[0]), X(c[1] + 1)
        xc, rx = (xa + xb) / 2, (xb - xa) / 2
        meio = xa < 0.02 and xb > -0.02
        braco = (y > yM - 0.005) and (y < yA) and not meio and abs(xc) > 0.07
        g = grupo(py, c[0], c[1], braco)
        if braco:
            # braço: seção quase redonda, um pouco à frente do centro do tronco
            zc, rz = (pz[0] + pz[1]) / 2 if pz else 0, rx * 0.92
            l = lado_de(xc)
            frac = (yA - y) / max(1e-6, yA - yM)
            if y < yM + 0.075: osso = 'mao' + l; rz = rx * 0.45
            elif frac < 0.45: osso = 'ombro' + l
            else: osso = 'cotovelo' + l
        else:
            if not pz: continue
            zc, rz = (pz[0] + pz[1]) / 2, (pz[1] - pz[0]) / 2
            if y < yG:
                l = lado_de(xc)
                if y < 0.085: osso = 'pe' + l
                elif y < yG * 0.53: osso = 'joelho' + l
                else: osso = 'coxa' + l
            elif y < yG + 0.08: osso = 'raiz'
            elif y < yA - 0.07: osso = 'coluna'
            elif y < yP: osso = 'peito'
            elif y < yP + 0.04: osso = 'pescoco'
            else: osso = 'cabeca'
            if y < yG and pz:
                # as duas pernas aparecem juntas no perfil: profundidade de uma perna
                pass
        vol.append({'f': 'elipsoide', 'c': [round(xc, 4), round(y, 4), round(zc, 4)], 'r': [round(max(rx, 0.004), 4), round(PASSO * 1.5, 4), round(max(rz, 0.004), 4)], 'g': g, 'osso': osso, 'k': 0.02})

# ossos
def meio_braco(y):
    py = int(round(sola - y / esc))
    cr = [c for c in corridas(F[py]) if X((c[0] + c[1]) / 2) > 0.07]
    return X((cr[0][0] + cr[0][1]) / 2) if cr else 0.15
def meio_perna(y):
    py = int(round(sola - y / esc))
    cr = [c for c in corridas(F[py]) if 0 < X((c[0] + c[1]) / 2) < 0.13]
    return X((cr[0][0] + cr[0][1]) / 2) if cr else 0.07
yCot = yA - 0.45 * (yA - yM)
yPulso = yM + 0.075
yJoe = yG * 0.53
ossos = [
    ['raiz', None, [0, yG + 0.05, 0]],
    ['coluna', 'raiz', [0, yG + 0.12, 0]],
    ['peito', 'coluna', [0, yA - 0.05, 0]],
    ['pescoco', 'peito', [0, yP - 0.005, 0]],
    ['cabeca', 'pescoco', [0, yP + 0.04, 0]],
]
for s, l in ((1, 'E'), (-1, 'D')):
    ossos += [
        ['ombro' + l, 'peito', [s * (meio_braco(yA - 0.01) - 0.01), yA + 0.035, 0]],
        ['cotovelo' + l, 'ombro' + l, [s * meio_braco(yCot), yCot, 0]],
        ['mao' + l, 'cotovelo' + l, [s * meio_braco(yPulso), yPulso, 0]],
        ['coxa' + l, 'raiz', [s * meio_perna(yG - 0.03), yG - 0.01, 0]],
        ['joelho' + l, 'coxa' + l, [s * meio_perna(yJoe), yJoe, 0]],
        ['pe' + l, 'joelho' + l, [s * meio_perna(0.09), 0.085, 0]],
    ]
for o in ossos: o[2] = [round(v, 4) for v in o[2]]
from PIL import Image as _I
from scipy import ndimage as _nd
def so_a_massa(C):
    # o cabelo é a maior mancha escura; olhos, sobrancelhas e boca (manchas pequenas) voltam a ser pele
    C = C.copy()
    lab, n = _nd.label(C == 1)
    if n > 1:
        tam = _nd.sum(np.ones_like(lab), lab, range(1, n + 1))
        for i, t in enumerate(tam):
            if t < 0.2 * tam.max(): C[lab == i + 1] = 0
    return C
# o rosto: manchas claras (branco do olho) acima do pescoço, na vista de frente
cab = so_a_massa(CF); cab[pescoco:] = -1
lab, n = _nd.label(cab == 2)
manchas = sorted([(_nd.sum(np.ones_like(lab), lab, i), _nd.center_of_mass(lab == i, labels=None), i) for i in range(1, n + 1)], key=lambda t: -t[0])
def cercada_de_pele(i):
    anel = _nd.binary_dilation(lab == i, iterations=3) & (lab != i)
    return (cab[anel] == 0).mean() > 0.6
manchas = [m for m in manchas if cercada_de_pele(m[2])]
olhos = [m for m in manchas if m[0] > 15 and abs(m[1][1] - cx) * esc < 0.07 and Y(m[1][0]) > Y(pescoco) + 0.1][:2]
rosto = {}
if len(olhos) == 2:
    (_, (y1, x1), i1), (_, (y2, x2), i2) = olhos
    ys_, xs_ = np.where(lab == i1)
    rosto['olhoX'] = round(abs(x1 - x2) / 2 * esc, 4)
    rosto['olhoY'] = round(Y((y1 + y2) / 2), 4)
    rosto['olhoRaioX'] = round((xs_.max() - xs_.min() + 1) / 2 * esc * 1.1, 4)
    rosto['olhoRaioY'] = round((ys_.max() - ys_.min() + 1) / 2 * esc * 1.25, 4)
# boca: a mancha clara no meio, abaixo dos olhos
boca = [m for m in manchas if abs(m[1][1] - cx) * esc < 0.02 and Y(m[1][0]) < rosto.get('olhoY', 9) - 0.03]
if boca: rosto['bocaY'] = round(Y(boca[0][1][0]), 4)
# ponta do nariz: o ponto mais à frente do perfil entre os olhos e a boca
if 'bocaY' in rosto:
    faixa_ = range(int(sola - rosto['olhoY'] / esc), int(sola - rosto['bocaY'] / esc))
    fr = max(faixa_, key=lambda py: np.where(S[py])[0].max())
    rosto['narizY'] = round(Y(fr), 4); rosto['narizZ'] = round(Z(np.where(S[fr])[0].max()), 4)
print('rosto', rosto, file=sys.stderr)
def mapa(C, A):
    C = so_a_massa(C)
    C[:pescoco][C[:pescoco] == 2] = 0   # na cabeça não há pano: o branco do olho e o brilho do cabelo viram pele
    g = np.full(C.shape, 255, np.uint8)
    g[C == 0] = 0; g[C == 1] = 1
    rows = np.arange(C.shape[0])[:, None]
    g[(C == 2) & (rows < barra)] = 2; g[(C == 2) & (rows >= barra)] = 3
    return g
(bx0, bx1) = vs[2]
B, AB = m[:, bx0:bx1 + 1], a[:, bx0:bx1 + 1]
crb = sorted(corridas(B[lj]), key=lambda r: -(r[1] - r[0]))[:2]
cxb = (min(p[0] for p in crb) + max(p[1] for p in crb)) / 2
_I.fromarray(np.concatenate([mapa(CF, AF), mapa(CS, AS), mapa(classes(AB, B), AB)], 1)).save(saida.replace('.json', '-classes.png'))
proj = {'esc': esc, 'sola': int(sola), 'cx': float(cx), 'cz': float(cz) + F.shape[1], 'cxb': float(cxb) + F.shape[1] + S.shape[1], 'larg': int(F.shape[1] + S.shape[1] + B.shape[1]), 'alt': int(F.shape[0])}
cores = {k: [round(float(c) / 255, 3) for c in v] for k, v in pal.items()}
json.dump({'altura': ALTURA, 'pontos': pts, 'cores': cores, 'proj': proj, 'rosto': rosto, 'volumes': vol, 'ossos': ossos}, open(saida, 'w'), indent=0)
print(len(vol), 'volumes', file=sys.stderr)
