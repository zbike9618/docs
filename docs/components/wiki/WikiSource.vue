<script setup>
// 「この表はどこから作ったか」の一行。古いデータのまま出ているときは分かるようにする
import { computed } from 'vue'

const props = defineProps({
  sources: { type: Object, default: null }, // { bp: {label, branch, commit, date, fresh}, rp: ..., kenkoku: ... }
  only: { type: Array, default: () => ['bp', 'rp'] }
})
// 日付は文字のまま切り出す（ビルドした機械とブラウザで時間帯が違っても、表示がずれないように）
const fmt = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '')
  return m ? `${m[1]}/${Number(m[2])}/${Number(m[3])}` : ''
}
const rows = computed(() => props.only
  .map((k) => props.sources?.[k])
  .filter((s) => s && s.commit)
  .map((s) => ({
    text: `${s.label}（${s.branch}・${fmt(s.date)}）`,
    url: `https://github.com/zbike9618/${s.label}/commit/${s.commit}`,
    stale: !s.fresh
  })))
</script>

<template>
  <p v-if="rows.length" class="wk-source">
    この内容は、サーバーに入っているアドオンのファイルから自動で作っています:
    <template v-for="(r, i) in rows" :key="r.url">
      <span v-if="i">、</span><a :href="r.url" target="_blank" rel="noopener">{{ r.text }}</a><span v-if="r.stale" class="wk-stale">（最新を取れなかったので前のもの）</span>
    </template>
  </p>
</template>

<style scoped>
.wk-source { margin-top: 32px; padding-top: 12px; border-top: 1px solid var(--vp-c-divider); color: var(--vp-c-text-3); font-size: 12px; line-height: 1.8; }
.wk-source a { color: var(--vp-c-text-2); }
.wk-stale { color: var(--vp-c-warning-1); }
</style>
