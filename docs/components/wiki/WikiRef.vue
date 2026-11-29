<script setup>
// 文中のアイテム（絵＋名前）。図鑑にページがあればリンクにする
import { withBase } from 'vitepress'
import WikiIcon from './WikiIcon.vue'

defineProps({
  item: { type: Object, required: true }, // { id, name, slug, icon, count }
  size: { type: Number, default: 20 }
})
</script>

<template>
  <a v-if="item.slug" class="wk-ref" :href="withBase(`/wiki/items/${item.slug}`)">
    <WikiIcon :src="item.icon" :name="item.name" :size="size" />
    <span>{{ item.name }}</span><span v-if="item.count && item.count > 1" class="wk-count">×{{ item.count }}</span>
  </a>
  <span v-else class="wk-ref wk-ref-plain">
    <WikiIcon v-if="item.icon" :src="item.icon" :name="item.name" :size="size" />
    <span>{{ item.name }}</span><span v-if="item.count && item.count > 1" class="wk-count">×{{ item.count }}</span>
  </span>
</template>

<style scoped>
.wk-ref { display: inline-flex; align-items: center; gap: 6px; vertical-align: middle; }
a.wk-ref { color: var(--vp-c-brand-1); text-decoration: none; }
a.wk-ref:hover span:not(.wk-count) { text-decoration: underline; }
.wk-ref-plain { color: var(--vp-c-text-1); }
.wk-count { color: var(--vp-c-text-2); font-variant-numeric: tabular-nums; }
</style>
