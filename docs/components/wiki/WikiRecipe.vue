<script setup>
// レシピ1つ。形のあるもの（作業台）は 3×3 のマス、形のないもの・かまどは材料を並べる
import { computed } from 'vue'
import { withBase } from 'vitepress'
import WikiIcon from './WikiIcon.vue'
import WikiRef from './WikiRef.vue'

const props = defineProps({
  recipe: { type: Object, required: true }
})

const KIND = { shaped: '', shapeless: '材料の置き方は自由', furnace: '焼く', smithing_transform: '鍛冶台で強化' }

// マスは 3×3 にそろえる（パターンが小さいときは左上に寄せる）
const cells = computed(() => {
  const g = props.recipe.grid || []
  const out = []
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) out.push(g[y]?.[x] || null)
  return out
})
const station = computed(() => props.recipe.station.join('・'))
</script>

<template>
  <div class="wk-recipe">
    <div class="wk-recipe-head">
      <span class="wk-station">{{ station || '作り方' }}</span>
      <span v-if="KIND[recipe.kind]" class="wk-kind">{{ KIND[recipe.kind] }}</span>
    </div>
    <div class="wk-recipe-body">
      <div v-if="recipe.grid" class="wk-grid" role="img" :aria-label="'材料: ' + cells.filter(Boolean).map((c) => c.name).join('、')">
        <component
          :is="c && c.slug ? 'a' : 'span'"
          v-for="(c, i) in cells"
          :key="i"
          class="wk-cell"
          :href="c && c.slug ? withBase(`/wiki/items/${c.slug}`) : undefined"
          :title="c ? c.name : undefined"
        >
          <template v-if="c">
            <WikiIcon v-if="c.icon" :src="c.icon" :name="c.name" :size="32" />
            <span v-else class="wk-cell-text">{{ c.name }}</span>
          </template>
        </component>
      </div>
      <ul v-else class="wk-list">
        <li v-for="(c, i) in recipe.ingredients" :key="i"><WikiRef :item="c" /></li>
      </ul>
      <span class="wk-arrow" aria-hidden="true">→</span>
      <ul class="wk-list wk-results">
        <li v-for="(c, i) in recipe.results" :key="i"><WikiRef :item="c" :size="28" /></li>
      </ul>
    </div>
    <!-- マスの中は絵だけなので、材料の名前を文字でも出す（絵が無いバニラの物もある） -->
    <p v-if="recipe.grid" class="wk-legend">
      材料:
      <template v-for="(c, i) in [...new Map(cells.filter(Boolean).map((c) => [c.id || c.tag, c])).values()]" :key="i">
        <span v-if="i" class="wk-sep">、</span><WikiRef :item="c" :size="16" />
      </template>
    </p>
  </div>
</template>

<style scoped>
.wk-recipe { padding: 12px 14px; border-radius: 8px; background: var(--vp-c-bg-soft); }
.wk-recipe + .wk-recipe { margin-top: 12px; }
.wk-recipe-head { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; margin-bottom: 10px; }
.wk-station { font-weight: 700; color: var(--vp-c-text-1); font-size: 14px; }
.wk-kind { color: var(--vp-c-text-2); font-size: 13px; }
.wk-recipe-body { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 16px; }
.wk-grid { display: grid; grid-template-columns: repeat(3, 44px); grid-auto-rows: 44px; gap: 3px; }
.wk-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 4px;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  text-decoration: none;
}
a.wk-cell:hover { border-color: var(--vp-c-brand-1); }
.wk-cell-text { padding: 2px; color: var(--vp-c-text-1); font-size: 10px; line-height: 1.15; text-align: center; word-break: break-all; }
.wk-arrow { color: var(--vp-c-text-3); font-size: 20px; }
.wk-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }
.wk-results { font-weight: 700; }
.wk-legend { margin: 10px 0 0; color: var(--vp-c-text-2); font-size: 13px; line-height: 1.9; }
.wk-sep { color: var(--vp-c-text-3); }
</style>
