<script setup>
// /shop で買える物と値段（BP の shop_config.js から）
import { data } from '../../data/wiki.data.js'
import WikiRef from './WikiRef.vue'
import WikiSource from './WikiSource.vue'

const yen = (n) => '¥' + Number(n).toLocaleString('ja-JP')
const ref = (x) => ({ id: x.id, name: x.name, slug: data.links.slug[x.id] || null, icon: data.links.icon[x.id] || null })
</script>

<template>
  <div v-if="!data.available" class="wk-empty">ショップのデータを読み込めませんでした。</div>
  <div v-else>
    <p>ゲームの中で <code>/shop</code> を開くと、次の物をお金で買えます。値段は1個あたりです。</p>
    <nav class="wk-toc" aria-label="ショップの分類">
      <a v-for="(c, i) in data.shop" :key="c.name" :href="'#shop-' + i">{{ c.name }}</a>
    </nav>
    <section v-for="(c, i) in data.shop" :key="c.name">
      <h2 :id="'shop-' + i">{{ c.name }}</h2>
      <table class="wk-table">
        <thead><tr><th>物</th><th class="num">値段</th></tr></thead>
        <tbody>
          <tr v-for="x in c.items" :key="x.id"><td><WikiRef :item="ref(x)" /></td><td class="num">{{ yen(x.price) }}</td></tr>
        </tbody>
      </table>
    </section>
    <WikiSource :sources="data.sources" :only="['bp']" />
  </div>
</template>

<style scoped>
.wk-toc { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 8px 0; font-size: 14px; }
.wk-table { display: table; width: 100%; }
.wk-table th { text-align: left; }
.num { text-align: right !important; white-space: nowrap; font-variant-numeric: tabular-nums; }
.wk-empty { padding: 16px; border-radius: 8px; background: var(--vp-c-bg-soft); color: var(--vp-c-text-2); }
</style>
