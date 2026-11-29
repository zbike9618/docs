<script setup>
// 誰でも使えるコマンドの一覧（BP のスクリプトで登録しているもの）
import { data } from '../../data/wiki.data.js'
import WikiSource from './WikiSource.vue'

const TYPE = { Integer: '数字', Float: '数字', String: '文字', PlayerSelector: 'プレイヤー', Boolean: 'はい/いいえ', Enum: '選ぶ', Location: '座標' }
const usage = (c) => '/' + c.name + c.params.map((p) => (p.optional ? ` [${TYPE[p.type] || p.type}]` : ` <${TYPE[p.type] || p.type}>`)).join('')
</script>

<template>
  <div v-if="!data.available" class="wk-empty">コマンドのデータを読み込めませんでした。</div>
  <div v-else>
    <p>チャット欄に入力して使います。<code>&lt; &gt;</code> は必ず入れるもの、<code>[ ]</code> は入れなくてもよいものです。</p>
    <table class="wk-table">
      <thead><tr><th>コマンド</th><th>できること</th></tr></thead>
      <tbody>
        <tr v-for="c in data.commands" :key="c.name">
          <td class="cmd">
            <code>{{ usage(c) }}</code>
            <span v-if="c.aliases.length" class="wk-alias">短く: <code v-for="a in c.aliases" :key="a">/{{ a }}</code></span>
          </td>
          <td>{{ c.description }}</td>
        </tr>
      </tbody>
    </table>
    <WikiSource :sources="data.sources" :only="['bp']" />
  </div>
</template>

<style scoped>
.wk-table { display: table; width: 100%; }
.wk-table th { text-align: left; }
.cmd { white-space: nowrap; }
.wk-alias { display: block; margin-top: 2px; color: var(--vp-c-text-2); font-size: 12px; }
.wk-alias code { margin-left: 4px; }
.wk-empty { padding: 16px; border-radius: 8px; background: var(--vp-c-bg-soft); color: var(--vp-c-text-2); }
@media (max-width: 640px) { .cmd { white-space: normal; } }
</style>
