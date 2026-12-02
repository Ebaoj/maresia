// A malha e a tinta da cabeça do neto (separadas de cabeca.js em 01/12/2026 para o corpo reaproveitar).
import * as THREE from 'three'
import { NETO } from './cabeca-forma.js'
// Todas as funções recebem a forma (F, de criarForma): sem ela, é o neto. ?forma=tripo usa cabeca-forma-tripo.js.

// ------------------------------------------------------------------ malha
export function grade(nu, nv, ponto, fechadoU = true) {
  const pos = [], uv = [], idx = []
  const cols = fechadoU ? nu : nu + 1
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) {
    const u = i / nu, v = j / nv
    pos.push(...ponto(u, v)); uv.push(u, v)
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * cols + i, b = j * cols + ((i + 1) % cols), c = (j + 1) * cols + i, d = (j + 1) * cols + ((i + 1) % cols)
    idx.push(a, c, b, b, c, d)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}
export function cabeca(nu = 160, nv = 210, F = NETO) {
  // u = 0 é a frente; o seno dá +x para a esquerda do neto
  const g = grade(nu, nv, (u, v) => F.pontoCabeca(u, v))
  g.computeVertexNormals()
  return g
}
// orelha: concha (frente, virada para fora) + casca de trás, coladas na borda; presa ao lado da cabeça
export function orelha(lado, nu = 48, nv = 18, F = NETO) {
  const { S, PY0, SX0, ORELHA, LARGURA, px } = F
  const abre = ORELHA.abre // quanto a orelha abre para fora (rad): a de abano
  const R = ORELHA.raiz
  const ponto = (u, v, tras) => {
    const o = F.pontoOrelha(u, v)
    const borda = 1 - Math.pow(v, 10)
    const fora = tras ? -3 * px * borda : (o.fora + 5 * px) * borda + 2 * px
    const base = LARGURA(o.py) * (ORELHA.base ?? 0.93)
    // gira em volta da raiz (a frente da orelha): a parte de trás sai mais
    const atras = (R - o.sz)
    const x = base + atras * Math.sin(abre) + fora * Math.cos(abre)
    const sz = R - atras * Math.cos(abre) + fora * Math.sin(abre) * 0.3
    return [lado * x * S, (PY0 - o.py) * S, (sz - SX0) * S]
  }
  const f = grade(nu, nv, (u, v) => ponto(u, v, false))
  const t = grade(nu, nv, (u, v) => ponto(u, v, true))
  // a concha da frente aponta para fora; a casca de trás, para dentro da cabeça
  { const a = f.index.array; for (let k = 0; k < a.length; k += 3) { const x = a[k + 1]; a[k + 1] = a[k + 2]; a[k + 2] = x } }
  const it = t.index.array
  for (let k = 0; k < it.length; k += 3) { const x = it[k + 1]; it[k + 1] = it[k + 2]; it[k + 2] = x }
  if (lado < 0) for (const g of [f, t]) { const a = g.index.array; for (let k = 0; k < a.length; k += 3) { const x = a[k + 1]; a[k + 1] = a[k + 2]; a[k + 2] = x } }
  const g = juntar([f, t])
  g.computeVertexNormals()
  return g
}
export function juntar(gs) {
  const pos = [], uv = [], idx = []
  let base = 0
  for (const g of gs) {
    pos.push(...g.attributes.position.array); uv.push(...g.attributes.uv.array)
    for (const i of g.index.array) idx.push(i + base)
    base += g.attributes.position.count
  }
  const r = new THREE.BufferGeometry()
  r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  r.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  r.setIndex(idx)
  return r
}
// pescoço: tronco de cone elíptico entrando na cabeça (no neto, folha de 5 vistas: frente 1124, trás 1014, meia largura 58)
export function pescoco(F = NETO) {
  const { S, PY0, SX0 } = F, P = F.PESCOCO
  const g = grade(48, 30, (u, v) => {
    const th = u * Math.PI * 2
    const py = P.topo + v * P.comp
    const w = py < P.alarga ? P.larg : P.larg + (py - P.alarga) * P.abre
    const zf = py < P.desce ? P.frente : P.frente - (py - P.desce) * P.recua
    const zt = py < P.desce ? P.tras : P.tras - (py - P.desce) * P.recuaTras
    const m = (zf + zt) / 2, d = (zf - zt) / 2
    return [Math.sin(th) * w * S, (PY0 - py) * S, (m + Math.cos(th) * d - SX0) * S]
  })
  g.computeVertexNormals()
  return g
}

