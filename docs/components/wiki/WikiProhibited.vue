<script setup>
// 持ち込み禁止のアイテム（kenkoku の config.js から）
import { data } from '../../data/wiki.data.js'
import WikiRef from './WikiRef.vue'
import WikiSource from './WikiSource.vue'

const ref = (x) => ({ id: x.id, name: x.name, slug: data.links.slug[x.id] || null, icon: data.links.icon[x.id] || null, count: x.count })
</script>

<template>
  <div v-if="!data.available" class="wk-empty">データを読み込めませんでした。</div>
  <div v-else>
    <p>次のアイテムは、持ち物に入ると自動で没収されます。材料が返ってくるものもあります。</p>
    <table class="wk-table">
      <thead><tr><th>アイテム</th><th>没収されたときに返ってくる物</th></tr></thead>
      <tbody>
        <tr v-for="p in data.prohibited" :key="p.id">
          <td><WikiRef :item="ref(p)" /></td>
          <td>
            <template v-if="p.returns.length">
              <template v-for="(r, i) in p.returns" :key="r.id"><span v-if="i">、</span><WikiRef :item="ref(r)" :size="16" /></template>
            </template>
            <span v-else class="wk-dim">なし</span>
          </td>
        </tr>
      </tbody>
    </table>
    <WikiSource :sources="data.sources" :only="['kenkoku']" />
  </div>
</template>

<style scoped>
.wk-table { display: table; width: 100%; }
.wk-table th { text-align: left; }
.wk-dim { color: var(--vp-c-text-3); }
.wk-empty { padding: 16px; border-radius: 8px; background: var(--vp-c-bg-soft); color: var(--vp-c-text-2); }
</style>
