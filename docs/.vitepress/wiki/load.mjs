// 作った図鑑のデータ（.vitepress/cache/wiki/wiki.json）を読む。data loader と記事ページの paths から使う
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { wikiJsonPath } from './index.mjs'
import { safeText } from '../../data/text.js'

const docsDir = () => {
  const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
  return existsSync(path.join(here, '.vitepress')) ? here : path.resolve('docs')
}

export function readWiki() {
  const file = wikiJsonPath(docsDir())
  if (!existsSync(file)) return { available: false, error: '図鑑のデータがまだ作られていません' }
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (e) {
    return { available: false, error: '図鑑のデータを読めませんでした' }
  }
}

// ページのデータは HTML の <script> にそのまま入るので、文字はすべて safeText を通す（data/text.js と同じ理由）
export function safeDeep(v) {
  if (typeof v === 'string') return safeText(v)
  if (Array.isArray(v)) return v.map(safeDeep)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, safeDeep(x)]))
  return v
}
