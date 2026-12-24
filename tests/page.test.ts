import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { es } from '../src/i18n/es'

const html = readFileSync('index.html', 'utf8')

it('index.html tiene todos los elementos que el código busca', () => {
  const ids = new Set([...html.matchAll(/\bid="([\w-]+)"/g)].map((match) => match[1]))
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.ts'))
  const missing = files.flatMap((file) =>
    [...readFileSync(`src/${file}`, 'utf8').matchAll(/\belement\('([\w-]+)'\)/g)]
      .filter((match) => !ids.has(match[1]))
      .map((match) => `${file}: ${match[1]}`),
  )
  expect(missing).toEqual([])
})

it('todos los textos de index.html existen', () => {
  const keys = [...html.matchAll(/data-(?:text|label)="(\w+)"/g)].map((match) => match[1]!)
  expect(keys.filter((key) => !(key in es))).toEqual([])
})
