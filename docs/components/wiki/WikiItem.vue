<script setup>
// 図鑑のアイテム・ブロック1つのページ
import { computed } from 'vue'
import { withBase } from 'vitepress'
import WikiIcon from './WikiIcon.vue'
import WikiRecipe from './WikiRecipe.vue'
import WikiSource from './WikiSource.vue'

const props = defineProps({
  item: { type: Object, required: true },
  source: { type: Object, default: null }
})

const EVENT = { halloween: 'ハロウィンイベント' }
const shops = computed(() => props.item.obtain.filter((o) => o.type === 'shop'))
const drops = computed(() => props.item.obtain.filter((o) => o.type === 'drop'))
const noWay = computed(() => !props.item.recipes.length && !shops.value.length && !drops.value.length)
const yen = (n) => '¥' + Number(n).toLocaleString('ja-JP')
</script>

<template>
  <article class="wk-item">
    <p class="wk-crumb"><a :href="withBase('/wiki/')">wiki</a> / <a :href="withBase('/wiki/items')">アイテム図鑑</a> / {{ item.category }}</p>

    <header class="wk-head">
      <div class="wk-head-icon"><WikiIcon :src="item.icon" :name="item.name" :size="64" /></div>
      <div>
        <h1 class="wk-title">{{ item.name }}</h1>
        <p class="wk-meta">
          <span>{{ [item.kind === 'block' ? 'ブロック' : 'アイテム', item.category].filter((v, i, a) => a.indexOf(v) === i).join('・') }}</span>
          <code>{{ item.id }}</code>
        </p>
        <p class="wk-badges">
          <span v-if="item.event" class="wk-badge">{{ EVENT[item.event] || 'イベント' }}のアイテム</span>
          <span v-if="item.prohibited" class="wk-badge wk-badge-danger">持ち込み禁止</span>
        </p>
      </div>
    </header>

    <p v-if="item.note" class="wk-note">{{ item.note }}</p>

    <table v-if="item.stats.length" class="wk-stats">
      <tbody>
        <tr v-for="s in item.stats" :key="s.label"><th>{{ s.label }}</th><td>{{ s.value }}</td></tr>
      </tbody>
    </table>

    <h2>手に入れ方</h2>
    <WikiRecipe v-for="r in item.recipes" :key="r.id" :recipe="r" />
    <ul v-if="shops.length || drops.length" class="wk-obtain">
      <li v-for="o in shops" :key="'s' + o.from">ショップ（<code>/shop</code>）の「{{ o.from }}」で {{ yen(o.price) }}</li>
      <li v-for="o in drops" :key="'d' + o.from">
        <a v-if="o.fromSlug" :href="withBase(`/wiki/items/${o.fromSlug}`)">{{ o.fromName }}</a><span v-else>{{ o.fromName }}</span>
        を壊すと出る（{{ o.count }} 個）
      </li>
    </ul>
    <p v-if="noWay" class="wk-dim">
      アドオンのファイルからは、作り方や売っている場所が見つかりませんでした。イベントの景品や、コマンド・画面からもらえる物かもしれません。
    </p>

    <template v-if="item.usedIn.length">
      <h2>材料として使うもの</h2>
      <WikiRecipe v-for="r in item.usedIn" :key="r.id" :recipe="r" />
    </template>

    <WikiSource :sources="source ? { bp: source } : null" :only="['bp']" />
  </article>
</template>

<style scoped>
.wk-crumb { margin: 0 0 12px; color: var(--vp-c-text-3); font-size: 13px; }
.wk-crumb a { color: var(--vp-c-text-2); text-decoration: none; }
.wk-crumb a:hover { color: var(--vp-c-brand-1); }
.wk-head { display: flex; gap: 16px; align-items: center; }
.wk-head-icon { display: flex; align-items: center; justify-content: center; width: 84px; height: 84px; flex: none; border-radius: 10px; background: var(--vp-c-bg-soft); }
.wk-title { margin: 0; font-size: 28px; line-height: 1.3; border: 0; padding: 0; }
.wk-meta { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 4px 0 0; color: var(--vp-c-text-2); font-size: 14px; }
.wk-badges { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 0; }
.wk-badges:empty { display: none; }
.wk-badge { padding: 1px 8px; border-radius: 999px; background: var(--vp-c-default-soft); color: var(--vp-c-text-2); font-size: 12px; font-weight: 700; }
.wk-badge-danger { background: var(--vp-c-danger-soft); color: var(--vp-c-danger-1); }
.wk-note { margin: 16px 0 0; }
.wk-stats { display: table; width: auto; min-width: 260px; margin: 20px 0 0; }
.wk-stats th { width: 50%; text-align: left; font-weight: 400; }
.wk-stats td { font-variant-numeric: tabular-nums; font-weight: 700; }
.wk-obtain { margin-top: 12px; }
.wk-dim { color: var(--vp-c-text-2); }
@media (max-width: 480px) {
  .wk-head-icon { width: 64px; height: 64px; }
  .wk-head-icon :deep(img), .wk-head-icon :deep(span) { width: 48px !important; height: 48px !important; }
  .wk-title { font-size: 22px; }
}
</style>
