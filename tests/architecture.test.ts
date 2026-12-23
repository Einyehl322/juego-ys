import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('la simulación y los datos no usan Three.js ni el navegador', () => {
  for (const folder of ['src/sim', 'src/data']) {
    for (const file of readdirSync(folder, { recursive: true, encoding: 'utf8' })) {
      if (!file.endsWith('.ts')) continue
      const code = readFileSync(`${folder}/${file}`, 'utf8')
      expect(code, file).not.toMatch(/from ['"]three|\b(document|window|navigator)\.|Math\.random|\/(render|ui|input|net|audio)\//)
    }
  }
})
