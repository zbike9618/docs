<script setup>
// アイテム図鑑の一覧。名前で探す・分類で絞る
import { computed, ref } from 'vue'
import { withBase } from 'vitepress'
import { data } from '../../data/wiki.data.js'
import WikiIcon from './WikiIcon.vue'
import WikiSource from './WikiSource.vue'

const query = ref('')
const category = ref('')

const items = computed(() => (data.available ? data.items : []))
const categories = computed(() => [...new Set(items.value.map((e) => e.category))])
// ひらがなとカタカナを同じに扱う（「まぐねっと」で「マグネット」も出す）
const norm = (s) => String(s || '').toLowerCase().replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
const shown = computed(() => {
  const q = norm(query.value.trim())
  return items.value.filter((e) =>
    (!category.value || e.category === category.value) &&
    (!q || norm(e.name).includes(q) || e.id.includes(q)))
})
const groups = computed(() => {
  const map = new Map()
  for (const e of shown.value) {
    if (!map.has(e.category)) map.set(e.category, [])
    map.get(e.category).push(e)
  }
  return [...map.entries()]
})
</script>

<template>
  <div v-if="!data.available" class="wk-empty">図鑑のデータを読み込めませんでした。しばらくしてからもう一度見てください。</div>
  <div v-else class="wk-list-page">
    <div class="wk-tools">
      <label class="wk-search">
        <span class="visually-hidden">名前で探す</span>
        <input v-model="query" type="search" placeholder="名前で探す（例: プラチナ）" autocomplete="off" />
      </label>
      <div class="wk-chips" role="group" aria-label="分類で絞る">
        <button type="button" :aria-pressed="category === ''" @click="category = ''">すべて</button>
        <button v-for="c in categories" :key="c" type="button" :aria-pressed="category === c" @click="category = category === c ? '' : c">{{ c }}</button>
      </div>
      <p class="wk-count">{{ shown.length }} 件</p>
    </div>

    <section v-for="[cat, list] in groups" :key="cat">
      <h2 :id="'cat-' + cat">{{ cat }}</h2>
      <ul class="wk-cards">
        <li v-for="e in list" :key="e.id">
          <a class="wk-card" :href="withBase(`/wiki/items/${e.slug}`)">
            <WikiIcon :src="e.icon" :name="e.name" :size="32" />
            <span class="wk-card-text">
              <span class="wk-card-name">{{ e.name }}</span>
              <span v-if="e.stats.length" class="wk-card-sub">{{ e.stats.map((s) => `${s.label} ${s.value}`).join(' / ') }}</span>
            </span>
          </a>
        </li>
      </ul>
    </section>
    <p v-if="!shown.length" class="wk-empty">見つかりませんでした。</p>

    <WikiSource :sources="data.sources" />
  </div>
</template>

<style scoped>
.wk-tools { display: flex; flex-direction: column; gap: 10px; margin: 8px 0 4px; }
.wk-search input {
  width: 100%;
  max-width: 420px;
  padding: 8px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 15px;
}
.wk-search input:focus { outline: none; border-color: var(--vp-c-brand-1); }
.wk-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.wk-chips button {
  padding: 3px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  color: var(--vp-c-text-2);
  font-size: 13px;
}
.wk-chips button:hover { color: var(--vp-c-text-1); border-color: var(--vp-c-text-3); }
.wk-chips button[aria-pressed='true'] { color: var(--vp-c-white); background: var(--vp-c-brand-2); border-color: var(--vp-c-brand-2); }
.wk-count { margin: 0; color: var(--vp-c-text-3); font-size: 13px; }
.wk-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; }
.wk-cards li { margin: 0; }
.wk-card {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 100%;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  text-decoration: none;
  border: 1px solid transparent;
}
.wk-card:hover { border-color: var(--vp-c-brand-1); }
.wk-card-text { display: flex; flex-direction: column; min-width: 0; }
.wk-card-name { font-weight: 700; font-size: 14px; line-height: 1.4; }
.wk-card-sub { color: var(--vp-c-text-2); font-size: 12px; line-height: 1.4; }
.wk-empty { padding: 16px; border-radius: 8px; background: var(--vp-c-bg-soft); color: var(--vp-c-text-2); }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
