// wiki の一覧・表のページで使う図鑑のデータ（ビルド時に .vitepress/wiki/ が BP・RP から作ったもの）。
// レシピの中身は記事ページ（wiki/items/[slug].paths.js）にだけ入れる。ここは一覧に要る分だけ
import { readWiki, safeDeep } from '../.vitepress/wiki/load.mjs'

export default {
  load() {
    const d = readWiki()
    if (!d.available) return { available: false, error: d.error || '' }
    return safeDeep({
      available: true,
      generatedAt: d.generatedAt,
      sources: d.sources,
      items: d.items.map((e) => ({
        id: e.id, slug: e.slug, kind: e.kind, name: e.name, icon: e.icon, category: e.category, event: e.event,
        stats: e.stats.slice(0, 2), hasRecipe: e.recipes.length > 0, prohibited: e.prohibited
      })),
      links: d.links,
      jobs: d.jobs,
      jobLimit: d.numbers.find((n) => n.key === 'JOB_LIMIT')?.value ?? null,
      shop: d.shop,
      numbers: d.numbers,
      prohibited: d.prohibited,
      firstItems: d.firstItems,
      dailyBonus: d.dailyBonus,
      border: d.border,
      commands: d.commands,
      counts: d.report.counts
    })
  }
}
