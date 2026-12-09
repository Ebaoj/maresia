// Leitor de GLB em node, sem dependência: lê o cabeçalho, o pedaço JSON e o pedaço binário, devolve a malha
// (posições, normais, uv, índices) já com a transformação dos nós aplicada (só translação/escala/matriz simples)
// e as imagens embutidas (bytes crus, para decodificar fora). 02/12/2026, destilação da cabeça do Tripo.
import { readFileSync } from 'node:fs'

const TIPOS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }
const COMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }

export function lerGLB(arquivo) {
  const b = readFileSync(arquivo)
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('não é GLB')
  const jl = b.readUInt32LE(12)
  const J = JSON.parse(b.subarray(20, 20 + jl).toString('utf8'))
  const binIni = 20 + jl + 8
  const bin = b.subarray(binIni, binIni + b.readUInt32LE(20 + jl))
  const vista = (i) => { const v = J.bufferViews[i]; return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength) }
  const acessor = (i) => {
    const a = J.accessors[i], v = J.bufferViews[a.bufferView], T = TIPOS[a.componentType], n = COMP[a.type]
    const bytes = vista(a.bufferView), ini = a.byteOffset || 0, passo = v.byteStride || n * T.BYTES_PER_ELEMENT
    const out = new T(a.count * n)
    if (passo === n * T.BYTES_PER_ELEMENT) {
      const copia = Buffer.from(bytes.subarray(ini, ini + out.byteLength))
      return new T(copia.buffer, copia.byteOffset, out.length)
    }
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) {
      const o = ini + k * passo + c * T.BYTES_PER_ELEMENT
      out[k * n + c] = T === Float32Array ? dv.getFloat32(o, true) : T === Uint32Array ? dv.getUint32(o, true) : dv.getUint16(o, true)
    }
    return out
  }
  // percorre os nós (só para checar que não há rotação escondida)
  const malhas = []
  const visitar = (i, esc = [1, 1, 1], tr = [0, 0, 0]) => {
    const no = J.nodes[i]
    if (no.rotation && Math.abs(no.rotation[3] - 1) > 1e-6) throw new Error('nó com rotação: não tratado')
    const s = no.scale || [1, 1, 1], t = no.translation || [0, 0, 0]
    const e2 = [esc[0] * s[0], esc[1] * s[1], esc[2] * s[2]], t2 = [tr[0] + esc[0] * t[0], tr[1] + esc[1] * t[1], tr[2] + esc[2] * t[2]]
    if (no.mesh !== undefined) malhas.push([no.mesh, e2, t2])
    for (const f of no.children || []) visitar(f, e2, t2)
  }
  for (const r of (J.scenes ? J.scenes[J.scene || 0].nodes : [0])) visitar(r)
  if (malhas.length !== 1 || J.meshes[malhas[0][0]].primitives.length !== 1) throw new Error('esperava 1 malha com 1 primitiva')
  const [mi, esc, tr] = malhas[0]
  const p = J.meshes[mi].primitives[0]
  const pos = Float32Array.from(acessor(p.attributes.POSITION))
  for (let k = 0; k < pos.length; k += 3) for (let c = 0; c < 3; c++) pos[k + c] = pos[k + c] * esc[c] + tr[c]
  return {
    pos, nor: p.attributes.NORMAL !== undefined ? acessor(p.attributes.NORMAL) : null,
    uv: acessor(p.attributes.TEXCOORD_0), idx: Uint32Array.from(acessor(p.indices)),
    imagens: (J.images || []).map((im) => ({ nome: im.name, mime: im.mimeType, bytes: Buffer.from(vista(im.bufferView)) })),
    json: J,
  }
}

// todas as malhas, com a matriz do mundo de cada nó (matrix ou TRS sem rotação), para modelos de outros geradores
// (o crânio do Sketchfab). Devolve [{ pos, idx }] em coordenadas do mundo.
export function lerGLBTodas(arquivo) {
  const b = readFileSync(arquivo)
  const jl = b.readUInt32LE(12)
  const J = JSON.parse(b.subarray(20, 20 + jl).toString('utf8'))
  const binIni = 20 + jl + 8
  const bin = b.subarray(binIni, binIni + b.readUInt32LE(20 + jl))
  const ler = (i) => {
    const a = J.accessors[i], v = J.bufferViews[a.bufferView], T = TIPOS[a.componentType], n = COMP[a.type]
    const ini = (v.byteOffset || 0) + (a.byteOffset || 0), passo = v.byteStride || n * T.BYTES_PER_ELEMENT
    const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength), out = new Float64Array(a.count * n)
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) {
      const o = ini + k * passo + c * T.BYTES_PER_ELEMENT
      out[k * n + c] = T === Float32Array ? dv.getFloat32(o, true) : T === Uint32Array ? dv.getUint32(o, true) : T === Uint16Array ? dv.getUint16(o, true) : dv.getUint8(o)
    }
    return out
  }
  const mul = (A, B) => { const C = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) C[j * 4 + i] += A[k * 4 + i] * B[j * 4 + k]; return C }
  const out = []
  const visitar = (i, M) => {
    const no = J.nodes[i]
    let L = no.matrix ?? (() => { const t = no.translation || [0, 0, 0], s = no.scale || [1, 1, 1]; return [s[0], 0, 0, 0, 0, s[1], 0, 0, 0, 0, s[2], 0, t[0], t[1], t[2], 1] })()
    const W = mul(M, L)
    if (no.mesh !== undefined) for (const p of J.meshes[no.mesh].primitives) {
      const P = ler(p.attributes.POSITION), I = ler(p.indices), pos = new Float32Array(P.length)
      for (let k = 0; k < P.length; k += 3) for (let r = 0; r < 3; r++) pos[k + r] = W[r] * P[k] + W[4 + r] * P[k + 1] + W[8 + r] * P[k + 2] + W[12 + r]
      out.push({ pos, idx: Uint32Array.from(I) })
    }
    for (const f of no.children || []) visitar(f, W)
  }
  for (const r of J.scenes[J.scene || 0].nodes) visitar(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  return out
}
