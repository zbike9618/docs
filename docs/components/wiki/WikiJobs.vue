<script setup>
// 職業ごとの報酬の表（BP の jobs_config.js から）
import { data } from '../../data/wiki.data.js'
import WikiSource from './WikiSource.vue'

const yen = (n) => '¥' + Number(n).toLocaleString('ja-JP', { maximumFractionDigits: 2 })
</script>

<template>
  <div v-if="!data.available" class="wk-empty">職業のデータを読み込めませんでした。</div>
  <div v-else>
    <p v-if="data.jobLimit">職業は <code>/jobs</code> で選べます。同時に就けるのは <strong>{{ data.jobLimit }} つ</strong>までです。報酬は、下の表の行動をするたびに所持金に入ります。</p>

    <section v-for="job in data.jobs" :key="job.id">
      <h2 :id="'job-' + job.id">{{ job.name }}</h2>
      <p v-for="n in job.notes" :key="n" class="wk-note">{{ n }}</p>
      <template v-for="g in job.groups" :key="g.when">
        <table class="wk-table">
          <thead>
            <tr><th>{{ g.when }}</th><th class="num">報酬</th></tr>
          </thead>
          <tbody>
            <tr v-for="r in g.rows" :key="r.target || r.pattern">
              <td>
                <template v-if="r.name">{{ r.name }}</template>
                <template v-else>名前に「<code>{{ r.pattern }}</code>」を含むブロック</template>
              </td>
              <td class="num">
                {{ yen(r.paid) }}
                <span v-if="r.paid !== r.reward" class="wk-diff">
                  表では {{ yen(r.reward) }} ですが、いまは先に「{{ r.paidByName }}」の行に当たるため {{ yen(r.paid) }} になります
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </template>
    </section>

    <WikiSource :sources="data.sources" :only="['bp']" />
  </div>
</template>

<style scoped>
.wk-table { display: table; width: 100%; }
.wk-table th { text-align: left; }
.num { text-align: right !important; white-space: nowrap; font-variant-numeric: tabular-nums; }
.wk-diff { display: block; max-width: 22em; margin-left: auto; color: var(--vp-c-warning-1); font-size: 12px; white-space: normal; text-align: right; line-height: 1.5; }
.wk-note { color: var(--vp-c-text-2); }
.wk-empty { padding: 16px; border-radius: 8px; background: var(--vp-c-bg-soft); color: var(--vp-c-text-2); }
</style>
