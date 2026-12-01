// Onde está o Chrome e como ele chega à placa de vídeo, conforme a máquina.
// No Mac: o Google Chrome com o Dawn em Metal (a GPU de verdade).
// No lab (Linux sem GPU): o Chromium do Playwright com o WebGPU por software (SwiftShader).
// CHROME no ambiente escolhe outro executável.
import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const MAC = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

function chromiumDoPlaywright () {
  const base = join(homedir(), '.cache/ms-playwright')
  if (!existsSync(base)) return null
  const pastas = readdirSync(base).filter((n) => /^chromium-\d+$/.test(n)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
  for (const p of pastas) {
    const c = join(base, p, 'chrome-linux64/chrome')
    if (existsSync(c)) return c
  }
  return null
}

export const NO_MAC = process.platform === 'darwin'
export const CHROME = process.env.CHROME || (NO_MAC ? MAC : chromiumDoPlaywright())
export const GPU_ARGS = NO_MAC
  ? ['--use-angle=metal']
  : ['--use-angle=swiftshader', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader', '--disable-vulkan-surface']