// ------------------------------------------------------------------ tinta: toon quente como a folha (sombra marrom-avermelhada)
export const U = { uSol: { value: new THREE.Vector3(0.35, 0.55, 0.75).normalize() }, uRosto: { value: 1 }, uOrelha: { value: 0 }, uPescoco: { value: 0 } }
export const VERT = `varying vec3 vN; varying vec3 vP; varying vec2 vUv; varying vec3 vR; varying vec3 vNR;
void main() { vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; vUv = uv;
  vR = position; vNR = normal; gl_Position = projectionMatrix * p; }`
const fl = (v) => (Number.isInteger(v) ? v + '.0' : String(Math.round(v * 1e6) / 1e6)) // número para o GLSL
// o rosto: pintado em código no lugar medido na folha (coordenadas da folha: fx em relação ao centro, py)
export function fazerFRAG(F = NETO) {
  const R = F.ROSTO, px = F.px, C = F.CORES, Q = F.QUEIXO
  // o shader trabalha em px da folha do neto (as constantes de tamanho são dessa régua); uma forma em outra unidade
  // é convertida aqui: f = posição / (S·px), e os pontos do rosto (R) e o queixo (Q) também divididos por px
  const fx = (v) => fl(v / px), cv = (c) => `vec3(${c.map(fl).join(', ')})`
  return `uniform vec3 uSol; uniform float uRosto; uniform float uOrelha; uniform float uPescoco; varying vec3 vN; varying vec3 vP; varying vec2 vUv; varying vec3 vR; varying vec3 vNR;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float el(vec2 p, vec2 c, vec2 r) { vec2 d = (p - c) / r; return dot(d, d); }
void main() {
  vec3 n = normalize(vN); vec3 l = normalize((viewMatrix * vec4(uSol, 0.0)).xyz);
  float d = dot(n, l);
  vec2 f = vec2(vR.x / ${F.S * px}, ${fl(F.PY0 / px)} - vR.y / ${F.S * px}); // fx (0 no meio, + para a esquerda dele), py
  bool rosto = uRosto > 0.5 && vNR.z > 0.15 && vR.z > 0.0;
  // o rosto recebe a luz mais de frente (regra do Guilty Gear: sem sombra dura atravessando a cara)
  d = mix(d, 1.0, 0.22); // pele: a luz embrulha (a folha quase não tem sombra dura)
  if (rosto && f.y > ${fx(R.sobrancelha.py - 31 * px)} && f.y < ${fx(Q)}) d = max(d, mix(d, 0.55, 0.45));
  // pintura suave como a folha: um degradê largo (dá para ler a bochecha), com um degrau leve no terminador
  float luz = 0.65 * smoothstep(-0.15, 0.7, d) + 0.35 * smoothstep(0.0, 0.06, d);
  vec3 pele = ${cv(C.pele)}, sombra = ${cv(C.sombra)};
  vec3 c = mix(sombra, pele, luz);
  c += vec3(0.07, 0.035, 0.02) * smoothstep(0.55, 0.75, d);
  // no pescoço, a sombra da mandíbula logo embaixo do queixo (a folha marca a linha da mandíbula)
  if (uPescoco > 0.5) c *= mix(0.68, 1.0, smoothstep(${fx(Q - 5 * px)}, ${fx(Q + 35 * px)}, f.y + 0.25 * abs(f.x)));
  if (uOrelha > 0.5) {
    // orelha pintada pela folha de detalhes: hélice enrolada clara na borda com o sulco (escafa) por dentro, a
    // anti-hélice em Y clara, a concha funda e escura na frente embaixo, o trago na frente, o lóbulo macio
    float r = vUv.y, th = vUv.x * 6.2832;
    vec2 q = vec2(r * sin(th), r * cos(th)); // x > 0 para trás, y > 0 para cima
    float conc = length((q - vec2(-0.12, -0.12)) / vec2(0.36, 0.42));
    c *= mix(0.55, 1.0, smoothstep(0.35, 1.0, conc));
    float costa = smoothstep(-0.55, 0.0, cos(th) + 0.6 * sin(th)); // a anti-hélice e a escafa não descem no lóbulo
    float anti = exp(-pow((r - 0.6) / 0.07, 2.0)) * costa;
    float ramo = exp(-pow((q.y - 0.32 + 0.4 * q.x) / 0.06, 2.0)) * smoothstep(-0.4, 0.1, q.x) * smoothstep(0.75, 0.5, r); // o braço de cima do Y
    c = mix(c, c * 1.28, 0.65 * max(anti, ramo));
    c *= 1.0 - 0.42 * exp(-pow((r - 0.76) / 0.05, 2.0)) * costa; // a escafa
    c *= 1.0 - 0.3 * exp(-pow((conc - 1.0) / 0.12, 2.0)); // a borda da concha
    c *= 1.0 + 0.14 * smoothstep(0.82, 0.93, r) * (1.0 - 0.5 * smoothstep(0.0, -0.8, cos(th)));
    float trago = length((q - vec2(-0.72, -0.08)) / vec2(0.14, 0.18));
    c = mix(c, c * 1.2, 0.6 * smoothstep(1.0, 0.4, trago));
  }
  if (rosto) {
    float ax = abs(f.x);
    // sardas: pequenas, pela maçã do rosto e pelo dorso do nariz (folha: pontinhos espalhados, mais na bochecha)
    vec2 g = f / 7.0; vec2 cel = floor(g); float hs = h21(cel);
    vec2 pt = cel + 0.25 + 0.5 * vec2(h21(cel + 3.1), h21(cel + 7.7));
    float zona = min(el(vec2(ax, f.y), vec2(${fx(R.olho.fx + 9 * px)}, ${fx(R.olho.py + 33 * px)}), vec2(36.0, 20.0)), el(vec2(ax, f.y), vec2(0.0, ${fx(R.olho.py + 27 * px)}), vec2(20.0, 16.0)));
    if (hs > 0.66 && zona < 1.0 && length(g - pt) < 0.14 + 0.07 * h21(cel + 1.3)) c = mix(c, c * vec3(0.74, 0.66, 0.62), 0.75 * (1.0 - zona));
    // rubor da bochecha e olheira quente
    c = mix(c, c * vec3(1.06, 0.9, 0.86), 0.5 * smoothstep(1.0, 0.0, el(vec2(ax, f.y), vec2(${fx(R.olho.fx + 11 * px)}, ${fx(R.olho.py + 49 * px)}), vec2(32.0, 26.0))));
    c = mix(c, c * vec3(0.86, 0.8, 0.8), 0.5 * smoothstep(1.0, 0.2, el(vec2(ax, f.y), vec2(${fx(R.olho.fx)}, ${fx(R.olho.py + 17 * px)}), vec2(28.0, 8.0))));
    // sobrancelha: grossa, quase reta, a ponta de dentro mais alta e grossa, afinando para fora; fios pela borda
    float sq = (ax - ${fx(R.sobrancelha.de)}) / ${fx(R.sobrancelha.ate - R.sobrancelha.de)};
    if (sq > -0.05 && sq < 1.02) {
      float q = clamp(sq, 0.0, 1.0);
      float yb = ${fx(R.sobrancelha.py)} + 5.0 * (1.0 - q) - 7.0 * sin(q * 2.4);
      float esp = (8.5 - 4.0 * q) * smoothstep(-0.05, 0.08, sq) * smoothstep(1.02, 0.85, sq);
      float fio = 0.8 * (h21(vec2(floor(f.x * 0.9), 3.0)) - 0.5);
      float k = smoothstep(esp + fio, esp + fio - 1.4, abs(f.y - yb));
      c = mix(c, ${cv(C.sobrancelha)}, 0.93 * k);
    }
    // olho (folha de detalhes): amêndoa, pálpebra de cima grossa e escura com os cílios saindo no canto de fora,
    // dobra da pálpebra acima, íris castanha grande com anel escuro, pupila, dois brilhos, canto de dentro rosado
    vec2 e = vec2(ax - ${fx(R.olho.fx)}, f.y - ${fx(R.olho.py)}); // e.x > 0 para fora
    float M = ${fx(R.olho.meia)};
    float qx = clamp(e.x / M, -1.0, 1.0);
    float topo = -${fx(R.olho.cima)} * (1.0 - qx * qx) * (1.0 - 0.14 * qx) - 1.0 + 1.5 * qx;
    float base = ${fx(R.olho.baixo)} * pow(max(0.0, 1.0 - qx * qx), 0.85) * (1.0 + 0.08 * qx) - 1.0 + 1.5 * qx;
    bool dentro = abs(e.x) < M && e.y > topo && e.y < base;
    if (dentro) {
      c = vec3(0.88, 0.8, 0.72) * (0.88 + 0.12 * luz);
      if (e.x < -M + 6.0) c = mix(c, vec3(0.75, 0.42, 0.36), smoothstep(-M + 6.0, -M + 2.0, e.x)); // carúncula
      vec2 io = e - vec2(-1.0, 0.5);
      float ri = length(io);
      float R = ${fx(R.olho.iris)};
      if (ri < R) {
        float ang = atan(io.y, io.x);
        float raio = 0.85 + 0.15 * h21(vec2(floor(ang * 9.0), 1.0));
        vec3 ic = mix(${cv(C.irisEscura)}, ${cv(C.iris)} * raio, smoothstep(R, R * 0.4, ri) * 0.85);
        ic = mix(ic, ic * 1.25, smoothstep(0.0, R, io.y) * 0.6); // mais clara embaixo (a luz entra por cima)
        c = mix(ic, vec3(0.1, 0.05, 0.03), smoothstep(R - 2.2, R, ri)); // anel escuro
      }
      if (ri < R * 0.45) c = vec3(0.04, 0.025, 0.02);
      if (length(e - vec2(-5.0, -5.0)) < 2.8) c = vec3(1.0, 0.97, 0.92);
      if (length(e - vec2(3.5, -5.5)) < 1.3) c = vec3(1.0, 0.97, 0.92);
      c *= 1.0 - 0.45 * smoothstep(topo + 7.0, topo, e.y); // a sombra da pálpebra em cima do globo
    }
    // pálpebra de cima: linha dos cílios, mais grossa no canto de fora, com uma ponta de cílios saindo para fora
    float grosso = 2.2 + 2.8 * smoothstep(-M, M, e.x);
    if (abs(e.x) < M + 1.0 && e.y < topo + grosso * 0.55 && e.y > topo - grosso * 0.6) c = vec3(0.09, 0.045, 0.03);
    if (e.x > M - 2.0 && e.x < M + 3.0) { float yc = topo - (e.x - M) * 0.3; if (abs(e.y - yc) < 1.3 * (1.0 - (e.x - M + 2.0) / 5.0)) c = vec3(0.09, 0.045, 0.03); }
    // dobra da pálpebra e a pálpebra de baixo (linha clara e fina, sombra no canto de fora)
    if (abs(e.x) < M * 0.82 && abs(e.y - (topo - 7.0 - 1.5 * (1.0 - qx * qx))) < 1.0) c *= 0.74;
    if (abs(e.x) < M * 0.9 && abs(e.y - base - 1.0) < 1.0) c *= mix(0.92, 0.75, smoothstep(-M, M, e.x));
    // nariz: narinas por baixo, a dobra da asa e um brilho na bola
    vec2 nn = vec2(ax - ${fx(R.narina.fx)}, f.y - ${fx(R.narina.py)});
    // narina em meia-lua (mais funda por dentro, a borda de fora sobe com a asa)
    vec2 nq = nn / vec2(6.0, 2.7); nq.y += 0.35 * nq.x * nq.x;
    if (dot(nq, nq) < 1.0) c *= mix(1.0, mix(0.32, 0.55, smoothstep(0.3, 1.0, dot(nq, nq))), smoothstep(0.25, -0.1, vNR.y) * smoothstep(0.2, 0.5, vNR.z)); // só por baixo e de frente
    // a dobra em volta da asa: sombra suave por cima e por trás, não um traço
    float asa = length((vec2(ax, f.y) - vec2(${fx(R.narina.fx + 7.5 * px)}, ${fx(R.narina.py - 4 * px)})) / vec2(10.5, 9.0));
    if (f.y > ${fx(R.narina.py - 14 * px)} && ax > ${fx(R.narina.fx + 0.5 * px)}) c *= 1.0 - 0.12 * smoothstep(0.85, 1.0, asa) * smoothstep(1.4, 1.05, asa);
    c = mix(c, c * 0.84, 0.6 * smoothstep(1.0, 0.0, el(f, vec2(0.0, ${fx(R.narina.py + 9 * px)}), vec2(16.0, 4.0))));
    c = mix(c, c * 1.16, 0.7 * smoothstep(1.0, 0.0, el(f, vec2(0.0, ${fx(R.narina.py - 18 * px)}), vec2(6.0, 4.0))));
    // boca (folha de detalhes): arco do cupido marcado, lábio de baixo cheio, cantos que entram
    float B = ${fx(R.boca.meia)};
    float lx = f.x / B;
    if (abs(lx) < 1.0) {
      float yLin = ${fx(R.boca.py)} - 2.0 * lx * lx + 1.2 * exp(-pow(f.x / 3.0, 2.0));
      float arco = 2.5 * exp(-pow((ax - 8.0) / 5.0, 2.0)) - 1.0 * exp(-pow(f.x / 3.0, 2.0));
      float ycima = ${fx(R.boca.cima)} + 10.0 * pow(abs(lx), 1.8) - arco;
      float ybaixo = ${fx(R.boca.baixo)} - 13.0 * pow(abs(lx), 2.0);
      float ec = smoothstep(ycima, ycima + 1.5, f.y) * smoothstep(yLin + 0.5, yLin - 1.0, f.y);
      float eb = smoothstep(yLin - 0.5, yLin + 1.0, f.y) * smoothstep(ybaixo, ybaixo - 2.0, f.y);
      c = mix(c, ${cv(C.labioCima)} * (0.82 + 0.18 * luz), 0.95 * ec);
      c = mix(c, mix(${cv(C.labioBaixo)}, ${cv(C.labioCima)}, smoothstep(ybaixo - 5.0, ybaixo, f.y)) * (0.82 + 0.25 * luz), 0.92 * eb);
      if (eb > 0.5 && el(f, vec2(0.0, ${fx(R.boca.py + 5.5 * px)}), vec2(13.0, 3.0)) < 1.0) c *= 1.12; // brilho no lábio de baixo
      if (abs(f.y - yLin) < 1.3 * (1.0 - 0.4 * abs(lx))) c = vec3(0.17, 0.075, 0.05);
      if (abs(lx) > 0.88 && abs(f.y - yLin) < 3.0) c *= 0.8; // cantos
    }
    c = mix(c, c * 0.85, 0.5 * smoothstep(1.0, 0.0, el(f, vec2(0.0, ${fx(R.boca.py + 21.5 * px)}), vec2(16.0, 4.0)))); // sombra embaixo do lábio
  }
  gl_FragColor = vec4(c, 1.0);
}`
}
export const FRAG = fazerFRAG(NETO)
export const VERTC = `uniform float uLarg; void main() { vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vec3 n = normalize(normalMatrix * normal); p.xy += normalize(n.xy) * uLarg * p.w * 0.0025; gl_Position = p; }`
export const FRAGC = `void main() { gl_FragColor = vec4(0.25, 0.11, 0.06, 1.0); }`
// o cabelo (cabelo-gerar.mjs): fitas com uv = (ao longo, através) e aFita = (sorteio, tipo: 0 fita, 1 casca escura)
export const VERTCAB = `attribute vec2 aFita; varying vec3 vN; varying vec3 vP; varying vec2 vUv; varying vec2 vF;
void main() { vN = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; vUv = uv; vF = aFita;
  gl_Position = projectionMatrix * p; }`
