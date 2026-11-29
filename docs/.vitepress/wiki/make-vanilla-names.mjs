// バニラのアイテム・ブロック・モブの日本語名の表（docs/wiki/data/vanilla-names.json）を作り直す。
// BDS に入っているバニラの ja_JP.lang から、BP・kenkoku が実際に使っている ID の分だけを取り出す
// （lang を丸ごとリポジトリに入れないため）。BP に新しいバニラの物が増えて名前が出ないときに流す。
//
//   node docs/.vitepress/wiki/make-vanilla-names.mjs <バニラの ja_JP.lang>
//   （BP・kenkoku は ビルドのときと同じく GitHub から取る。手元のものを使うなら WIKI_BP_DIR などを付ける）
//
// lang のキーは ID と形が違うものが多い（minecraft:oak_log → tile.log.oak.name など）。
// 機械で当てられなかったものは docs/wiki/data/overrides.json の names に手で書く。
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { prepareSources } from './sources.mjs'
import { readLang, walk, tryJson, readConfigModule } from './read.mjs'

const docsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const langFile = process.argv[2]
if (!langFile || !existsSync(langFile)) {
  console.error('使い方: node docs/.vitepress/wiki/make-vanilla-names.mjs <バニラの ja_JP.lang>')
  process.exit(1)
}
const lang = readLang(langFile)
const sources = prepareSources(path.join(docsDir, '.vitepress', 'cache', 'wiki-src'))
const bp = sources.bp.dir
const ids = new Set()
const add = (x) => { if (x && typeof x === 'string' && !x.startsWith('cw:') && !x.includes('trenbankai')) ids.add(x.includes(':') ? x : `minecraft:${x}`) }

// レシピの材料・できる物
for (const { file } of walk(path.join(bp, 'recipes'))) {
  const s = readFileSync(file, 'utf8')
  for (const m of s.matchAll(/"(?:item|input|output|result|template|base|addition)"\s*:\s*"([a-z0-9_:]+)"/g)) add(m[1])
}
// ルートテーブル
for (const { file } of walk(path.join(bp, 'loot_tables'))) {
  for (const m of readFileSync(file, 'utf8').matchAll(/"name"\s*:\s*"([a-z0-9_:]+)"/g)) add(m[1])
}
// 職業・ショップ
const jobs = readConfigModule(path.join(bp, 'scripts', 'config', 'jobs_config.js')).value?.JOB_CONFIG || {}
for (const j of Object.values(jobs)) for (const r of Object.values(j)) for (const k of Object.keys(r || {})) if (k.includes(':')) add(k)
const shop = readConfigModule(path.join(bp, 'scripts', 'config', 'shop_config.js')).value?.default || []
for (const c of shop) for (const x of c.items || []) add(x.id)
// kenkoku
const k = sources.kenkoku.dir ? readConfigModule(path.join(sources.kenkoku.dir, 'scripts', 'config.js')).value?.default || {} : {}
for (const p of k.prohibitedItems || []) add(p.id)
for (const p of k.prohibitedItems || []) for (const s of p.returnItems || []) add(String(s).split(' ')[0])
for (const s of k.firstItems || []) add(String(s).split(' ')[0])
for (const b of k.dailyBonus || []) add(String(b.item).split(' ')[0])

const WOODS = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak', 'mangrove', 'cherry', 'pale_oak', 'crimson', 'warped', 'bamboo']
const COLORS = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'silver', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black']
const candidates = (name) => {
  const c = [`item.${name}.name`, `tile.${name}.name`, `entity.${name}.name`, `item.${name}`]
  let m
  if ((m = /^(.+)_log$/.exec(name)) && WOODS.includes(m[1])) c.push(`tile.log.${m[1]}.name`, `tile.log2.${m[1]}.name`)
  if ((m = /^(.+)_planks$/.exec(name))) c.push(`tile.planks.${m[1]}.name`)
  if ((m = /^(.+)_(wool|concrete|concrete_powder|terracotta|stained_glass|carpet)$/.exec(name)) && COLORS.includes(m[1])) {
    const kind = { wool: 'wool', concrete: 'concrete', concrete_powder: 'concretePowder', terracotta: 'stained_hardened_clay', stained_glass: 'stained_glass', carpet: 'carpet' }[m[2]]
    const color = m[1] === 'light_gray' ? 'silver' : m[1] === 'light_blue' ? 'lightBlue' : m[1]
    c.push(`tile.${kind}.${color}.name`)
  }
  if ((m = /^(.+)_ore$/.exec(name))) c.push(`tile.${m[1]}_ore.name`)
  if ((m = /^cooked_(.+)$/.exec(name))) c.push(`item.cooked_${m[1]}.name`, `item.${m[1]}.cooked.name`)
  if (name.endsWith('_sapling')) c.push(`tile.sapling.${name.replace('_sapling', '')}.name`)
  if (name === 'stonebrick' || name === 'stone_bricks') c.push('tile.stonebrick.default.name')
  if (name === 'hardened_clay') c.push('tile.hardened_clay.name')
  if (name === 'quartz_block') c.push('tile.quartz_block.default.name')
  if (name === 'sandstone') c.push('tile.sandstone.default.name')
  if (name === 'brick_block') c.push('tile.brick_block.name')
  if (name === 'prismarine_bricks') c.push('tile.prismarine.bricks.name')
  if (name === 'planks') c.push('tile.planks.oak.name')
  return c
}

const prev = tryJson(path.join(docsDir, 'wiki', 'data', 'vanilla-names.json')) || {}
const out = {}
const missing = []
for (const id of [...ids].sort()) {
  const name = id.replace(/^minecraft:/, '')
  const key = candidates(name).find((k) => lang[k])
  if (key) out[id] = lang[key].replace(/§./g, '')
  else if (prev[id]) out[id] = prev[id]
  else missing.push(id)
}
writeFileSync(path.join(docsDir, 'wiki', 'data', 'vanilla-names.json'), JSON.stringify(out, null, 2) + '\n')
console.log(`名前が見つかったもの ${Object.keys(out).length} 件 / 見つからなかったもの ${missing.length} 件`)
if (missing.length) console.log('overrides.json の names に手で書いてください:\n  ' + missing.join('\n  '))
