// As contas da régua (scripts/regua.mjs), sem navegador, para o teste (testes/unidade/regua-calculo.test.js).

// por lugar: o que contagensEm e andar (scripts/fluido-pagina.js) mediram; o que faltar fica null (e falha a meta)
export function porLugarDe(lugares, contagens, trechos) {
  return Object.fromEntries(lugares.map((l) => [l, {
    triangulos: contagens[l]?.triangulos ?? null, chamadas: contagens[l]?.chamadas ?? null,
    p50_ms: trechos[l]?.p50 ?? null, p90_ms: trechos[l]?.p90 ?? null, p99_ms: trechos[l]?.p99 ?? null,
    max_ms: trechos[l]?.max ?? null, acima50: trechos[l]?.acima50 ?? null, fps: trechos[l]?.fps ?? null,
  }]))
}

// cada meta de metas.json contra a medida (por lugar quando a meta é por lugar); medida ausente falha
export function conferirMetas(metas, medidas, porLugar, lugares, { soFotos = false } = {}) {
  const linhas = []
  let estourou = 0
  const conferir = (meta, valor, onde = '') => {
    const ok = valor != null && valor <= meta.max
    if (!ok) estourou++
    linhas.push({ medida: meta.rotulo + (onde ? ` [${onde}]` : ''), valor, meta: `<= ${meta.max}`, ok })
  }
  for (const [chave, meta] of Object.entries(metas)) {
    if (chave.startsWith('_')) continue
    if (meta.porLugar) {
      if (soFotos) continue
      for (const l of lugares) conferir(meta, porLugar[l]?.[chave], l)
    } else conferir(meta, medidas[chave])
  }
  return { linhas, estourou }
}
