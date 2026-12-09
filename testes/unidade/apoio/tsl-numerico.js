// Um "W" de mentira que faz as contas do TSL com números, no node (sem GPU). Serve para rodar com valores de verdade
// as funções do jogo que recebem o W e montam o shader (superficiePbr, corPbr, o inverso do ACES, a translucidez) e
// conferir o efeito, não só que o gancho existe. Só cobre as operações que essas funções usam.
// property(tipo, nome) e varyingProperty(tipo, nome) leem o valor de `ambiente[nome]` na hora da conta.

const ehNo = (x) => x instanceof N
const val = (x) => {
  if (ehNo(x)) return x.v
  if (typeof x === 'number') return x
  if (Array.isArray(x)) return x
  if (x?.isColor) return [x.r, x.g, x.b]
  if (x?.isVector2) return [x.x, x.y]
  if (x?.isVector3) return [x.x, x.y, x.z]
  if (x?.isVector4) return [x.x, x.y, x.z, x.w]
  throw new Error('tsl-numerico: valor sem conversão: ' + x)
}
const no = (x) => (ehNo(x) ? x : new N(val(x)))
// operação ponto a ponto com número espalhado no vetor
function cada(f, ...xs) {
  const vs = xs.map(val)
  const tam = Math.max(...vs.map((v) => (Array.isArray(v) ? v.length : 1)))
  if (tam === 1 && vs.every((v) => !Array.isArray(v))) return new N(f(...vs))
  return new N(Array.from({ length: tam }, (_, i) => f(...vs.map((v) => (Array.isArray(v) ? v[i] : v)))))
}

class N {
  constructor(v) { this.v = v }
  add(b) { return cada((x, y) => x + y, this, b) }
  sub(b) { return cada((x, y) => x - y, this, b) }
  mul(b) {
    if (this.v?.m) { // mat3 x vec3
      const c = val(b)
      return new N(this.v.m.map((r) => r[0] * c[0] + r[1] * c[1] + r[2] * c[2]))
    }
    return cada((x, y) => x * y, this, b)
  }
  div(b) { return cada((x, y) => x / y, this, b) }
  negate() { return cada((x) => -x, this) }
  oneMinus() { return cada((x) => 1 - x, this) }
  comp(i) { return new N(this.v[i]) }
  get x() { return this.comp(0) } get y() { return this.comp(1) } get z() { return this.comp(2) } get w() { return this.comp(3) }
  get r() { return this.comp(0) } get g() { return this.comp(1) } get b() { return this.comp(2) }
  get rgb() { return new N(this.v.slice(0, 3)) } get xyz() { return new N(this.v.slice(0, 3)) }
  get xz() { return new N([this.v[0], this.v[2]]) }
  setGroup() { return this }
  onRenderUpdate() { return this }
  toVar() { return new N(this.v) }
}

const juntar = (...xs) => new N(xs.flatMap((x) => { const v = val(x); return Array.isArray(v) ? v : [v] }))
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export function criarW(ambiente = {}) {
  // nó vivo: o valor é lido na hora de cada conta (as peças guardam os nós das variáveis na primeira montagem, então
  // o teste muda `ambiente` e roda de novo); o que o teste não deu vale 0
  const ler = (_tipo, nome) => {
    const n = new N(0)
    Object.defineProperty(n, 'v', { get: () => val(ambiente[nome] ?? 0) })
    return n
  }
  return {
    float: (x) => no(x), vec2: juntar, vec3: (...xs) => (xs.length === 1 && typeof val(xs[0]) === 'number' ? new N([val(xs[0]), val(xs[0]), val(xs[0])]) : juntar(...xs)), vec4: juntar,
    mat3: (...m) => new N({ m: [m.slice(0, 3), m.slice(3, 6), m.slice(6, 9)] }),
    mix: (a, b, t) => cada((x, y, k) => x + (y - x) * k, a, b, t),
    clamp: (x, a = 0, b = 1) => cada((v, lo, hi) => Math.min(hi, Math.max(lo, v)), x, a, b),
    smoothstep: (a, b, x) => cada(smooth, a, b, x),
    step: (e, x) => cada((ee, xx) => (xx < ee ? 0 : 1), e, x),
    max: (a, b) => cada(Math.max, a, b), min: (a, b) => cada(Math.min, a, b),
    pow: (a, b) => cada(Math.pow, a, b), sqrt: (a) => cada(Math.sqrt, a), abs: (a) => cada(Math.abs, a),
    sign: (a) => cada(Math.sign, a),
    dot: (a, b) => { const x = val(a), y = val(b); return new N(x.reduce((s, xi, i) => s + xi * y[i], 0)) },
    normalize: (a) => { const x = val(a); const l = Math.hypot(...x); return new N(x.map((q) => q / l)) },
    length: (a) => new N(Math.hypot(...val(a))),
    uniform: (v) => no(v), renderGroup: null,
    property: ler, varyingProperty: ler,
  }
}
export const numero = (n) => val(n)
