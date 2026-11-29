<script setup>
// アイテムの絵。RP に絵が無いもの（バニラの物など）は、名前の1文字目を四角に入れて出す
import { computed } from 'vue'
import { withBase } from 'vitepress'

const props = defineProps({
  src: { type: String, default: null },
  name: { type: String, default: '' },
  size: { type: Number, default: 32 }
})
const initial = computed(() => [...(props.name || '?')][0])
</script>

<template>
  <img
    v-if="src"
    class="wk-icon"
    :src="withBase(src)"
    :alt="name"
    :width="size"
    :height="size"
    loading="lazy"
    decoding="async"
  />
  <span v-else class="wk-icon wk-icon-none" :style="{ width: size + 'px', height: size + 'px', fontSize: Math.round(size * 0.45) + 'px' }" aria-hidden="true">{{ initial }}</span>
</template>

<style scoped>
.wk-icon { display: inline-block; flex: none; image-rendering: pixelated; vertical-align: middle; }
.wk-icon-none {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  background: var(--vp-c-default-soft);
  color: var(--vp-c-text-2);
  font-weight: 700;
  line-height: 1;
}
</style>
