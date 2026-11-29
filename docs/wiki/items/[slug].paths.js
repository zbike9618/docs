// 図鑑のアイテム・ブロックのページ（/wiki/items/<slug>）を、1つにつき1ページ作る。
// データはビルド時に BP・RP から作ったもの（.vitepress/wiki/）。ページの文章は WikiItem.vue
import { readWiki, safeDeep } from '../../.vitepress/wiki/load.mjs'

export default {
  paths() {
    const d = readWiki()
    if (!d.available) return []
    const { slug: slugOf, icon: iconOf } = d.links
    const ref = (x) => x && (x.tag
      ? { tag: x.tag, name: `${x.tag.replace(/^minecraft:/, '')}（どれでも）` }
      : { id: x.id, name: d.names[x.id] || x.id, slug: slugOf[x.id] || null, icon: iconOf[x.id] || null, count: x.count || null })
    const recipe = (id) => {
      const r = d.recipes[id]
      if (!r) return null
      return {
        id: r.id,
        kind: r.kind,
        station: r.station,
        grid: r.grid ? r.grid.map((row) => row.map(ref)) : null,
        ingredients: r.ingredients ? r.ingredients.map(ref) : null,
        results: r.results.map(ref)
      }
    }
    return d.items.map((e) => {
      // 説明文には数字の性能だけを入れる（「エンチャント できる」のような行は入れない）
      const lead = e.stats.filter((s) => s.label !== 'スタック' && /^[\d.]+$/.test(s.value)).slice(0, 2).map((s) => `${s.label} ${s.value}`).join('・')
      return {
        params: safeDeep({
          slug: e.slug,
          kind: 'wiki',
          title: e.name,
          description: `建国鯖の${e.kind === 'block' ? 'ブロック' : 'アイテム'}「${e.name}」（${e.category}）。${lead ? lead + '。' : ''}作り方・入手方法・使い道をまとめています。`,
          item: {
            ...e,
            recipes: e.recipes.map(recipe).filter(Boolean),
            usedIn: e.usedIn.map(recipe).filter(Boolean),
            obtain: e.obtain.map((o) => (o.type === 'drop' ? { ...o, fromSlug: slugOf[o.from] || null } : o))
          },
          source: d.sources.bp
        })
      }
    })
  }
}
