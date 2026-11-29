// BP・RP・kenkoku のファイルから、wiki の図鑑のデータ（wiki.json）とアイコンを作る。
//
// ここで作るのは「ゲームの中身をそのまま写したもの」だけ。解説の文章は docs/wiki/*.md に人が書く。
// 名前は RP の ja_JP.lang、バニラのアイテムの名前は docs/wiki/data/vanilla-names.json（make-vanilla-names.mjs で作る）。
// 載せたくないもの・名前を直したいものは docs/wiki/data/overrides.json に書く。
import { readFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs'
import path from 'node:path'
import { readJsonLoose, tryJson, walk, readLang, stripFormat, readConfigModule } from './read.mjs'

const CW_CONFIG_LABELS = [
  // [キー, 表示名, 単位, 説明]。ここに無いキーは載せない（設定ファイルには API のトークンなども入っているため）
  ['initialMoney', '最初に持っているお金', '¥'],
  ['countryprice', '建国に必要なお金', '¥'],
  ['chunkprice', 'チャンク（土地）1つの値段', '¥'],
  ['maintenance', '1チャンクあたりの維持費（毎日）', '¥'],
  ['maxchunk', '1つの国が持てるチャンクの数', 'チャンク'],
  ['chunkBuyMargin', 'チャンクを買うときに必要な他国との距離', 'チャンク'],
  ['countryNameMaxLength', '国名の長さ（最大）', '文字'],
  ['maxhome', '登録できる home の数', '個'],
  ['localChatDistance', '近くのチャット（/lchat）が届く範囲', 'ブロック'],
  ['warProtectionPeriod', '建国してから攻められない期間', '日'],
  ['maxWarMoney', '戦争に勝ったときにもらえるお金（最大）', '¥'],
  ['stockMaxSell', '株を売ったときに国に必ず残るお金', '¥'],
  ['tankMaxSlots', '戦車に付けられるアタッチメントの数', '個'],
  ['maxWinStreakBonusCount', '連勝ボーナスが最大になる連勝数', '連勝'],
  ['maxWinStreakWinMultiplier', '連勝したときの報酬の倍率（最大）', '倍'],
  ['maxWinStreakLoseMultiplier', '連勝中の国を倒したときの報酬の倍率（最大）', '倍']
]

// アイテムのファイルが入っているフォルダ → 分類
const ITEM_FOLDER_CATEGORY = [
  ['armor', '防具'],
  ['weapon', '武器'],
  ['end', 'エンドの装備と素材'],
  ['events', 'イベント'],
  ['food', '食べ物'],
  ['kaihuku_kit', '回復'],
  ['mineral', '素材'],
  ['money', 'お金'],
  ['tank_template', '戦車'],
  ['toy_phone', 'スマホ']
]
const MENU_CATEGORY = { equipment: '装備', items: 'アイテム', construction: '建築', nature: '自然', none: 'その他' }
const CATEGORY_ORDER = ['武器', '防具', '装備', '戦車', '兵器', 'エンドの装備と素材', '素材', '回復', '食べ物', 'お金', 'スマホ', 'アイテム', '道具', 'ブロック', 'イベント', 'その他']

const STATION = {
  crafting_table: '作業台',
  furnace: 'かまど',
  blast_furnace: '溶鉱炉',
  smoker: '燻製器',
  campfire: '焚き火',
  soul_campfire: '魂の焚き火',
  stonecutter: '石切台',
  smithing_table: '鍛冶台',
  brewing_stand: '醸造台',
  cartography_table: '製図台'
}

const ensureNs = (id) => (String(id).includes(':') ? String(id) : `minecraft:${id}`)

export function generateWiki({ sources, wikiDataDir, iconOutDir, iconUrl }) {
  const warnings = []
  const bp = sources.bp?.dir
  const rp = sources.rp?.dir
  const kenkoku = sources.kenkoku?.dir
  if (!bp) throw new Error('BP が取れませんでした: ' + (sources.bp?.error || '不明'))

  const overrides = tryJson(path.join(wikiDataDir, 'overrides.json')) || {}
  const hidden = new Set(overrides.hidden || [])
  const vanillaNames = tryJson(path.join(wikiDataDir, 'vanilla-names.json')) || {}
  const lang = rp ? readLang(path.join(rp, 'texts', 'ja_JP.lang')) : {}
  if (!rp) warnings.push('RP が取れなかったので、名前とアイコンがありません')

  // ---- 名前 ---------------------------------------------------------------
  const names = {}
  const missingNames = new Set()
  const nameOf = (rawId, kind) => {
    const id = ensureNs(rawId)
    if (names[id]) return names[id]
    let n = overrides.names?.[id]
    if (!n && id.startsWith('minecraft:')) n = vanillaNames[id]
    if (!n) {
      const keys = kind === 'block' ? [`tile.${id}.name`, `item.${id}.name`, `item.${id}`]
        : kind === 'entity' ? [`entity.${id}.name`, `item.spawn_egg.entity.${id}.name`]
        : [`item.${id}`, `item.${id}.name`, `tile.${id}.name`]
      for (const k of keys) if (lang[k]) { n = lang[k]; break }
    }
    if (n) n = stripFormat(n)
    if (!n) missingNames.add(id)
    names[id] = n || id.replace(/^minecraft:/, '')
    return names[id]
  }

  // ---- アイコン（RP のテクスチャを public/wiki/icons にコピー）----------------
  const itemAtlas = rp ? tryJson(path.join(rp, 'textures', 'item_texture.json'))?.texture_data || {} : {}
  const terrainAtlas = rp ? tryJson(path.join(rp, 'textures', 'terrain_texture.json'))?.texture_data || {} : {}
  const firstPath = (t) => {
    if (!t) return null
    const v = t.textures ?? t
    if (typeof v === 'string') return v
    if (Array.isArray(v)) return firstPath(v[0])
    if (typeof v === 'object') return v.path || null
    return null
  }
  // BP がフォーム（画面）のアイコンに使っている表（texture_config.js）。RP の表で見つからないときに使う
  const formTextures = {}
  const texCfg = path.join(bp, 'scripts', 'config', 'texture_config.js')
  if (existsSync(texCfg)) {
    for (const m of readFileSync(texCfg, 'utf8').matchAll(/['"]([a-z0-9_]+:[a-z0-9_]+)['"]\s*:\s*['"](textures\/[^'"]+)['"]/g)) {
      if (!m[1].startsWith('minecraft:')) formTextures[m[1]] = m[2]
    }
  }
  const missingIcons = new Set()
  mkdirSync(iconOutDir, { recursive: true })
  const copyIcon = (texPath, slug, id) => {
    if (!rp) return null
    for (const p of [texPath, formTextures[id]]) {
      if (!p) continue
      const src = path.join(rp, p + '.png')
      if (existsSync(src)) {
        copyFileSync(src, path.join(iconOutDir, `${slug}.png`))
        return iconUrl(`${slug}.png`)
      }
    }
    return null
  }
  const isHidden = (id) => hidden.has(id) || (overrides.hiddenPrefixes || []).some((p) => id.startsWith(p))

  // ---- アイテム ------------------------------------------------------------
  const entries = [] // アイテムとブロックを1つの一覧にする
  const bySlug = new Map()
  const slugFor = (id, kind) => {
    let s = id.replace(/^[a-z0-9_]+:/, '').replace(/[^a-z0-9_-]/gi, '_').toLowerCase()
    if (bySlug.has(s)) s = `${kind}-${s}`
    return s
  }

  for (const { file, rel } of walk(path.join(bp, 'items'))) {
    const j = tryJson(file)
    const it = j?.['minecraft:item']
    const id = it?.description?.identifier
    if (!id) { warnings.push(`items/${rel} を読めませんでした`); continue }
    if (isHidden(id)) continue
    const c = it.components || {}
    const folder = rel.split('/')[0]
    const menu = it.description.menu_category?.category
    let category = (ITEM_FOLDER_CATEGORY.find(([f]) => f === folder) || [])[1]
      || (menu && MENU_CATEGORY[menu]) || 'アイテム'
    const event = rel.startsWith('events/') ? rel.split('/')[1] : null
    if (overrides.category?.[id]) category = overrides.category[id]

    const stats = []
    const add = (label, value) => { if (value !== undefined && value !== null && value !== '') stats.push({ label, value: String(value) }) }
    add('攻撃力', c['minecraft:damage']?.value ?? (typeof c['minecraft:damage'] === 'number' ? c['minecraft:damage'] : undefined))
    add('耐久値', c['minecraft:durability']?.max_durability)
    const wear = c['minecraft:wearable']
    if (wear) {
      add('防御力', wear.protection)
      const slot = { 'slot.armor.head': '頭', 'slot.armor.chest': '胴', 'slot.armor.legs': '脚', 'slot.armor.feet': '足', 'slot.weapon.offhand': 'オフハンド' }[wear.slot]
      add('装備する場所', slot || wear.slot)
    }
    const food = c['minecraft:food']
    if (food) {
      add('回復する満腹度', food.nutrition)
      if (food.can_always_eat) add('満腹でも食べられる', 'はい')
    }
    add('燃料（秒）', c['minecraft:fuel']?.duration)
    const stack = c['minecraft:max_stack_size']
    add('スタック', typeof stack === 'object' ? stack?.value : stack ?? 64)
    if (c['minecraft:enchantable']) add('エンチャント', 'できる')
    if (c['minecraft:cooldown']?.duration) add('クールタイム（秒）', c['minecraft:cooldown'].duration)

    const iconKey = typeof c['minecraft:icon'] === 'string' ? c['minecraft:icon']
      : c['minecraft:icon']?.texture || c['minecraft:icon']?.textures?.default
    const slug = slugFor(id, 'item')
    const displayKey = c['minecraft:display_name']?.value
    if (displayKey && !lang[displayKey] && !/^(item|tile)\./.test(displayKey)) names[id] = stripFormat(displayKey)
    else if (displayKey && lang[displayKey]) names[id] = stripFormat(lang[displayKey])
    const entry = {
      id, slug, kind: 'item', category, event,
      name: nameOf(id, 'item'),
      icon: copyIcon(firstPath(itemAtlas[iconKey]), slug, id),
      stats,
      note: overrides.notes?.[id] || null
    }
    if (!entry.icon) missingIcons.add(id)
    entries.push(entry)
    bySlug.set(slug, entry)
  }

  // ---- ブロック ------------------------------------------------------------
  const rpBlocks = rp ? tryJson(path.join(rp, 'blocks.json')) || {} : {}
  const lootOfBlock = {}
  for (const { file, rel } of walk(path.join(bp, 'blocks'))) {
    const j = tryJson(file)
    const b = j?.['minecraft:block']
    const id = b?.description?.identifier
    if (!id) { warnings.push(`blocks/${rel} を読めませんでした`); continue }
    if (isHidden(id)) continue
    const c = b.components || {}
    const stats = []
    const add = (label, value) => { if (value !== undefined && value !== null && value !== false) stats.push({ label, value: String(value) }) }
    const mining = c['minecraft:destructible_by_mining']
    add('壊すのにかかる時間（秒）', typeof mining === 'object' ? mining.seconds_to_destroy : mining === false ? '壊せない' : undefined)
    const expl = c['minecraft:destructible_by_explosion']
    add('爆発への強さ', typeof expl === 'object' ? expl.explosion_resistance : expl === false ? '壊れない' : undefined)
    add('明るさ', c['minecraft:light_emission'] || undefined)
    if (c['minecraft:loot']) lootOfBlock[id] = c['minecraft:loot']

    const mat = c['minecraft:material_instances']
    let tex = mat ? (mat['*']?.texture || mat.side?.texture || Object.values(mat)[0]?.texture) : null
    if (!tex) {
      const t = rpBlocks[id]?.textures
      tex = typeof t === 'string' ? t : t?.side || t?.up || null
    }
    const slug = slugFor(id, 'block')
    const displayKey = c['minecraft:display_name']
    if (typeof displayKey === 'string' && lang[displayKey]) names[id] = stripFormat(lang[displayKey])
    const entry = {
      id, slug, kind: 'block', category: overrides.category?.[id] || 'ブロック', event: null,
      name: nameOf(id, 'block'),
      icon: copyIcon(firstPath(terrainAtlas[tex]), slug, id),
      stats,
      note: overrides.notes?.[id] || null
    }
    if (!entry.icon) missingIcons.add(id)
    // 同じ id のアイテムがある（ブロックを置くアイテム）なら、アイテムの方にまとめる
    const sameItem = entries.find((e) => e.id === id)
    if (sameItem) { sameItem.stats.push(...stats); continue }
    entries.push(entry)
    bySlug.set(slug, entry)
  }

  // ---- ドロップ（ルートテーブル）---------------------------------------------
  const lootItems = (table) => {
    const j = tryJson(path.join(bp, table))
    const out = []
    for (const pool of j?.pools || []) {
      for (const e of pool.entries || []) {
        if (e.type !== 'item' || !e.name) continue
        const fn = (e.functions || []).find((f) => /set_count/.test(f.function))
        const count = fn ? (typeof fn.count === 'object' ? `${fn.count.min}〜${fn.count.max}` : String(fn.count)) : '1'
        out.push({ id: ensureNs(e.name), count })
      }
    }
    return out
  }
  const obtainedBy = {} // id → [{ type, from, count }]
  for (const [blockId, table] of Object.entries(lootOfBlock)) {
    for (const d of lootItems(table)) {
      if (d.id === blockId) continue
      ;(obtainedBy[d.id] ||= []).push({ type: 'drop', from: blockId, count: d.count })
    }
  }

  // ---- レシピ --------------------------------------------------------------
  const recipes = []
  const ingredient = (x) => {
    if (!x) return null
    if (typeof x === 'string') {
      const [ns, name] = x.includes(':') ? [x.split(':')[0], x.split(':')[1]] : ['minecraft', x]
      return { id: `${ns}:${name}` }
    }
    if (x.tag) return { tag: x.tag }
    if (x.item) return { id: ensureNs(x.item), count: x.count > 1 ? x.count : undefined }
    return null
  }
  for (const { file, rel } of walk(path.join(bp, 'recipes'))) {
    const j = tryJson(file)
    if (!j) { warnings.push(`recipes/${rel} を読めませんでした`); continue }
    const [type, r] = Object.entries(j).find(([k]) => k.startsWith('minecraft:recipe_')) || []
    if (!r) continue
    const kind = type.replace('minecraft:recipe_', '')
    const station = (r.tags || []).map((t) => STATION[t] || t)
    let rec = null
    if (kind === 'shaped') {
      const grid = (r.pattern || []).map((row) => [...row].map((ch) => (ch === ' ' ? null : ingredient(r.key?.[ch]))))
      const results = [].concat(r.result || []).map(ingredient).filter(Boolean)
      results.forEach((res, i) => { res.count = [].concat(r.result)[i]?.count || 1 })
      rec = { kind, grid, results }
    } else if (kind === 'shapeless') {
      const results = [].concat(r.result || []).map(ingredient).filter(Boolean)
      results.forEach((res, i) => { res.count = [].concat(r.result)[i]?.count || 1 })
      rec = { kind, ingredients: (r.ingredients || []).map(ingredient).filter(Boolean), results }
    } else if (kind === 'furnace') {
      rec = { kind, ingredients: [ingredient(r.input)].filter(Boolean), results: [{ ...ingredient(r.output), count: 1 }] }
    } else if (kind === 'smithing_transform') {
      rec = { kind, ingredients: [r.template, r.base, r.addition].map(ingredient).filter(Boolean), results: [{ ...ingredient(r.result), count: 1 }] }
    } else {
      warnings.push(`recipes/${rel}: ${kind} の形はまだ載せていません`)
      continue
    }
    rec.id = r.description?.identifier || rel
    rec.station = station
    recipes.push(rec)
  }
  const ingredientsOf = (rec) => (rec.grid ? rec.grid.flat() : rec.ingredients).filter(Boolean)

  // ---- 職業 ----------------------------------------------------------------
  const jobs = []
  const jobsCfg = readConfigModule(path.join(bp, 'scripts', 'config', 'jobs_config.js'))
  const jobsSrcFile = path.join(bp, 'scripts', 'utils', 'jobs.js')
  const jobsSrc = existsSync(jobsSrcFile) ? readFileSync(jobsSrcFile, 'utf8') : ''
  // 壊したとき・置いたときに、どの職業が報酬をもらえるか（jobs.js の for (const jobId of [...]) から）
  const jobsIn = (event) => {
    const i = jobsSrc.indexOf(event)
    const m = i >= 0 ? /for\s*\(\s*const\s+jobId\s+of\s*\[([^\]]*)\]/.exec(jobsSrc.slice(i)) : null
    return m ? [...m[1].matchAll(/["']([a-z_]+)["']/g)].map((x) => x[1]) : null
  }
  const breakJobs = jobsIn('playerBreakBlock')
  const placeJobs = jobsIn('playerPlaceBlock')
  // 壊したときの報酬の当て方: 名前の一部が合えば当たる（表の上にある方が勝つ）か、名前がぴったり同じときだけか。
  // 置いたとき（建築者）は部分一致のままなので、壊したときの処理の範囲だけを見る
  const iBreak = jobsSrc.indexOf('playerBreakBlock')
  const iPlace = jobsSrc.indexOf('playerPlaceBlock')
  const breakSrc = iBreak >= 0 ? jobsSrc.slice(iBreak, iPlace > iBreak ? iPlace : undefined) : ''
  const partial = /blockId\.includes\(key\)/.test(breakSrc)
  if (jobsCfg.error) warnings.push('jobs_config.js: ' + jobsCfg.error)
  else {
    const { JobsConfig = {}, JOB_CONFIG = {} } = jobsCfg.value
    for (const jobId of JobsConfig.jobList || Object.keys(JOB_CONFIG)) {
      const cfg = JOB_CONFIG[jobId] || {}
      const groups = []
      if (cfg.blockRewards) {
        const keys = Object.entries(cfg.blockRewards)
        const rows = keys.map(([key, reward]) => {
          const full = key.includes(':')
          let paid = reward
          let paidBy = null
          if (partial && full) {
            const hit = keys.find(([k]) => key.includes(k))
            if (hit && hit[0] !== key) { paid = hit[1]; paidBy = ensureNs(hit[0]) }
          }
          return {
            target: full ? ensureNs(key) : null,
            pattern: full ? null : key,
            name: full ? nameOf(key, 'block') : null,
            reward,
            paid,
            paidBy,
            paidByName: paidBy ? nameOf(paidBy, 'block') : null
          }
        })
        const when = []
        if (!breakJobs || breakJobs.includes(jobId)) when.push('壊したとき')
        if (placeJobs?.includes(jobId)) when.push('置いたとき')
        groups.push({ when: when.join('・') || '壊したとき', rows })
      }
      if (cfg.mobRewards) {
        groups.push({
          when: '倒したとき',
          rows: Object.entries(cfg.mobRewards).map(([key, reward]) => ({
            target: ensureNs(key), pattern: null, name: nameOf(key, 'entity'), reward, paid: reward
          }))
        })
      }
      const notes = []
      if (jobId === 'miner' && /silk_touch/.test(jobsSrc)) notes.push('シルクタッチの道具で掘ったときは、報酬はもらえません。')
      if (groups.some((g) => g.rows.some((r) => r.pattern))) notes.push('「名前に ○○ を含む」は、ブロックの名前（英語の ID）にその文字が入っていれば当たります。')
      jobs.push({ id: jobId, name: stripFormat(lang[`cw.jobs.${jobId}`] || jobId), groups, notes })
    }
    if (JobsConfig.JOB_LIMIT) jobs.limit = JobsConfig.JOB_LIMIT
  }

  // ---- ショップ ------------------------------------------------------------
  const shop = []
  const shopCfg = readConfigModule(path.join(bp, 'scripts', 'config', 'shop_config.js'))
  if (shopCfg.error) warnings.push('shop_config.js: ' + shopCfg.error)
  else {
    for (const cat of shopCfg.value.default || []) {
      shop.push({
        name: stripFormat(lang[cat.name] || cat.name),
        items: (cat.items || []).filter((x) => x?.id && !isHidden(ensureNs(x.id))).map((x) => ({
          id: ensureNs(x.id), name: nameOf(x.id), price: x.price
        }))
      })
    }
  }
  for (const cat of shop) {
    for (const x of cat.items) (obtainedBy[x.id] ||= []).push({ type: 'shop', from: cat.name, price: x.price })
  }

  // ---- 国と土地の数字 ----------------------------------------------------------
  const numbers = []
  const cwCfg = readConfigModule(path.join(bp, 'scripts', 'config', 'config.js'))
  if (cwCfg.error) warnings.push('config.js: ' + cwCfg.error)
  else {
    const v = cwCfg.value.default || {}
    for (const [key, label, unit] of CW_CONFIG_LABELS) {
      if (typeof v[key] === 'number') numbers.push({ key, label, value: v[key], unit })
    }
  }
  if (jobs.limit) numbers.push({ key: 'JOB_LIMIT', label: '同時に就ける職業の数', value: jobs.limit, unit: 'つ' })

  // ---- kenkoku（禁止アイテム・最初にもらえる物・デイリーボーナス・ワールドの広さ）-------------
  const prohibited = []
  const firstItems = []
  const dailyBonus = []
  let border = null
  const parseStack = (s) => { const [id, n] = String(s).trim().split(/\s+/); return { id: ensureNs(id), count: Number(n) || 1 } }
  if (kenkoku) {
    const k = readConfigModule(path.join(kenkoku, 'scripts', 'config.js'))
    if (k.error) warnings.push('kenkoku config.js: ' + k.error)
    else {
      const v = k.value.default || {}
      for (const p of v.prohibitedItems || []) {
        const id = ensureNs(p.id)
        if (p.name && !names[id]) names[id] = stripFormat(p.name)
        prohibited.push({
          id, name: stripFormat(p.name) || nameOf(id),
          returns: (p.returnItems || []).map(parseStack).map((x) => ({ ...x, name: nameOf(x.id) }))
        })
      }
      for (const s of v.firstItems || []) { const x = parseStack(s); firstItems.push({ ...x, name: nameOf(x.id) }) }
      const total = (v.dailyBonus || []).reduce((a, b) => a + (b.weight || 0), 0)
      for (const b of v.dailyBonus || []) {
        const x = parseStack(b.item)
        dailyBonus.push({ ...x, name: stripFormat(b.name) || nameOf(x.id), chance: total ? Math.round((b.weight / total) * 1000) / 10 : null })
      }
      if (v.border?.radius) border = { radius: v.border.radius, center: v.border.center || { x: 0, z: 0 }, warningSeconds: v.border.warningSeconds ?? null }
    }
  } else warnings.push('kenkoku が取れなかったので、禁止アイテムなどがありません')

  // ---- コマンド（誰でも使えるものだけ）------------------------------------------
  const commands = []
  // 登録のしかたは2通りある（registerCommand({ name: ... }, 関数) と、const x = { name: ... } を作ってから登録）。
  // どちらでも name: "cw:..." を含む { } が1つのコマンドなので、その { } を括弧の対応で切り出す
  const enclosingObject = (src, at) => {
    let depth = 0
    let start = -1
    for (let i = at; i >= 0; i--) {
      if (src[i] === '}') depth++
      else if (src[i] === '{') { if (depth === 0) { start = i; break } depth-- }
    }
    if (start < 0) return null
    depth = 0
    for (let i = start; i < src.length; i++) {
      if (src[i] === '{') depth++
      else if (src[i] === '}' && --depth === 0) return src.slice(start + 1, i)
    }
    return null
  }
  for (const { file, rel } of walk(path.join(bp, 'scripts'), '.js')) {
    const src = readFileSync(file, 'utf8')
    if (!src.includes('registerCommand')) continue
    for (const m of src.matchAll(/\bname\s*:\s*["'`](cw:[^"'`]+)["'`]/g)) {
      const body = enclosingObject(src, m.index)
      if (!body || !/permissionLevel/.test(body)) continue
      const name = m[1]
      const perm = /permissionLevel\s*:\s*[\w.]*CommandPermissionLevel\.(\w+)/.exec(body)?.[1]
      if (perm !== 'Any') continue
      const description = stripFormat(/description\s*:\s*["'`]([^"'`]*)["'`]/.exec(body)?.[1] || '')
      const params = (section, optional) => {
        const s = new RegExp(section + '\\s*:\\s*\\[([\\s\\S]*?)\\]\\s*(,|$)').exec(body)?.[1] || ''
        return [...s.matchAll(/name\s*:\s*["'`]([^"'`]+)["'`]\s*,\s*type\s*:\s*[\w.]*CustomCommandParamType\.(\w+)/g)]
          .map((p) => ({ name: p[1], type: p[2], optional }))
      }
      commands.push({
        name: name.replace(/^cw:/, ''),
        description,
        params: [...params('mandatoryParameters', false), ...params('optionalParameters', true)],
        file: rel
      })
    }
  }
  // 同じファイル・同じ説明のものは別名としてまとめる（/mc と /makecountry など）
  const cmdGroups = []
  for (const c of commands) {
    const g = cmdGroups.find((x) => x.file === c.file && x.description === c.description && JSON.stringify(x.params) === JSON.stringify(c.params))
    if (g) g.aliases.push(c.name)
    else cmdGroups.push({ ...c, aliases: [] })
  }
  for (const g of cmdGroups) {
    // 短い方を別名、長い方を見出しにする
    const all = [g.name, ...g.aliases].sort((a, b) => b.length - a.length)
    g.name = all[0]
    g.aliases = all.slice(1)
    delete g.file
    // ゲームの中の説明が分かりにくいもの・公開の場に向かない言い方のものは overrides.json で直す
    const better = overrides.commandDescriptions?.[g.name]
    if (better) g.description = better
  }
  const hiddenCommands = new Set(overrides.hiddenCommands || [])
  for (let i = cmdGroups.length - 1; i >= 0; i--) {
    const g = cmdGroups[i]
    if ([g.name, ...g.aliases].some((n) => hiddenCommands.has(n))) cmdGroups.splice(i, 1)
  }
  cmdGroups.sort((a, b) => a.name.localeCompare(b.name))

  // ---- アイテムどうしをつなぐ -------------------------------------------------------
  const ids = new Set(entries.map((e) => e.id))
  const slugOf = Object.fromEntries(entries.map((e) => [e.id, e.slug]))
  const iconOf = Object.fromEntries(entries.filter((e) => e.icon).map((e) => [e.id, e.icon]))
  // レシピの中の物すべてに名前を付ける
  for (const rec of recipes) for (const x of [...ingredientsOf(rec), ...rec.results]) if (x.id) nameOf(x.id)
  for (const e of entries) {
    e.recipes = recipes.filter((r) => r.results.some((x) => x.id === e.id)).map((r) => r.id)
    e.usedIn = recipes.filter((r) => ingredientsOf(r).some((x) => x.id === e.id)).map((r) => r.id)
    e.obtain = (obtainedBy[e.id] || []).map((o) => (o.type === 'drop' ? { ...o, fromName: nameOf(o.from, 'block') } : o))
    e.prohibited = prohibited.some((p) => p.id === e.id)
  }
  entries.sort((a, b) =>
    (CATEGORY_ORDER.indexOf(a.category) + 1 || 99) - (CATEGORY_ORDER.indexOf(b.category) + 1 || 99) ||
    a.name.localeCompare(b.name, 'ja'))

  const recipeById = Object.fromEntries(recipes.map((r) => [r.id, r]))
  return {
    generatedAt: new Date().toISOString(),
    sources: Object.fromEntries(Object.entries(sources).map(([k, s]) => [k, {
      label: s.label, branch: s.branch, commit: s.commit, date: s.date, fresh: s.fresh, local: !!s.local
    }])),
    items: entries,
    recipes: recipeById,
    names,
    links: { slug: slugOf, icon: iconOf },
    jobs,
    shop,
    numbers,
    prohibited,
    firstItems,
    dailyBonus,
    border,
    commands: cmdGroups,
    report: {
      warnings,
      missingNames: [...missingNames].sort(),
      missingIcons: [...missingIcons].sort(),
      counts: {
        items: entries.filter((e) => e.kind === 'item').length,
        blocks: entries.filter((e) => e.kind === 'block').length,
        recipes: recipes.length,
        commands: cmdGroups.length
      }
    }
  }
}
