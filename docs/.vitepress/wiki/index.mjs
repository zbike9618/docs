// wiki の図鑑を用意する入口。.vitepress/config.mts から、ビルドと開発サーバーの起動のたびに呼ぶ。
//
//   1. BP・RP・kenkoku を GitHub から取る（sources.mjs）
//   2. 図鑑のデータとアイコンを作る（generate.mjs）
//        データ → .vitepress/cache/wiki/wiki.json（docs/data/wiki.data.js と docs/wiki/items/[slug].paths.js が読む）
//        アイコン → public/wiki/icons/（作るたびに作り直す）
//
// 図鑑が作れなくても、サイトのビルドは止めない（wiki のページに「読み込めませんでした」と出るだけ）。
// WIKI=0 にすると何もしない（取りにも行かない）。
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { prepareSources } from './sources.mjs'
import { generateWiki } from './generate.mjs'

export const wikiJsonPath = (docsDir) => path.join(docsDir, '.vitepress', 'cache', 'wiki', 'wiki.json')

export function prepareWiki({ docsDir, refresh }) {
  const out = wikiJsonPath(docsDir)
  mkdirSync(path.dirname(out), { recursive: true })
  const write = (data) => writeFileSync(out, JSON.stringify(data))

  if (process.env.WIKI === '0') {
    write({ available: false, error: 'WIKI=0 なので作っていません' })
    return
  }
  const started = Date.now()
  const iconOutDir = path.join(docsDir, 'public', 'wiki', 'icons')
  try {
    const sources = prepareSources(path.join(docsDir, '.vitepress', 'cache', 'wiki-src'), { refresh })
    rmSync(iconOutDir, { recursive: true, force: true })
    const data = generateWiki({
      sources,
      wikiDataDir: path.join(docsDir, 'wiki', 'data'),
      iconOutDir,
      iconUrl: (file) => `/wiki/icons/${file}`
    })
    write({ available: true, ...data })
    const r = data.report
    const src = Object.entries(data.sources)
      .map(([k, s]) => `${k}=${s.commit ? s.commit.slice(0, 7) : 'なし'}${s.fresh ? '' : '(前回のもの)'}`).join(' ')
    console.log(`[wiki] 図鑑を作りました: アイテム ${r.counts.items} / ブロック ${r.counts.blocks} / レシピ ${r.counts.recipes} / コマンド ${r.counts.commands}（${src}、${Date.now() - started}ms）`)
    if (r.missingNames.length) console.log(`[wiki] 名前が分からないもの ${r.missingNames.length} 件（ID のまま表示）: ${r.missingNames.slice(0, 12).join(', ')}${r.missingNames.length > 12 ? ' …' : ''}`)
    for (const w of r.warnings) console.warn('[wiki] ' + w)
    for (const [k, s] of Object.entries(sources)) if (s.error) console.warn(`[wiki] ${k} を取れませんでした: ${s.error}`)
  } catch (e) {
    console.warn('[wiki] 図鑑を作れませんでした: ' + e.message)
    write({ available: false, error: String(e.message).slice(0, 300) })
  }
}