// castanho-avermelhado da folha (medido na 5ª vista e no cabelo separado: sombra 0,18 0,11 0,085; meio 0,29 0,16 0,11;
// brilho 0,42 0,22 0,14): cada fita com uma faixa de brilho quente correndo ao longo dela, as bordas e a raiz escuras
// (a sombra entre as mechas) e o lado de dentro do C na sombra, uns fios riscados no brilho; a casca de baixo quase preta.
// cores do cabelo: as do neto (medidas na folha) ou as amostradas na textura do Tripo (CORES.cabelo da forma)
export const CABELO_NETO = { escuro: [0.19, 0.1, 0.075], meio: [0.35, 0.185, 0.125], claro: [0.52, 0.29, 0.18], casca: [0.13, 0.07, 0.05] }
export function fazerFRAGH(C = CABELO_NETO) {
  const cv = (c) => `vec3(${c.map(fl).join(', ')})`
  return `uniform vec3 uSol; varying vec3 vN; varying vec3 vP; varying vec2 vUv; varying vec2 vF;
float h11(float x) { return fract(sin(x * 91.7) * 43758.5453); }
void main() {
  vec3 n = normalize(vN); vec3 l = normalize((viewMatrix * vec4(uSol, 0.0)).xyz);
  if (!gl_FrontFacing) n = -n;
  float d = dot(n, l);
  if (vF.y > 0.5) { gl_FragColor = vec4(${cv(C.casca)} * (0.8 + 0.3 * smoothstep(-0.2, 0.8, d)), 1.0); return; }
  float u = vUv.x, a = vUv.y; // ao longo (0 raiz, 1 ponta), através (-1..1)
  float k = vF.x;
  vec3 escuro = ${cv(C.escuro)}, meio = ${cv(C.meio)}, claro = ${cv(C.claro)};
  meio *= 0.9 + 0.2 * k;
  float luz = smoothstep(-0.25, 0.75, d);
  vec3 c = mix(escuro, meio, luz);
  // a faixa de brilho ao longo da fita, deslocada para um lado, mais forte onde a luz bate; fios finos riscados nela
  float faixa = exp(-pow((a + 0.25 + 0.3 * (k - 0.5)) / 0.24, 2.0)) * smoothstep(0.05, 0.3, u) * smoothstep(1.0, 0.7, u);
  float fios = 0.8 + 0.2 * sin(a * 31.0 + 6.0 * k);
  c = mix(c, claro * (0.9 + 0.2 * k), clamp(faixa * fios * (0.35 + 0.65 * smoothstep(-0.1, 0.6, d)), 0.0, 1.0));
  // escuro nas bordas da fita e na raiz (onde ela entra por baixo das outras)
  c *= mix(0.62, 1.0, smoothstep(1.0, 0.55, abs(a)));
  c *= mix(1.0, 0.6, smoothstep(0.1, 0.9, a) * smoothstep(0.15, 0.45, u)); // o lado de dentro do C, na sombra
  c *= mix(0.55, 1.0, smoothstep(0.0, 0.2, u));
  gl_FragColor = vec4(c, 1.0);
}`
}
export const FRAGH = fazerFRAGH()

// geometria do cabelo (gerado por cabelo-gerar.mjs, em ref/cabelo.json)
export async function cabelo(url = new URL('./ref/cabelo.json', import.meta.url)) {
  const H = await (await fetch(url)).json()
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(H.posicoes, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(H.normais, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(H.uv, 2))
  g.setAttribute('aFita', new THREE.Float32BufferAttribute(H.fita, 2))
  g.setIndex(H.indices)
  return g
}
