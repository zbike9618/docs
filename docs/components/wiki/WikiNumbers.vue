<script setup>
// 国・土地・お金の決まった数字（BP の config.js、kenkoku の config.js から）
import { data } from '../../data/wiki.data.js'
import WikiRef from './WikiRef.vue'
import WikiSource from './WikiSource.vue'

const value = (n) => {
  const v = Number(n.value).toLocaleString('ja-JP', { maximumFractionDigits: 2 })
  return n.unit === '¥' ? '¥' + v : `${v} ${n.unit}`
}
const ref = (x) => ({ id: x.id, name: x.name, slug: data.links.slug[x.id] || null, icon: data.links.icon[x.id] || null, count: x.count })
</script>

<template>
  <div v-if="!data.available" class="wk-empty">データを読み込めませんでした。</div>
  <div v-else>
    <h2 id="numbers">国・土地・お金</h2>
    <table class="wk-table">
      <tbody>
        <tr v-for="n in data.numbers" :key="n.key"><th>{{ n.label }}</th><td class="num">{{ value(n) }}</td></tr>
      </tbody>
    </table>

    <template v-if="data.border">
      <h2 id="border">ワールドの広さ</h2>
      <p>
        遊べるのは、中心（X {{ data.border.center.x }}, Z {{ data.border.center.z }}）から {{ data.border.radius.toLocaleString('ja-JP') }} ブロックの範囲です（オーバーワールド）。
        外に出るとダメージを受け<template v-if="data.border.warningSeconds">、{{ data.border.warningSeconds }} 秒ほどで倒れます</template>。
      </p>
    </template>

    <template v-if="data.firstItems.length">
      <h2 id="first-items">はじめて入ったときにもらえる物</h2>
      <ul>
        <li v-for="x in data.firstItems" :key="x.id"><WikiRef :item="ref(x)" /></li>
      </ul>
    </template>

    <template v-if="data.dailyBonus.length">
      <h2 id="daily-bonus">デイリーボーナス</h2>
      <p>1日1回、次のどれか1つがもらえます。</p>
      <table class="wk-table">
        <thead><tr><th>もらえる物</th><th class="num">当たる確率</th></tr></thead>
        <tbody>
          <tr v-for="x in data.dailyBonus" :key="x.id"><td><WikiRef :item="ref(x)" /></td><td class="num">約 {{ x.chance }}%</td></tr>
        </tbody>
      </table>
    </template>

    <WikiSource :sources="data.sources" :only="['bp', 'kenkoku']" />
  </div>
</template>

<style scoped>
.wk-table { display: table; width: 100%; }
.wk-table th { text-align: left; font-weight: 400; }
.num { text-align: right !important; white-space: nowrap; font-variant-numeric: tabular-nums; font-weight: 700; }
.wk-empty { padding: 16px; border-radius: 8px; background: var(--vp-c-bg-soft); color: var(--vp-c-text-2); }
</style>
